import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { ToolShell } from './WorkshopView'
import { WbPoolPanel } from './WbPoolTool'
import { LegacyMigrationBanner } from './LegacyMigrationBanner'
import { listPoolMeta, getPoolState } from '../core/wbPool'
import { MarvisPoolPanel } from './MarvisPoolPanel'
import { listMarvisAccounts } from '../core/marvis'
import { AutoclawPoolPanel } from './AutoclawPoolPanel'
import { listAutoclawAccounts } from '../core/autoclaw'
import { DoubaoPoolPanel } from './DoubaoPoolPanel'
import { listDoubaoAccounts } from '../core/doubaoPool'

/**
 * AI 账户池（v0.1.615 卡片式）：国内/国外分组、横向排列卡片，卡带
 * 账号数/状态/积分，点卡进管理；解释小字删。九卡全部真状态。
 */
export function AccountPoolTool({ sessionPwd, onUnlock, notify, onBack, onOpenAgents }: {
  sessionPwd: string
  onUnlock: (pwd: string) => void
  notify: (msg: string) => void
  onBack: () => void
  onOpenAgents: () => void
}) {
  const [view, setView] = useState<'home' | 'wbpool' | 'marvis' | 'autoclaw' | 'doubao' | 'kimi' | 'qwen' | 'antigravity' | 'codex'>('home')
  const metas = listPoolMeta()
  const state = getPoolState()
  const now = Date.now()
  const usable = metas.filter(m => {
    const s = state[m.id]
    return !s?.disabled && !s?.revoked && !(s?.cooldownUntil && s.cooldownUntil > now)
  }).length
  const credits = metas.reduce((a, m) => a + (state[m.id]?.creditRemain ?? 0), 0)
  const creditsKnown = metas.some(m => state[m.id]?.creditRemain !== undefined)

  if (view === 'wbpool') {
    return (
      <ToolShell wide title="WorkBuddy 账号池" desc="" onBack={() => setView('home')}>
        <LegacyMigrationBanner sessionPwd={sessionPwd} onUnlock={onUnlock} />
        <WbPoolPanel sessionPwd={sessionPwd} onUnlock={onUnlock} notify={notify} />
      </ToolShell>
    )
  }

  if (view === 'marvis') {
    return (
      <ToolShell wide title="Marvis 账号池" desc="" onBack={() => setView('home')}>
        <MarvisPoolPanel notify={notify} />
      </ToolShell>
    )
  }

  if (view === 'autoclaw') {
    return (
      <ToolShell wide title="AutoClaw 账号池" desc="" onBack={() => setView('home')}>
        <AutoclawPoolPanel notify={notify} />
      </ToolShell>
    )
  }

  if (view === 'doubao') {
    return (
      <ToolShell wide title="豆包账号池" desc="" onBack={() => setView('home')}>
        <DoubaoPoolPanel notify={notify} />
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
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>{cards}</div>
    </div>
  )

  return (
    <ToolShell wide title="AI 账户池" desc="" onBack={onBack}>
      {row('国内', [
        card('WorkBuddy 账号池',
          [['账号', String(metas.length)], ['可用', String(usable)], ['积分', creditsKnown ? Math.round(credits).toLocaleString() : '—']],
          metas.length ? '已接入' : '未添加', metas.length > 0, () => setView('wbpool')),
        (() => { const ac = listAutoclawAccounts(); const total = ac.reduce((a, m) => a + (m.wallet?.total ?? 0), 0); const known = ac.some(m => m.wallet); return card('AutoClaw', [['账号', String(ac.length)], ['积分', known ? Math.round(total).toLocaleString() : '—']], ac.length ? '已接入' : '未添加', ac.length > 0, () => setView('autoclaw')) })(),
        (() => { const mv = listMarvisAccounts(); const avail = mv.reduce((a, m) => a + (m.wallet?.avail ?? 0), 0); const known = mv.some(m => m.wallet); return card('Marvis', [['账号', String(mv.length)], ['可用额度', known ? (avail >= 10000 ? `${(avail / 10000).toFixed(1)}万` : String(Math.round(avail))) : '—']], mv.length ? '已接入' : '未添加', mv.length > 0, () => setView('marvis')) })(),
        (() => { const db = listDoubaoAccounts(); return card('豆包', [['账号', String(db.length)], ['额度', db.some(a => a.quota) ? '已查询' : '—']], db.length ? '已接入' : '未添加', db.length > 0, () => setView('doubao')) })(),
        card('Kimi Code', [['账号', '自身登录'], ['额度', 'Plus 周额度']], '工作台派活', true, () => setView('kimi')),
        card('Qwen Code', [['账号', '自身登录'], ['额度', '订阅为准']], '工作台派活', true, () => setView('qwen')),
      ])}
      {row('国外', [
        card('Antigravity', [['账号', '自身登录'], ['额度', '官方为准']], '账号登录', true, () => setView('antigravity')),
        card('Codex', [['账号', '自身登录'], ['额度', '官方为准']], '账号登录', true, () => setView('codex')),
        card('Zen / Kilo 免费车道', [['账号', '免 Key'], ['状态', '免费链']], '已接入', true,
          () => notify('免费车道在 AI 助手免费分类里选用，断路器状态在账户池管理页查看')),
      ])}
    </ToolShell>
  )
}
