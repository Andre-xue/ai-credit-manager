import { describe, expect, it } from 'vitest'
import { CHECKIN_PLATFORMS, TOKEN_PLATFORM_IDS, platformMeta } from './checkinPlatforms'
import { extractCredential, extractCredentialFromString } from './checkinLogin'

describe('签到登录获取配置', () => {
  it('Cookie 类平台都有登录配置，Qoder PAT 不提供', () => {
    for (const id of TOKEN_PLATFORM_IDS) {
      const login = platformMeta(id).login
      if (id.startsWith('qoder')) expect(login).toBeUndefined()
      else {
        expect(login, id).toBeTruthy()
        expect(login!.loginUrl.startsWith('https://')).toBe(true)
        expect(login!.allowedHosts.length).toBeGreaterThan(0)
        if (login!.mode === 'value') expect(login!.cookieNames?.length).toBeGreaterThan(0)
        else expect(login!.requiredAny?.length).toBeGreaterThan(0)
      }
    }
    expect(CHECKIN_PLATFORMS.find(p => p.id === 'teleagent')!.login!.cookieNames).toEqual(['operationToken'])
  })
  it('value 提取目标 cookie，缺失返回 null', () => {
    const cfg = platformMeta('teleagent').login!
    expect(extractCredential(cfg, [{ name: 'a', value: '1' }, { name: 'operationToken', value: 'tok' }])).toBe('tok')
    expect(extractCredential(cfg, [{ name: 'a', value: '1' }])).toBeNull()
    expect(extractCredentialFromString(cfg, 'a=1; operationToken=tok2')).toBe('tok2')
  })
  it('whole 组装整串且必须含必需 cookie', () => {
    const cfg = platformMeta('dumate').login!
    expect(extractCredential(cfg, [{ name: 'x', value: '1' }])).toBeNull()
    expect(extractCredential(cfg, [{ name: 'bce-user-info', value: 'c' }, { name: 'x', value: '1' }])).toBe('bce-user-info=c; x=1')
    const db = platformMeta('doubao').login!
    expect(extractCredentialFromString(db, 'ttwid=1; sessionid=s')).toBe('ttwid=1; sessionid=s')
  })
})

describe('upsert 更新而非重复添加', () => {
  it('同名/id 更新凭据', async () => {
    const store = new Map<string, string>()
    ;(globalThis as unknown as { localStorage: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v) },
      removeItem: (k: string) => { store.delete(k) },
      clear: () => store.clear(),
    }
    const { upsertTokenAccount, listTokenMeta, loadTokenSecret } = await import('./tokenPool')
    const a = await upsertTokenAccount('teleagent', 'andre', 'old')
    expect(a.updated).toBe(false)
    const b = await upsertTokenAccount('teleagent', 'andre', 'new')
    expect(b.updated).toBe(true)
    expect(listTokenMeta('teleagent')).toHaveLength(1)
    expect(await loadTokenSecret('teleagent', a.meta.id)).toBe('new')
    const c = await upsertTokenAccount('teleagent', '改名也不新增', 'newer', a.meta.id)
    expect(c.updated).toBe(true)
    expect(listTokenMeta('teleagent')).toHaveLength(1)
  })
})
