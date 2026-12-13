// GitHub 开源排行（v0.1.621）：精选目录（分类/平台人工标注）+ GitHub API 实时星数。
// 每日自动更新：缓存日期不是今天就重拉；手动刷新强制拉；失败用缓存并明示时间。
export type RankPlat = 'windows' | 'macos' | 'linux' | 'android' | 'ios' | 'docker'
export const RANK_PLATS: { id: RankPlat | 'all'; name: string }[] = [
  { id: 'all', name: '全平台' }, { id: 'windows', name: 'Windows' }, { id: 'macos', name: 'macOS' },
  { id: 'linux', name: 'Linux' }, { id: 'android', name: '安卓' }, { id: 'ios', name: 'iOS' }, { id: 'docker', name: 'Docker' },
]
export const RANK_CATS = ['AI', '视频', '音频', '图片', '开发工具', '系统工具', '网络', '办公', '游戏', '下载工具', '安全隐私', '浏览器', '笔记知识', '影音娱乐'] as const
export type RankCat = typeof RANK_CATS[number]

export interface RankSeed { repo: string; cat: RankCat; plats: RankPlat[]; desc: string; seedStars?: number }
export interface RankItem extends RankSeed {
  stars: number; forks: number; language: string; license: string; homepage: string; updatedAt: string
}

// plats 代码：w=Windows m=macOS l=Linux a=安卓 i=iOS d=Docker
const P = (s: string): RankPlat[] => s.split('').map(c => ({ w: 'windows', m: 'macos', l: 'linux', a: 'android', i: 'ios', d: 'docker' } as Record<string, RankPlat>)[c])
const S = (repo: string, cat: RankCat, plats: string, desc: string, seedStars = 0): RankSeed => ({ repo, cat, plats: P(plats), desc, seedStars })

