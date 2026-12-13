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
    const line = raw.replace(/\u001b\[[0-9;?]*[A-Za-z]/g, '').trim().replace(/^[-*•]\s*/, '')
    if (!/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(line)) continue
    if (!models.includes(line)) models.push(line)
  }
  if (!models.length) return { models: [...DEVECO_FALLBACK_MODELS], fromFallback: true }
  return { models, fromFallback: false }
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
