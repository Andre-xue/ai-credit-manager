import { httpCall, parseJson } from './checkin'
import { listTokenMeta, loadTokenSecret } from './tokenPool'
import { listMmMeta, mmCredBox } from './mmPool'

/**
 * 签到平台模型目录拉取（v0.1.654 增量：自动获取扩到全部有凭据平台）。
 * 接口口径逐个核过（公开插件/官方文档的协议事实，独立实现）：
 * - 天翼 TeleAgent：聊天网关 OpenAI 形 /superCowork/sapi/api/v1/*，试 GET models；
 *   桌面端目录静态（dsh-connect-teleagent 实测），拉不到回落 Ethan 2026-12-15 官方清单。
 * - WPS 灵犀：GET lingxi.wps.cn/api/aioffice/v1/sessions/plans → data.models[]
 *   （key/name/multiplier 智点倍率；data.plans 是 Pro/Max 模式不是模型，不收）。
 * - 百度 DuMate：cookie 换短期 token（/api/dumate/app/token/get）→
 *   GET dumate-svc.baidu.com/gateway/apis/v1/models（OpenAI 形）。
 * - 商汤小浣熊：GET xiaohuanxiong.com/api/web/llm/v2/model_catalog →
 *   data.categories[type=chat].models[]（billing_* 倍率/限免）。
 * - Qoder 国内/国际：PAT 换 jobToken 后试 openapi /api/v1/models；
 *   拉不到再读官方文档模型选择器页（docs.qoder.cn / docs.qoder.com，带倍率表）。
 * - MiniMax：设备码 OAuth token 试 agent.minimax.cn/v1/models（OpenAI 形）。
 * 全部拉不到由目录层回落写死清单并明示更新时间，不假装实时。
 */

export interface FetchedModel { id: string; name: string; note?: string }
type Json = Record<string, unknown>

function cookieValue(cookie: string, name: string): string {
  for (const part of cookie.split(/;\s*/)) {
    const i = part.indexOf('=')
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim()
  }
  return ''
}
function normalizeCookie(raw: string): string {
  return raw.replace(/^\s*cookie\s*:\s*/i, '').replace(/[\r\n]+/g, ' ').replace(/\s*;\s*/g, '; ').replace(/;\s*$/, '').trim()
}
function rateNote(v: unknown): string | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return v === 0 ? '免费' : `${v}×`
  if (typeof v === 'string' && v.trim()) return v.trim()
  return undefined
}

/** OpenAI 形目录解析：data[] / models[]，id/name/display_name，倍率字段尽力带出 */
export function parseOpenAiCatalog(body: Json | null): FetchedModel[] {
  const rows = Array.isArray(body?.data) ? body.data
    : Array.isArray(body?.models) ? body.models
    : Array.isArray((body?.data as Json | undefined)?.models) ? (body!.data as Json).models as unknown[]
    : []
  const out: FetchedModel[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const r = row as Json
    const id = String(r.id ?? r.model ?? r.key ?? r.name ?? '')
    if (!id || seen.has(id)) continue
    // 内部路由/嵌入/画图/mock 不是聊天模型，不列（DuMate 目录实测口径）
    if (/embedding|image|routing|mock|rerank/i.test(id)) continue
    seen.add(id)
    const name = String(r.display_name ?? r.displayName ?? r.name ?? id)
    const note = rateNote(r.multiplier ?? r.credit_multiplier ?? r.creditMultiplier ?? r.billing_multiplier ?? r.rate)
      ?? (r.free === true ? '免费' : undefined)
    out.push({ id, name: name || id, note })
  }
  return out
}

async function firstSecret(platform: string): Promise<string> {
  for (const meta of listTokenMeta(platform)) {
    const secret = await loadTokenSecret(platform, meta.id).catch(() => null)
    if (secret) return secret
  }
  throw new Error('账号池是空的')
}

// ---------------- 天翼 TeleAgent ----------------

