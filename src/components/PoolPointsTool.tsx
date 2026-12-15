import { useState } from 'react'
import { AccountPoolTool } from './AccountPoolTool'
import { PointsAutoTool } from './PointsAutoTool'
import { GearSettings, SettingRow, MiniToggle } from './PlatformDetail'
import { POOL_STRATEGIES, loadPoolStrategy, savePoolStrategy, type PoolStrategy } from '../core/poolCore'
import { getAutoCheckinEnabled, setAutoCheckinEnabled } from '../core/checkinRun'

/**
 * 账号/签到整合页（v0.1.647 页签；654 主页新布局）：账户池与积分自动化
 * 一个入口，顶部页签切换；主页全局行删掉，全局分配策略进右上角齿轮
 * （池默认模型 per 平台在各平台详情齿轮，不放全局）。
 * 统一设置页预览待 Ethan 拍板，本版不施工。
 * 旧积分自动化入口/深链以 initialTab='points' 落到积分页签。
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
  const [globalStrategy, setGlobalStrategy] = useState<PoolStrategy>(loadPoolStrategy)
  const [, setNonce] = useState(0)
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
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '4px 0 2px' }}>
        <div role="tablist" aria-label="账户池与积分自动化" style={{ display: 'flex', gap: 8 }}>
          {tabBtn('pool', '账户池')}
          {tabBtn('points', '积分自动化')}
        </div>
        {tab === 'pool' && (
          <span style={{ marginLeft: 'auto' }}>
            <GearSettings title="全局" heading="全局设置">
              <SettingRow label="全局分配策略">
                <span style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, flex: 1 }}>
                  {POOL_STRATEGIES.map(x => (
                    <button key={x.id} className="btn sm" aria-pressed={globalStrategy === x.id}
                      style={{ whiteSpace: 'nowrap', ...(globalStrategy === x.id
                        ? { background: 'var(--accent, #7c3aed)', color: '#fff', borderColor: 'transparent' }
                        : {}) }}
                      onClick={() => {
                        setGlobalStrategy(x.id); savePoolStrategy(x.id)
                        notify(`全局分配策略：${x.label}`)
                      }}>{x.label.replace(/（默认）$/, '')}</button>
                  ))}
                </span>
              </SettingRow>
              <SettingRow label="自动签到">
                <MiniToggle label="打开 App 后自动签到" checked={getAutoCheckinEnabled()}
                  onChange={v => { setAutoCheckinEnabled(v); setNonce(n => n + 1) }} />
              </SettingRow>
            </GearSettings>
          </span>
        )}
      </div>
      {tab === 'pool'
        ? <AccountPoolTool sessionPwd={sessionPwd} onUnlock={onUnlock ?? (() => {})} notify={notify} onBack={onBack} onOpenAgents={onOpenAgents} />
        : <PointsAutoTool sessionPwd={sessionPwd} notify={notify} onBack={onBack} onOpenPool={() => setTab('pool')} onUnlock={onUnlock} />}
    </div>
  )
}
