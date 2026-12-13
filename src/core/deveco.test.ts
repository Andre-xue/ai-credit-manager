import { describe, expect, it } from 'vitest'
import {
  DEVECO_DEFAULT_MODEL, DEVECO_FALLBACK_MODELS,
  buildDevecoRunArgs, parseDevecoModels, parseDevecoStats, resolveDevecoModel, parseDevecoAuthList, devecoLoginLabel, devecoCaptureNote,
} from './deveco'
import { AGENT_REGISTRY, agentDef, agentAvailability, buildCliInvocation, defaultAgentSettings, isAgentSelectable, parseSessionId, relayAddCandidateIds, resolveBotExecutor } from './agents'
import { parseCliOutput } from './agentOutput'
import { grayQuotaText } from './agentQuota'

describe('v0.1.626 DevEco Code 注册表（账号登录型）', () => {
  it('注册表有 DevEco：账号型、无头 CLI、npm 一键安装', () => {
    const def = agentDef('deveco')
    expect(def).toBeTruthy()
    expect(def!.kind).toBe('account')
    expect(def!.headlessCli).toBe(true)
    expect(def!.cliNames).toEqual(['deveco'])
    expect(def!.installPlan).toEqual({ type: 'npm', pkg: '@deveco/deveco-code' })
    expect(def!.loginGuide).toContain('实名')
  })

  it('可用性：命令在+启用=ready（自身登录免 Key）；命令不在=未安装', () => {
    const def = agentDef('deveco')!
    const st = defaultAgentSettings()
    st.enabled.deveco = true
    const det = { id: 'deveco', installed: true, via: 'cli', path: '/opt/homebrew/bin/deveco', appPath: '', cliPath: '/opt/homebrew/bin/deveco', cliVersion: '0.2.6' }
    expect(agentAvailability(def, det, st, [], st.accounts).state).toBe('ready')
    expect(agentAvailability(def, undefined, st, [], st.accounts).state).toBe('not-installed')
    const st2 = defaultAgentSettings()
    expect(agentAvailability(def, det, st2, [], st2.accounts).state).toBe('disabled')
  })

  it('双开关候选与接力候选：显示+启用才入选', () => {
    expect(isAgentSelectable({ deveco: true }, [], 'deveco')).toBe(true)
    expect(isAgentSelectable({ deveco: true }, ['deveco'], 'deveco')).toBe(false)
    expect(isAgentSelectable({}, [], 'deveco')).toBe(false)
    expect(relayAddCandidateIds([], [], { deveco: true })).toContain('deveco')
    expect(relayAddCandidateIds([], ['deveco'], { deveco: true })).not.toContain('deveco')
  })

  it('机器人指定 DevEco 可解析（名字/命令名）', () => {
    const st = defaultAgentSettings()
    st.enabled.deveco = true
    const r = resolveBotExecutor('DevEco Code', st)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.def.id).toBe('deveco')
  })

  it('额度灰字：免费额度以官方为准，不编数字', () => {
    expect(grayQuotaText(agentDef('deveco')!)).toContain('官方')
    expect(grayQuotaText(agentDef('deveco')!)).not.toMatch(/\d+%/)
  })

  it('注册表平台数随新增更新', () => {
    expect(AGENT_REGISTRY.some(a => a.id === 'deveco')).toBe(true)
  })
})

describe('DevEco 模型清单', () => {
  it('解析 deveco models 两行真机形状', () => {
    const r = parseDevecoModels('deveco/GLM-5.3\ndeveco/DeepSeek-V4.1-Flash-1017\n')
    expect(r.fromFallback).toBe(false)
    expect(r.models).toEqual(DEVECO_FALLBACK_MODELS)
  })

  it('拉不到/形状不对回落内置清单并标注', () => {
    expect(parseDevecoModels('').fromFallback).toBe(true)
    expect(parseDevecoModels('error: not logged in').models).toEqual(DEVECO_FALLBACK_MODELS)
  })

  it('选中模型不在清单回落默认 GLM-5.3', () => {
    expect(resolveDevecoModel('deveco/DeepSeek-V4.1-Flash-1017', DEVECO_FALLBACK_MODELS)).toBe('deveco/DeepSeek-V4.1-Flash-1017')
    expect(resolveDevecoModel('deveco/Gone', DEVECO_FALLBACK_MODELS)).toBe(DEVECO_DEFAULT_MODEL)
    expect(resolveDevecoModel(undefined, DEVECO_FALLBACK_MODELS)).toBe(DEVECO_DEFAULT_MODEL)
  })
})