export const RANK_CATALOG: RankSeed[] = [
  S('ollama/ollama', 'AI', 'wmld', '本地跑大模型，一条命令拉模型对话', 190040),
  S('open-webui/open-webui', 'AI', 'd', '自托管 AI 聊天界面，接 Ollama 与各类 API', 160938),
  S('AUTOMATIC1111/stable-diffusion-webui', 'AI', 'wml', 'Stable Diffusion 网页界面，生图生态最全', 165437),
  S('Comfy-Org/ComfyUI', 'AI', 'wml', '节点式 AI 生图/生视频工作流', 151110),
  S('langgenius/dify', 'AI', 'd', 'LLM 应用开发平台，工作流与知识库', 162954),
  S('ggml-org/llama.cpp', 'AI', 'wmlai', '本地大模型推理引擎，CPU 也能跑', 139058),
  S('mudler/LocalAI', 'AI', 'ld', '自托管 OpenAI 兼容本地推理服务', 50845),
  S('lobehub/lobehub', 'AI', 'd', '多模型 AI 聊天界面，可自托管', 86632),
  S('chatboxai/chatbox', 'AI', 'wmlai', '桌面与手机 AI 聊天客户端', 42737),
  S('FFmpeg/FFmpeg', '视频', 'wml', '音视频转码处理全能工具', 69346),
  S('HandBrake/HandBrake', '视频', 'wml', '视频转码压缩，预设齐全', 25360),
  S('obsproject/obs-studio', '视频', 'wml', '录屏与直播推流', 80871),
  S('mifi/lossless-cut', '视频', 'wml', '无损剪切合并视频，不重编码', 47013),
  S('streamlink/streamlink', '视频', 'wml', '把直播流喂给本地播放器', 12042),
  S('OpenShot/openshot-qt', '视频', 'wml', '跨平台视频剪辑', 6933),
  S('mltframework/shotcut', '视频', 'wml', '免费视频剪辑，格式支持广', 15933),
  S('audacity/audacity', '音频', 'wml', '录音与音频编辑', 19330),
  S('strawberrymusicplayer/strawberry', '音频', 'wml', '本地音乐库播放器', 4139),
  S('tenacityteam/tenacity', '音频', 'wml', 'Audacity 社区分支音频编辑', 838),
  S('metabrainz/picard', '音频', 'wml', '音乐文件标签整理', 5442),
  S('navidrome/navidrome', '音频', 'ld', '自托管音乐服务器，手机串流听', 25328),
  S('owncast/owncast', '音频', 'd', '自托管直播与播客平台', 11751),
  S('GNOME/gimp', '图片', 'wml', '免费图像编辑，PS 平替', 6661),
  S('KDE/krita', '图片', 'wml', '数字绘画与插画', 10947),
  S('darktable-org/darktable', '图片', 'wml', 'RAW 照片后期与图库管理', 13612),
  S('RawTherapee/RawTherapee', '图片', 'wml', 'RAW 照片处理', 4335),
  S('upscayl/upscayl', '图片', 'wml', 'AI 图片放大增强，本地运行', 54265),
  S('immich-app/immich', '图片', 'dai', '自托管照片备份与相册', 121309),
  S('microsoft/vscode', '开发工具', 'wml', '代码编辑器，插件生态最大', 195549),
  S('neovim/neovim', '开发工具', 'wml', '终端编辑器，Vim 现代版', 104324),
  S('hoppscotch/hoppscotch', '开发工具', 'wmld', 'API 调试工具，Postman 平替', 81104),
  S('usebruno/bruno', '开发工具', 'wml', '本地优先 API 客户端', 48861),
  S('jesseduffield/lazygit', '开发工具', 'wml', '终端 Git 图形界面', 84477),
  S('alacritty/alacritty', '开发工具', 'wml', 'GPU 加速终端', 66524),
  S('microsoft/PowerToys', '系统工具', 'w', 'Windows 官方效率工具集', 142179),
  S('localsend/localsend', '系统工具', 'wmlai', '局域网跨平台传文件', 103629),
  S('syncthing/syncthing', '系统工具', 'wmla', '设备间文件同步，无云服务器', 91645),
  S('ventoy/Ventoy', '系统工具', 'wl', '多系统启动 U 盘制作', 81850),
  S('balena-io/etcher', '系统工具', 'wml', '镜像烧录到 U 盘/SD 卡', 34878),
  S('bleachbit/bleachbit', '系统工具', 'wl', '系统清理与隐私擦除', 7764),
  S('MetaCubeX/mihomo', '网络', 'wmld', 'Clash 规则代理核心', 36594),
  S('SagerNet/sing-box', '网络', 'wmlaid', '通用代理平台核心', 40860),
  S('AdguardTeam/AdGuardHome', '网络', 'ld', '全网广告拦截 DNS', 39273),
  S('pi-hole/pi-hole', '网络', 'ld', '局域网广告拦截', 62708),
  S('tailscale/tailscale', '网络', 'wmlai', '组网 VPN，设备互联', 40744),
  S('caddyserver/caddy', '网络', 'wmld', '自动 HTTPS 的 Web 服务器', 80144),
  S('ONLYOFFICE/DesktopEditors', '办公', 'wml', '文档表格演示办公套件', 5921),
  S('LibreOffice/core', '办公', 'wml', '老牌免费办公套件', 4779),
  S('Stirling-Tools/Stirling-PDF', '办公', 'd', '自托管 PDF 工具箱', 98725),
  S('paperless-ngx/paperless-ngx', '办公', 'd', '文档扫描归档与全文搜索', 49241),
  S('cryptpad/cryptpad', '办公', 'd', '端到端加密协作办公', 8135),
  S('excalidraw/excalidraw', '办公', 'd', '手绘风白板画图', 137338),
  S('godotengine/godot', '游戏', 'wmlai', '2D/3D 游戏引擎', 122040),
  S('PCSX2/pcsx2', '游戏', 'wml', 'PS2 模拟器', 16262),
  S('dolphin-emu/dolphin', '游戏', 'wmla', 'GameCube/Wii 模拟器', 15966),
  S('Heroic-Games-Launcher/HeroicGamesLauncher', '游戏', 'wml', 'Epic/GOG 游戏启动器', 12891),
  S('lutris/lutris', '游戏', 'l', 'Linux 游戏管理平台', 10460),
  S('OpenRA/OpenRA', '游戏', 'wml', '红色警戒等经典 RTS 重制', 17968),
  S('luanti-org/luanti', '游戏', 'wmla', '方块沙盒游戏引擎', 13969),
  S('yt-dlp/yt-dlp', '下载工具', 'wml', '视频站点下载，支持千站', 215087),
  S('aria2/aria2', '下载工具', 'wml', '多协议高速下载器', 43803),
  S('qbittorrent/qBittorrent', '下载工具', 'wml', 'BT 磁力下载', 42418),
  S('transmission/transmission', '下载工具', 'wml', '轻量 BT 下载', 15552),
  S('mikf/gallery-dl', '下载工具', 'wml', '图集批量下载', 20869),
  S('imputnet/cobalt', '下载工具', 'd', '媒体链接下载服务，可自托管', 47929),
  S('agalwood/Motrix', '下载工具', 'wml', '图形界面下载管理器', 59563),
  S('JunkFood02/Seal', '下载工具', 'a', '安卓视频下载，yt-dlp 内核', 31568),
  S('bitwarden/clients', '安全隐私', 'wmlai', '密码管理器全平台客户端', 14437),
  S('keepassxreboot/keepassxc', '安全隐私', 'wml', '本地密码库管理', 30558),
  S('dani-garcia/vaultwarden', '安全隐私', 'd', '自托管 Bitwarden 兼容服务', 72511),
  S('signalapp/Signal-Android', '安全隐私', 'a', '加密通讯 Signal 安卓版', 29785),
  S('simplex-chat/simplex-chat', '安全隐私', 'wmlai', '无账号标识的加密通讯', 19892),
  S('FiloSottile/age', '安全隐私', 'wml', '现代文件加密工具', 24936),
  S('ente/ente', '安全隐私', 'wmlaid', '端到端加密照片与验证器', 31038),
  S('mozilla/gecko-dev', '浏览器', 'wmla', 'Firefox 浏览器引擎源码', 3680),
  S('brave/brave-browser', '浏览器', 'wmlai', '隐私优先浏览器，内置拦截', 24457),
  S('zen-browser/desktop', '浏览器', 'wml', 'Arc 风的 Firefox 系浏览器', 46307),
  S('ungoogled-software/ungoogled-chromium', '浏览器', 'wml', '去 Google 服务的 Chromium', 28493),
  S('gorhill/uBlock', '浏览器', 'wmla', '广告拦截扩展 uBlock Origin', 70191),
  S('Floorp-Projects/Floorp', '浏览器', 'wml', '可定制 Firefox 系浏览器', 8534),
  S('laurent22/joplin', '笔记知识', 'wmlai', 'Markdown 笔记，可自托管同步', 57595),
  S('logseq/logseq', '笔记知识', 'wmlai', '双链大纲笔记与知识图谱', 45873),
  S('toeverything/AFFiNE', '笔记知识', 'wmlaid', '文档+白板+数据库一体', 82867),
  S('AppFlowy-IO/AppFlowy', '笔记知识', 'wmlai', 'Notion 开源平替', 80347),
  S('siyuan-note/siyuan', '笔记知识', 'wmlaid', '块级双链笔记，本地优先', 47678),
  S('TriliumNext/Trilium', '笔记知识', 'wmld', '层级笔记与知识库', 39442),
  S('outline/outline', '笔记知识', 'd', '团队知识库维基', 41552),
  S('jellyfin/jellyfin', '影音娱乐', 'dwmlai', '自托管影音媒体服务器', 60453),
  S('iina/iina', '影音娱乐', 'm', 'macOS 现代视频播放器', 47523),
  S('videolan/vlc', '影音娱乐', 'wmlai', '全格式媒体播放器', 20802),
  S('TeamNewPipe/NewPipe', '影音娱乐', 'a', '安卓轻量视频客户端', 41387),
  S('xbmc/xbmc', '影音娱乐', 'wmlai', 'Kodi 家庭影院中心', 21612),
  S('mpv-player/mpv', '影音娱乐', 'wml', '极简高画质播放器', 38571),
  S('UniversalMediaServer/UniversalMediaServer', '影音娱乐', 'wmld', 'DLNA 媒体投屏服务器', 2684),
]

