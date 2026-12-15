import { useState } from 'react'
import { currentAccountId, loadPinnedCurrent, savePinnedCurrent } from '../core/poolCore'
import { PinnedCurrentButton } from './PinnedCurrentButton'
import { AccountRemarkName } from './AccountRemarkName'
import { accountDisplayName } from '../core/poolCore'
import { listMarvisAccounts, loginMarvis, refreshMarvisWallet, removeMarvisAccount } from '../core/marvis'

/** Marvis 账户池管理（v0.1.638）：QQ/微信登录入池、钱包真值、模型清单。 */
export function MarvisPoolPanel({ notify }: { notify: (msg: string) => void }) {
  const [nonce, setNonce] = useState(0)
  const [busy, setBusy] = useState('')
  const [selectedIdRaw, setSelectedId] = useState<string | null>(null)
  const accounts = listMarvisAccounts()
  const selectedId = selectedIdRaw && accounts.some(a => a.id === selectedIdRaw) ? selectedIdRaw : null
  void nonce

  const doLogin = async (kind: 'qq' | 'wx') => {
    setBusy(kind)
    try {
      const r = await loginMarvis(kind)
      notify(r.updated ? `Marvis 账号「${r.meta.label}」凭据已更新` : `Marvis 账号「${r.meta.label}」已加入账户池`)
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy('')
      setNonce(n => n + 1)
    }
  }

  const refresh = async (id: string) => {
    setBusy(id)
    try { await refreshMarvisWallet(id) } catch (e) { notify(e instanceof Error ? e.message : String(e)) }
    setBusy('')
    setNonce(n => n + 1)
  }

  const fmt = (n: number) => n >= 10000 ? `${(n / 10000).toFixed(1)}万` : String(Math.round(n))

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <button className="btn primary" disabled={!!busy} onClick={() => void doLogin('qq')}>{busy === 'qq' ? '等待 QQ 登录…' : 'QQ 登录添加'}</button>
        <button className="btn" disabled={!!busy} onClick={() => void doLogin('wx')}>{busy === 'wx' ? '等待微信扫码…' : '微信扫码添加'}</button>
      </div>
      {!accounts.length && <div style={{ fontSize: 13, color: 'var(--text-3)' }}>还没有 Marvis 账号，点上方登录添加。</div>}
      <div style={{ display: 'grid', gap: 10, gridTemplateColumns: selectedId ? '1fr' : 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))' }}>
        {selectedId && <button className="btn sm" style={{ justifySelf: 'start' }} onClick={() => setSelectedId(null)}>← 返回账号列表</button>}
        {accounts.filter(a => !selectedId || a.id === selectedId).map(a => (
          <div key={a.id} onClick={() => setSelectedId(a.id)} style={{ border: `1px solid ${a.id === currentAccountId(accounts, 'marvis') ? '#7c3aed' : 'var(--border)'}`, borderRadius: 14, padding: 14, cursor: selectedId ? 'default' : 'pointer' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <AccountRemarkName platform="marvis" accountId={a.id} defaultName={a.label} onChange={() => setNonce(n => n + 1)} />
              {a.id === currentAccountId(accounts, 'marvis') && <span style={{ fontSize: 11, padding: '1px 8px', borderRadius: 999, background: 'rgba(124,58,237,.14)', color: '#7c3aed', fontWeight: 700 }}>使用中</span>}
              <span style={{ fontSize: 11, color: 'var(--text-3)' }}>{a.loginType === '1' ? 'QQ' : '微信'}</span>
              {a.needsRelogin && <span style={{ fontSize: 11, color: '#dc2626', fontWeight: 700 }}>需重新登录</span>}
              {a.cooldownUntil && a.cooldownUntil > Date.now() && <span style={{ fontSize: 11, color: '#d97706', fontWeight: 700 }}>冷却中</span>}
              <button className="btn sm" disabled={busy === a.id} onClick={() => void refresh(a.id)}>刷新额度</button>
              {a.needsRelogin && <button className="btn sm primary" disabled={!!busy} onClick={() => void doLogin(a.loginType === '1' ? 'qq' : 'wx')}>重新登录</button>}
              <PinnedCurrentButton platform="marvis" accountId={a.id} onChange={() => setNonce(n => n + 1)} />
              <button className="btn sm" onClick={() => { if (confirm(`移除 Marvis 账号「${accountDisplayName('marvis', a.id, a.label)}」？`)) { removeMarvisAccount(a.id); if (loadPinnedCurrent('marvis') === a.id) savePinnedCurrent('marvis', null); setNonce(n => n + 1) } }}>移除</button>
            </div>
            <div style={{ display: 'flex', gap: 18, marginTop: 10, flexWrap: 'wrap', fontSize: 13 }}>
              {a.wallet ? (<>
                <span>可用 <b>{fmt(a.wallet.avail)}</b></span>
                <span>已用 {fmt(a.wallet.used)}</span>
                <span>总量 {fmt(a.wallet.total)}</span>
                <span style={{ color: 'var(--text-3)' }}>{a.wallet.resetEstimated ? '预计' : ''} {new Date(a.wallet.resetAt).toLocaleString()} 重置</span>
              </>) : <span style={{ color: 'var(--text-3)' }}>额度未查询</span>}
            </div>
            {(a.walletError || a.lastError) && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 6 }}>{a.walletError ?? a.lastError}</div>}
          </div>
        ))}
      </div>
    </div>
  )
}
