// 642 自动发现纯逻辑单测
import { describe, it, expect } from 'vitest'
import {
  RANK_CAT_TOPICS, rankSearchQuery, skillSearchQuery, passGate,
  platsFromTopicsAssets, skillFuncFromText, mergeCap, mergeRankCap, capPerCat, shortDesc,
} from './discover-lib.mjs'

const NOW = new Date('2026-12-15T00:00:00Z')
const repo = (over = {}) => ({
  full_name: 'heygen-com/hyperframes', stargazers_count: 103730, archived: false, fork: false,
  license: { spdx_id: 'Apache-2.0' }, pushed_at: '2026-12-14T00:00:00Z',
  topics: ['ai-video', 'video-editor'], description: 'Open-source AI video editor', ...over,
})

describe('discover-lib 642', () => {
  it('14 分类都有 topic 查询且带门槛', () => {
    expect(Object.keys(RANK_CAT_TOPICS)).toHaveLength(14)
    const q = rankSearchQuery('视频', NOW)
    expect(q).toContain('topic:video-editor')
    expect(q).toContain('stars:>=5000')
    expect(q).toContain('pushed:>2025-12-15')
    expect(q).toContain('archived:false fork:false')
    expect(skillSearchQuery('topic:agent-skills', NOW)).toContain('stars:>=2000')
  })
  it('hyperframes 过门槛，低星/归档/fork/无许可证/awesome/久未推送被拦', () => {
    expect(passGate(repo(), 5000, NOW)).toBe(true)
    expect(passGate(repo({ stargazers_count: 4999 }), 5000, NOW)).toBe(false)
    expect(passGate(repo({ archived: true }), 5000, NOW)).toBe(false)
    expect(passGate(repo({ fork: true }), 5000, NOW)).toBe(false)
    expect(passGate(repo({ license: null }), 5000, NOW)).toBe(false)
    expect(passGate(repo({ license: { spdx_id: 'NOASSERTION' } }), 5000, NOW)).toBe(false)
    expect(passGate(repo({ full_name: 'x/awesome-video' }), 5000, NOW)).toBe(false)
    expect(passGate(repo({ topics: ['awesome-list'] }), 5000, NOW)).toBe(false)
    expect(passGate(repo({ pushed_at: '2024-01-01T00:00:00Z' }), 5000, NOW)).toBe(false)
  })
  it('平台启发式：topics+资产名，判断不了为空不编造', () => {
    expect(platsFromTopicsAssets(['macos', 'docker'], [])).toEqual(['macos', 'docker'])
    expect(platsFromTopicsAssets([], ['app-arm64.dmg', 'setup.exe', 'app.apk', 'x-linux.AppImage']))
      .toEqual(['windows', 'macos', 'linux', 'android'])
    expect(platsFromTopicsAssets(['ai-video'], [])).toEqual([])
  })
  it('Skill 功能映射与通用兜底', () => {
    expect(skillFuncFromText('x/video-skills ai-video make videos')).toBe('视频制作')
    expect(skillFuncFromText('x/ui-design design')).toBe('图片设计')
    expect(skillFuncFromText('x/security-audit')).toBe('安全审计')
    expect(skillFuncFromText('x/whatever misc')).toBe('开发编程')
  })
  it('合并去重封顶：人工优先不被覆盖，自动按星补入', () => {
    const manual = [{ repo: 'a/one' }, { repo: 'b/two' }]
    const disc = [
      { repo: 'A/One', stars: 99999 }, { repo: 'c/three', stars: 100 },
      { repo: 'd/four', stars: 500 }, { repo: 'c/three', stars: 100 },
    ]
    expect(mergeCap(manual, disc, 3).map(x => x.repo)).toEqual(['a/one', 'b/two', 'd/four'])
  })
  it('每类封顶+跨类去重', () => {
    const items = [
      { repo: 'a/x', cat: 'AI', stars: 10 }, { repo: 'a/x', cat: '视频', stars: 10 },
      { repo: 'b/y', cat: 'AI', stars: 9 }, { repo: 'c/z', cat: 'AI', stars: 8 },
    ]
    const out = capPerCat(items, 2)
    expect(out.map(x => x.repo)).toEqual(['a/x', 'b/y'])
  })
  it('排行合并每类保底，低星分类不被总上限挤没', () => {
    const manual = [{ repo: 'm/one' }]
    const disc = [
      ...Array.from({ length: 20 }, (_, i) => ({ repo: `ai/${i}`, cat: 'AI', stars: 100000 - i })),
      { repo: 'img/one', cat: '图片', stars: 6000 },
    ]
    const out = mergeRankCap(manual, disc, 11, 2)
    expect(out).toHaveLength(11)
    expect(out.some(x => x.repo === 'img/one')).toBe(true)
  })
  it('描述截断与兜底', () => {
    expect(shortDesc(repo({ description: '' }))).toBe('hyperframes')
    expect(shortDesc(repo({ description: 'x'.repeat(200) })).length).toBeLessThanOrEqual(90)
  })
})