export function filterRank(items: RankItem[], plat: RankPlat | 'all', cat: string, query: string): RankItem[] {
  const q = query.trim().toLowerCase()
  return items
    .filter(it => (plat === 'all' || it.plats.includes(plat)) && (cat === '全部' || it.cat === cat)
      && (!q || it.repo.toLowerCase().includes(q) || it.desc.includes(q)))
    .sort((a, b) => b.stars - a.stars)
}

export const RANK_PAGE_SIZE = 9
export function rankPage<T>(items: T[], page: number): { pageItems: T[]; pages: number; page: number } {
  const pages = Math.max(1, Math.ceil(items.length / RANK_PAGE_SIZE))
  const p = Math.min(Math.max(1, page), pages)
  return { pageItems: items.slice((p - 1) * RANK_PAGE_SIZE, p * RANK_PAGE_SIZE), pages, page: p }
}

interface GhRepo { full_name: string; stargazers_count: number; forks_count: number; language: string | null; license: { spdx_id?: string } | null; homepage: string | null; pushed_at: string; description: string | null }
export function mergeGh(seed: RankSeed, gh?: GhRepo): RankItem {
  return {
    ...seed,
    stars: gh?.stargazers_count ?? seed.seedStars ?? 0, forks: gh?.forks_count ?? 0,
    language: gh?.language ?? '', license: gh?.license?.spdx_id ?? '',
    homepage: gh?.homepage ?? '', updatedAt: gh?.pushed_at ?? '',
  }
}

