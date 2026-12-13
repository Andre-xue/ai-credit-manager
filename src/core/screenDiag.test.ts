import { describe, expect, it } from 'vitest'
import { diagLabel, isReallyConnected, type ScreenDiagEvent } from './screenDiag'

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
