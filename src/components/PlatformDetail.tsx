import { useEffect, useState, type ReactNode } from 'react'
import { ChevronDown, RefreshCw, Settings, X } from 'lucide-react'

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

export function GearSettings({ title, children }: { title: string; children: ReactNode }) {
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
            style={{ background: 'var(--panel, #fff)', color: 'var(--text)', width: 'min(430px, 100%)', borderRadius: narrow ? '18px 18px 0 0' : 18, padding: 18, maxHeight: '85vh', overflowY: 'auto' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
              <b style={{ flex: 1, fontSize: 15 }}>{title} · 调度与分配</b>
              <button className="btn sm ghost" onClick={() => setOpen(false)}><X size={15} /></button>
            </div>
            {children}
          </div>
        </div>
      )}
    </>
  )
}

export function SettingRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderTop: '1px solid var(--border)' }}>
      <span style={{ flex: 1, fontSize: 13 }}>{label}</span>
      {children}
    </div>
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
