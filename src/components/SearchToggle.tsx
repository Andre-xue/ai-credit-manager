// 搜索图标点开展开（v0.1.631 开源排行/Skill 库共用）：默认只占一个图标，
// 点开才出输入框并聚焦；Esc 或失焦且无词收起；有词时图标带状态点不藏结果。
import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'

export function SearchToggle({ value, onChange, placeholder, label }: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  label: string
}) {
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)
  useEffect(() => { if (open) inputRef.current?.focus() }, [open])
  if (!open) {
    return (
      <button type="button" className="gr-search-btn" title={label} aria-label={label}
        onClick={() => setOpen(true)}>
        <Search size={15} />
        {value && <span className="gr-search-dot" />}
      </button>
    )
  }
  return (
    <label className="gr-search">
      <Search size={14} />
      <input ref={inputRef} placeholder={placeholder} value={value} aria-label={label}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => { if (e.key === 'Escape') { onChange(''); setOpen(false) } }}
        onBlur={() => { if (!value) setOpen(false) }} />
      {value && (
        <button type="button" className="gr-search-clear" title="清空搜索" aria-label="清空搜索"
          onMouseDown={e => e.preventDefault()}
          onClick={() => { onChange(''); inputRef.current?.focus() }}>
          <X size={13} />
        </button>
      )}
    </label>
  )
}
