import { describe, expect, it } from 'vitest'
import { defaultPointsSettings, togglePointsJobSettings, readPointsSettings, savePointsSettings } from './pointsAuto'

describe('积分自动化开关切换', () => {
  it('四项逐项可开可关且互不影响', () => {
    let s = defaultPointsSettings()
    for (const job of ['report', 'streak', 'travel'] as const) {
      s = togglePointsJobSettings(s, job, true).settings
      expect(s.enabled[job]).toBe(true)
    }
    expect(s.enabled.tasks).toBe(false)
    s = togglePointsJobSettings(s, 'report', false).settings
    expect(s.enabled.report).toBe(false)
    expect(s.enabled.streak).toBe(true)
  })
  it('任务奖励未确认风险不直接开，确认后可开', () => {
    const s = defaultPointsSettings()
    const r = togglePointsJobSettings(s, 'tasks', true)
    expect(r.needsConfirm).toBe(true)
    expect(r.settings.enabled.tasks).toBe(false)
    const acked = { ...s, tasksRiskAck: true }
    expect(togglePointsJobSettings(acked, 'tasks', true).settings.enabled.tasks).toBe(true)
  })
  it('保存后回读持久化', () => {
    const store = new Map<string, string>()
    ;(globalThis as unknown as { localStorage: unknown; window: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v) },
      removeItem: (k: string) => { store.delete(k) },
    }
    ;(globalThis as unknown as { window: unknown }).window = { dispatchEvent: () => true }
    const s = togglePointsJobSettings(defaultPointsSettings(), 'travel', true).settings
    savePointsSettings(s)
    expect(readPointsSettings().enabled.travel).toBe(true)
  })
})