describe('DevEco 派活参数', () => {
  it('全参数：json/dir/-m/variant/session/-f/--auto，任务文本最后', () => {
    const args = buildDevecoRunArgs('修这个 bug', {
      workdir: '/Users/andre/proj', model: 'deveco/GLM-5.3', variant: 'high',
      sessionId: 'ses_123', files: ['/tmp/a.png', '/tmp/b.md'],
    })
    expect(args).toEqual([
      'run', '--format', 'json', '--dir', '/Users/andre/proj',
      '-m', 'deveco/GLM-5.3', '--variant', 'high', '--session', 'ses_123',
      '-f', '/tmp/a.png', '-f', '/tmp/b.md', '--auto', '修这个 bug',
    ])
  })

  it('缺省：默认模型、不带 variant/session/dir', () => {
    expect(buildDevecoRunArgs('你好')).toEqual(['run', '--format', 'json', '-m', DEVECO_DEFAULT_MODEL, '--auto', '你好'])
  })

  it('buildCliInvocation deveco 分支透传 opts', () => {
    const inv = buildCliInvocation('deveco', '活', 'ses_9', { workdir: '/w', model: 'deveco/DeepSeek-V4.1-Flash-1017', variant: 'low', files: ['/f'] })
    expect(inv?.command).toBe('deveco')
    expect(inv?.args).toContain('--session')
    expect(inv?.args).toContain('ses_9')
    expect(inv?.args[inv.args.length - 1]).toBe('活')
  })

  it('会话 id 从事件 sessionID 捕获（续跑用）', () => {
    const out = '{"type":"step_start","sessionID":"ses_abc","part":{"type":"step-start"}}'
    expect(parseSessionId(out)).toBe('ses_abc')
  })
})

describe('DevEco JSON 事件人话解析', () => {
  const lines = [
    '{"type":"step_start","sessionID":"ses_1","part":{"type":"step-start"}}',
    '{"type":"tool_use","sessionID":"ses_1","part":{"type":"tool","tool":"bash","state":{"status":"completed","input":{"command":"ls -la"}}}}',
    '{"type":"text","sessionID":"ses_1","part":{"type":"text","text":"已完成，改了两个文件。"}}',
    '{"type":"step_finish","sessionID":"ses_1","part":{"type":"step-finish","tokens":{"input":100,"output":50},"cost":0}}',
  ]
  it('进度人话 + 最终答复，不糊 JSON', () => {
    const p = parseCliOutput('deveco', lines)
    expect(p.finalText).toBe('已完成，改了两个文件。')
    expect(p.progress.join('\n')).toContain('执行命令')
    expect(p.progress.join('\n')).not.toContain('{')
    expect(p.errorText).toBe('')
  })

  it('error 事件抽原文', () => {
    const p = parseCliOutput('deveco', ['{"type":"error","sessionID":"ses_1","error":{"name":"ProviderAuthError","data":{"message":"not logged in"}}}'])
    expect(p.errorText).toContain('not logged in')
  })

  it('非 JSON 行不进主区域（留原始折叠）', () => {
    const p = parseCliOutput('deveco', ['some banner', ...lines])
    expect(p.progress.join('\n')).not.toContain('banner')
  })
})

describe('DevEco stats 本地已用', () => {
  it('清洗展示，不解读剩余', () => {
    const s = parseDevecoStats('\nSessions  12\nMessages  340\nTokens    1.2M\n')
    expect(s).toContain('Sessions')
    expect(s).toContain('Tokens')
  })
  it('空/报错返回 null 落灰字', () => {
    expect(parseDevecoStats('')).toBeNull()
    expect(parseDevecoStats('error: not logged in')).toBeNull()
  })
})

describe('v0.1.629 DevEco 登录态与落定', () => {
  it('auth list 有 deveco 凭据=已登录', () => {
    expect(parseDevecoAuthList('Credentials\n● DevEco oauth\n1 credentials').state).toBe('logged-in')
  })
  it('auth list 0 条=未登录；形状不明=未确认不冒充', () => {
    expect(parseDevecoAuthList('0 credentials').state).toBe('not-logged-in')
    expect(parseDevecoAuthList('some banner').state).toBe('unknown')
    expect(devecoLoginLabel('unknown')).toBe('登录状态未确认')
    expect(devecoLoginLabel('no-cli')).toBe('未检测到命令')
  })
  it('models 带后缀形状可解析且只认 deveco 通道', () => {
    const r = parseDevecoModels('deveco/GLM-5.3  Free\nopenai/gpt-x\n- deveco/DeepSeek-V4.1-Flash-1017 (Free)')
    expect(r.fromFallback).toBe(false)
    expect(r.models).toEqual(DEVECO_FALLBACK_MODELS)
  })
  it('捕获落定说明：超时/非零/空输出明示', () => {
    expect(devecoCaptureNote('deveco models', { lines: [], exitCode: null, timedOut: true })).toContain('超时')
    expect(devecoCaptureNote('deveco models', { lines: ['err'], exitCode: 1 })).toContain('退出码 1')
    expect(devecoCaptureNote('deveco models', { lines: [], exitCode: 0 })).toContain('无输出')
    expect(devecoCaptureNote('deveco models', { lines: ['deveco/GLM-5.3'], exitCode: 0 })).toBe('')
  })
  it('登录命令走 deveco auth login', () => {
    expect(agentDef('deveco')!.loginCommandNative).toBe('deveco auth login')
  })
})
