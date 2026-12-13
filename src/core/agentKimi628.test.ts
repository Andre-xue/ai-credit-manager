// v0.1.628：Kimi Code 供 Key 下拉逐项核协议——官方文档明示 shell 里的
// OPENAI_API_KEY 等变量不被 Kimi Code 读取，旧注入是假入口；改走官方
// KIMI_MODEL_* 临时供应商通道，下拉只留协议/模型已核平台，未实测标未验证
import { describe, it, expect } from 'vitest'
import {
  agentDef, agentAvailability, bindableAccountsForAgent, accountBindBlockReason,
  buildShellEnv, buildCliInvocation, kimiCodeRouteForAccount, kimiCodeUnverifiedSuffix,
  kimiCodeProtocolHint, defaultAgentSettings, type AgentDetectResult,
} from './agents'
import type { Account } from './types'

const acct = (p: Partial<Account>): Account => ({
  id: 'a', providerId: 'deepseek', label: 'x', mode: 'api',
  encryptedKey: 'enc', note: '[通用型]', createdAt: '', updatedAt: '', ...p,
})
const det = (p: Partial<AgentDetectResult>): AgentDetectResult => ({ id: 'kimi-code', installed: true, via: '', path: '', cliPath: '/bin/kimi', ...p })
const kimi = agentDef('kimi-code')!

describe('Kimi Code 供 Key 白名单（v0.1.628）', () => {
  it('截图八项逐项判定：硅基/Inferbase/MoMA 不进下拉，其余进', () => {
    const accounts = [
      acct({ id: 'sf', providerId: 'siliconflow', label: '硅基流动' }),
      acct({ id: 'tr', providerId: 'tokenrouter', label: 'TokenRouter', note: '[外接型]' }),
      acct({ id: 'moma', providerId: 'moma', label: 'MoMA' }),
      acct({ id: 'one', providerId: 'oneai', label: 'One AI', note: '[外接型]' }),
      acct({ id: 'ib', providerId: 'inferbase', label: 'Inferbase', note: '[外接型]' }),
      acct({ id: 'glm', providerId: 'glm', label: 'GLM', note: '[文本（文字）型]' }),
      acct({ id: 'kim', providerId: 'kim', label: 'Kimi' }),
      acct({ id: 'ds', providerId: 'deepseek', label: 'DeepSeek', note: '[文本（文字）型]' }),
    ]
    expect(bindableAccountsForAgent(kimi, accounts).map(a => a.id)).toEqual(['tr', 'one', 'glm', 'kim', 'ds'])
    expect(accountBindBlockReason(kimi, accounts[0])).toContain('没有预置模型')
    expect(accountBindBlockReason(kimi, accounts[4])).toContain('8192')
    expect(accountBindBlockReason(kimi, accounts[2])).toContain('没有预置模型')
  })
  it('未验证标注：GLM/TokenRouter/One AI 标，Kimi 本体/DeepSeek 不标', () => {
    expect(kimiCodeUnverifiedSuffix(kimi, acct({ providerId: 'glm' }))).toBe('（未验证）')
    expect(kimiCodeUnverifiedSuffix(kimi, acct({ providerId: 'tokenrouter', note: '[外接型]' }))).toBe('（未验证）')
    expect(kimiCodeUnverifiedSuffix(kimi, acct({ providerId: 'kim' }))).toBe('')
    expect(kimiCodeUnverifiedSuffix(kimi, acct({ providerId: 'deepseek' }))).toBe('')
    expect(kimiCodeUnverifiedSuffix(agentDef('pi')!, acct({ providerId: 'glm' }))).toBe('')
  })
  it('通义端点占位符未填真实地址时不可绑，填了可绑', () => {
    expect(kimiCodeRouteForAccount(acct({ providerId: 'qwen' }))).toBeNull()
    expect(accountBindBlockReason(kimi, acct({ providerId: 'qwen' }))).toContain('业务空间')
    expect(kimiCodeRouteForAccount(acct({ providerId: 'qwen', apiUrl: 'https://ws1.cn-beijing.maas.aliyuncs.com/compatible-mode/v1' }))?.modelId).toBe('qwen3.8-flash')
  })
  it('旧存档绑了硅基流动时可用性 blocked 并说明，不静默改绑', () => {
    const st = defaultAgentSettings()
    st.enabled['kimi-code'] = true
    st.bindings['kimi-code'] = { kind: 'account', accountId: 'sf' }
    const avail = agentAvailability(kimi, det({}), st, [acct({ id: 'sf', providerId: 'siliconflow', label: '硅基流动' })])
    expect(avail.state).toBe('blocked')
    expect(avail.reason).toContain('没有预置模型')
  })
})

