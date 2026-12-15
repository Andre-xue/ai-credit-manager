import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { accountDisplayName, loadRemarkName, saveRemarkName } from '../core/poolCore'

/** 账号自定义备注名（651）：点编辑改名，清空恢复默认名；卡片/详情共用 */
export function AccountRemarkName({ platform, accountId, defaultName, onChange, fontSize = 13.5 }: {
  platform: string
  accountId: string
  defaultName: string
  onChange: () => void
  fontSize?: number
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const name = accountDisplayName(platform, accountId, defaultName)

  const save = () => {
    saveRemarkName(platform, accountId, draft)
    setEditing(false)
    onChange()
  }

  if (editing) {
    return (
      <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center', flex: 1, minWidth: 0 }} onClick={e => e.stopPropagation()}>
        <input
          className="input" autoFocus value={draft} maxLength={30}
          placeholder={`备注名（默认：${defaultName}，清空恢复）`}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false) }}
          style={{ flex: 1, minWidth: 80, padding: '2px 8px', fontSize }}
        />
        <button className="btn sm primary" onClick={save}>保存</button>
        <button className="btn sm ghost" onClick={() => setEditing(false)}>取消</button>
      </span>
    )
  }
  return (
    <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center', flex: 1, minWidth: 0 }}>
      <b style={{ fontSize, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</b>
      <button
        className="btn sm ghost" title="编辑备注名" style={{ padding: '2px 5px', flexShrink: 0 }}
        onClick={e => { e.stopPropagation(); setDraft(loadRemarkName(platform, accountId) ?? ''); setEditing(true) }}
      >
        <Pencil size={12} />
      </button>
    </span>
  )
}
