import { describe, expect, it } from 'vitest'
import { buildDoubaoBody, doubaoHeaders, parseDoubaoQuota, parseDoubaoStream, DOUBAO_MODELS } from './doubaoPool'

describe('doubao pool protocol', () => {
  it('headers carry desktop shape', () => {
    const h = doubaoHeaders('sessionid=abc')
    expect(h['User-Agent']).toContain('SamanthaDoubao/')
    expect(h.Referer).toBe('chrome://doubao-chat/')
    expect(h.Cookie).toBe('sessionid=abc')
  })
  it('body carries model_item_key and chat agent mode', () => {
    const b = buildDoubaoBody('你好', '0') as { option: { agent_mode: number; model_config: { model_item_key: string } } }
    expect(b.option.agent_mode).toBe(2)
    expect(b.option.model_config.model_item_key).toBe('0')
    const t = buildDoubaoBody('你好', '5') as { option: { need_deep_think: number } }
    expect(t.option.need_deep_think).toBe(10001)
  })
  it('quota windows parsed', () => {
    const q = parseDoubaoQuota({ data: {
      window_limit_section: { window_limit_groups: [{ window_limits: [
        { window_type: 1, used_percent: 30, end_time: 2000000000 },
        { window_type: 2, total_amount: '2,100', used_amount: '210', end_time: 0 },
      ] }] },
      current_subscription: { display: { short_name: 'Pro' } },
    } })
    expect(q?.windows).toHaveLength(2)
    expect(q?.windows[0]).toEqual({ label: '5 小时额度', usedPercent: 30, resetsAt: 2000000000000 })
    expect(q?.windows[1].usedPercent).toBe(10)
    expect(q?.plan).toBe('Pro')
  })
  it('stream frames extract answer, skip thinking and user replay', () => {
    const frame = (event: string, data: unknown) => `id: 1\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`
    const text =
      frame('FULL_MSG_NOTIFY', { content: { content_block: [{ block_type: 10000, content: { text_block: { text: '用户问题' } } }] } }) +
      frame('STREAM_CHUNK', { content_block: [{ block_type: 10040, block_id: 't1', content: { text_block: { text: '思考' } } }] }) +
      frame('STREAM_CHUNK', { content_block: [{ block_type: 10000, content: { text_block: { text: '答案' } } }] })
    expect(parseDoubaoStream(text).content).toBe('答案')
    const err = parseDoubaoStream(frame('STREAM_ERROR', { error_code: 710022004, error_msg: 'rate limited' }))
    expect(err.errorCode).toBe(710022004)
  })
  it('models listed', () => {
    expect(DOUBAO_MODELS.map(m => m.id)).toEqual(['0', '3', 'seed-lite-7b', '5', '9'])
  })
})
