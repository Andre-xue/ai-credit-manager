import { useState } from 'react'
import { AccountPoolTool } from './AccountPoolTool'
import { PointsAutoTool } from './PointsAutoTool'

/**
 * 账号/签到整合页（v0.1.647）：账户池与积分自动化一个入口，
 * 顶部页签切换。旧积分自动化入口/深链以 initialTab='points' 落到积分页签。
 */
export function PoolPointsTool({ sessionPwd, onUnlock, notify, onBack, onOpenAgents, initialTab = 'pool' }: {
  sessionPwd: string
  onUnlock?: (pwd: string) => void
  notify: (msg: string) => void
  onBack: () => void
  onOpenAgents: () => void
  initialTab?: 'pool' | 'points'
}) {
  const [tab, setTab] = useState<'pool' | 'points'>(initialTab)
  const tabBtn = (id: 'pool' | 'points', label: string) => (
    <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
      style={{
        padding: '7px 18px', borderRadius: 999, fontSize: 13.5, fontWeight: 600, cursor: 'pointer',
        border: '1px solid var(--border)',
        background: tab === id ? 'var(--accent, #7c3aed)' : 'transparent',
        color: tab === id ? '#fff' : 'inherit',
      }}>{label}</button>
  )
  return (
    <div>
      <div role="tablist" aria-label="账户池与积分自动化" style={{ display: 'flex', gap: 8, padding: '4px 0 2px' }}>
        {tabBtn('pool', '账户池')}
        {tabBtn('points', '积分自动化')}
      </div>
      {tab === 'pool'
        ? <AccountPoolTool sessionPwd={sessionPwd} onUnlock={onUnlock ?? (() => {})} notify={notify} onBack={onBack} onOpenAgents={onOpenAgents} />
        : <PointsAutoTool sessionPwd={sessionPwd} notify={notify} onBack={onBack} onOpenPool={() => setTab('pool')} onUnlock={onUnlock} />}
    </div>
  )
}
