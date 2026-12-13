import { describe, expect, it } from 'vitest'
import { diagLabel, isReallyConnected, stageLabel, type ScreenDiagEvent } from './screenDiag'

const base: ScreenDiagEvent = {
  stage: 'frames-arriving', framesReceived: 40, keyframes: 2, framesDecoded: 0,
  firstFrame: false, surfaceAttached: true, codecConfigured: true,
}

describe('screenDiag 首帧门控', () => {
  it('收帧但无首帧不算已连接', () => {
    expect(isReallyConnected(base)).toBe(false)
    expect(diagLabel(base)).toContain('首帧未出')
  })
  it('首帧解码后才算已连接', () => {
    expect(isReallyConnected({ ...base, firstFrame: true, framesDecoded: 1 })).toBe(true)
  })
  it('解码错误原文进诊断文案', () => {
    expect(diagLabel({ ...base, decodeError: 'CodecException: bad csd' })).toContain('bad csd')
  })
  it('无诊断回报不算已连接', () => {
    expect(isReallyConnected(null)).toBe(false)
  })
})

describe('screenDiag 分段落定（631）', () => {
  it('原生未回报时明示 JS 卡在哪一段，不再只有等待原生层', () => {
    expect(diagLabel(null, 'request-session')).toContain('向 Mac 要会话')
    expect(diagLabel(null, 'check-plugin')).toContain('查原生插件')
  })
  it('原生回报带阶段名', () => {
    expect(diagLabel({ ...base, stage: 'tcp-connecting' })).toContain('原生连 Mac 中')
    expect(stageLabel('no-session')).toBe('原生无会话')
  })
})
