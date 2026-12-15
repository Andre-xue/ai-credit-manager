import { useEffect, useRef, useState } from 'react'
import { Loader2, Play } from 'lucide-react'
import { ToolShell } from './WorkshopView'
import { CheckinTool } from './CheckinTool'
import { CHECKIN_PLATFORMS, getPlatformEnabled, setPlatformEnabled, type CheckinPlatformId } from '../core/checkinPlatforms'
import { listPoolMeta, poolAccountStatuses, poolCredits } from '../core/wbPool'
import { listMmMeta, mmAccountStatuses } from '../core/mmPool'
import { listTokenMeta, loadTokenSecret } from '../core/tokenPool'
import { listMarvisAccounts, refreshAllMarvisWallets } from '../core/marvis'
import { listAutoclawAccounts, refreshAllAutoclawWallets, maskPhoneLabel } from '../core/autoclaw'
import { getTokenStatus } from '../core/tokenCheckin'
import { accountDisplayName, POOL_STRATEGIES, loadStrategyOverride, saveStrategyOverride, type PoolStrategy } from '../core/poolCore'
import { PoolModelGearRow } from './PoolModelSelect'
import type { PoolCatalogPlatform } from '../core/poolModelCatalog'
import {
  SummaryRow, GearSettings, SettingRow, AutomationCapsules, EarningsFold,
  PlatformCardSection, loadPlatformLayout, savePlatformLayout,
  type CompactPlatformCard, type PlatformLayout, type PlatformRegion,
} from './PlatformDetail'
import { getAutoCheckinEnabled, setAutoCheckinEnabled, readLastCheckinRun, checkinRunIsToday, runAllCheckins } from '../core/checkinRun'
import {
  POINTS_JOBS, POINTS_AUTO_EVENT, readPointsSettings, savePointsSettings, readPointsLedger,
  runPointsJob, togglePointsJobSettings, type PointsJob, type PointsAutoSettings,
} from '../core/pointsAuto'

/**
 * 积分自动化（v0.1.611）：与 账号/签到分开的独立页，只管赚积分。
 * 点开是全部平台卡片网格（国内/国外分组），点卡进平台详情：
 * 账号列表 / 自动化开关 / 今日收益明细 / 调度设置四区块横向并排成列。
 * WorkBuddy 五项默认全关逐项开关，任务奖励开启需单独确认风险；
 * 其余渠道每日签到与签到中心同一开关同一数据，不重复领；
 * AutoClaw/Marvis/Codex/Antigravity 为自动到账/刷新状态（渠道接入排 P2）。
 */

function JellyToggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  const [anim, setAnim] = useState<'on' | 'off' | null>(null)
  const prev = useRef(checked)
  useEffect(() => {
    if (prev.current !== checked) {
      setAnim(checked ? 'on' : 'off')
      prev.current = checked
      const t = window.setTimeout(() => setAnim(null), 360)
      return () => window.clearTimeout(t)
    }
  }, [checked])
  return (
    <button role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className={`jelly-toggle ${checked ? 'is-on' : ''}`} aria-label={checked ? '关闭' : '开启'}>
      <span className={`jelly-dot ${anim ? `anim-${anim}` : (checked ? 'static-on' : 'static-off')}`} />
    </button>
  )
}

interface PlatformCard {
  id: string
  name: string
  region: '国内' | '国外'
  kind: 'workbuddy' | 'checkin' | 'status'
  statusText: string
  accountCount: number
}

function accountCountOf(id: CheckinPlatformId): number {
  if (id === 'workbuddy') return listPoolMeta().length
  if (id === 'minimax') return listMmMeta().length
  return listTokenMeta(id).length
}

const cardStyle: React.CSSProperties = {
  border: '1px solid var(--border)', borderRadius: 14, padding: 14,
  background: 'var(--surface, transparent)', cursor: 'pointer', textAlign: 'left', width: '100%',
}
const subText: React.CSSProperties = { fontSize: 12, color: 'var(--text-3)' }

