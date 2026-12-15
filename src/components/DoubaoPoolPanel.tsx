import { useEffect, useState } from 'react'
import { currentAccountId, loadPinnedCurrent, savePinnedCurrent } from '../core/poolCore'
import { PinnedCurrentButton } from './PinnedCurrentButton'
import { AccountRemarkName } from './AccountRemarkName'
import { accountDisplayName } from '../core/poolCore'
import { getPlatformEnabled, setPlatformEnabled } from '../core/checkinPlatforms'
import { getAutoCheckinEnabled, setAutoCheckinEnabled } from '../core/checkinRun'
import {
  listDoubaoAccounts, loginDoubao, refreshDoubaoQuota, refreshAllDoubaoQuotas,
  removeDoubaoAccount, doubaoLoginSupported,
} from '../core/doubaoPool'

/** 豆包账户池管理（v0.1.640）：与签到中心共用账号，登录获取 + 额度窗口。 */
export function DoubaoPoolPanel({ notify }: { notify: (msg: string) => void }) {
  const [nonce, setNonce] = useState(0)
  const [busy, setBusy] = useState('')
  const [selectedIdRaw, setSelectedId] = useState<string | null>(null)
  const accounts = listDoubaoAccounts()
  const selectedId = selectedIdRaw && accounts.some(a => a.id === selectedIdRaw) ? selectedIdRaw : null
  void nonce
  const bump = () => setNonce(n => n + 1)

  useEffect(() => { void refreshAllDoubaoQuotas().then(bump) }, [])

  const doLogin = async (existingId?: string) => {
    setBusy(existingId ?? 'login')
    try {
      const r = await loginDoubao(existingId)
      notify(r.updated ? `豆包账号「${r.label}」凭据已更新` : `豆包账号「${r.label}」已加入账户池`)
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e))
    }
    setBusy('')
    bump()
  }

  return (
    <div>
      {doubaoLoginSupported()
        ? <button className="btn primary" disabled={!!busy} onClick={() => void doLogin()} style={{ marginBottom: 14 }}>{busy === 'login' ? '等待豆包登录…' : '登录获取添加'}</button>
        : <div style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 14 }}>网页版不支持登录获取，请在桌面或手机 App 登录，或到积分自动化粘贴添加。</div>}
      {!accounts.length && <div style={{ fontSize: 13, color: 'var(--text-3)' }}>还没有豆包账号。</div>}
      <div style={{ display: 'grid', gap: 10, gridTemplateColumns: selectedId ? '1fr' : 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))' }}>
        {selectedId && <button className="btn sm" style={{ justifySelf: 'start' }} onClick={() => setSelectedId(null)}>← 返回账号列表</button>}
        {accounts.filter(a => !selectedId || a.id === selectedId).map(a => (
          <div key={a.id} onClick={() => setSelectedId(a.id)} style={{ border: `1px solid ${a.id === currentAccountId(accounts, 'doubao') ? '#7c3aed' : 'var(--border)'}`, borderRadius: 14, padding: 14, cursor: selectedId ? 'default' : 'pointer' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <AccountRemarkName platform="doubao" accountId={a.id} defaultName={a.label} onChange={bump} />
              {a.id === currentAccountId(accounts, 'doubao') && <span style={{ fontSize: 11, padding: '1px 8px', borderRadius: 999, background: 'rgba(124,58,237,.14)', color: '#7c3aed', fontWeight: 700 }}>使用中</span>}
              {a.quota?.plan && <span style={{ fontSize: 11, color: 'var(--text-3)' }}>{a.quota.plan}</span>}
              <button className="btn sm" disabled={busy === a.id} onClick={() => { setBusy(a.id); void refreshDoubaoQuota(a.id).catch(e => notify(e instanceof Error ? e.message : String(e))).finally(() => { setBusy(''); bump() }) }}>刷新额度</button>
              {doubaoLoginSupported() && <button className="btn sm" disabled={!!busy} onClick={() => void doLogin(a.id)}>重新登录</button>}
              <PinnedCurrentButton platform="doubao" accountId={a.id} onChange={() => bump()} />
              <button className="btn sm" onClick={() => { if (confirm(`移除豆包账号「${accountDisplayName('doubao', a.id, a.label)}」？签到中心同账号也会移除。`)) { removeDoubaoAccount(a.id); if (loadPinnedCurrent('doubao') === a.id) savePinnedCurrent('doubao', null); bump() } }}>移除</button>
            </div>
            <div style={{ display: 'flex', gap: 16, marginTop: 10, flexWrap: 'wrap', fontSize: 13 }}>
              {a.quota?.windows.length
                ? a.quota.windows.map(w => (
                  <span key={w.label}>{w.label} 已用 <b>{Math.round(w.usedPercent)}%</b>{w.resetsAt ? <span style={{ color: 'var(--text-3)' }}> · {new Date(w.resetsAt).toLocaleString()} 重置</span> : null}</span>
                ))
                : <span style={{ color: 'var(--text-3)' }}>额度未查询</span>}
            </div>
            {a.error && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 6 }}>{a.error}</div>}
            {selectedId === a.id && (
              <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 10 }} onClick={e => e.stopPropagation()}>
                <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>赚积分 · 每日签到</div>
                <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                  <input type="checkbox" checked={getPlatformEnabled('doubao') && getAutoCheckinEnabled()} onChange={e => { setPlatformEnabled('doubao', e.target.checked); setAutoCheckinEnabled(e.target.checked); bump() }} />
                  每日签到
                </label>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
