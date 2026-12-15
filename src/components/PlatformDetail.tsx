import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, RefreshCw, Settings, X } from 'lucide-react'

/**
 * 平台详情统一模板（652，预览 zhang-hao-qian-dao-ping-tai-xiang-qing-yu-lan 定版）：
 * 顶部汇总一行 + 账号卡网格（children）+ 自动化开关紧凑胶囊 + 今日收益折叠，
 * 调度/分配收进右上角齿轮面板（手机底部抽屉由 CSS 媒体查询处理不了内联样式，
 * 用 maxWidth+居中弹窗，手机上贴底靠 alignItems 在小屏自然占满宽度）。
 */

export function SummaryRow({ title, chips, pending, onBack, onRefresh, onAdd, addLabel, claimLabel, onClaimAll, gear }: {
  title: string
  chips: string[]
  pending?: number
  onBack?: () => void
  onRefresh?: () => void
  onAdd?: () => void
  addLabel?: string
  claimLabel?: string
  onClaimAll?: () => void
  gear?: ReactNode
}) {
  return (
    <div>
      {onBack && <button className="btn sm ghost" onClick={onBack} style={{ marginBottom: 8 }}>← 全部平台</button>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <span style={{ fontSize: 22, fontWeight: 800 }}>{title}</span>
        {chips.map(c => (
          <span key={c} style={{ fontSize: 12, padding: '3px 10px', borderRadius: 999, border: '1px solid var(--border)', background: 'var(--panel)' }}>{c}</span>
        ))}
        {pending !== undefined && (
          <span style={{ fontSize: 12, padding: '3px 10px', borderRadius: 999, fontWeight: 700, background: pending > 0 ? 'rgba(124,58,237,.14)' : 'rgba(22,163,74,.14)', color: pending > 0 ? '#7c3aed' : '#16a34a' }}>
            {pending > 0 ? `${pending} 待签到` : '今日已全部签到'}
          </span>
        )}
        <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
          {gear}
          {onRefresh && <button className="btn sm ghost" title="刷新" onClick={onRefresh}><RefreshCw size={14} /></button>}
          {onAdd && <button className="btn sm" onClick={onAdd}>+ {addLabel ?? '添加账号'}</button>}
          {claimLabel && <button className="btn sm primary" disabled={!onClaimAll} onClick={onClaimAll}>{claimLabel}</button>}
        </span>
      </div>
    </div>
  )
}

export function GearSettings({ title, heading, children }: { title: string; heading?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  // 653：桌面居中弹窗完整显示，手机才底部抽屉（此前桌面也贴底被截断）
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 640)
  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth <= 640)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return (
    <>
      <button className="btn sm ghost" title="调度与分配" aria-label="调度与分配设置" onClick={() => setOpen(true)}>
        <Settings size={15} />
      </button>
      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.35)', zIndex: 80, display: 'flex', alignItems: narrow ? 'flex-end' : 'center', justifyContent: 'center', padding: narrow ? 0 : 20 }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ background: 'var(--panel, #fff)', color: 'var(--text)', width: narrow ? '100%' : 'min(460px, 100%)', borderRadius: narrow ? '18px 18px 0 0' : 18, padding: narrow ? '18px 18px calc(18px + env(safe-area-inset-bottom, 0px))' : 20, maxHeight: '85vh', overflowY: 'auto', boxSizing: 'border-box' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
              <b style={{ flex: 1, fontSize: 15 }}>{heading ?? `${title} · 调度与分配`}</b>
              <button className="btn sm ghost" onClick={() => setOpen(false)}><X size={15} /></button>
            </div>
            {children}
          </div>
        </div>
      )}
    </>
  )
}

/**
 * 齿轮面板行（654 重排）：标签定宽一行不换行，控件占满剩余宽并右对齐，
 * 分配策略/留底积分/池默认模型/刷新模型/调度开关全平台同一排版；
 * 桌面居中弹窗、手机底部抽屉（GearSettings）。
 */
export function SettingRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 0', borderTop: '1px solid var(--border)', minHeight: 46, boxSizing: 'border-box' }}>
      <span style={{ flex: '0 0 96px', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' }}>{label}</span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
        {children}
      </span>
    </div>
  )
}