describe('Kimi Code 环境注入（v0.1.628）', () => {
  it('绑 Kimi 本体走 kimi 协议 + KIMI_MODEL_*，不注入 OPENAI_*', () => {
    const env = buildShellEnv({ kind: 'account', accountId: 'k' }, acct({ id: 'k', providerId: 'kim' }), 'sk-x', undefined, 'kimi-code')
    expect(env).toEqual({
      KIMI_MODEL_NAME: 'kimi-k2.7-code',
      KIMI_MODEL_API_KEY: 'sk-x',
      KIMI_MODEL_PROVIDER_TYPE: 'kimi',
      KIMI_MODEL_BASE_URL: 'https://api.moonshot.cn/v1',
    })
  })
  it('绑 DeepSeek 走 openai 协议；绑 Anthropic 走 anthropic 协议且 base 去 /v1', () => {
    const ds = buildShellEnv({ kind: 'account', accountId: 'd' }, acct({ providerId: 'deepseek' }), 'sk-d', undefined, 'kimi-code')
    expect(ds.KIMI_MODEL_PROVIDER_TYPE).toBe('openai')
    expect(ds.KIMI_MODEL_NAME).toBe('deepseek-flash')
    expect(ds.KIMI_MODEL_BASE_URL).toBe('https://api.deepseek.com/v1')
    const an = buildShellEnv({ kind: 'account', accountId: 'a' }, acct({ providerId: 'anthropic' }), 'sk-a', undefined, 'kimi-code')
    expect(an.KIMI_MODEL_PROVIDER_TYPE).toBe('anthropic')
    expect(an.KIMI_MODEL_BASE_URL).toBe('https://api.anthropic.com')
  })
  it('绑不在清单的平台不注入任何变量冒充可用', () => {
    expect(buildShellEnv({ kind: 'account', accountId: 's' }, acct({ providerId: 'siliconflow' }), 'sk-s', undefined, 'kimi-code')).toEqual({})
  })
  it('免费路线走 Zen 免费模型 KIMI_MODEL_*；其他 Agent 免费路线不变', () => {
    const env = buildShellEnv({ kind: 'free' }, undefined, undefined, undefined, 'kimi-code')
    expect(env.KIMI_MODEL_NAME).toBe('deepseek-v4.1-flash-free')
    expect(env.KIMI_MODEL_PROVIDER_TYPE).toBe('openai')
    expect(env.OPENAI_API_KEY).toBeUndefined()
    const qwen = buildShellEnv({ kind: 'free' }, undefined, undefined, undefined, 'qwen-code')
    expect(qwen.OPENAI_API_KEY).toBe('public')
  })
  it('派活命令新版口径：kimi -p（无旧 --print）', () => {
    expect(buildCliInvocation('kimi-code', '修 bug')).toEqual({ command: 'kimi', args: ['-p', '修 bug'] })
  })
  it('协议提示说明通道与未验证', () => {
    expect(kimiCodeProtocolHint(kimi, { kind: 'free' }, undefined)).toContain('未')
    expect(kimiCodeProtocolHint(kimi, { kind: 'account', accountId: 'g' }, acct({ providerId: 'glm', label: 'GLM' }))).toContain('未经真机验证')
    expect(kimiCodeProtocolHint(agentDef('pi')!, { kind: 'free' }, undefined)).toBe('')
  })
})