export async function fetchTeleagentModels(): Promise<FetchedModel[]> {
  const secret = await firstSecret('teleagent')
  const raw = secret.trim().replace(/^Bearer\s+/i, '')
  let cookie = ''
  let token = raw
  if (raw.includes('=')) {
    cookie = normalizeCookie(raw)
    token = cookieValue(cookie, 'operationToken') || cookieValue(cookie, 'operToken')
      || cookieValue(cookie, 'X-Token') || cookieValue(cookie, 'user_token') || ''
  } else {
    cookie = `operationToken=${raw}`
  }
  const headers: Record<string, string> = {
    accept: 'application/json', 'accept-language': 'zh-CN,zh;q=0.9',
    origin: 'https://agent.teleai.com.cn', referer: 'https://agent.teleai.com.cn/teleagent',
    'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'x-app-version': '1.0.0', 'x-os-type': 'web', 'x-channel-id': 'web', 'x-runtime-env': 'prod',
    cookie,
  }
  if (token) headers['x-token'] = token
  const urls = [
    'https://agent.teleai.com.cn/superCowork/sapi/api/v1/models',
    'https://agent.teleai.com.cn/meter/super-agent/api/v1/models',
  ]
  let lastError = ''
  for (const url of urls) {
    try {
      const res = await httpCall('GET', url, headers)
      if (res.status !== 200) { lastError = `HTTP ${res.status}`; continue }
      const models = parseOpenAiCatalog(parseJson(res.text))
      if (models.length) return models
      lastError = '目录为空'
    } catch (e) { lastError = e instanceof Error ? e.message : String(e) }
  }
  throw new Error(`天翼模型目录没拉到（${lastError}）`)
}

// ---------------- WPS 灵犀 ----------------

export function parseLingxiPlans(body: Json | null): FetchedModel[] {
  const data = (body?.data ?? {}) as Json
  const rows = Array.isArray(data.models) ? data.models : []
  const out: FetchedModel[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const r = row as Json
    const id = String(r.key ?? r.id ?? '')
    // plan_pro / plan_max 是模式不是模型，指定会 400，不收
    if (!id || id.startsWith('plan_') || seen.has(id)) continue
    seen.add(id)
    out.push({ id, name: String(r.name ?? id), note: rateNote(r.multiplier) })
  }
  return out
}

export async function fetchLingxiModels(): Promise<FetchedModel[]> {
  const secret = await firstSecret('lingxi')
  const sid = cookieValue(normalizeCookie(secret), 'wps_sid') || secret.trim()
  const cookie = [
    `wps_sid=${sid}`,
    'x-kso-app-name=win-lingxi-desktop',
    'x-kso-app-version=1.3.31',
  ].join('; ')
  const res = await httpCall('GET', 'https://lingxi.wps.cn/api/aioffice/v1/sessions/plans', {
    accept: 'application/json', 'content-type': 'application/json',
    referer: 'https://lingxi.wps.cn/', cookie,
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Lingxi/1.3.47 Chrome/132.0.0.0 Electron/40.8.2 Safari/537.36',
  })
  if (res.status !== 200) throw new Error(`灵犀模型目录没拉到（HTTP ${res.status}）`)
  const models = parseLingxiPlans(parseJson(res.text))
  if (!models.length) throw new Error('灵犀模型目录为空')
  return models
}

// ---------------- 百度 DuMate ----------------

