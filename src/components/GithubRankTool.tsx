// 开源排行（v0.1.621，预览 github-kai-yuan-pai-xing-yu-lan 定版）：
// 平台七标签 + 分类两行平均（8+7）+ Star 降序 + 分页九宫格；
// 点卡详情横向简介/地址双页签，地址头部链接+下载直链，中部六平台各页安装。
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Star, GitFork, RefreshCw, Copy, Download, ExternalLink, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import { SearchToggle } from './SearchToggle'
import {
  RANK_PLATS, RANK_CATS, filterRank, rankPage, fetchRankItems, loadRankCache, isCacheToday,
  assetArch, assetPlatLabel, assetPurpose, groupAssets, installSteps, seedRankItems, SEED_DATE,
  type RankItem, type RankPlat,
} from '../core/githubRank'
import { openExternal } from '../core/openExternal'
import { ReadmeView } from './ReadmeView'
import { fetchReadme, extractInstallCommands } from '../core/readme'

const PLAT_NAME: Record<RankPlat, string> = { windows: 'Windows', macos: 'macOS', linux: 'Linux', android: '安卓', ios: 'iOS', docker: 'Docker' }
const fmt = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n)
const fmtSize = (n: number) => n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`

export function GithubRankTool({ notify, onBack }: { notify: (m: string) => void; onBack: () => void }) {
  const [items, setItems] = useState<RankItem[]>(() => loadRankCache()?.items ?? seedRankItems())
  const [updatedAt, setUpdatedAt] = useState<number | null>(() => loadRankCache()?.dataAt ?? null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [plat, setPlat] = useState<RankPlat | 'all'>('all')
  const [cat, setCat] = useState('全部')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [detail, setDetail] = useState<RankItem | null>(null)

  const refresh = async (force: boolean) => {
    const cache = loadRankCache()
    if (!force && cache && isCacheToday(cache.at)) return
    setBusy(true); setNote('')
    try {
      const fresh = await fetchRankItems(force)
      setItems(fresh.items); setUpdatedAt(fresh.dataAt)
    } catch {
      // 拉不到不红字吓人：继续显示已有数据，只标注数据日期
      setNote(cache ? `暂时拉不到最新数据，显示 ${new Date(cache.dataAt).toLocaleDateString('zh-CN')} 的数据` : `暂时拉不到最新数据，显示 ${SEED_DATE} 的内置数据`)
    } finally { setBusy(false) }
  }
  useEffect(() => { void refresh(false) }, []) // 每日自动更新

  const filtered = useMemo(() => filterRank(items, plat, cat, query), [items, plat, cat, query])
  const { pageItems, pages, page: cur } = rankPage(filtered, page)
  const pick = (fn: () => void) => { fn(); setPage(1) }

  if (detail) return <RankDetail item={detail} notify={notify} onBack={() => setDetail(null)} />

  return (
    <div className="gr-page">
      <div className="gr-head">
        <button className="gr-icon-btn gr-refresh-btn" disabled={busy} title="刷新星数" aria-label="刷新星数" onClick={() => void refresh(true)}>
          {busy ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />}
        </button>
        <button className="btn sm ghost" onClick={onBack}><ArrowLeft size={14} /> 返回</button>
        <h3>开源排行</h3>
        <span className="gr-updated">
          {busy ? '更新中…' : updatedAt ? `数据更新于 ${new Date(updatedAt).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })}` : `内置数据 ${SEED_DATE}`}
        </span>
        <span className="gr-head-spacer" />
        <SearchToggle value={query} placeholder="搜项目…" label="搜项目" onChange={v => pick(() => setQuery(v))} />
      </div>
      {note && <div className="gr-note">{note}</div>}
      <div className="gr-plats chip-grid-plats" role="tablist" aria-label="平台">
        {RANK_PLATS.map(p => (
          <button key={p.id} role="tab" aria-selected={plat === p.id} className={`gr-tab ${plat === p.id ? 'on' : ''}`}
            onClick={() => pick(() => setPlat(p.id))}>{p.name}</button>
        ))}
      </div>
      <div className="gr-cats" role="tablist" aria-label="分类">
        {['全部', ...RANK_CATS].map(c => (
          <button key={c} role="tab" aria-selected={cat === c} className={`gr-cat ${cat === c ? 'on' : ''}`}
            onClick={() => pick(() => setCat(c))}>{c}</button>
        ))}
      </div>
      {pageItems.length === 0 ? (
        <div className="gr-empty">{busy ? '正在更新排行…' : '没有匹配的项目，换个平台或分类看看。'}</div>
      ) : (
        <div className="gr-grid">
          {pageItems.map((it, i) => {
            const rank = (cur - 1) * 9 + i + 1
            return (
              <button key={it.repo} className="gr-card" onClick={() => setDetail(it)}>
                <span className="gr-card-top">
                  <span className={`gr-rank ${rank <= 3 ? 'top' : ''}`}>{rank}</span>
                  <b className="gr-repo">{it.repo.split('/')[1]}</b>
                  <span className="gr-catbadge">{it.cat}</span>
                </span>
                <span className="gr-owner">{it.repo}</span>
                <span className="gr-desc">{it.desc}</span>
                <span className="gr-meta">
                  <span><Star size={13} /> {fmt(it.stars)}</span>
                  <span><GitFork size={13} /> {fmt(it.forks)}</span>
                  {it.language && <span>{it.language}</span>}
                </span>
                <span className="gr-plats-mini">{it.plats.map(p => <em key={p}>{PLAT_NAME[p]}</em>)}</span>
              </button>
            )
          })}
        </div>
      )}
      <div className="gr-pager">
        <button className="btn sm ghost" disabled={cur <= 1} onClick={() => setPage(cur - 1)}><ChevronLeft size={14} /> 上一页</button>
        <span>第 {cur} / {pages} 页 · 共 {filtered.length} 个 · 每页 9 个</span>
        <button className="btn sm ghost" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>下一页 <ChevronRight size={14} /></button>
      </div>
    </div>
  )
}

function RankDetail({ item, notify, onBack }: { item: RankItem; notify: (m: string) => void; onBack: () => void }) {
  const [tab, setTab] = useState<'intro' | 'addr'>('intro')
  const [instPlat, setInstPlat] = useState<RankPlat>(item.plats[0] ?? 'macos')
  const rel = item.release // stars.json 每日带回，不直连 GitHub API

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); notify('已复制') } catch { notify('复制失败，请长按手动复制') }
  }
  const inst = installSteps(item, instPlat)
  const repoUrl = `https://github.com/${item.repo}`
  const groups = groupAssets(rel?.assets ?? [])
  // 作者 README 该平台真安装命令（624：删通用 git clone，只留作者命令）
  const [instCmds, setInstCmds] = useState<Partial<Record<RankPlat, string[]>>>({})
  const [instErr, setInstErr] = useState('')
  useEffect(() => {
    if (tab !== 'addr' || instCmds[instPlat] !== undefined) return
    let dead = false
    void (async () => {
      for (const lang of ['en', 'zh'] as const) {
        try {
          const r = await fetchReadme(item.repo, lang, item.defaultBranch)
          const cmds = extractInstallCommands(r.text, instPlat)
          if (!dead && cmds.length) { setInstCmds(s => ({ ...s, [instPlat]: cmds })); return }
        } catch { /* 换另一种语言再找 */ }
      }
      if (!dead) setInstCmds(s => ({ ...s, [instPlat]: [] }))
    })().catch(e => { if (!dead) setInstErr(e instanceof Error ? e.message : String(e)) })
    return () => { dead = true }
  }, [tab, instPlat, item.repo, item.defaultBranch, instCmds])

  return (
    <div className="gr-page">
      <div className="gr-head">
        <button className="btn sm ghost" onClick={onBack}><ArrowLeft size={14} /> 返回排行</button>
        <h3>{item.repo}</h3>
        <span className="gr-catbadge">{item.cat}</span>
      </div>
      <div className="gr-detail-tabs" role="tablist" aria-label="详情">
        <button role="tab" aria-selected={tab === 'intro'} className={`gr-tab ${tab === 'intro' ? 'on' : ''}`} onClick={() => setTab('intro')}>简介</button>
        <button role="tab" aria-selected={tab === 'addr'} className={`gr-tab ${tab === 'addr' ? 'on' : ''}`} onClick={() => setTab('addr')}>地址</button>
      </div>

      {tab === 'intro' ? (
        <div className="gr-intro">
          <div className="gr-facts">
            <span><Star size={14} /> Star {item.stars.toLocaleString()}</span>
            <span><GitFork size={14} /> Fork {item.forks.toLocaleString()}</span>
            {item.language && <span>语言 {item.language}</span>}
            {item.license && <span>许可证 {item.license}</span>}
            <span>平台 {item.plats.map(p => PLAT_NAME[p]).join(' / ')}</span>
            {rel && <span>最新版 {rel.tag}（{rel.publishedAt.slice(0, 10)}）</span>}
            {item.updatedAt && <span>最近更新 {item.updatedAt.slice(0, 10)}</span>}
          </div>
          <ReadmeView repo={item.repo} defaultBranch={item.defaultBranch} fallbackDesc={item.desc} />
        </div>
      ) : (
        <div className="gr-addr">
          <div className="gr-links">
            <button className="gr-link" onClick={() => void openExternal(repoUrl)}><ExternalLink size={14} /> {repoUrl}</button>
            <button className="gr-link" onClick={() => void openExternal(`${repoUrl}/releases`)}><ExternalLink size={14} /> {repoUrl}/releases</button>
            {item.homepage && <button className="gr-link" onClick={() => void openExternal(item.homepage)}><ExternalLink size={14} /> {item.homepage}</button>}
          </div>
          <div className="gr-downloads">
            <b>最新版{rel ? ` ${rel.tag}（${rel.publishedAt.slice(0, 10)}）` : ''}</b>
            {rel === undefined && <span className="gr-note">下载信息随每日数据更新，点上方 releases 链接直达。</span>}
            {rel === null && <span className="gr-note">该项目未发 Release，按下方平台页作者安装命令安装。</span>}
            {rel && rel.assets.length === 0 && <span className="gr-note">最新版无安装包附件，点 releases 链接查看。</span>}
          </div>
          <div className="gr-inst-plats" role="tablist" aria-label="安装平台">
            {(Object.keys(PLAT_NAME) as RankPlat[]).map(p => (
              <button key={p} role="tab" aria-selected={instPlat === p}
                className={`gr-tab ${instPlat === p ? 'on' : ''} ${item.plats.includes(p) ? '' : 'dim'}`}
                onClick={() => setInstPlat(p)}>{PLAT_NAME[p]}{groups.byPlat[p].length ? ` (${groups.byPlat[p].length})` : ''}</button>
            ))}
          </div>
          <div className="gr-inst">
            <b>{PLAT_NAME[instPlat]} 下载与安装{inst.supported ? '' : '（暂无官方版）'}</b>
            {instPlat !== 'docker' && (
              groups.byPlat[instPlat].length ? (
                <div className="gr-assets">{groups.byPlat[instPlat].map(a => (
                  <button key={a.name} className="gr-asset" onClick={() => void openExternal(a.url)}>
                    <Download size={14} /> {a.name}
                    <em>{[assetPurpose(a.name), assetPlatLabel(a.name), assetArch(a.name), fmtSize(a.size)].filter(Boolean).join(' · ')}</em>
                  </button>
                ))}</div>
              ) : <span className="gr-note">最新版没有 {PLAT_NAME[instPlat]} 安装包{rel ? '' : '（或未发 Release）'}，按下方方法安装。</span>
            )}
            {inst.steps.map(s => <p key={s}>{s}</p>)}
            {inst.supported && instPlat !== 'android' && instPlat !== 'ios' && (
              instErr
                ? <span className="gr-note">README 拉取失败（{instErr}），安装命令见仓库 README。</span>
                : instCmds[instPlat] === undefined
                  ? <span className="gr-note">正在从作者 README 提取 {PLAT_NAME[instPlat]} 安装命令…</span>
                  : instCmds[instPlat]!.length === 0
                    ? <span className="gr-note">作者 README 未提供 {PLAT_NAME[instPlat]} 安装命令{instPlat === 'docker' ? '（无 docker run / compose），不编造镜像' : '，下载上方安装包即可'}。</span>
                    : instCmds[instPlat]!.map(c => (
                      <div key={c} className="gr-cmd"><code>{c}</code>
                        <button className="btn sm ghost" onClick={() => void copy(c)}><Copy size={13} /> 复制</button>
                      </div>
                    ))
            )}
          </div>
          {groups.misc.length > 0 && (
            <details className="gr-misc">
              <summary>校验 / 其他文件（{groups.misc.length}）</summary>
              <div className="gr-assets">{groups.misc.map(a => (
                <button key={a.name} className="gr-asset" onClick={() => void openExternal(a.url)}>
                  <Download size={14} /> {a.name} <em>{[assetPurpose(a.name), assetPlatLabel(a.name), assetArch(a.name), fmtSize(a.size)].filter(Boolean).join(' · ')}</em>
                </button>
              ))}</div>
            </details>
          )}
        </div>
      )}
    </div>
  )
}
