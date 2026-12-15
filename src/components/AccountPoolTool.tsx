import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { ToolShell } from './WorkshopView'
import { WbPoolPanel } from './WbPoolTool'
import { LegacyMigrationBanner } from './LegacyMigrationBanner'
import { listPoolMeta, getPoolState, orderPoolCandidates } from '../core/wbPool'
import { POOL_STRATEGIES, loadPoolStrategy, savePoolStrategy, loadStrategyOverride, saveStrategyOverride, effectivePoolStrategy, currentAccountId, accountDisplayName, type PoolStrategy } from '../core/poolCore'
import { PoolModelSelect } from './PoolModelSelect'
import { MarvisPoolPanel } from './MarvisPoolPanel'
import { listMarvisAccounts } from '../core/marvis'
import { AutoclawPoolPanel } from './AutoclawPoolPanel'
import { listAutoclawAccounts, maskPhoneLabel } from '../core/autoclaw'
import { DoubaoPoolPanel } from './DoubaoPoolPanel'
import { listDoubaoAccounts } from '../core/doubaoPool'
import { CheckinTool } from './CheckinTool'
import { listTokenMeta } from '../core/tokenPool'
import { listMmMeta } from '../core/mmPool'
import { platformMeta, getPlatformEnabled, setPlatformEnabled, type CheckinPlatformId } from '../core/checkinPlatforms'
import { SummaryRow, GearSettings, SettingRow, AutomationCapsules, EarningsFold } from './PlatformDetail'
import { POINTS_JOBS, readPointsSettings, savePointsSettings, togglePointsJobSettings, readPointsLedger } from '../core/pointsAuto'
import { getAutoCheckinEnabled, setAutoCheckinEnabled, readLastCheckinRun, checkinRunIsToday } from '../core/checkinRun'

/**
 * 账号/签到（v0.1.615 卡片式）：国内/国外分组、横向排列卡片，卡带
 * 账号数/状态/积分，点卡进管理；解释小字删。九卡全部真状态。
 */