export async function fetchDumateModels(): Promise<FetchedModel[]> {
  const secret = await firstSecret('dumate')
  const cookie = normalizeCookie(secret)
  const csrf = cookieValue(cookie, 'bce-user-info').replace(/^["']+|["']+$/g, '')
  const headers: Record<string, string> = {
    accept: 'application/json', 'content-type': 'application/json', 'x-dumate-client-type': 'web',
    origin: 'https://console.bce.baidu.com', referer: 'https://console.bce.baidu.com/',
    'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) DuMate/1.0.89 Chrome/150.0.7871.114 Electron/43.1.1 Safari/537.36',
    cookie,
  }
  if (csrf) headers.csrftoken = csrf
  const tokRes = await httpCall('GET', 'https://console.bce.baidu.com/api/dumate/app/token/get', headers)
  const tokBody = parseJson(tokRes.text)
  const result = (tokBody?.result ?? tokBody?.data ?? {}) as Json
  const token = String(result.token ?? tokBody?.token ?? '')
  if (!token) throw new Error(`DuMate 换 token 失败（HTTP ${tokRes.status}）`)
  const res = await httpCall('GET', 'https://dumate-svc.baidu.com/gateway/apis/v1/models', {
    accept: 'application/json', authorization: `Bearer ${token}`,
  })
  if (res.status !== 200) throw new Error(`DuMate 模型目录没拉到（HTTP ${res.status}）`)
  const models = parseOpenAiCatalog(parseJson(res.text))
  if (!models.length) throw new Error('DuMate 模型目录为空')
  return models
}

// ---------------- 商汤小浣熊 ----------------

export function parseXiaohuanxiongCatalog(body: Json | null): FetchedModel[] {
  const data = (body?.data ?? {}) as Json
  const categories = Array.isArray(data.categories) ? data.categories : []
  const chat = categories.find(c => c && typeof c === 'object' && (c as Json).type === 'chat') as Json | undefined
  const rows = Array.isArray(chat?.models) ? chat.models : []
  const out: FetchedModel[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const r = row as Json
    const id = String(r.name ?? r.id ?? '')
    if (!id || id === 'raccoon-work' || r.visible === false || seen.has(id)) continue
    seen.add(id)
    const status = String(r.billing_status ?? '')
    const effective = r.billing_effective_multiplier
    let note: string | undefined
    if (status === 'limited_free' || effective === 0) note = '限时免费'
    else note = rateNote(effective ?? r.billing_multiplier)
    const desc = String(r.display_description ?? r.description ?? '')
    out.push({ id, name: desc && desc !== id ? desc : id, note })
  }
  return out
}

export async function fetchXiaohuanxiongModels(): Promise<FetchedModel[]> {
  const secret = await firstSecret('xiaohuanxiong')
  const raw = secret.trim().replace(/^Bearer\s+/i, '')
  let cookie = ''
  let token = ''
  if (raw.includes('=')) {
    cookie = normalizeCookie(raw)
    token = cookieValue(cookie, 'xhx_token')
    if (!token) {
      for (const part of cookie.split(/;\s*/)) {
        const i = part.indexOf('=')
        if (i > 0 && /raccoon_token$/.test(part.slice(0, i).trim())) { token = part.slice(i + 1).trim(); break }
      }
    }
  } else {
    token = raw
    cookie = `xhx_token=${raw}`
  }
  const headers: Record<string, string> = {
    accept: 'application/json', 'accept-language': 'zh-CN,zh;q=0.9',
    origin: 'https://xiaohuanxiong.com', referer: 'https://xiaohuanxiong.com/work/home',
    'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    cookie, 'x-client-platform': 'web', 'x-raccoon-language': 'zh-CN',
  }
  if (token) headers.authorization = `Bearer ${token}`
  const res = await httpCall('GET', 'https://xiaohuanxiong.com/api/web/llm/v2/model_catalog', headers)
  if (res.status !== 200) throw new Error(`小浣熊模型目录没拉到（HTTP ${res.status}）`)
  const models = parseXiaohuanxiongCatalog(parseJson(res.text))
  if (!models.length) throw new Error('小浣熊模型目录为空')
  return models
}

// ---------------- Qoder（国内 / 国际） ----------------

const QODER_BASES: Record<string, string> = {
  'qoder-cn': 'https://openapi.qoder.com.cn',
  'qoder-intl': 'https://openapi.qoder.sh',
}
const QODER_DOCS: Record<string, string> = {
  'qoder-cn': 'https://docs.qoder.cn/qoder/model-selector',
  'qoder-intl': 'https://docs.qoder.com/zh/qoder/model-selector',
}

/** 官方文档模型选择器页 → 模型行（表格：模型名 | 简介 | 倍率×） */
export function parseQoderDocsModels(html: string): FetchedModel[] {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(tr|p|li|h\d)>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ' | ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  const out: FetchedModel[] = []
  const seen = new Set<string>()
  for (const line of text.split('\n')) {
    const cells = line.split('|').map(c => c.replace(/\s+/g, ' ').trim()).filter(Boolean)
    if (cells.length < 2) continue
    const name = cells[0].replace(/\*\*/g, '')
    const rateCell = cells[cells.length - 1]
    const m = /(\d+(?:\.\d+)?)\s*[×xX]/.exec(rateCell)
    if (!m) continue
    // 模型名形：字母开头、含连字符/数字/点，或 Auto/Fast 等档位
    if (!/^[A-Za-z][A-Za-z0-9.\- ]{1,40}$/.test(name)) continue
    if (/模型|档位|Credits|消耗/.test(name)) continue
    const id = name
    if (seen.has(id)) continue
    seen.add(id)
    const free = /限时免费|免费/.test(line) && Number(m[1]) === 0
    out.push({ id, name, note: free ? '限时免费' : `${m[1]}×` })
  }
  return out
}

export async function fetchQoderModels(platform: 'qoder-cn' | 'qoder-intl'): Promise<FetchedModel[]> {
  const base = QODER_BASES[platform]
  let lastError = ''
  // 1) PAT 换 jobToken 后试 openapi 目录
  try {
    const pat = await firstSecret(platform)
    const ex = await httpCall('POST', `${base}/api/v1/jobToken/exchange`, {
      accept: 'application/json', 'content-type': 'application/json',
      'cosy-clienttype': '5', 'cosy-version': '1.0.1', 'user-agent': 'Qoder',
    }, JSON.stringify({ personal_token: pat.trim() }))
    const token = String(parseJson(ex.text)?.token ?? '')
    if (token) {
      for (const path of ['/api/v1/models', '/sash/api/v1/models']) {
        const res = await httpCall('GET', `${base}${path}`, {
          accept: 'application/json', authorization: `Bearer ${token}`,
          'cosy-clienttype': '10', 'user-agent': 'Qoder',
        })
        if (res.status !== 200) { lastError = `HTTP ${res.status}`; continue }
        const models = parseOpenAiCatalog(parseJson(res.text))
        if (models.length) return models
        lastError = '目录为空'
      }
    } else {
      lastError = `换 token 失败 HTTP ${ex.status}`
    }
  } catch (e) { lastError = e instanceof Error ? e.message : String(e) }
  // 2) 官方文档模型选择器页（公开、带倍率）
  try {
    const res = await httpCall('GET', QODER_DOCS[platform], { accept: 'text/html' })
    if (res.status === 200) {
      const models = parseQoderDocsModels(res.text)
      if (models.length >= 3) return models
      lastError = '文档解析为空'
    } else {
      lastError = `文档 HTTP ${res.status}`
    }
  } catch (e) { lastError = e instanceof Error ? e.message : String(e) }
  throw new Error(`Qoder 模型目录没拉到（${lastError}）`)
}

// ---------------- MiniMax ----------------

export async function fetchMinimaxModels(sessionPwd?: string): Promise<FetchedModel[]> {
  const metas = listMmMeta()
  if (!metas.length) throw new Error('MiniMax 账号池是空的')
  let lastError = ''
  for (const meta of metas) {
    try {
      const cred = await mmCredBox(meta.id, sessionPwd).load()
      if (!cred?.accessToken) { lastError = '凭据读不出'; continue }
      for (const url of ['https://agent.minimax.cn/v1/models', 'https://agent.minimax.cn/v1/api/models']) {
        const res = await httpCall('GET', url, {
          accept: 'application/json', authorization: `Bearer ${cred.accessToken}`,
        })
        if (res.status !== 200) { lastError = `HTTP ${res.status}`; continue }
        const models = parseOpenAiCatalog(parseJson(res.text))
        if (models.length) return models
        lastError = '目录为空'
      }
    } catch (e) { lastError = e instanceof Error ? e.message : String(e) }
  }
  throw new Error(`MiniMax 模型目录没拉到（${lastError}）`)
}