/** 齿轮面板统一小开关（果冻形，与自动化胶囊同款） */
export function MiniToggle({ checked, onChange, label }: {
  checked: boolean
  onChange: (v: boolean) => void
  label?: string
}) {
  return (
    <button
      role="switch" aria-checked={checked} aria-label={label}
      onClick={() => onChange(!checked)}
      style={{
        width: 44, height: 26, borderRadius: 999, border: 'none', cursor: 'pointer', position: 'relative',
        background: checked ? '#22c55e' : 'rgba(120,120,140,.35)', transition: 'background .2s', flexShrink: 0,
      }}
    >
      <span style={{
        position: 'absolute', top: 3, left: checked ? 21 : 3, width: 20, height: 20, borderRadius: '50%',
        background: '#fff', transition: 'left .25s cubic-bezier(.34,1.56,.64,1)',
        boxShadow: '0 1px 4px rgba(0,0,0,.22)',
      }} />
    </button>
  )
}

/** 自动化开关紧凑胶囊：只留名称，无解释小字 */
export function AutomationCapsules({ items }: { items: { name: string; on: boolean; onToggle: (v: boolean) => void }[] }) {
  if (!items.length) return null
  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 16, padding: '12px 14px', marginTop: 14, background: 'var(--panel, transparent)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <b style={{ fontSize: 13.5, marginRight: 4 }}>自动化</b>
        {items.map(it => (
          <span key={it.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12.5, padding: '5px 6px 5px 12px', borderRadius: 999, border: '1px solid var(--border)' }}>
            {it.name}
            <button
              role="switch" aria-checked={it.on} aria-label={it.name}
              onClick={() => it.onToggle(!it.on)}
              style={{
                width: 40, height: 23, borderRadius: 999, border: 'none', cursor: 'pointer', position: 'relative',
                background: it.on ? '#22c55e' : 'rgba(120,120,140,.35)', transition: 'background .2s', flexShrink: 0,
              }}
            >
              <span style={{
                position: 'absolute', top: 2.5, left: it.on ? 19 : 3, width: 18, height: 18, borderRadius: '50%',
                background: '#fff', transition: 'left .2s',
              }} />
            </button>
          </span>
        ))}
      </div>
    </div>
  )
}

