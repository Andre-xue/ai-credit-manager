// 折叠式筛选（v0.1.642，Ethan 定版）：每组默认只显示一个按钮（文字=当前选中项，
// 如「全平台」「全部」），点击展开全部子标题胶囊，选中后收起、按钮文字变选中项；
// 再点可改选，选回全部恢复。胶囊统一大小、文字不截断；桌面手机同逻辑。
import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

export interface FoldGroup {
  id: string
  ariaLabel: string
  options: { value: string; label: string }[]
  value: string
  onPick: (value: string) => void
}

export function FoldFilterRow({ groups }: { groups: FoldGroup[] }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const open = groups.find(g => g.id === openId) ?? null
  return (
    <>
      <div className="fold-row" style={{ gridTemplateColumns: `repeat(${groups.length},minmax(0,1fr))` }}>
        {groups.map(g => {
          const cur = g.options.find(o => o.value === g.value)
          const isOpen = openId === g.id
          return (
            <button key={g.id} className={`fold-btn ${isOpen ? 'open' : ''}`} aria-expanded={isOpen}
              aria-label={g.ariaLabel} onClick={() => setOpenId(isOpen ? null : g.id)}>
              <span>{cur?.label ?? g.value}</span>
              <ChevronDown size={14} className="fold-chev" />
            </button>
          )
        })}
      </div>
      {open && (
        <div className="fold-panel" role="tablist" aria-label={open.ariaLabel}>
          {open.options.map(o => (
            <button key={o.value} role="tab" aria-selected={open.value === o.value}
              className={`fold-chip ${open.value === o.value ? 'on' : ''}`}
              onClick={() => { open.onPick(o.value); setOpenId(null) }}>
              {o.label}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
