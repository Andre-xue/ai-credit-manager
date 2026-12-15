import { useState } from 'react'
import { ToolShell } from './WorkshopView'
import { WbPoolPanel } from './WbPoolTool'
import { LegacyMigrationBanner } from './LegacyMigrationBanner'
import { listPoolMeta, getPoolState, orderPoolCandidates, patchPoolState } from '../core/wbPool'
import { POOL_STRATEGIES, loadPoolStrategy, loadStrategyOverride, saveStrategyOverride, effectivePoolStrategy, currentAccountId, accountDisplayName, type PoolStrategy } from '../core/poolCore'
import { PoolModelGearRow } from './PoolModelSelect'
import type { PoolCatalogPlatform } from '../core/poolModelCatalog'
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
import {
  SummaryRow, GearSettings, SettingRow, AutomationCapsules, EarningsFold,
  PlatformCardSection, loadPlatformLayout, savePlatformLayout, MiniToggle,
  type CompactPlatformCard, type PlatformLayout, type PlatformRegion,
} from './PlatformDetail'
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
  const [region, setRegion] = useState<PlatformRegion>('cn')
  const [layout, setLayout] = useState<PlatformLayout>(loadPlatformLayout)
  const [, setNonce] = useState(0)
  const strategyLabel = (platform: string) => {
    const label = POOL_STRATEGIES.find(x => x.id === effectivePoolStrategy(platform))?.label ?? ''
    return loadStrategyOverride(platform) ? `${label}（覆盖）` : label
  }
  const [, setTick] = useState(0)
  const bump = () => { setNonce(n => n + 1); setTick(t => t + 1) }
  const CATALOG_PLATFORMS = ['workbuddy', 'marvis', 'autoclaw', 'doubao', 'teleagent', 'lingxi', 'dumate', 'xiaohuanxiong', 'qoder-cn', 'qoder-intl', 'minimax']
  const gearFor = (platform: string, title: string) => (
    <GearSettings title={title}>
      {CATALOG_PLATFORMS.includes(platform) && (
        <PoolModelGearRow platform={platform as PoolCatalogPlatform} sessionPwd={sessionPwd} notify={notify} />
      )}
      <SettingRow label="分配策略">
        <select className="input" style={{ flex: 1, minWidth: 0 }} value={loadStrategyOverride(platform) ?? ''} onChange={e => { const v = e.target.value as PoolStrategy | ''; saveStrategyOverride(platform, v || null); bump(); notify(v ? `本平台策略覆盖：${POOL_STRATEGIES.find(x => x.id === v)?.label}` : '已恢复继承全局策略') }}>
          <option value="">继承全局（{POOL_STRATEGIES.find(x => x.id === loadPoolStrategy())?.label}）</option>
          {POOL_STRATEGIES.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      </SettingRow>
      {platform === 'workbuddy' && listPoolMeta().map(m => (
        <SettingRow key={m.id} label="留底积分">
          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12.5, color: 'var(--text-3)' }}>
            {accountDisplayName('workbuddy', m.id, m.label)}
          </span>
          <input className="input" type="number" min={0} placeholder="不限" aria-label={`${m.label} 留底积分`}
            style={{ width: 96, flexShrink: 0 }}
            defaultValue={getPoolState()[m.id]?.reserveCredits ?? ''}
            onBlur={e => {
              const v = Number(e.target.value)
              patchPoolState(m.id, { reserveCredits: v > 0 ? v : undefined }); bump()
              notify(v > 0 ? `「${m.label}」余额 ≤ ${v} 时不派活` : `「${m.label}」留底积分已取消`)
            }} />
        </SettingRow>
      ))}
      <SettingRow label="自动签到">
        <MiniToggle label="打开 App 后自动签到" checked={getAutoCheckinEnabled()}
          onChange={v => { setAutoCheckinEnabled(v); bump() }} />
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
  if (view === 'antigravity' || view === 'codex' || view === 'kimi' || view === 'qwen' || view === 'claude') {
    const name = view === 'antigravity' ? 'Antigravity' : view === 'codex' ? 'Codex' : view === 'kimi' ? 'Kimi Code' : view === 'claude' ? 'Claude Code' : 'Qwen Code'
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

  // 主页（654 预览定版）：国内 10 / 国外 6 分页、横滑一排/网格一屏、
  // 紧凑平台卡、未添加弱化；全局行已删（全局分配策略进右上角齿轮，
  // 见 PoolPointsTool），池默认模型在各平台详情齿轮。
  const lastRun = readLastCheckinRun()
  const signedToday = (pname: string) =>
    checkinRunIsToday(lastRun) && (lastRun?.items.some(i => i.label.startsWith(pname) && i.outcome !== 'error') ?? false)
  const poolFoot = (current: string) => (
    <><span className="pp-dot" /><span className="pp-dim">当前使用</span>
      <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{current || '—'}</span></>
  )
  const signFoot = (joined: boolean, pname: string) => joined
    ? <><span className={`pp-dot ${signedToday(pname) ? 'ok' : 'todo'}`} /><span className="pp-dim">今日</span>
        <span style={{ fontWeight: 600 }}>{signedToday(pname) ? '已签' : '待签'}</span></>
    : <span className="pp-add">＋ 添加账号</span>
  const poolMeta = (n: number, platform: string) => (
    <><b>{n}</b> 个账号 · 策略 <b>{strategyLabel(platform)}</b></>
  )

  const cnCards: CompactPlatformCard[] = [
    {
      key: 'workbuddy', name: 'WorkBuddy 账号池', short: 'W', color: '#5b8def',
      joined: metas.length > 0, badge: metas.length ? '已接入' : '未添加',
      value: creditsKnown ? Math.round(credits).toLocaleString() : '—', unit: '合计积分',
      meta: poolMeta(metas.length, 'workbuddy'),
      foot: metas.length
        ? poolFoot((() => { const cur = metas.find(m => m.id === orderPoolCandidates(metas, state, Date.now()).ready[0]?.id); return cur ? accountDisplayName('workbuddy', cur.id, cur.label) : '' })())
        : <span className="pp-add">＋ 添加账号</span>,
      onClick: () => setView('wbpool'),
    },
    (() => {
      const ac = listAutoclawAccounts()
      const total = ac.reduce((a, m) => a + (m.wallet?.total ?? 0), 0)
      const known = ac.some(m => m.wallet)
      const cur = ac.find(a => a.id === currentAccountId(ac, 'autoclaw'))
      return {
        key: 'autoclaw', name: 'AutoClaw', short: 'A', color: '#e0653a',
        joined: ac.length > 0, badge: ac.length ? '已接入' : '未添加',
        value: known ? Math.round(total).toLocaleString() : '—', unit: '合计积分',
        meta: poolMeta(ac.length, 'autoclaw'),
        foot: ac.length ? poolFoot(cur ? accountDisplayName('autoclaw', cur.id, maskPhoneLabel(cur.label)) : '') : <span className="pp-add">＋ 添加账号</span>,
        onClick: () => setView('autoclaw'),
      } satisfies CompactPlatformCard
    })(),
    (() => {
      const mv = listMarvisAccounts()
      const avail = mv.reduce((a, m) => a + (m.wallet?.avail ?? 0), 0)
      const known = mv.some(m => m.wallet)
      const cur = mv.find(a => a.id === currentAccountId(mv, 'marvis'))
      return {
        key: 'marvis', name: 'Marvis', short: 'M', color: '#2aa198',
        joined: mv.length > 0, badge: mv.length ? '已接入' : '未添加',
        value: known ? (avail >= 10000 ? `${(avail / 10000).toFixed(1)}万` : String(Math.round(avail))) : '—', unit: '合计可用',
        meta: poolMeta(mv.length, 'marvis'),
        foot: mv.length ? poolFoot(cur ? accountDisplayName('marvis', cur.id, cur.label) : '') : <span className="pp-add">＋ 添加账号</span>,
        onClick: () => setView('marvis'),
      } satisfies CompactPlatformCard
    })(),
    (() => {
      const db = listDoubaoAccounts()
      const cur = db.find(a => a.id === currentAccountId(db, 'doubao'))
      const pending = db.length && !signedToday('豆包') ? db.length : 0
      return {
        key: 'doubao', name: '豆包', short: '豆', color: '#4a7dd4',
        joined: db.length > 0, badge: db.length ? '已接入' : '未添加',
        value: db.some(a => a.quota) ? '已查询' : '—', unit: '额度',
        chip: pending ? `${pending} 待签到` : undefined,
        meta: poolMeta(db.length, 'doubao'),
        foot: db.length ? poolFoot(cur ? accountDisplayName('doubao', cur.id, cur.label) : '') : <span className="pp-add">＋ 添加账号</span>,
        onClick: () => setView('doubao'),
      } satisfies CompactPlatformCard
    })(),
    ...([
      ['teleagent', '天', '#d6455b', '余额'],
      ['minimax', 'M', '#c0272d', '今日积分'],
      ['lingxi', 'W', '#e03e2d', '每日签到'],
      ['dumate', '百', '#306eff', '每日签到'],
      ['xiaohuanxiong', '小', '#7a5af8', '每日签到'],
      ['qoder-cn', 'Q', '#3c404c', '每日签到'],
    ] as [CheckinPlatformId, string, string, string][]).map(([pid, short, color, unit]) => {
      const n = pid === 'minimax' ? listMmMeta().length : listTokenMeta(pid).length
      const pname = platformMeta(pid).name
      return {
        key: pid, name: pname, short, color,
        joined: n > 0, badge: n ? '已接入' : '未添加',
        value: '—', unit,
        meta: <><b>{n}</b> 个账号 · 每日签到</>,
        foot: signFoot(n > 0, pname),
        onClick: () => setView(`checkin:${pid}`),
      } satisfies CompactPlatformCard
    }),
  ]

  const agentCard = (key: string, name: string, short: string, color: string, badge: string, metaText: string): CompactPlatformCard => ({
    key, name, short, color, joined: true, badge,
    value: '—', unit: '额度',
    meta: <>{metaText}</>,
    foot: <><span className="pp-dot" /><span className="pp-dim">派活</span><span style={{ fontWeight: 600 }}>Agent 工作台</span></>,
    onClick: () => setView(key),
  })
  const globalCards: CompactPlatformCard[] = [
    (() => {
      const n = listTokenMeta('qoder-intl').length
      const pname = platformMeta('qoder-intl').name
      return {
        key: 'qoder-intl', name: pname, short: 'Q', color: '#3c404c',
        joined: n > 0, badge: n ? '已接入' : '未添加',
        value: '—', unit: '每日签到',
        meta: <><b>{n}</b> 个账号 · 每日签到</>,
        foot: signFoot(n > 0, pname),
        onClick: () => setView('checkin:qoder-intl'),
      } satisfies CompactPlatformCard
    })(),
    agentCard('kimi', 'Kimi Code', 'K', '#17181d', '工作台派活', '自身登录 · Plus 周额度'),
    agentCard('antigravity', 'Antigravity', 'A', '#4285f4', '账号登录', '自身登录 · 官方为准'),
    agentCard('codex', 'Codex', 'C', '#10a37f', '账号登录', '自身登录 · 官方为准'),
    agentCard('qwen', 'Qwen Code', 'Q', '#6c3ce9', '工作台派活', '自身登录 · 订阅为准'),
    agentCard('claude', 'Claude Code', 'C', '#d97757', '账号登录', '自身登录 · 订阅为准'),
  ]

  const cards = region === 'cn' ? cnCards : globalCards
  return (
    <ToolShell wide title="账号/签到" desc="" onBack={onBack}>
      <PlatformCardSection
        region={region} onRegion={setRegion}
        counts={{ cn: cnCards.length, global: globalCards.length }}
        joinedCount={cards.filter(c => c.joined).length}
        layout={layout}
        onLayout={v => { setLayout(v); savePlatformLayout(v) }}
        cards={cards}
      />
    </ToolShell>
  )
}
