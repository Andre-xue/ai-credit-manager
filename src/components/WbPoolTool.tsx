import { useCallback, useEffect, useRef, useState } from 'react'
import { CalendarCheck, Loader2, Pin, PinOff, Play, Power, RefreshCw, Send, Trash2, UserPlus, XCircle } from 'lucide-react'
import { LegacyMigrationBanner } from './LegacyMigrationBanner'
import { openExternal } from '../core/openExternal'
import { workbuddyBegin, workbuddyPoll, type WorkbuddyFlow } from '../core/checkin'
import { recordCheckinOutcome } from '../core/checkinRun'
import {
  listPoolMeta, addPoolAccount, removePoolAccount, poolCredBox, migrateLegacyWorkbuddyCred,
  getPoolState, patchPoolState, poolModels, poolChat, poolAccountStatuses, poolClaimOne,
  getPoolModelPref, orderPoolCandidates, poolCredits, runPoolKeepalive,
  type PoolAccountMeta, type PoolAccountState, type PoolAccountStatus, type PoolCreditInfo,
} from '../core/wbPool'
import { loadPoolLedger, summarizePoolLedger, loadPinnedCurrent, savePinnedCurrent } from '../core/poolCore'
import { AccountRemarkName } from './AccountRemarkName'
import { PinnedCurrentButton } from './PinnedCurrentButton'
import { allLaneBreakers, clearLaneBreaker } from '../core/freeLane'
import { POINTS_JOBS, POINTS_AUTO_EVENT, readPointsSettings, savePointsSettings, togglePointsJobSettings, type PointsAutoSettings, type PointsJob } from '../core/pointsAuto'

/**
 * WorkBuddy 账号池管理（v0.1.359 上线；v0.1.488 从工坊独立页迁入「每日签到」页的
 * 账号池页签）：OAuth 授权入池、多账号状态总览、对话轮换/失败切换的测试台。
 * 池同时供工坊工具的「WorkBuddy 账号池」路线与每日签到使用；存储与凭据不动。
 */
