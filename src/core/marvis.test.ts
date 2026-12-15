import { describe, expect, it } from 'vitest'
import { md5Hex, parseMarvisCallback, parseMarvisSse, parseMarvisWallet, parseSetCookies, marvisAuthorizeUrl, marvisBusinessHeaders, marvisSignature, MARVIS_MODELS, type MarvisSecret } from './marvis'

describe('marvis md5', () => {
  it('known vectors', () => {
    expect(md5Hex('')).toBe('d41d8cd98f00b204e9800998ecf8427e')
    expect(md5Hex('abc')).toBe('900150983cd24fb0d6963f7d28e17f72')
    expect(md5Hex('The quick brown fox jumps over the lazy dog')).toBe('9e107d9d372bb6826bd81d3542a419d6')
  })
})

describe('marvis login helpers', () => {
  it('authorize urls carry fixed redirect', () => {
    expect(marvisAuthorizeUrl('qq', 'a'.repeat(32))).toContain('graph.qq.com')
    expect(marvisAuthorizeUrl('wx', 'a'.repeat(32))).toContain('open.weixin.qq.com')
    expect(decodeURIComponent(marvisAuthorizeUrl('qq', 'a'.repeat(32)))).toContain('login_type=QC')
    // 真实注册 ID（638 写错：微信 AppID 参数错误、QQ 100008）
    expect(marvisAuthorizeUrl('qq', 'a'.repeat(32))).toContain('client_id=1903794758')
    expect(marvisAuthorizeUrl('wx', 'a'.repeat(32))).toContain('appid=wxb650708317d56f88')
    expect(decodeURIComponent(marvisAuthorizeUrl('wx', 'a'.repeat(32)))).toContain('login_type=WX')
    const qqState = new URL(marvisAuthorizeUrl('qq', 'a'.repeat(32))).searchParams.get('state')!
    expect(Number(qqState)).toBeGreaterThanOrEqual(0)
    expect(Number(qqState)).toBeLessThan(100)
  })
  it('parses callback only with code', () => {
    expect(parseMarvisCallback('https://yybadaccess.3g.qq.com/marvis_client_login/marvis_oauth?code=XYZ&state=0.12345')).toEqual({ code: 'XYZ', state: '0.12345' })
    expect(parseMarvisCallback('https://graph.qq.com/oauth2.0/authorize')).toBeNull()
  })
  it('parses merged set-cookie', () => {
    const c = parseSetCookies('openid=abc; Path=/; expires=Wed, 01 Jan 2027 00:00:00 GMT, accesstoken=tok; Path=/, refreshtoken=ref; Path=/, nickname=%E5%B0%8F%E6%98%8E; Path=/')
    expect(c.openid).toBe('abc')
    expect(c.accesstoken).toBe('tok')
    expect(c.refreshtoken).toBe('ref')
    expect(c.nickname).toBe('小明')
  })
})

describe('marvis business signature', () => {
  it('signs the request body, not an empty string (648 wallet 403)', () => {
    const secret: MarvisSecret = {
      openid: 'oid', accessToken: 'tok', refreshToken: 'ref', nickname: '',
      loginType: '2', guid: 'a'.repeat(32), expiresAt: 0,
    }
    const h = marvisBusinessHeaders(secret, '{}')
    expect(h['Ual-Access-Signature']).toBe(marvisSignature('{}', h['Ual-Access-Timestamp'], h['Ual-Access-Nonce']))
    expect(h['Ual-Access-Signature']).not.toBe(marvisSignature('', h['Ual-Access-Timestamp'], h['Ual-Access-Nonce']))
    expect(h.Accept).toBe('*/*')
    expect(h['Content-Type']).toBe('application/json; charset=utf-8')
    expect(h['Ual-Access-Openid']).toBe('oid')
    expect(h['Ual-Access-Login-Type']).toBe('2')
  })
})

describe('marvis wallet/sse', () => {
  it('parses wallet with estimated reset', () => {
    const w = parseMarvisWallet({ data: { total_tokens: 10000000, used_tokens: 123, avail_tokens: 9999877, frozen_tokens: 0 } }, Date.parse('2026-12-14T12:00:00+08:00'))
    expect(w?.avail).toBe(9999877)
    expect(w?.resetEstimated).toBe(true)
    expect(new Date(w!.resetAt).toISOString()).toBe('2026-12-14T16:00:00.000Z')
  })
  it('parses sse content and usage', () => {
    const r = parseMarvisSse('data: {"choices":[{"delta":{"content":"你"}}]}\ndata: {"choices":[{"delta":{"content":"好"}}],"usage":{"prompt_tokens":3,"completion_tokens":2}}\ndata: [DONE]\n')
    expect(r.content).toBe('你好')
    expect(r.prompt).toBe(3)
  })
  it('models are slots', () => {
    expect(MARVIS_MODELS[0].id).toBe('main-auto')
    expect(MARVIS_MODELS.length).toBe(8)
  })
})

describe('parseMarvisExpiry / isMarvisAuthFailure（654 登录态误判修复）', () => {
  const now = 1_800_000_000_000
  it('epoch 秒/毫秒、时长秒都解析到未来', async () => {
    const { parseMarvisExpiry } = await import('./marvis')
    expect(parseMarvisExpiry(String(now / 1000 + 7200), 'wx', now)).toBe(now + 7200_000)
    expect(parseMarvisExpiry(String(now + 7200_000), 'wx', now)).toBe(now + 7200_000)
    expect(parseMarvisExpiry('7200', 'wx', now)).toBe(now + 7200_000)
  })
  it('过去时间/空值回落，不一登录就过期', async () => {
    const { parseMarvisExpiry } = await import('./marvis')
    expect(parseMarvisExpiry(String(now / 1000 - 10), 'wx', now)).toBe(now + 2 * 3600 * 1000)
    expect(parseMarvisExpiry(undefined, 'qq', now)).toBe(now + 30 * 24 * 3600 * 1000)
    expect(parseMarvisExpiry('abc', 'wx', now)).toBe(now + 2 * 3600 * 1000)
  })
  it('鉴权失败判定只认 401/403 与 -101/-107/4100403', async () => {
    const { isMarvisAuthFailure } = await import('./marvis')
    expect(isMarvisAuthFailure(401, null)).toBe(true)
    expect(isMarvisAuthFailure(200, { code: -107 })).toBe(true)
    expect(isMarvisAuthFailure(200, { code: 4100403 })).toBe(true)
    expect(isMarvisAuthFailure(500, { code: -1 })).toBe(false)
    expect(isMarvisAuthFailure(200, { code: 0 })).toBe(false)
  })
})