const CACHE_KEY = 'acm.githubRank.v1'
export interface RankCache { at: number; items: RankItem[] }
export function loadRankCache(): RankCache | null {
  try { const raw = localStorage.getItem(CACHE_KEY); return raw ? JSON.parse(raw) as RankCache : null } catch { return null }
}
export function isCacheToday(at: number, now = Date.now()): boolean {
  const a = new Date(at), b = new Date(now)
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

/** 按 q 长度分批（OR 只对文本词生效、对 repo: 限定符无效（621 真机 422 根因），改引号文本词拼 OR 并按 full_name 精确过滤；布尔上限 5 个，每批最多 6 个——621 真机坐实） */
export function repoSearchBatches(repos: string[], maxQ = 200): string[][] {
  const batches: string[][] = []; let cur: string[] = []; let len = 0
  for (const r of repos) {
    const add = r.length + 2 + (cur.length ? 4 : 0)
    if (cur.length && (cur.length >= 6 || len + add > maxQ)) { batches.push(cur); cur = []; len = 0 }
    cur.push(r); len += r.length + 2 + (cur.length > 1 ? 4 : 0)
  }
  if (cur.length) batches.push(cur)
  return batches
}

export interface RepoMeta { stars: number; forks: number; language: string; license: string; homepage: string; updatedAt: string }
/** 小批量实时拉星数（开源排行与 Skill 库共用，防 422） */
export async function fetchRepoMeta(repos: string[]): Promise<Map<string, RepoMeta>> {
  const found = new Map<string, RepoMeta>()
  for (const batch of repoSearchBatches(repos)) {
    const q = batch.map(r => `"${r}"`).join(' OR ')
    const res = await fetch(`https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&per_page=100`, {
      headers: { Accept: 'application/vnd.github+json' },
    })
    if (!res.ok) throw new Error(`GitHub API ${res.status}${res.status === 403 ? '（未登录限额，稍后再试）' : ''}`)
    const data = await res.json() as { items?: GhRepo[] }
    for (const it of data.items ?? []) found.set(it.full_name.toLowerCase(), {
      stars: it.stargazers_count, forks: it.forks_count, language: it.language ?? '',
      license: it.license?.spdx_id ?? '', homepage: it.homepage ?? '', updatedAt: it.pushed_at ?? '',
    })
  }
  return found
}

/** 实时拉取全目录星数；失败由调用方用缓存/种子兜底，永不空表 */
export async function fetchRankItems(): Promise<RankItem[]> {
  const found = await fetchRepoMeta(RANK_CATALOG.map(s => s.repo))
  const items = RANK_CATALOG.map(s => {
    const m = found.get(s.repo.toLowerCase())
    return { ...s, stars: m?.stars ?? s.seedStars ?? 0, forks: m?.forks ?? 0, language: m?.language ?? '', license: m?.license ?? '', homepage: m?.homepage ?? '', updatedAt: m?.updatedAt ?? '' }
  })
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), items })) } catch { /* 缓存失败不挡展示 */ }
  return items
}

