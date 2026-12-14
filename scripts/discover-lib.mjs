// 开源排行 / Skill 库自动发现纯逻辑（v0.1.642）：
// 每日 workflow 用 GitHub Search API 按分类 topic 搜高星仓库，与人工精选合并去重。
// 本文件只放纯函数（查询构造、门槛过滤、分类/平台/功能映射、合并封顶），
// 网络拉取在 update-stars.mjs；单测 scripts/discover-lib.test.mjs。

/** 排行 14 分类 -> Search topic（每类一个查询，克制 Search API 限额 30 次/分） */
export const RANK_CAT_TOPICS = {
  AI: 'llm',
  视频: 'video-editor',
  音频: 'audio',
  图片: 'image-editor',
  开发工具: 'developer-tools',
  系统工具: 'utilities',
  网络: 'vpn',
  办公: 'productivity',
  游戏: 'game-engine',
  下载工具: 'downloader',
  安全隐私: 'privacy',
  浏览器: 'browser',
  笔记知识: 'note-taking',
  影音娱乐: 'media-player',
}
/** 薄分类补一个 topic 查询（单 topic 高星候选太少） */
export const RANK_CAT_EXTRA_TOPICS = {
  视频: 'ai-video',
  图片: 'photo-editor',
  系统工具: 'system-tools',
  影音娱乐: 'video-player',
}
export const RANK_MIN_STARS = 5000
export const RANK_PER_CAT_CAP = 25
export const RANK_TOTAL_CAP = 300

/** Skill 发现查询：topic 为主，星数门槛低于排行（Skill 仓普遍星数小） */
export const SKILL_QUERIES = ['topic:agent-skills', 'topic:claude-skills', 'topic:claude-code-skills']
export const SKILL_MIN_STARS = 2000
export const SKILL_TOTAL_CAP = 150
/** SKILL.md 验证最多查多少个候选（按星降序，克制 core API 用量） */
export const SKILL_VERIFY_CAP = 80

/** 一年前的日期（pushed 门槛：近一年有推送才算活项目） */
export function pushedSince(now = new Date()) {
  const d = new Date(now)
  d.setFullYear(d.getFullYear() - 1)
  return d.toISOString().slice(0, 10)
}

export function rankSearchQuery(cat, now = new Date()) {
  const topic = RANK_CAT_TOPICS[cat]
  if (!topic) throw new Error(`未知分类 ${cat}`)
  return `topic:${topic} stars:>=${RANK_MIN_STARS} pushed:>${pushedSince(now)} archived:false fork:false`
}

export function skillSearchQuery(base, now = new Date()) {
  return `${base} stars:>=${SKILL_MIN_STARS} pushed:>${pushedSince(now)} archived:false fork:false`
}

const AWESOME_RE = /(^|\/)awesome[-_]/i
/** 候选门槛过滤：星数/活跃/非 archived/非 fork/有许可证/不是 awesome 清单类仓库 */
export function passGate(repo, minStars, now = new Date()) {
  if (!repo || typeof repo.full_name !== 'string' || !repo.full_name.includes('/')) return false
  if ((repo.stargazers_count ?? 0) < minStars) return false
  if (repo.archived || repo.fork || repo.disabled) return false
  if (!repo.license?.spdx_id || repo.license.spdx_id === 'NOASSERTION') return false
  const pushed = Date.parse(repo.pushed_at ?? '')
  if (!pushed || pushed < Date.parse(pushedSince(now))) return false
  const topics = repo.topics ?? []
  if (AWESOME_RE.test(repo.full_name) || topics.includes('awesome') || topics.includes('awesome-list')) return false
  return true
}

const TOPIC_PLATS = [
  ['windows', ['windows', 'win32', 'win64']],
  ['macos', ['macos', 'mac-os', 'osx', 'darwin']],
  ['linux', ['linux']],
  ['android', ['android']],
  ['ios', ['ios', 'iphone', 'ipad']],
  ['docker', ['docker', 'self-hosted', 'selfhosted']],
]
/** 平台启发式：topics + Release 资产名；判断不了返回 []（未知，不编造） */
export function platsFromTopicsAssets(topics = [], assetNames = []) {
  const plats = new Set()
  const t = new Set(topics.map(x => String(x).toLowerCase()))
  for (const [plat, keys] of TOPIC_PLATS) if (keys.some(k => t.has(k))) plats.add(plat)
  for (const name of assetNames) {
    const n = String(name).toLowerCase()
    if (/\.(apk|aab)$/.test(n) || n.includes('android')) plats.add('android')
    else if (/\.ipa$/.test(n) || /(^|[-_.])ios([-_.]|$)/.test(n)) plats.add('ios')
    else if (/\.(dmg|pkg)$/.test(n) || n.includes('macos') || n.includes('darwin') || n.includes('osx')) plats.add('macos')
    else if (/\.(exe|msi)$/.test(n) || n.includes('windows') || /(^|[-_.])win(32|64)?([-_.]|$)/.test(n)) plats.add('windows')
    else if (/\.(appimage|deb|rpm|flatpak|snap)$/.test(n) || n.includes('linux')) plats.add('linux')
  }
  return ['windows', 'macos', 'linux', 'android', 'ios', 'docker'].filter(p => plats.has(p))
}

