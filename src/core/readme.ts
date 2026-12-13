// 详情简介拉作者 README 全文双语渲染（v0.1.623）：
// 作者有中文 README 直接用中文原文；无则英文原文保留 + 走 App 现有免费翻译
// 通道（translateText engine:'free'，Google 免费端点）分段译中文并缓存，
// 译失败明示只显原文。拉取走 raw.githubusercontent.com 直链，不撞
// api.github.com 未登录限额；按仓库缓存（当天直接用，过期重拉，拉不到用旧缓存）。
import { isCacheToday } from './githubRank'
import { translateText } from './translate'

export const README_ZH_CANDIDATES = [
  'README.zh-CN.md', 'README_CN.md', 'README.zh.md', 'README-zh-CN.md', 'README.cn.md',
] as const
export const README_EN_CANDIDATES = [
  'README.md', 'readme.md', 'README.markdown', 'README.txt',
] as const

export function readmeRawUrl(repo: string, branch: string, file: string): string {
  return `https://raw.githubusercontent.com/${repo}/${branch}/${file}`
}

/** README 内相对图片改 raw 直链、相对链接改仓库 blob 页，绝对/锚点不动 */
export function rewriteReadmeLinks(text: string, repo: string, branch: string): string {
  const rawBase = `https://raw.githubusercontent.com/${repo}/${branch}/`
  const blobBase = `https://github.com/${repo}/blob/${branch}/`
  const fix = (url: string, base: string) => {
    const u = url.trim()
    if (!u || /^(https?:|mailto:|data:|#|\/\/)/i.test(u)) return url
    return base + u.replace(/^\.\//, '').replace(/^\//, '')
  }
  return text
    .replace(/(!\[[^\]]*\]\()([^)\s]+)/g, (_, p, u) => p + fix(u, rawBase))
    .replace(/(\[[^\]]*\]\()([^)\s]+)/g, (_, p, u) => p + fix(u, blobBase))
    .replace(/(<img[^>]+src=["'])([^"']+)/gi, (_, p, u) => p + fix(u, rawBase))
    .replace(/(<a[^>]+href=["'])([^"']+)/gi, (_, p, u) => p + fix(u, blobBase))
}

/** 文本是否以中文为主（英文 README 文件里其实是中文时直接当中文原文，不机翻） */
export function isMostlyChinese(text: string): boolean {
  const sample = text.slice(0, 4000)
  const cjk = (sample.match(/[一-鿿]/g) ?? []).length
  const latin = (sample.match(/[A-Za-z]/g) ?? []).length
  return cjk > 50 && cjk * 2 > latin
}

export interface ReadmeResult {
  text: string; file: string; branch: string; at: number
  fromCache: boolean; stale: boolean
}

const MAX_CHARS = 300_000
const cacheKey = (repo: string, lang: 'zh' | 'en') => `acm.readme.v1.${lang}.${repo.toLowerCase()}`
interface ReadmeCache { at: number; file: string; branch: string; text: string }
function loadCache(repo: string, lang: 'zh' | 'en'): ReadmeCache | null {
  try { const raw = localStorage.getItem(cacheKey(repo, lang)); return raw ? JSON.parse(raw) as ReadmeCache : null } catch { return null }
}

/**
 * 拉指定语言 README 全文：分支优先 stars.json 带回的 defaultBranch，
 * 未知时 main→master。全部 404 明示没找到；网络失败有旧缓存用旧缓存
 * （stale=true），没有才抛错由界面明示。
 */
export async function fetchReadme(repo: string, lang: 'zh' | 'en', defaultBranch?: string): Promise<ReadmeResult> {
  const cache = loadCache(repo, lang)
  if (cache && isCacheToday(cache.at)) {
    return { text: cache.text, file: cache.file, branch: cache.branch, at: cache.at, fromCache: true, stale: false }
  }
  const candidates = lang === 'zh' ? README_ZH_CANDIDATES : README_EN_CANDIDATES
  const branches = [...new Set([defaultBranch || 'main', 'main', 'master'])]
  let lastErr: Error | null = null
  let saw404 = false
  for (const file of candidates) {
    for (const branch of branches) {
      try {
        const res = await fetch(readmeRawUrl(repo, branch, file))
        if (res.status === 404) { saw404 = true; continue }
        if (!res.ok) { lastErr = new Error(`README 拉取 ${res.status}`); continue }
        const raw = await res.text()
        const text = rewriteReadmeLinks(raw.slice(0, MAX_CHARS), repo, branch)
        const entry: ReadmeCache = { at: Date.now(), file, branch, text }
        try { localStorage.setItem(cacheKey(repo, lang), JSON.stringify(entry)) } catch { /* 缓存失败不挡展示 */ }
        return { ...entry, fromCache: false, stale: false }
      } catch (e) {
        lastErr = e instanceof Error ? e : new Error(String(e))
      }
    }
  }
  if (cache) return { text: cache.text, file: cache.file, branch: cache.branch, at: cache.at, fromCache: true, stale: true }
  if (saw404 && !lastErr) throw new Error(lang === 'zh' ? '仓库里没找到中文 README' : '仓库里没找到 README 文件')
  throw lastErr ?? new Error('README 拉取失败')
}

// ---- 机翻：代码块/HTML/徽章图片等非散文块占位保护，只译散文，结构不乱 ----
const PLACEHOLDER = (i: number) => `⟦BLOCK${i}⟧`

export function prepareForTranslate(text: string): { doc: string; blocks: string[] } {
  const blocks: string[] = []
  const stash = (s: string) => { blocks.push(s); return PLACEHOLDER(blocks.length - 1) }
  // 代码块整块保护
  let doc = text.replace(/```[\s\S]*?(?:```|$)/g, m => `\n\n${stash(m)}\n\n`)
  // 逐段判断：纯 HTML/图片徽章/链接行/分隔线保护，其余散文保护行内代码与链接目标后送译
  doc = doc.split(/\n\s*\n/).map(para => {
    const t = para.trim()
    if (!t || /^⟦BLOCK\d+⟧$/.test(t)) return para
    const lines = t.split('\n')
    const nonProse = lines.every(l => {
      const s = l.trim()
      return !s || /^</.test(s) || /^!\[/.test(s) || /^\[!\[/.test(s)
        || /^(-{3,}|\*{3,}|_{3,})$/.test(s) || /^\|?[\s:|-]+\|?$/.test(s)
    })
    if (nonProse) return stash(para)
    return para
      .replace(/`[^`\n]+`/g, m => stash(m))
      .replace(/(\]\()([^)\s]+)(\))/g, (_, a, u, b) => `${a}${stash(u)}${b}`)
      .replace(/https?:\/\/[^\s)]+/g, m => stash(m))
  }).join('\n\n')
  return { doc, blocks }
}

export function restoreTranslated(doc: string, blocks: string[]): string {
  return doc.replace(/⟦\s*BLOCK\s*(\d+)\s*⟧/g, (_, i) => blocks[Number(i)] ?? '')
}

function hashText(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return `${s.length}:${(h >>> 0).toString(36)}`
}

export interface ReadmeTranslation { text: string; at: number; fromCache: boolean; engine: string }
const zhCacheKey = (repo: string) => `acm.readmeZh.v1.${repo.toLowerCase()}`

/**
 * 英文 README 机翻中文：分段走免费通道（Google 免费端点，块 1800 字），
 * 结果按原文哈希缓存，原文没变直接用缓存；全失败抛错由界面明示只显原文。
 */
export async function translateReadme(
  repo: string, sourceText: string,
  onProgress?: (done: number, total: number) => void,
): Promise<ReadmeTranslation> {
  const hash = hashText(sourceText)
  try {
    const raw = localStorage.getItem(zhCacheKey(repo))
    if (raw) {
      const c = JSON.parse(raw) as { hash: string; at: number; text: string; engine?: string }
      if (c.hash === hash && c.text) return { text: c.text, at: c.at, fromCache: true, engine: c.engine ?? '免费通道' }
    }
  } catch { /* 缓存读失败照常机翻 */ }
  const { doc, blocks } = prepareForTranslate(sourceText)
  // 先 Google 免费端点，失败切 MyMemory 免费接口（块 450 字）；都失败抛错只显原文
  let translated: string; let engine = 'Google 免费翻译'
  try {
    translated = await translateText(doc, {
      engine: 'free', freeEngine: 'google', target: 'zh-CN', source: 'auto',
      chunkChars: 1800, onProgress,
    })
  } catch {
    engine = 'MyMemory 免费翻译'
    translated = await translateText(doc, {
      engine: 'free', freeEngine: 'mymemory', target: 'zh-CN', source: 'en',
      chunkChars: 450, onProgress,
    })
  }
  const text = restoreTranslated(translated, blocks)
  const at = Date.now()
  try { localStorage.setItem(zhCacheKey(repo), JSON.stringify({ hash, at, text, engine })) } catch { /* 缓存失败不挡展示 */ }
  return { text, at, fromCache: false, engine }
}

/**
 * 从作者 README 提取实际 Docker 部署命令（docker run / docker compose /
 * docker-compose，含多行续行与 compose 文件块前的启动命令）。
 * 只提取原文，不编造镜像名；没有返回空数组，界面明示作者未提供。
 */
export function extractDockerCommands(text: string): string[] {
  const cmds: string[] = []
  const seen = new Set<string>()
  const push = (c: string) => {
    const t = c.trim().replace(/^\$\s*/, '')
    if (t && !seen.has(t)) { seen.add(t); cmds.push(t) }
  }
  // 代码块内逐行找命令，多行续行（行尾 \）合并
  const blocks = text.match(/```[^\n]*\n[\s\S]*?(?:```|$)/g) ?? []
  for (const block of blocks) {
    const body = block.replace(/^```[^\n]*\n/, '').replace(/```\s*$/, '')
    // compose 文件块（services:）整块保留为部署配置
    if (/^\s*services\s*:/m.test(body) && /(image|container_name)\s*:/.test(body)) {
      push(body.trim())
      continue
    }
    const lines = body.split('\n')
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim().replace(/^\$\s*/, '')
      if (/^docker(-compose|\s+compose|\s+run|\s+pull)\b/.test(line)) {
        let cmd = line
        while (cmd.endsWith('\\') && i + 1 < lines.length) {
          i++
          cmd += '\n' + lines[i].trim()
        }
        push(cmd)
      }
    }
  }
  // 行内代码里的命令
  for (const m of text.matchAll(/`(docker(?:-compose|\s+compose|\s+run|\s+pull)\b[^`]*)`/g)) push(m[1])
  return cmds.slice(0, 6)
}
