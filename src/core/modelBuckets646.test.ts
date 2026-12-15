import { describe, expect, it } from 'vitest'
import { MODEL_BUCKETS, bucketOfOption, bucketOfSavedCategory, bucketTagOf } from './modelCategories'
describe('模型七分类 (646)', () => {
  it('清单与归桶', () => {
    expect([...MODEL_BUCKETS]).toEqual(['免费型', '账号池', '通用型', '文字型', '文图型', '图视型', '外接型'])
    expect(bucketOfOption({ key: 'wbpool:x', category: '免费模型' })).toBe('账号池')
    expect(bucketOfOption({ key: 'marvis:x', category: '免费模型' })).toBe('账号池')
    expect(bucketOfOption({ key: 'up:zen:x', category: '免费模型', free: true })).toBe('免费型')
    expect(bucketOfOption({ key: 'own:a', category: '文本（视图）型' })).toBe('文图型')
    expect(bucketOfOption({ key: 'own:a', category: '生图型' })).toBe('图视型')
    expect(bucketOfOption({ key: 'own:a', category: '视频型' })).toBe('图视型')
    expect(bucketOfOption({ key: 'own:a', category: '文本（文字）型' })).toBe('文字型')
    expect(bucketOfOption({ key: 'own:a', category: '外接型' })).toBe('外接型')
    expect(bucketOfOption({ key: 'local:x', category: '本地型' })).toBe('通用型')
  })
  it('标注与旧存档迁移', () => {
    expect(bucketTagOf({ key: 'own:a', category: '生图型' })).toBe('生图')
    expect(bucketTagOf({ key: 'own:a', category: '视频型' })).toBe('视频')
    expect(bucketTagOf({ key: 'own:a', category: '文本（视图）型' })).toBe('看图理解')
    expect(bucketTagOf({ key: 'own:a', category: '通用型' })).toBeNull()
    expect(bucketOfSavedCategory('免费模型')).toBe('免费型')
    expect(bucketOfSavedCategory('生图型')).toBe('图视型')
    expect(bucketOfSavedCategory('账号池')).toBe('账号池')
    expect(bucketOfSavedCategory(undefined)).toBe('免费型')
  })
})