export function AccountPoolTool({ sessionPwd, onUnlock, notify, onBack, onOpenAgents }: {
  sessionPwd: string
  onUnlock: (pwd: string) => void
  notify: (msg: string) => void
  onBack: () => void
  onOpenAgents: () => void
}) {
  const [view, setView] = useState<string>('home')
  const [globalStrategy, setGlobalStrategy] = useState<PoolStrategy>(loadPoolStrategy)
  const [, setNonce] = useState(0)
  const strategyLabel = (platform: string) => {
    const label = POOL_STRATEGIES.find(x => x.id === effectivePoolStrategy(platform))?.label ?? ''
    return loadStrategyOverride(platform) ? `${label}（覆盖）` : label
  }
  const globalBar = (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', border: '1px solid var(--border)', borderRadius: 14, padding: '10px 14px', marginBottom: 16 }}>
      <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: 13 }}>全局分配策略
        <select className="input" value={globalStrategy} onChange={e => { const v = e.target.value as PoolStrategy; setGlobalStrategy(v); savePoolStrategy(v); notify(`全局分配策略：${POOL_STRATEGIES.find(x => x.id === v)?.label}`) }}>
          {POOL_STRATEGIES.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      </label>
      <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: 13 }}>池默认模型
        <PoolModelSelect sessionPwd={sessionPwd} />
      </label>
    </div>
  )
  const [, setTick] = useState(0)
  const bump = () => { setNonce(n => n + 1); setTick(t => t + 1) }
  const gearFor = (platform: string, title: string) => (
    <GearSettings title={title}>
      <SettingRow label="分配策略">
        <select className="input" value={loadStrategyOverride(platform) ?? ''} onChange={e => { const v = e.target.value as PoolStrategy | ''; saveStrategyOverride(platform, v || null); bump(); notify(v ? `本平台策略覆盖：${POOL_STRATEGIES.find(x => x.id === v)?.label}` : '已恢复继承全局策略') }}>
          <option value="">继承全局（{POOL_STRATEGIES.find(x => x.id === loadPoolStrategy())?.label}）</option>
          {POOL_STRATEGIES.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      </SettingRow>
      <SettingRow label="打开 App 后自动签到">
        <input type="checkbox" checked={getAutoCheckinEnabled()} onChange={e => { setAutoCheckinEnabled(e.target.checked); bump() }} />
      </SettingRow>
    </GearSettings>
  )
  const autoCapsules = (platform: string) => {
    if (platform === 'workbuddy') {
      const settings = readPointsSettings()
      return <AutomationCapsules items={[
        { name: '每日签到', on: getPlatformEnabled('workbuddy') && getAutoCheckinEnabled(), onToggle: v => { setPlatformEnabled('workbuddy', v); setAutoCheckinEnabled(v); bump() } },
        ...POINTS_JOBS.map(j => ({ name: j.name, on: settings.enabled[j.id], onToggle: (v: boolean) => { const r = togglePointsJobSettings(readPointsSettings(), j.id, v); if (r.needsConfirm) { notify('任务奖励风险最高，请到积分自动化页确认开启'); return } savePointsSettings(r.settings); bump() } })),
      ]} />
    }
    if (['doubao','teleagent','lingxi','dumate','xiaohuanxiong','qoder-cn','qoder-intl','minimax'].includes(platform)) {
      const pid = platform as CheckinPlatformId
      return <AutomationCapsules items={[{ name: '每日签到', on: getPlatformEnabled(pid) && getAutoCheckinEnabled(), onToggle: v => { setPlatformEnabled(pid, v); setAutoCheckinEnabled(v); bump() } }]} />
    }
    return null
  }
  const earnings = (platform: string, unit: string) => {
    if (platform === 'workbuddy') {
      const ledger = readPointsLedger()
      const today = ledger.entries.filter(e => e.platform === 'workbuddy')
      return <EarningsFold totalText={`+${ledger.todayPoints} ${unit}`} entries={today.slice().reverse().map(e => ({ name: e.account, what: e.action, amount: e.ok ? (e.points ? `+${e.points} ${unit}` : e.message) : `失败：${e.message}`, positive: !!e.points }))} />
    }
    const last = readLastCheckinRun()
    const pname = platform === 'doubao' ? '豆包' : platformMeta(platform as CheckinPlatformId).name
    const items = checkinRunIsToday(last) ? (last?.items.filter(i => i.label.startsWith(pname)) ?? []) : []
    const total = items.reduce((a, i) => a + (Number(i.message.match(/\+([\d.]+)/)?.[1]) || 0), 0)
    return <EarningsFold totalText={`+${Math.round(total)} ${unit}`} entries={items.map(i => ({ name: i.label, what: '每日签到', amount: i.message, positive: i.outcome === 'claimed' }))} />
  }
  const metas = listPoolMeta()
  const state = getPoolState()
  const credits = metas.reduce((a, m) => a + (state[m.id]?.creditRemain ?? 0), 0)
  const creditsKnown = metas.some(m => state[m.id]?.creditRemain !== undefined)

  if (view === 'wbpool') {
    return (
      <ToolShell wide title="" desc="" onBack={() => setView('home')}>
        <SummaryRow title="WorkBuddy" chips={[`${metas.length} 个账号`, `合计 ${creditsKnown ? Math.round(credits).toLocaleString() : '—'} 积分`, `策略 ${strategyLabel('workbuddy')}`]} onBack={() => setView('home')} gear={gearFor('workbuddy', 'WorkBuddy')} />
        <LegacyMigrationBanner sessionPwd={sessionPwd} onUnlock={onUnlock} />
        <WbPoolPanel sessionPwd={sessionPwd} onUnlock={onUnlock} notify={notify} />
        {autoCapsules('workbuddy')}
        {earnings('workbuddy', '积分')}
      </ToolShell>
    )
  }

  if (view === 'marvis') {
    return (
      <ToolShell wide title="" desc="" onBack={() => setView('home')}>
        <SummaryRow title="Marvis" chips={[`策略 ${strategyLabel('marvis')}`]} onBack={() => setView('home')} gear={gearFor('marvis', 'Marvis')} />
        <MarvisPoolPanel notify={notify} />
      </ToolShell>
    )
  }

  if (view === 'autoclaw') {
    return (
      <ToolShell wide title="" desc="" onBack={() => setView('home')}>
        <SummaryRow title="AutoClaw" chips={[`策略 ${strategyLabel('autoclaw')}`]} onBack={() => setView('home')} gear={gearFor('autoclaw', 'AutoClaw')} />
        <AutoclawPoolPanel notify={notify} />
      </ToolShell>
    )
  }

  if (view === 'doubao') {
    return (
      <ToolShell wide title="" desc="" onBack={() => setView('home')}>
        <SummaryRow title="豆包" chips={[`策略 ${strategyLabel('doubao')}`]} onBack={() => setView('home')} gear={gearFor('doubao', '豆包')} />
        <DoubaoPoolPanel notify={notify} />
        {autoCapsules('doubao')}
        {earnings('doubao', '额度')}
      </ToolShell>
    )
  }

  if (view.startsWith('checkin:')) {
    const pid = view.slice(8) as CheckinPlatformId
    return (
      <ToolShell wide title="" desc="" onBack={() => setView('home')}>
        <SummaryRow title={platformMeta(pid).name} chips={[`${pid === 'minimax' ? listMmMeta().length : listTokenMeta(pid).length} 个账号`]} onBack={() => setView('home')} gear={gearFor(pid, platformMeta(pid).name)} />
        <CheckinTool sessionPwd={sessionPwd} onUnlock={onUnlock} notify={notify} onOpenPool={() => setView('wbpool')} onlyPlatform={pid} />
        {autoCapsules(pid)}
        {earnings(pid, platformMeta(pid).unit)}
      </ToolShell>
    )
  }
  if (view === 'antigravity' || view === 'codex' || view === 'kimi' || view === 'qwen') {
    const name = view === 'antigravity' ? 'Antigravity' : view === 'codex' ? 'Codex' : view === 'kimi' ? 'Kimi Code' : 'Qwen Code'
    const quotaText = view === 'kimi' ? 'Plus 周额度，官方未开放查询，以 Kimi 内显示为准'
      : view === 'qwen' ? '订阅额度，官方未开放查询，以 Qwen 内显示为准'
      : '官方未开放查询，以 App 内显示为准'
    const loginText = view === 'kimi' ? '在 Agent 工作台点 Kimi Code 自身登录（需 Plus）'
      : view === 'qwen' ? '在 Agent 工作台点 Qwen Code 自身登录（需订阅）'
      : '自身账号登录'
    return (
      <ToolShell wide title={name} desc="" onBack={() => setView('home')}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
          {[['账号状态', loginText], ['额度口径', quotaText], ['派活', 'Agent 工作台执行']].map(([k, v]) => (
            <div key={k} style={{ border: '1px solid var(--border)', borderRadius: 16, padding: 16, background: 'var(--panel, transparent)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{k}</div>
              <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4 }}>{v}</div>
            </div>
          ))}
        </div>
        <button className="btn primary" style={{ marginTop: 16 }} onClick={onOpenAgents}>去 Agent 工作台派活</button>
      </ToolShell>
    )
  }

  const card = (name: string, stats: [string, string][], status: string, ok: boolean, onClick: () => void) => (
    <button key={name} type="button" onClick={onClick} style={{
      textAlign: 'left', border: '1px solid var(--border)', borderRadius: 16, padding: 16,
      background: 'var(--panel, transparent)', backdropFilter: 'blur(14px)', cursor: 'pointer',
      color: 'inherit', minWidth: 0,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 15, fontWeight: 700, flex: 1, minWidth: 0 }}>{name}</span>
        <span style={{
          fontSize: 11, padding: '2px 8px', borderRadius: 999,
          background: ok ? 'rgba(22,163,74,.14)' : 'rgba(120,120,140,.16)',
          color: ok ? '#16a34a' : 'var(--text-3)', fontWeight: 600,
        }}>{status}</span>
        <ChevronRight size={14} />
      </div>
      <div style={{ display: 'flex', gap: 16, marginTop: 12, flexWrap: 'wrap' }}>
        {stats.map(([k, v]) => (
          <div key={k}>
            <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{k}</div>
            <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>{v}</div>
          </div>
        ))}
      </div>
    </button>
  )

  const row = (label: string, cards: React.ReactNode[]) => (
    <div style={{ marginBottom: 18 }}>
      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>{label}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: 12 }}>{cards}</div>
    </div>
  )

  return (
    <ToolShell wide title="账号/签到" desc="" onBack={onBack}>
      {globalBar}
      {row('国内', [
        card('WorkBuddy 账号池',
          [['账号', String(metas.length)], ['合计积分', creditsKnown ? Math.round(credits).toLocaleString() : '—'], ['当前使用', (() => { const cur = metas.find(m => m.id === orderPoolCandidates(metas, state, Date.now()).ready[0]?.id); return cur ? accountDisplayName('workbuddy', cur.id, cur.label) : '—' })()], ['策略', strategyLabel('workbuddy')]],
          metas.length ? '已接入' : '未添加', metas.length > 0, () => setView('wbpool')),
        (() => { const ac = listAutoclawAccounts(); const total = ac.reduce((a, m) => a + (m.wallet?.total ?? 0), 0); const known = ac.some(m => m.wallet); return card('AutoClaw', [['账号', String(ac.length)], ['合计积分', known ? Math.round(total).toLocaleString() : '—'], ['当前使用', (() => { const cur = ac.find(a => a.id === currentAccountId(ac, 'autoclaw')); return cur ? accountDisplayName('autoclaw', cur.id, maskPhoneLabel(cur.label)) : '—' })()], ['策略', strategyLabel('autoclaw')]], ac.length ? '已接入' : '未添加', ac.length > 0, () => setView('autoclaw')) })(),
        (() => { const mv = listMarvisAccounts(); const avail = mv.reduce((a, m) => a + (m.wallet?.avail ?? 0), 0); const known = mv.some(m => m.wallet); return card('Marvis', [['账号', String(mv.length)], ['合计可用', known ? (avail >= 10000 ? `${(avail / 10000).toFixed(1)}万` : String(Math.round(avail))) : '—'], ['当前使用', (() => { const cur = mv.find(a => a.id === currentAccountId(mv, 'marvis')); return cur ? accountDisplayName('marvis', cur.id, cur.label) : '—' })()], ['策略', strategyLabel('marvis')]], mv.length ? '已接入' : '未添加', mv.length > 0, () => setView('marvis')) })(),
        (() => { const db = listDoubaoAccounts(); return card('豆包', [['账号', String(db.length)], ['额度', db.some(a => a.quota) ? '已查询' : '—'], ['当前使用', (() => { const cur = db.find(a => a.id === currentAccountId(db, 'doubao')); return cur ? accountDisplayName('doubao', cur.id, cur.label) : '—' })()], ['策略', strategyLabel('doubao')]], db.length ? '已接入' : '未添加', db.length > 0, () => setView('doubao')) })(),
        ...(['teleagent', 'lingxi', 'dumate', 'xiaohuanxiong', 'qoder-cn', 'minimax'] as CheckinPlatformId[]).map(pid => {
          const n = pid === 'minimax' ? listMmMeta().length : listTokenMeta(pid).length
          return card(platformMeta(pid).name, [['账号', String(n)], ['签到', '每日签到']], n ? '已接入' : '未添加', n > 0, () => setView(`checkin:${pid}`))
        }),
        card('Kimi Code', [['账号', '自身登录'], ['额度', 'Plus 周额度']], '工作台派活', true, () => setView('kimi')),
        card('Qwen Code', [['账号', '自身登录'], ['额度', '订阅为准']], '工作台派活', true, () => setView('qwen')),
      ])}
      {row('国外', [
        card('Antigravity', [['账号', '自身登录'], ['额度', '官方为准']], '账号登录', true, () => setView('antigravity')),
        card('Codex', [['账号', '自身登录'], ['额度', '官方为准']], '账号登录', true, () => setView('codex')),
        (() => { const n = listTokenMeta('qoder-intl').length; return card(platformMeta('qoder-intl').name, [['账号', String(n)], ['签到', '每日签到']], n ? '已接入' : '未添加', n > 0, () => setView('checkin:qoder-intl')) })(),
        card('Zen / Kilo 免费车道', [['账号', '免 Key'], ['状态', '免费链']], '已接入', true,
          () => notify('免费车道在 AI 助手免费分类里选用，断路器状态在账户池管理页查看')),
      ])}
    </ToolShell>
  )
}