export function WbPoolPanel({ sessionPwd, onUnlock, notify }: {
  sessionPwd: string
  onUnlock: (pwd: string) => void
  notify: (msg: string) => void
}) {
  const [metas, setMetas] = useState<PoolAccountMeta[]>([])
  const [poolState, setPoolState] = useState<Record<string, PoolAccountState>>({})
  const [expires, setExpires] = useState<Record<string, number>>({})
  const [statuses, setStatuses] = useState<PoolAccountStatus[]>([])
  const [busy, setBusy] = useState('')
  const [authing, setAuthing] = useState(false)
  const [testInput, setTestInput] = useState('你好，简单介绍一下你自己')
  const [testReply, setTestReply] = useState('')
  const [testMeta, setTestMeta] = useState('')
  const [selectedIdRaw, setSelectedId] = useState<string | null>(null)
  const [pointsSettings, setPointsSettings] = useState<PointsAutoSettings>(() => readPointsSettings())
  useEffect(() => {
    const refresh = () => setPointsSettings(readPointsSettings())
    window.addEventListener(POINTS_AUTO_EVENT, refresh)
    return () => window.removeEventListener(POINTS_AUTO_EVENT, refresh)
  }, [])
  const toggleJob = (job: PointsJob, on: boolean) => {
    const r = togglePointsJobSettings(readPointsSettings(), job, on)
    if (r.needsConfirm) {
      if (!confirm('任务奖励靠事件链打分领奖，风险最高。确认开启？')) return
      const next = { ...readPointsSettings(), tasksRiskAck: true, enabled: { ...readPointsSettings().enabled, tasks: true } }
      savePointsSettings(next); setPointsSettings(next); return
    }
    savePointsSettings(r.settings); setPointsSettings(r.settings)
  }
  const [credits, setCredits] = useState<PoolCreditInfo[]>([])
  const [breakers, setBreakers] = useState(allLaneBreakers)
  const ledger = summarizePoolLedger(loadPoolLedger())
  const pollRef = useRef<number | null>(null)

  const reloadLocal = useCallback(() => {
    setMetas(listPoolMeta())
    setPoolState(getPoolState())
  }, [])

  const loadExpires = useCallback(async (pwd: string, list: PoolAccountMeta[]) => {
    const out: Record<string, number> = {}
    for (const m of list) {
      const cred = await poolCredBox(m.id, pwd).load()
      if (cred) out[m.id] = cred.expiresAt
    }
    setExpires(out)
  }, [])

  const refreshStatuses = useCallback(async () => {
    setBusy('status')
    try {
      void runPoolKeepalive(sessionPwd).catch(() => [])
      setCredits(await poolCredits(sessionPwd).catch(() => []))
      setBreakers(allLaneBreakers())
      setStatuses(await poolAccountStatuses(sessionPwd))
      // 状态刷新可能刚轮换过 token，顺手预热模型目录缓存（选择器组件自己读缓存）
      await poolModels(sessionPwd).catch(() => [])
    }
    finally { setBusy('') }
  }, [sessionPwd])

  useEffect(() => {
    reloadLocal()
    let dead = false
    void (async () => {
      await migrateLegacyWorkbuddyCred(sessionPwd || undefined).catch(() => false)
      if (dead) return
      reloadLocal()
      const list = listPoolMeta()
      void loadExpires(sessionPwd, list)
      await refreshStatuses()
      if (dead) return
      await poolModels(sessionPwd).catch(() => [])
    })()
    return () => { dead = true }
  }, [sessionPwd, reloadLocal, loadExpires, refreshStatuses])

  useEffect(() => () => { if (pollRef.current) window.clearInterval(pollRef.current) }, [])

  // 与迷你窗/签到页同步：窗口重新聚焦或签到留痕变化时重查状态
  useEffect(() => {
    const onWake = () => {
      reloadLocal()
      void loadExpires(sessionPwd, listPoolMeta())
      void refreshStatuses()
    }
    const onStorage = (e: StorageEvent) => { if (e.key === 'acm.checkin.lastRun.v1') onWake() }
    window.addEventListener('focus', onWake)
    window.addEventListener('storage', onStorage)
    window.addEventListener('acm-checkin-done', onWake)
    return () => {
      window.removeEventListener('focus', onWake)
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('acm-checkin-done', onWake)
    }
  }, [sessionPwd, reloadLocal, loadExpires, refreshStatuses])

  const startAuth = async () => {
    setBusy('auth')
    try {
      const flow: WorkbuddyFlow = await workbuddyBegin()
      setAuthing(true)
      await openExternal(flow.authUrl)
      const deadline = Date.now() + 5 * 60 * 1000
      const timer = window.setInterval(() => {
        if (Date.now() > deadline) {
          window.clearInterval(timer); setAuthing(false); notify('等待授权超时，请重试'); return
        }
        void workbuddyPoll(flow).then(async cred => {
          if (!cred) return
          window.clearInterval(timer)
          setAuthing(false)
          const meta = await addPoolAccount(cred, sessionPwd)
          notify(`已入池：${meta.label}`)
          reloadLocal()
          void loadExpires(sessionPwd, listPoolMeta())
          void refreshStatuses()
        }).catch(e => {
          window.clearInterval(timer); setAuthing(false)
          notify(e instanceof Error ? e.message : '授权失败')
        })
      }, 3000)
      pollRef.current = timer
    } catch (e) {
      notify(e instanceof Error ? e.message : '发起授权失败')
    } finally { setBusy('') }
  }

  const claim = async (id: string, label: string) => {
    setBusy(`claim:${id}`)
    try {
      const r = await poolClaimOne(sessionPwd, id)
      recordCheckinOutcome({ label: `WorkBuddy · ${label}`, outcome: 'claimed', message: r.message, points: r.points })
      notify(`${label}：${r.message}`)
      void refreshStatuses()
    } catch (e) { notify(e instanceof Error ? e.message : '签到失败') } finally { setBusy('') }
  }

  const runTest = async () => {
    if (!testInput.trim()) return
    setBusy('test'); setTestReply(''); setTestMeta('')
    try {
      const r = await poolChat(sessionPwd, [{ role: 'user', content: testInput.trim() }], { model: getPoolModelPref() || undefined })
      setTestReply(r.text)
      setTestMeta(`由「${r.accountLabel}」应答 · 模型 ${r.model}`)
    } catch (e) {
      notify(e instanceof Error ? e.message : '调用失败')
      reloadLocal()
    } finally { setBusy('') }
  }

  const statusOf = (id: string) => statuses.find(s => s.meta.id === id)
  // 三态展示（v0.1.488）：轮换顺序第一位 = 使用中，其余可用 = 待命，冷却中带剩余时间；
  // 停用/异常是既有真实状态，保留不藏。顺序口径与 orderPoolCandidates 一致，只做展示、不改轮换行为。
  const selectedId = selectedIdRaw && metas.some(x => x.id === selectedIdRaw) ? selectedIdRaw : null
  const currentId = orderPoolCandidates(metas, poolState, Date.now()).ready[0]?.id

  return (
    <>
      <LegacyMigrationBanner sessionPwd={sessionPwd} onUnlock={onUnlock} />

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
        {credits.length > 0 && (
          <span style={{ fontSize: 13 }}>
            池积分合计 <b>{Math.round(credits.reduce((a, c) => a + (c.summary?.totalRemain ?? 0), 0)).toLocaleString()}</b>
            {credits.some(c => (c.summary?.expiringSoon ?? 0) > 0) && (
              <span style={{ color: '#d97706' }}> · 3 天内到期 {Math.round(credits.reduce((a, c) => a + (c.summary?.expiringSoon ?? 0), 0)).toLocaleString()}</span>
            )}
          </span>
        )}
        {ledger.calls > 0 && (
          <span style={{ fontSize: 12.5, color: 'var(--text-3)' }}>
            池账本：{ledger.rounds} 轮 · {ledger.calls} 次调用 · 成功 {ledger.okCalls} · 换号救回 {ledger.rescued}
            {ledger.byAccount.length ? ` · ${ledger.byAccount.slice(0, 3).map(a => `${a.label} ${a.ok}/${a.calls}`).join('、')}` : ''}
          </span>
        )}
      </div>
      {(breakers.zen || breakers.kilo) && (
        <div style={{ fontSize: 12.5, marginBottom: 12, border: '1px solid var(--border)', borderRadius: 12, padding: '8px 12px', background: 'var(--panel)' }}>
          {(['zen', 'kilo'] as const).filter(k => breakers[k]).map(k => (
            <div key={k} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span style={{ flex: 1 }}>{k === 'zen' ? 'Zen' : 'Kilo'} 免费车道断路器：{breakers[k]!.reason}</span>
              <button className="btn sm" onClick={() => { clearLaneBreaker(k); setBreakers(allLaneBreakers()); notify('已清窗，下一次调用将真实重试') }}>换出口后清窗重试</button>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn primary" disabled={authing || busy === 'auth'} onClick={() => void startAuth()}>
          {authing || busy === 'auth' ? <Loader2 size={15} className="spin" /> : <UserPlus size={15} />} {authing ? '等待浏览器授权…' : '添加 WorkBuddy 账号'}
        </button>
        <button className="btn" disabled={busy === 'status'} onClick={() => void refreshStatuses()}>
          {busy === 'status' ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />} 刷新全部状态
        </button>
        <span style={{ fontSize: 12.5, color: 'var(--text-3)' }}>
          共 {metas.length} 个账号
          {(() => { const cool = metas.filter(m => (poolState[m.id]?.cooldownUntil ?? 0) > Date.now()).length; const off = metas.filter(m => poolState[m.id]?.disabled).length; return ` · 可用 ${metas.length - cool - off}${cool ? ` · 冷却 ${cool}` : ''}${off ? ` · 停用 ${off}` : ''}` })()}
          （换号登录确认即可再加）
        </span>
      </div>

      {selectedId && <button className="btn sm" style={{ marginTop: 12 }} onClick={() => setSelectedId(null)}>← 返回账号列表</button>}
      <div style={{ marginTop: 12, display: 'grid', gap: 10, gridTemplateColumns: selectedId ? '1fr' : 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))' }}>
        {metas.filter(m => !selectedId || m.id === selectedId).map(m => {
          const st = poolState[m.id] ?? {}
          const info = statusOf(m.id)
          const exp = expires[m.id]
          const cooling = (st.cooldownUntil ?? 0) > Date.now()
          const coolLeftMin = cooling ? Math.max(1, Math.ceil((st.cooldownUntil! - Date.now()) / 60000)) : 0
          const iconBtn: React.CSSProperties = { padding: '4px 7px' }
          return (
            <div key={m.id} onClick={() => setSelectedId(m.id)} style={{ padding: 14, border: `1px solid ${m.id === currentId ? '#7c3aed' : 'var(--border)'}`, borderRadius: 14, background: 'var(--panel)', opacity: st.disabled ? 0.55 : 1, cursor: selectedId ? 'default' : 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ flexShrink: 0, fontSize: 11, padding: '1px 8px', borderRadius: 999, background: 'var(--panel-2)', color: st.disabled ? 'var(--text-3)' : cooling ? '#d97706' : info?.error ? 'var(--danger, #d33)' : m.id === currentId ? '#16a34a' : 'var(--text-3)' }}>
                  {st.disabled ? '已停用' : cooling ? `冷却中 · 剩 ${coolLeftMin} 分钟` : info?.error ? '异常' : m.id === currentId ? '使用中' : '待命'}
                </span>
                <span style={{ maxWidth: '38%', display: 'inline-flex', minWidth: 0 }}><AccountRemarkName platform="workbuddy" accountId={m.id} defaultName={m.label} onChange={reloadLocal} /></span>
                {m.uid && <span style={{ fontSize: 11, color: 'var(--text-3)' }}>…{m.uid.slice(-6)}</span>}
                {st.pinned && <span className="ws-tag">置顶</span>}
                <span style={{ fontSize: 12, color: 'var(--text-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {info?.error ? `签到查询失败：${info.error}` : info?.status ? `${info.status.message}${info.status.streakDays > 0 ? ` · 连签 ${info.status.streakDays} 天` : ''}` : ''}
                  {exp ? ` · 令牌 ${new Date(exp).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })} 到期` : ''}
                  {st.lastUsedAt ? ` · 最近调用 ${new Date(st.lastUsedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}` : ''}
                  {cooling ? ` · 冷却至 ${new Date(st.cooldownUntil!).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}` : ''}
                </span>
                <span style={{ marginLeft: 'auto', display: 'flex', gap: 4, flexShrink: 0 }}>
                  {info?.status?.state === 'claimable' && (
                    <button className="btn sm primary" disabled={busy === `claim:${m.id}`} onClick={() => void claim(m.id, m.label)}>
                      {busy === `claim:${m.id}` ? <Loader2 size={14} className="spin" /> : <CalendarCheck size={14} />} 签到{info.status.points ? ` +${info.status.points}` : ''}
                    </button>
                  )}
                  <PinnedCurrentButton platform="workbuddy" accountId={m.id} onChange={reloadLocal} />
                  <button className="btn sm ghost" style={iconBtn} title={st.pinned ? '取消置顶' : '置顶优先'} onClick={() => { patchPoolState(m.id, { pinned: !st.pinned }); reloadLocal() }}>
                    {st.pinned ? <PinOff size={14} /> : <Pin size={14} />}
                  </button>
                  <button className="btn sm ghost" style={iconBtn} title={st.disabled ? '启用' : '停用'} onClick={() => { patchPoolState(m.id, { disabled: !st.disabled }); reloadLocal() }}>
                    <Power size={14} />
                  </button>
                  {cooling && (
                    <button className="btn sm ghost" style={iconBtn} title="清除冷却" onClick={() => { patchPoolState(m.id, { cooldownUntil: undefined }); reloadLocal() }}>
                      <XCircle size={14} />
                    </button>
                  )}
                  <button className="btn sm ghost" style={iconBtn} title="移出池子" onClick={() => { removePoolAccount(m.id); if (loadPinnedCurrent('workbuddy') === m.id) savePinnedCurrent('workbuddy', null); reloadLocal(); notify('已移出池子（本机凭据已删除）') }}>
                    <Trash2 size={14} />
                  </button>
                </span>
              </div>
              {st.lastError && <div style={{ fontSize: 12, color: 'var(--danger, #d33)', marginTop: 3 }}>最近错误：{st.lastError}</div>}
              {selectedId === m.id && (
                <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 10 }} onClick={e => e.stopPropagation()}>
                  <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>赚积分 · 积分自动化</div>
                  <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                    {POINTS_JOBS.map(j => (
                      <label key={j.id} style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                        <input type="checkbox" checked={pointsSettings.enabled[j.id]} onChange={e => toggleJob(j.id, e.target.checked)} />
                        {j.name}
                      </label>
                    ))}
                  </div>
                </div>
              )}
              {(() => {
                const ci = credits.find(c => c.meta.id === m.id)
                return (
                  <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 3, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                    {ci?.error && <span>积分查询失败：{ci.error}</span>}
                    {ci?.summary && <span>积分 <b style={{ color: 'var(--text)' }}>{Math.round(ci.summary.totalRemain).toLocaleString()}</b>
                                          </span>}
                    <label style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                      留底积分
                      <input className="input" type="number" min={0} style={{ width: 72, padding: '2px 6px' }}
                        defaultValue={st.reserveCredits ?? ''} placeholder="不限"
                        onBlur={e => { const v = Number(e.target.value); patchPoolState(m.id, { reserveCredits: v > 0 ? v : undefined }); reloadLocal(); notify(v > 0 ? `「${m.label}」余额 ≤ ${v} 时不派活` : `「${m.label}」留底积分已取消`) }} />
                    </label>
                    {st.revoked && <span style={{ color: 'var(--danger, #d33)' }}>登录疑似被撤销，请重新添加授权</span>}
                  </div>
                )
              })()}
            </div>
          )
        })}
        {metas.length === 0 && sessionPwd && (
          <div className="ws-result">池子还是空的：点上方「添加 WorkBuddy 账号」，在浏览器里登录确认，账号就入池了。有多个号就重复添加（每次在浏览器里换号登录）。</div>
        )}
      </div>

      {metas.length > 0 && (
        <div style={{ marginTop: 16, borderTop: '1px solid var(--border)', paddingTop: 14 }}>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <input className="input" style={{ flex: 1 }} value={testInput} onChange={e => setTestInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') void runTest() }} placeholder="给池子发一句话试试" />
            <button className="btn primary" disabled={busy === 'test'} onClick={() => void runTest()}>
              {busy === 'test' ? <Loader2 size={15} className="spin" /> : <Send size={15} />} 发送测试
            </button>
          </div>
          {testMeta && <div style={{ fontSize: 12.5, color: 'var(--text-3)', marginTop: 8 }}><Play size={12} style={{ verticalAlign: -1 }} /> {testMeta}</div>}
          {testReply && <div className="ws-result" style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{testReply}</div>}
        </div>
      )}

    </>
  )
}