/** Skill 功能映射：topic/描述/仓库名关键词 -> 现有 14 功能类；归不了进开发编程（通用类） */
const FUNC_RULES = [
  ['视频制作', /(video|motion|film|drama|animation)/],
  ['图片设计', /(design|image|ui-|ux|figma|illustrat|photo)/],
  ['安全审计', /(security|audit|vulnerab|pentest)/],
  ['代码审查', /(code-review|review|lint|quality)/],
  ['数据分析', /(data|analytics|scientific|research-data)/],
  ['营销运营', /(marketing|seo|growth|social-media|linkedin)/],
  ['翻译语言', /(translat|humaniz|writing-style|language)/],
  ['联网搜索', /(search|research|web-read|browse)/],
  ['下载抓取', /(download|scrap|crawl|extract)/],
  ['自动化', /(automat|browser|workflow|rpa)/],
  ['文档写作', /(writing|document|docs|markdown|blog|wechat)/],
  ['办公效率', /(productivity|office|pm-|project|career|obsidian|workspace)/],
  ['学习研究', /(learn|study|book|knowledge|awesome)/],
]
export function skillFuncFromText(text) {
  const s = String(text ?? '').toLowerCase()
  for (const [func, re] of FUNC_RULES) if (re.test(s)) return func
  return '开发编程'
}

/** 描述截断（卡片用；无描述用仓库名，不编造） */
export function shortDesc(repo, max = 90) {
  const d = String(repo.description ?? '').replace(/\s+/g, ' ').trim()
  if (!d) return repo.full_name.split('/')[1] ?? repo.full_name
  return d.length > max ? `${d.slice(0, max - 1)}…` : d
}

/**
 * 合并去重封顶：人工精选优先（同 repo 自动版丢弃，不覆盖人工标注），
 * 自动项按星降序补入至总上限。manual/discovered 均为 {repo, stars?}。
 */
export function mergeCap(manual, discovered, totalCap) {
  const seen = new Set(manual.map(m => m.repo.toLowerCase()))
  const extra = []
  const sorted = [...discovered].sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0))
  for (const d of sorted) {
    const key = d.repo.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    extra.push(d)
  }
  return [...manual, ...extra].slice(0, totalCap)
}

/** 每类封顶：同 repo 跨类只进星数最高的那次（先到类优先按查询顺序由调用方保证） */
export function capPerCat(items, perCatCap) {
  const counts = new Map()
  const seen = new Set()
  const out = []
  for (const it of [...items].sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0))) {
    const key = it.repo.toLowerCase()
    if (seen.has(key)) continue
    const n = counts.get(it.cat) ?? 0
    if (n >= perCatCap) continue
    seen.add(key)
    counts.set(it.cat, n + 1)
    out.push(it)
  }
  return out
}

/**
 * 排行合并封顶（防低星分类被总上限挤没）：先每类保底取 top floor，
 * 再按星降序补满总上限；人工优先不被覆盖。
 */
export function mergeRankCap(manual, discovered, totalCap, perCatFloor = 10) {
  const manualKeys = new Set(manual.map(m => m.repo.toLowerCase()))
  const pool = discovered.filter(d => !manualKeys.has(d.repo.toLowerCase()))
  const sorted = [...pool].sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0))
  const picked = new Map()
  const byCat = new Map()
  for (const d of sorted) {
    const arr = byCat.get(d.cat) ?? []
    arr.push(d); byCat.set(d.cat, arr)
  }
  for (const arr of byCat.values()) {
    for (const d of arr.slice(0, perCatFloor)) picked.set(d.repo.toLowerCase(), d)
  }
  for (const d of sorted) {
    if (manual.length + picked.size >= totalCap) break
    picked.set(d.repo.toLowerCase(), d)
  }
  const extra = [...picked.values()].sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0))
  return [...manual, ...extra].slice(0, totalCap)
}
