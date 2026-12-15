import { useState } from 'react'
import { currentAccountId, loadPinnedCurrent, savePinnedCurrent } from '../core/poolCore'
import { PinnedCurrentButton } from './PinnedCurrentButton'
import { AccountRemarkName } from './AccountRemarkName'
import { accountDisplayName } from '../core/poolCore'
import {
  listAutoclawAccounts, autoclawSendCode, autoclawLoginWithCode, autoclawAddByPaste,
  refreshAutoclawWallet, removeAutoclawAccount, siteOf, maskPhoneLabel, autoclawAccountPhone,
} from '../core/autoclaw'

/** AutoClaw 账户池管理（v0.1.639）：国内短信登录、双站粘贴兜底、钱包五桶。 */
export function AutoclawPoolPanel({ notify }: { notify: (msg: string) => void }) {
  const [nonce, setNonce] = useState(0)
  const [busy, setBusy] = useState('')
  const [selectedIdRaw, setSelectedId] = useState<string | null>(null)
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [pasteSite, setPasteSite] = useState<'cn' | 'intl'>('cn')
  const [paste, setPaste] = useState('')
  const accounts = listAutoclawAccounts()
  const selectedId = selectedIdRaw && accounts.some(a => a.id === selectedIdRaw) ? selectedIdRaw : null
  void nonce
  const bump = () => setNonce(n => n + 1)

  const run = async (key: string, fn: () => Promise<string>) => {
    setBusy(key)
    try { notify(await fn()) } catch (e) { notify(e instanceof Error ? e.message : String(e)) }
    setBusy('')
    bump()
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        <input className="input" placeholder="国内手机号" value={phone} onChange={e => setPhone(e.target.value)} style={{ width: 160 }} />
        <button className="btn" disabled={!!busy} onClick={() => void run('send', async () => { await autoclawSendCode(phone); setCodeSent(true); return '验证码已发送' })}>
          {busy === 'send' ? '发送中…' : codeSent ? '重新发送验证码' : '发送验证码'}
        </button>
        <input className="input" placeholder="验证码" value={code} onChange={e => setCode(e.target.value)} style={{ width: 110 }} />
        <button className="btn primary" disabled={!!busy} onClick={() => void run('login', async () => {
          const r = await autoclawLoginWithCode(phone, code)
          return r.updated ? `AutoClaw 账号「${r.meta.label}」凭据已更新` : `AutoClaw 账号「${r.meta.label}」已加入账户池`
        })}>{busy === 'login' ? '登录中…' : '短信登录添加'}</button>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        <select className="input" value={pasteSite} onChange={e => setPasteSite(e.target.value as 'cn' | 'intl')} style={{ width: 130 }}>
          <option value="cn">国内站</option>
          <option value="intl">国际站</option>
        </select>
        <input className="input" placeholder="粘贴 access token 或 JSON" value={paste} onChange={e => setPaste(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
        <button className="btn" disabled={!!busy || !paste.trim()} onClick={() => void run('paste', async () => {
          const r = await autoclawAddByPaste(pasteSite, paste)
          setPaste('')
          return `AutoClaw 账号「${r.meta.label}」已加入账户池`
        })}>粘贴添加</button>
      </div>
      {!accounts.length && <div style={{ fontSize: 13, color: 'var(--text-3)' }}>还没有 AutoClaw 账号。</div>}
      <div style={{ display: 'grid', gap: 10, gridTemplateColumns: selectedId ? '1fr' : 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))' }}>
        {selectedId && <button className="btn sm" style={{ justifySelf: 'start' }} onClick={() => setSelectedId(null)}>← 返回账号列表</button>}
        {accounts.filter(a => !selectedId || a.id === selectedId).map(a => (
          <div key={a.id} onClick={() => setSelectedId(a.id)} style={{ border: `1px solid ${a.id === currentAccountId(accounts, 'autoclaw') ? '#7c3aed' : 'var(--border)'}`, borderRadius: 14, padding: 14, cursor: selectedId ? 'default' : 'pointer' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <AccountRemarkName platform="autoclaw" accountId={a.id} defaultName={maskPhoneLabel(a.label)} onChange={bump} />
              {a.id === currentAccountId(accounts, 'autoclaw') && <span style={{ fontSize: 11, padding: '1px 8px', borderRadius: 999, background: 'rgba(124,58,237,.14)', color: '#7c3aed', fontWeight: 700 }}>使用中</span>}
              <span style={{ fontSize: 11, color: 'var(--text-3)' }}>{siteOf(a.site).name}</span>
              {a.needsRelogin && <span style={{ fontSize: 11, color: '#dc2626', fontWeight: 700 }}>需重新登录</span>}
              {a.cooldownUntil && a.cooldownUntil > Date.now() && <span style={{ fontSize: 11, color: '#d97706', fontWeight: 700 }}>冷却中</span>}
              <button className="btn sm" disabled={busy === a.id} onClick={() => void run(a.id, async () => { await refreshAutoclawWallet(a.id); return '额度已刷新' })}>刷新额度</button>
              {a.needsRelogin && <button className="btn sm primary" disabled={!!busy} onClick={() => void run(`relogin:${a.id}`, async () => { const ph = await autoclawAccountPhone(a.id); if (!ph) throw new Error('没存手机号，在上方输入手机号短信登录即可'); setPhone(ph); await autoclawSendCode(ph); setCodeSent(true); return `验证码已发到 ${maskPhoneLabel(ph)}，填上方验证码点短信登录` })}>重新登录</button>}
              <PinnedCurrentButton platform="autoclaw" accountId={a.id} onChange={() => bump()} />
              <button className="btn sm" onClick={() => { if (confirm(`移除 AutoClaw 账号「${accountDisplayName('autoclaw', a.id, a.label)}」？`)) { removeAutoclawAccount(a.id); if (loadPinnedCurrent('autoclaw') === a.id) savePinnedCurrent('autoclaw', null); bump() } }}>移除</button>
            </div>
            <div style={{ display: 'flex', gap: 16, marginTop: 10, flexWrap: 'wrap', fontSize: 13 }}>
              {a.wallet ? (<>
                <span>总积分 <b>{Math.round(a.wallet.total).toLocaleString()}</b></span>
                              </>) : <span style={{ color: 'var(--text-3)' }}>额度未查询</span>}
            </div>
            {(a.walletError || a.lastError) && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 6 }}>{a.walletError ?? a.lastError}</div>}
          </div>
        ))}
      </div>
    </div>
  )
}