export function PointsAutoTool({ sessionPwd, notify, onBack, onOpenPool, onUnlock }: {
  sessionPwd: string
  notify: (msg: string) => void
  onBack: () => void
  onUnlock?: (pwd: string) => void
  onOpenPool: () => void
}) {
  const [selected, setSelected] = useState<string | null>(null)
  const [region, setRegion] = useState<PlatformRegion>('cn')
  const [layout, setLayout] = useState<PlatformLayout>(loadPlatformLayout)
  const [selectedAccount, setSelectedAccount] = useState<string | null>(null)
  const [settings, setSettings] = useState<PointsAutoSettings>(() => readPointsSettings())
  const [ledger, setLedger] = useState(() => readPointsLedger())
  const [running, setRunning] = useState<string | null>(null)
  const [confirmTasks, setConfirmTasks] = useState(false)
  const [accounts, setAccounts] = useState<{ id: string; label: string; detail: string }[]>([])
  const [accountsLoading, setAccountsLoading] = useState(false)
  const [, setNonce] = useState(0)

  useEffect(() => {
    const refresh = () => { setLedger(readPointsLedger()); setNonce(n => n + 1) }
    window.addEventListener(POINTS_AUTO_EVENT, refresh)
    return () => window.removeEventListener(POINTS_AUTO_EVENT, refresh)
  }, [])

  // 九平台（654 预览定版）：只列有签到/领取任务的平台；
  // AutoClaw/Marvis 自动到账、Codex/Antigravity 额度刷新不在积分自动化主页占卡。
  const cards: PlatformCard[] = CHECKIN_PLATFORMS.map(p => ({
    id: p.id as string, name: p.name, region: p.regionLabel,
    kind: (p.id === 'workbuddy' ? 'workbuddy' : 'checkin') as PlatformCard['kind'],
    statusText: p.id === 'workbuddy'
      ? `${POINTS_JOBS.filter(j => settings.enabled[j.id]).length}/4 项已开启 · 今日 +${ledger.todayPoints}`
      : getPlatformEnabled(p.id) ? '每日签到已开启' : '每日签到未开启',
    accountCount: accountCountOf(p.id),
  }))

  // 详情账号数据（只读状态，不领分）
  useEffect(() => {
    if (!selected) return
    let dead = false
    setAccountsLoading(true)
    setAccounts([])
    void (async () => {
      try {
        if (selected === 'workbuddy') {
          const [statuses, credits] = await Promise.all([
            poolAccountStatuses(sessionPwd || undefined).catch(() => []),
            poolCredits(sessionPwd || undefined).catch(() => []),
          ])
          if (dead) return
          setAccounts(statuses.map(s => {
            const c = credits.find(x => x.meta.id === s.meta.id)
            const bal = c?.summary ? `余额 ${Math.round(c.summary.totalRemain)}` : ''
            const st = s.error ? s.error : s.status ? `${s.status.message} · 连签 ${s.status.streakDays} 天` : ''
            return { id: s.meta.id, label: s.meta.label, detail: [bal, st].filter(Boolean).join(' · ') || '—' }
          }))
        } else if (selected === 'marvis') {
          await refreshAllMarvisWallets().catch(() => undefined)
          if (dead) return
          setAccounts(listMarvisAccounts().map(a => ({
            id: a.id, label: a.label,
            detail: a.needsRelogin ? '需重新登录' : a.wallet ? `可用 ${a.wallet.avail >= 10000 ? `${(a.wallet.avail / 10000).toFixed(1)}万` : Math.round(a.wallet.avail)} · 已用 ${Math.round(a.wallet.used)} · ${a.wallet.resetEstimated ? '预计' : ''}${new Date(a.wallet.resetAt).toLocaleString()} 重置` : (a.walletError ?? '额度未查询'),
          })))
        } else if (selected === 'autoclaw') {
          await refreshAllAutoclawWallets().catch(() => undefined)
          if (dead) return
          setAccounts(listAutoclawAccounts().map(a => ({
            id: a.id, label: maskPhoneLabel(a.label),
            detail: a.needsRelogin ? '需重新登录' : a.wallet ? `总积分 ${Math.round(a.wallet.total).toLocaleString()} · ${a.wallet.buckets.map(b => `${b.label} ${Math.round(b.balance)}`).join(' · ')}` : (a.walletError ?? '额度未查询'),
          })))
        } else if (selected === 'minimax') {
          const statuses = await mmAccountStatuses(sessionPwd || undefined).catch(() => [])
          if (dead) return
          setAccounts(statuses.map(s => ({
            id: s.meta.id, label: s.meta.label,
            detail: s.error ?? (s.status ? `${s.status.message} · 连签 ${s.status.streakDays} 天${s.status.balance !== undefined ? ` · 余额 ${Math.round(s.status.balance)}` : ''}` : '—'),
          })))
        } else if (CHECKIN_PLATFORMS.some(p => p.id === selected)) {
          const metas = listTokenMeta(selected)
          const rows: { id: string; label: string; detail: string }[] = []
          for (const meta of metas) {
            try {
              const secret = await loadTokenSecret(selected, meta.id, sessionPwd || undefined)
              const st = secret ? await getTokenStatus(selected, secret) : null
              rows.push({ id: meta.id, label: meta.label, detail: st ? `${st.message}${st.balance !== undefined ? ` · 余额 ${Math.round(st.balance)}` : ''}` : '凭据解不开' })
            } catch (e) {
              rows.push({ id: meta.id, label: meta.label, detail: e instanceof Error ? e.message : '状态查询失败' })
            }
          }
          if (!dead) setAccounts(rows)
        }
      } finally {
        if (!dead) setAccountsLoading(false)
      }
    })()
    return () => { dead = true }
  }, [selected, sessionPwd])

  const updateSettings = (next: PointsAutoSettings) => { setSettings(next); savePointsSettings(next) }

  const runJob = async (job: PointsJob) => {
    setRunning(job)
    try {
      const r = await runPointsJob(job, sessionPwd || undefined)
      notify(`${POINTS_JOBS.find(j => j.id === job)?.name}完成：${r.entries.map(e => e.message).join('；') || '池里还没有账号'}`)
    } catch (e) {
      notify(e instanceof Error ? e.message : '运行失败')
    } finally {
      setRunning(null)
      setLedger(readPointsLedger())
    }
  }

  const toggleJob = (job: PointsJob, on: boolean) => {
    // 以最新落盘值为准读-改-写，防陈旧 state 覆盖刚切换的开关
    const r = togglePointsJobSettings(readPointsSettings(), job, on)
    if (r.needsConfirm) { setConfirmTasks(true); return }
    setConfirmTasks(false)
    updateSettings(r.settings)
  }

  if (!selected) {
    const last = readLastCheckinRun()
    const today = checkinRunIsToday(last) ? (last?.items ?? []) : []
    const failed = today.filter(i => i.outcome === 'error').length
    const pending = CHECKIN_PLATFORMS.filter(pl => getPlatformEnabled(pl.id) && accountCountOf(pl.id) > 0 && !today.some(i => i.label.startsWith(pl.name))).length
    const byUnit = new Map<string, number>()
    byUnit.set('积分', ledger.todayPoints)
    for (const i of today) {
      const pl = CHECKIN_PLATFORMS.find(x => i.label.startsWith(x.name))
      const m = i.message.match(/\+([\d.]+)/)
      if (pl && m) byUnit.set(pl.unit, (byUnit.get(pl.unit) ?? 0) + Number(m[1]))
    }
    const gainText = [...byUnit.entries()].filter(([, v]) => v > 0)
      .map(([u, v]) => `+${Math.round(v)} ${u}`).join(' · ') || '+0'
    const CARD_STYLE: Record<string, { short: string; color: string }> = {
      workbuddy: { short: 'W', color: '#5b8def' },
      'qoder-cn': { short: 'Q', color: '#3c404c' },
      'qoder-intl': { short: 'Q', color: '#3c404c' },
      minimax: { short: 'M', color: '#c0272d' },
      doubao: { short: '豆', color: '#4a7dd4' },
      xiaohuanxiong: { short: '小', color: '#7a5af8' },
      teleagent: { short: '天', color: '#d6455b' },
      lingxi: { short: 'W', color: '#e03e2d' },
      dumate: { short: '百', color: '#306eff' },
    }
    const compact = (c: PlatformCard): CompactPlatformCard => {
      const meta = CHECKIN_PLATFORMS.find(p => p.id === c.id)!
      const joined = c.accountCount > 0
      const items = today.filter(i => i.label.startsWith(c.name))
      const failN = items.filter(i => i.outcome === 'error').length
      const doneN = items.filter(i => i.outcome !== 'error').length
      const pendN = joined ? Math.max(0, c.accountCount - doneN - failN) : 0
      const gain = c.id === 'workbuddy' ? ledger.todayPoints
        : items.reduce((a, i) => a + (Number(i.message.match(/\+([\d.]+)/)?.[1]) || 0), 0)
      const task = c.id === 'doubao' ? '每日领取' : '每日签到'
      const autoOn = getPlatformEnabled(meta.id) && getAutoCheckinEnabled()
      const badge = !joined ? '未添加' : failN > 0 ? '失败' : pendN > 0 ? '待签' : '已接入'
      const footText = !joined ? null
        : pendN === 0 && failN === 0 ? '今日已签'
        : failN > 0 && doneN === 0 ? `${failN} 个失败 · 待重试`
        : `今日 ${doneN}/${c.accountCount} 已签`
      return {
        key: c.id, name: c.name,
        short: CARD_STYLE[c.id]?.short ?? c.name.slice(0, 1),
        color: CARD_STYLE[c.id]?.color ?? '#7c3aed',
        joined, badge,
        badgeKind: !joined ? 'out' : failN > 0 ? 'fail' : pendN > 0 ? 'todo' : 'in',
        value: joined ? `+${Math.round(gain)}` : '—',
        unit: joined ? `今日${meta.unit}` : task,
        chip: failN > 0 ? `${failN} 失败` : pendN > 0 ? `${pendN} 待签` : undefined,
        chipKind: failN > 0 ? 'fail' : 'todo',
        meta: <><b>{c.accountCount}</b> 个账号 · {task}</>,
        foot: !joined
          ? <span className="pp-add">＋ 添加账号</span>
          : <>
              <span className={`pp-dot ${failN > 0 ? 'fail' : pendN > 0 ? 'todo' : 'ok'}`} />
              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{footText}</span>
              <span className="pp-dim">自动</span>
              <span onClick={e => e.stopPropagation()} style={{ display: 'inline-flex' }}>
                <JellyToggle checked={autoOn} onChange={v => {
                  setPlatformEnabled(meta.id, v); setAutoCheckinEnabled(v); setNonce(n => n + 1)
                }} />
              </span>
            </>,
        onClick: () => setSelected(c.id),
      }
    }
    const regionCards = cards.filter(c => (region === 'cn') === (c.region === '国内')).map(compact)
    return (
      <ToolShell wide title="积分自动化" desc="" onBack={onBack}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', border: '1px solid var(--border)', borderRadius: 14, padding: '10px 14px', marginBottom: 14, fontSize: 13 }}>
          <span>今日收益 <b>{gainText}</b></span>
          <span>待运行 <b style={pending ? { color: '#d97706' } : undefined}>{pending}</b></span>
          <span>失败 <b style={failed ? { color: '#dc2626' } : undefined}>{failed}</b></span>
          <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              全局自动签到
              <JellyToggle checked={getAutoCheckinEnabled()} onChange={v => { setAutoCheckinEnabled(v); setNonce(n => n + 1) }} />
            </label>
            <button className="btn sm primary" disabled={running !== null || pending === 0} onClick={() => {
              setRunning('all')
              void runAllCheckins(sessionPwd || undefined)
                .then(r => notify(`签到完成：${r.items.filter(i => i.outcome !== 'error').length}/${r.items.length} 成功`))
                .catch(e => notify(e instanceof Error ? e.message : '运行失败'))
                .finally(() => { setRunning(null); setLedger(readPointsLedger()); setNonce(n => n + 1) })
            }}>{running === 'all' ? '运行中…' : pending > 0 ? '立即运行全部' : '今日已完成'}</button>
          </span>
        </div>
        <PlatformCardSection
          region={region} onRegion={setRegion}
          counts={{
            cn: cards.filter(c => c.region === '国内').length,
            global: cards.filter(c => c.region === '国外').length,
          }}
          joinedCount={regionCards.filter(c => c.joined).length}
          layout={layout}
          onLayout={v => { setLayout(v); savePlatformLayout(v) }}
          cards={regionCards}
        />
      </ToolShell>
    )
  }

  const card = cards.find(c => c.id === selected)
  const isWb = selected === 'workbuddy'
  const checkinMeta = CHECKIN_PLATFORMS.find(p => p.id === selected)
  const todayEntries = ledger.entries.filter(e => e.platform === selected)
  const lastRun = readLastCheckinRun()
  const checkinToday = checkinRunIsToday(lastRun)
    ? (lastRun?.items.filter(i => checkinMeta && i.label.startsWith(checkinMeta.name)) ?? [])
    : []

  const unit = checkinMeta?.unit ?? '积分'
  const todayTotal = isWb ? ledger.todayPoints
    : checkinToday.reduce((a, i) => a + (Number(i.message.match(/\+([\d.]+)/)?.[1]) || 0), 0)
  const autoItems = isWb
    ? [
        { name: '每日签到', on: getPlatformEnabled('workbuddy') && getAutoCheckinEnabled(), onToggle: (v: boolean) => { setPlatformEnabled('workbuddy', v); setAutoCheckinEnabled(v); setNonce(n => n + 1) } },
        ...POINTS_JOBS.map(j => ({ name: j.name, on: settings.enabled[j.id], onToggle: (v: boolean) => toggleJob(j.id, v) })),
      ]
    : checkinMeta
      ? [{ name: '每日签到', on: getPlatformEnabled(checkinMeta.id) && getAutoCheckinEnabled(), onToggle: (v: boolean) => { setPlatformEnabled(checkinMeta.id, v); setAutoCheckinEnabled(v); setNonce(n => n + 1) } }]
      : []
  const gear = (
    <GearSettings title={card?.name ?? selected}>
      {['workbuddy', 'marvis', 'autoclaw', 'doubao', 'teleagent', 'lingxi', 'dumate', 'xiaohuanxiong', 'qoder-cn', 'qoder-intl', 'minimax'].includes(selected) && (
        <PoolModelGearRow platform={selected as PoolCatalogPlatform} sessionPwd={sessionPwd} notify={notify} />
      )}
      {['workbuddy', 'marvis', 'autoclaw', 'doubao'].includes(selected) && (
        <SettingRow label="分配策略">
          <select className="input" style={{ flex: 1, minWidth: 0 }} value={loadStrategyOverride(selected) ?? ''} onChange={e => { const v = e.target.value as PoolStrategy | ''; saveStrategyOverride(selected, v || null); setNonce(n => n + 1) }}>
            <option value="">继承全局</option>
            {POOL_STRATEGIES.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </SettingRow>
      )}
      <SettingRow label="自动签到">
        <JellyToggle checked={getAutoCheckinEnabled()} onChange={v => { setAutoCheckinEnabled(v); setNonce(n => n + 1) }} />
      </SettingRow>
      {isWb && POINTS_JOBS.map(j => (
        <SettingRow key={j.id} label={`${j.name}时点`}>
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'nowrap' }}>
            <select value={settings.hours[j.id][0]} onChange={e => {
              const h = Number(e.target.value)
              const hours = j.id === 'travel' ? [h, settings.hours.travel[1] ?? 21] : [h]
              updateSettings({ ...settings, hours: { ...settings.hours, [j.id]: hours } })
            }} style={{ fontSize: 12.5 }}>
              {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
            </select>
            <button className="btn sm ghost" disabled={running !== null} onClick={() => void runJob(j.id)} style={{ whiteSpace: 'nowrap' }}>
              {running === j.id ? <Loader2 size={13} className="spin" /> : <Play size={13} />} 立即运行
            </button>
          </span>
        </SettingRow>
      ))}
    </GearSettings>
  )

  return (
    <ToolShell wide title="" desc="" onBack={onBack}>
      <SummaryRow
        title={card?.name ?? selected}
        chips={[`${accounts.length} 个账号`, `今日 +${Math.round(todayTotal)} ${unit}`]}
        onBack={() => setSelected(null)}
        gear={gear}
      />
      {!checkinMeta && accountsLoading && <div style={subText}><Loader2 size={13} className="spin" /> 查询中…</div>}
      {!checkinMeta && !accountsLoading && accounts.length === 0 && (
        <div style={subText}>{card?.kind === 'status' ? card.statusText : '还没有账号'}</div>
      )}
      {checkinMeta && (
        <CheckinTool sessionPwd={sessionPwd} onUnlock={onUnlock ?? (() => {})} notify={notify} onOpenPool={onOpenPool} onlyPlatform={checkinMeta.id} />
      )}
      {!checkinMeta && selectedAccount && <button className="btn sm" style={{ marginBottom: 8 }} onClick={() => setSelectedAccount(null)}>← 返回账号列表</button>}
      {!checkinMeta && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 272px), 1fr))', gap: 14 }}>
        {accounts.filter(a => !selectedAccount || a.id === selectedAccount).map(a => (
          <button key={a.id} type="button" onClick={() => setSelectedAccount(a.id)} style={{ ...cardStyle, padding: 16, borderRadius: 16 }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{accountDisplayName(selected, a.id, a.label)}</div>
            <div style={{ ...subText, marginTop: 6 }}>{a.detail}</div>
          </button>
        ))}
      </div>}
      <AutomationCapsules items={autoItems} />
      {confirmTasks && (
        <div style={{ marginTop: 10, fontSize: 12.5, lineHeight: 1.6 }}>
          任务奖励靠事件链模拟客户端行为打分，收益最大、风控风险也最高，代价是账号本身。确认开启？
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="btn sm primary" onClick={() => {
              setConfirmTasks(false)
              updateSettings({ ...readPointsSettings(), tasksRiskAck: true, enabled: { ...readPointsSettings().enabled, tasks: true } })
            }}>确认开启</button>
            <button className="btn sm ghost" onClick={() => setConfirmTasks(false)}>取消</button>
          </div>
        </div>
      )}
      <EarningsFold
        totalText={`+${Math.round(todayTotal)} ${unit}`}
        entries={isWb
          ? todayEntries.slice().reverse().map(e => ({ name: e.account, what: e.action, amount: e.ok ? (e.points ? `+${e.points} ${unit}` : e.message) : `失败：${e.message}`, positive: !!e.points }))
          : checkinToday.map(i => ({ name: i.label, what: '每日签到', amount: i.message, positive: i.outcome === 'claimed' }))}
      />
    </ToolShell>
  )
}
