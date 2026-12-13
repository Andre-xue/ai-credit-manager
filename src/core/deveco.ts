// DevEco Code（华为 OpenCode 分支，v0.1.626）：账号登录型 Agent 的纯逻辑。
// 口径：只调本机 deveco CLI（run/models/stats），不抽端点、不打包二进制；
// 登录与开发者实名由用户本人在官方流程完成，魔方不经手华为账号密码。
// 内置模型无可导出 Key/端点，不进账户池、不绑 Key。

/** deveco models 拉不到时的回落清单（2026-12-13 Ethan 真机实证两行）；默认第一个 */
export const DEVECO_FALLBACK_MODELS = ['deveco/GLM-5.3', 'deveco/DeepSeek-V4.1-Flash-1017']
export const DEVECO_DEFAULT_MODEL = DEVECO_FALLBACK_MODELS[0]

/** 思考强度档位（--variant）；'' = 不传、用模型默认 */
export const DEVECO_VARIANTS = ['', 'low', 'medium', 'high', 'max'] as const

/**
 * 解析 `deveco models` 输出：每行一个 provider/model。
 * 宽容处理：去 ANSI、去列表符号/空白；只收形如 xxx/yyy 且无空格的行；
 * 拉不到/形状不对返回回落清单（调用方据 fromFallback 如实标注）。
 */
export function parseDevecoModels(output: string): { models: string[]; fromFallback: boolean } {
  const models: string[] = []
  for (const raw of String(output ?? '').split('\n')) {
    // eslint-disable-next-line no-control-regex
    const line = raw.replace(/\u001b\[[0-9;?]*[A-Za-z]/g, '')
    // v0.1.629：宽容带后缀/前缀的形状（如「deveco/GLM-5.3  Free」），逐词抽 provider/model
    for (const m of line.matchAll(/(?:^|[\s│|•*-])([A-Za-z0-9._-]+\/[A-Za-z0-9._:-]+)(?=$|[\s│|,)\]])/g)) {
      if (!models.includes(m[1])) models.push(m[1])
    }
  }
  // 只认 deveco 内置通道：输出混有其他 provider 时不把别人的模型冒充免费模型
  const own = models.filter(m => m.startsWith('deveco/'))
  const picked = own.length ? own : models
  if (!picked.length) return { models: [...DEVECO_FALLBACK_MODELS], fromFallback: true }
  return { models: picked, fromFallback: false }
}

/** 选中模型归一化：不在清单里（旧存档/模型下线）回落默认，不静默派不存在的模型 */
export function resolveDevecoModel(selected: string | undefined, models: readonly string[]): string {
  if (selected && models.includes(selected)) return selected
  return models.includes(DEVECO_DEFAULT_MODEL) ? DEVECO_DEFAULT_MODEL : (models[0] ?? DEVECO_DEFAULT_MODEL)
}

export interface DevecoRunOpts {
  workdir?: string
  model?: string
  variant?: string
  sessionId?: string
  /** 附件本机绝对路径（逐个 -f） */
  files?: string[]
}

/**
 * 派活参数拼装（2026-12-13 真机核实 run --help）：
 * deveco run --format json --dir <目录> -m <模型> [--variant <档位>]
 *            [--session <id>] [-f <附件>...] --auto <任务文本>
 * --auto = 自动批准权限（工作台口径：权限默认最大、保险箱兜底）。
 */
export function buildDevecoRunArgs(taskText: string, opts: DevecoRunOpts = {}): string[] {
  const args = ['run', '--format', 'json']
  if (opts.workdir) args.push('--dir', opts.workdir)
  args.push('-m', opts.model || DEVECO_DEFAULT_MODEL)
  if (opts.variant) args.push('--variant', opts.variant)
  if (opts.sessionId) args.push('--session', opts.sessionId)
  for (const f of opts.files ?? []) {
    if (f) args.push('-f', f)
  }
  args.push('--auto', taskText)
  return args
}

/**
 * 解析 `deveco stats` 本地用量：只做清洗展示（去 ANSI/空行、限行数），
 * 不解读成剩余额度——stats 是本机已用统计，官方免费额度剩余无查询口子。
 * 输出为空/像报错返回 null，界面落灰字。
 */
export function parseDevecoStats(output: string): string | null {
  const lines = String(output ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/\u001b\[[0-9;?]*[A-Za-z]/g, '')
    .split('\n')
    .map(l => l.replace(/\s+$/, ''))
    .filter(l => l.trim().length > 0)
  if (!lines.length) return null
  const joined = lines.join('\n')
  if (/error|not logged in|unauthorized|command not found/i.test(joined) && !/token|session|message|cost/i.test(joined)) return null
  return lines.slice(0, 24).join('\n')
}

export type DevecoLoginState = 'loading' | 'logged-in' | 'not-logged-in' | 'unknown' | 'no-cli'

/**
 * 解析 `deveco auth list`（OpenCode 凭据清单）判登录态。
 * 只认明示信号：清单里出现 deveco/huawei 凭据=已登录；0 条/未登录明示=未登录；
 * 其余一律 unknown 并把原文带出，绝不无限「检测中」也不冒充已登录。
 */
export function parseDevecoAuthList(output: string): { state: Exclude<DevecoLoginState, 'loading' | 'no-cli'>; raw: string } {
  // eslint-disable-next-line no-control-regex
  const raw = String(output ?? '').replace(/\u001b\[[0-9;?]*[A-Za-z]/g, '').trim()
  const low = raw.toLowerCase()
  if (/deveco|huawei|华为/.test(low) && !/not logged|no credentials|0 credentials|未登录/.test(low)) {
    return { state: 'logged-in', raw }
  }
  if (/not logged|no credentials|0 credentials|未登录|no auth|empty/.test(low)) {
    return { state: 'not-logged-in', raw }
  }
  return { state: 'unknown', raw }
}

export function devecoLoginLabel(state: DevecoLoginState): string {
  switch (state) {
    case 'loading': return '检测中…'
    case 'logged-in': return '已登录'
    case 'not-logged-in': return '未登录'
    case 'no-cli': return '未检测到命令'
    default: return '登录状态未确认'
  }
}

/** 一次捕获的落定说明：超时/非零/空输出都明示，原文由调用方折叠展示 */
export function devecoCaptureNote(cmd: string, r: { lines: string[]; exitCode: number | null; timedOut?: boolean } | null, err?: string): string {
  if (err) return `${cmd} 启动失败：${err}`
  if (!r) return `${cmd} 未运行`
  if (r.timedOut) return `${cmd} 超时未返回（已停进程）`
  if (r.exitCode !== null && r.exitCode !== 0) return `${cmd} 退出码 ${r.exitCode}`
  if (!r.lines.some(l => l.trim())) return `${cmd} 无输出`
  return ''
}