/** 种子兜底：无缓存且拉取失败时用内置星数出表 */
export function seedRankItems(): RankItem[] {
  return RANK_CATALOG.map(s => mergeGh(s))
}

export interface ReleaseAsset { name: string; url: string; size: number }
export interface LatestRelease { tag: string; publishedAt: string; htmlUrl: string; assets: ReleaseAsset[] }
export async function fetchLatestRelease(repo: string): Promise<LatestRelease | null> {
  const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`GitHub API ${res.status}`)
  const d = await res.json() as { tag_name: string; published_at: string; html_url: string; assets?: { name: string; browser_download_url: string; size: number }[] }
  return {
    tag: d.tag_name, publishedAt: d.published_at, htmlUrl: d.html_url,
    assets: (d.assets ?? []).map(a => ({ name: a.name, url: a.browser_download_url, size: a.size })),
  }
}

/** 安装包按平台归类（文件名启发式，归不出的不硬塞） */
export function assetPlat(name: string): RankPlat | null {
  const n = name.toLowerCase()
  if (/\.(apk)$/.test(n) || n.includes('android')) return 'android'
  if (/\.(ipa)$/.test(n) || n.includes('ios')) return 'ios'
  if (/\.(exe|msi)$/.test(n) || n.includes('windows') || n.includes('win64') || n.includes('win32')) return 'windows'
  if (/\.(dmg|pkg)$/.test(n) || n.includes('macos') || n.includes('darwin') || n.includes('osx')) return 'macos'
  if (/\.(appimage|deb|rpm|flatpak)$/.test(n) || n.includes('linux')) return 'linux'
  return null
}

/** 分平台安装方法：有官方包走下载直链，没有就明示源码/商店路径，命令可复制 */
export function installSteps(item: RankItem, plat: RankPlat): { supported: boolean; steps: string[]; command?: string } {
  const supported = item.plats.includes(plat)
  const clone = `git clone https://github.com/${item.repo}.git`
  if (!supported) return { supported, steps: ['该项目暂无此平台官方版，不提供假下载；可看仓库 README 是否有社区移植。'] }
  switch (plat) {
    case 'docker': return { supported, steps: ['用 Docker 部署，镜像与 compose 配置以仓库 README 为准。'], command: `docker pull ghcr.io/${item.repo.toLowerCase()}:latest` }
    case 'android': return { supported, steps: ['优先在地址页下载 APK 直链安装；或到应用商店搜项目名。', '安装时允许「未知来源」后打开即可。'] }
    case 'ios': return { supported, steps: ['iOS 版通常走 App Store / TestFlight，地址页有包才可直装。', '在 App Store 搜项目名认准开发者。'] }
    case 'macos': return { supported, steps: ['地址页下载 dmg/pkg 安装包，拖进应用程序。', '首次打开被拦：右键图标选「打开」。'], command: clone }
    case 'windows': return { supported, steps: ['地址页下载 exe/msi 安装包，双击安装。', '便携版 zip 解压后直接运行。'], command: clone }
    case 'linux': return { supported, steps: ['地址页下载 AppImage/deb/rpm，或用发行版包管理器。', 'AppImage 需先加可执行权限。'], command: clone }
  }
}