/** 今日收益折叠行：默认一行，点开看明细 */
export function EarningsFold({ totalText, entries }: {
  totalText: string
  entries: { name: string; what: string; amount: string; positive?: boolean }[]
}) {
  const [open, setOpen] = useState(false)
  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 16, marginTop: 14, background: 'var(--panel, transparent)' }}>
      <button
        type="button" onClick={() => setOpen(!open)}
        style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px', background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', textAlign: 'left' }}
      >
        <b style={{ flex: 1, fontSize: 13.5 }}>今日收益</b>
        <span style={{ fontSize: 13, fontWeight: 700, color: '#7c3aed' }}>{totalText} · {entries.length} 条</span>
        <ChevronDown size={15} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
      </button>
      {open && (
        <div style={{ padding: '0 14px 12px' }}>
          {!entries.length && <div style={{ fontSize: 12.5, color: 'var(--text-3)' }}>今天还没有记录</div>}
          {entries.map((e, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, padding: '7px 0', borderTop: '1px solid var(--border)', fontSize: 12.5 }}>
              <span style={{ fontWeight: 600 }}>{e.name}</span>
              <span style={{ flex: 1, color: 'var(--text-3)' }}>{e.what}</span>
              <span style={{ fontWeight: 700, color: e.positive ? '#16a34a' : 'var(--text-3)' }}>{e.amount}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * 平台紧凑卡 + 国内/国外分页 + 横滑一排/网格一屏（654，预览
 * zhang-hao-qian-dao-zhu-ye-heng-xiang-pai-bu-yu-lan /
 * ji-fen-zi-dong-hua-zhong-xin-she-ji-yu-lan 定版）：账户池主页与
 * 积分自动化主页共用同一套排布，切换真生效并记住选择；未添加弱化
 * （虚线边 + 灰字 + 图标去色），桌面横滑卡 254px、手机 76% 露下一张，
 * 网格桌面 5 列、手机 2 列一屏看全。
 */

export type PlatformRegion = 'cn' | 'global'
export type PlatformLayout = 'scroll' | 'grid'

const LAYOUT_KEY = 'acm.poolPoints.layout'
export function loadPlatformLayout(): PlatformLayout {
  try { return localStorage.getItem(LAYOUT_KEY) === 'grid' ? 'grid' : 'scroll' } catch { return 'scroll' }
}
export function savePlatformLayout(v: PlatformLayout): void {
  try { localStorage.setItem(LAYOUT_KEY, v) } catch { /* 忽略 */ }
}

export interface CompactPlatformCard {
  key: string
  name: string
  short: string
  color: string
  joined: boolean
  badge: string
  badgeKind?: 'in' | 'out' | 'todo' | 'fail'
  value: string
  unit: string
  chip?: string
  chipKind?: 'todo' | 'fail'
  meta: ReactNode
  foot: ReactNode
  onClick: () => void
}

const PP_CSS = `
.pp-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:2px 0 12px}
.pp-seg{display:inline-flex;background:var(--surface-muted,rgba(120,120,140,.12));border-radius:999px;padding:3px;gap:2px}
.pp-seg button{border:none;background:transparent;color:inherit;font-size:13px;font-weight:600;padding:6px 14px;border-radius:999px;cursor:pointer;min-height:34px}
.pp-seg button.on{background:var(--panel,#fff);box-shadow:0 1px 4px rgba(20,20,45,.14)}
.pp-seg .pp-n{font-size:11px;opacity:.55;margin-left:5px;font-variant-numeric:tabular-nums}
.pp-meta{font-size:12.5px;color:var(--text-3)}
.pp-meta b{color:var(--text)}
.pp-arrows{margin-left:auto;display:inline-flex;gap:6px}
.pp-arrow{width:34px;height:34px;border-radius:999px;border:1px solid var(--border);background:var(--panel,transparent);color:inherit;display:grid;place-items:center;cursor:pointer}
.pp-arrow:disabled{opacity:.35;cursor:default}
.pp-row{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;padding:3px;margin:-3px;scrollbar-width:none}
.pp-row::-webkit-scrollbar{display:none}
.pp-row.pp-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));overflow:visible}
.pp-card{flex:0 0 254px;width:254px;scroll-snap-align:start;text-align:left;border:1px solid var(--border);border-radius:18px;padding:14px 15px 13px;background:var(--panel,transparent);cursor:pointer;color:inherit;display:flex;flex-direction:column;min-width:0}
.pp-grid .pp-card{flex:none;width:auto;padding:13px 14px 12px}
.pp-grid .pp-tile{display:none}
.pp-card.unadded{border-style:dashed;opacity:.82}
.pp-card.unadded .pp-tile{filter:grayscale(1);opacity:.45}
.pp-card.unadded .pp-name{color:var(--text-3)}
.pp-card.unadded .pp-num{color:var(--text-3)}
.pp-top{display:flex;align-items:center;gap:8px;min-height:32px;min-width:0}
.pp-tile{width:30px;height:30px;border-radius:9px;flex:0 0 30px;display:grid;place-items:center;font-size:14px;font-weight:700;color:#fff}
.pp-name{font-size:14.5px;font-weight:650;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pp-badge{font-size:11px;font-weight:600;padding:3px 7px;border-radius:999px;flex:0 0 auto;background:rgba(22,163,74,.14);color:#16a34a}
.pp-badge.out{background:rgba(120,120,140,.16);color:var(--text-3)}
.pp-badge.todo{background:rgba(217,119,6,.15);color:#d97706}
.pp-badge.fail{background:rgba(220,38,38,.13);color:#dc2626}
.pp-value{display:flex;align-items:baseline;gap:2px 7px;flex-wrap:wrap;margin-top:13px;min-height:30px}
.pp-num{font-size:23px;font-weight:750;font-variant-numeric:tabular-nums}
.pp-unit{font-size:12.5px;color:var(--text-3);white-space:nowrap}
.pp-chip{margin-left:auto;font-size:11.5px;font-weight:600;color:#d97706;background:rgba(217,119,6,.13);padding:3px 9px;border-radius:999px;white-space:nowrap}
.pp-chip.fail{color:#dc2626;background:rgba(220,38,38,.12)}
.pp-cmeta{font-size:13px;color:var(--text-3);margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pp-cmeta b{color:var(--text);font-weight:600}
.pp-foot{font-size:13px;margin-top:9px;padding-top:10px;border-top:1px solid var(--border);display:flex;align-items:center;gap:7px;min-height:32px}
.pp-dot{width:7px;height:7px;border-radius:99px;background:var(--accent,#7c3aed);flex:0 0 7px}
.pp-dot.ok{background:#22c55e}.pp-dot.todo{background:#d97706}.pp-dot.fail{background:#dc2626}
.pp-dim{color:var(--text-3)}
.pp-add{font-size:13.5px;font-weight:650;color:var(--accent,#7c3aed)}
.pp-progress{height:4px;border-radius:99px;background:rgba(120,120,140,.18);margin-top:10px;position:relative;overflow:hidden}
.pp-progress i{position:absolute;top:0;height:100%;border-radius:99px;background:var(--accent,#7c3aed);transition:left .15s}
@media (max-width:760px){
  .pp-card{flex-basis:76%;width:76%}
  .pp-row.pp-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .pp-arrows{display:none}
  .pp-meta{display:none}
}
`

export function PlatformCardSection({ region, onRegion, counts, joinedCount, layout, onLayout, cards }: {
  region: PlatformRegion
  onRegion: (r: PlatformRegion) => void
  counts: { cn: number; global: number }
  joinedCount: number
  layout: PlatformLayout
  onLayout: (v: PlatformLayout) => void
  cards: CompactPlatformCard[]
}) {
  const rowRef = useRef<HTMLDivElement>(null)
  const [scrollState, setScrollState] = useState({ left: 0, max: 0, width: 0 })
  const updateScroll = () => {
    const el = rowRef.current
    if (!el) return
    setScrollState({ left: el.scrollLeft, max: el.scrollWidth - el.clientWidth, width: el.clientWidth })
  }
  useEffect(() => { updateScroll() }, [layout, region, cards.length])
  const grid = layout === 'grid'
  const thumbW = scrollState.max > 4 ? Math.max(12, (scrollState.width / (scrollState.width + scrollState.max)) * 100) : 100
  const thumbL = scrollState.max > 4 ? (scrollState.left / scrollState.max) * (100 - thumbW) : 0
  return (
    <div>
      <style>{PP_CSS}</style>
      <div className="pp-head">
        <div className="pp-seg" role="tablist" aria-label="分类">
          <button role="tab" aria-selected={region === 'cn'} className={region === 'cn' ? 'on' : ''} onClick={() => onRegion('cn')}>
            国内<span className="pp-n">{counts.cn}</span>
          </button>
          <button role="tab" aria-selected={region === 'global'} className={region === 'global' ? 'on' : ''} onClick={() => onRegion('global')}>
            国外<span className="pp-n">{counts.global}</span>
          </button>
        </div>
        <span className="pp-meta">{cards.length} 个平台 · <b>已接入 {joinedCount}</b></span>
        <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 8, alignItems: 'center' }}>
          <div className="pp-seg" role="tablist" aria-label="排布方式">
            <button aria-pressed={layout === 'scroll'} className={layout === 'scroll' ? 'on' : ''} onClick={() => onLayout('scroll')}>横滑一排</button>
            <button aria-pressed={layout === 'grid'} className={layout === 'grid' ? 'on' : ''} onClick={() => onLayout('grid')}>网格一屏</button>
          </div>
          {!grid && (
            <span className="pp-arrows">
              <button className="pp-arrow" aria-label="向左滚动" disabled={scrollState.left <= 4}
                onClick={() => rowRef.current?.scrollBy({ left: -500, behavior: 'smooth' })}><ChevronLeft size={16} /></button>
              <button className="pp-arrow" aria-label="向右滚动" disabled={scrollState.left >= scrollState.max - 4}
                onClick={() => rowRef.current?.scrollBy({ left: 500, behavior: 'smooth' })}><ChevronRight size={16} /></button>
            </span>
          )}
        </span>
      </div>
      <div ref={rowRef} className={`pp-row${grid ? ' pp-grid' : ''}`} onScroll={updateScroll}>
        {cards.map(c => (
          <div key={c.key} role="button" tabIndex={0} className={`pp-card${c.joined ? '' : ' unadded'}`}
            onClick={c.onClick}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.onClick() } }}>
            <span className="pp-top">
              <span className="pp-tile" style={{ background: c.color }}>{c.short}</span>
              <span className="pp-name">{c.name}</span>
              <span className={`pp-badge ${c.badgeKind ?? (c.joined ? 'in' : 'out')}`}>{c.badge}</span>
              {c.joined && <ChevronRight size={14} style={{ color: 'var(--text-3)', flexShrink: 0 }} />}
            </span>
            <span className="pp-value">
              <span className="pp-num">{c.value}</span>
              <span className="pp-unit">{c.unit}</span>
              {c.chip && <span className={`pp-chip ${c.chipKind ?? ''}`}>{c.chip}</span>}
            </span>
            <span className="pp-cmeta">{c.meta}</span>
            <span className="pp-foot">{c.foot}</span>
          </div>
        ))}
      </div>
      {!grid && scrollState.max > 4 && (
        <div className="pp-progress"><i style={{ width: `${thumbW}%`, left: `${thumbL}%` }} /></div>
      )}
    </div>
  )
}
