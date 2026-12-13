import { describe, it, expect } from 'vitest'
import { RANK_CATALOG, RANK_CATS, filterRank, rankPage, mergeGh, assetPlat, installSteps, isCacheToday } from './githubRank'

describe('githubRank 621', () => {
  it('目录覆盖14类且每类有项目', () => {
    for (const c of RANK_CATS) expect(RANK_CATALOG.some(s => s.cat === c), c).toBe(true)
    expect(new Set(RANK_CATALOG.map(s => s.repo.toLowerCase())).size).toBe(RANK_CATALOG.length)
  })
  it('Star降序+平台分类组合筛选', () => {
    const items = RANK_CATALOG.map((s, i) => mergeGh(s, { full_name: s.repo, stargazers_count: i, forks_count: 0, language: null, license: null, homepage: null, pushed_at: '', description: null }))
    const v = filterRank(items, 'macos', '视频', '')
    expect(v.every(it => it.cat === '视频' && it.plats.includes('macos'))).toBe(true)
    expect([...v].sort((a, b) => b.stars - a.stars)).toEqual(v)
  })
  it('分页九宫格每页9', () => {
    const { pageItems, pages } = rankPage(Array.from({ length: 20 }, (_, i) => i), 3)
    expect(pages).toBe(3); expect(pageItems).toEqual([18, 19])
  })
  it('资产平台归类与安装明示', () => {
    expect(assetPlat('app-1.0-arm64.dmg')).toBe('macos')
    expect(assetPlat('setup.exe')).toBe('windows')
    expect(assetPlat('app.apk')).toBe('android')
    expect(assetPlat('source.tar.gz')).toBeNull()
    const macOnly = mergeGh(RANK_CATALOG.find(s => s.repo === 'iina/iina')!)
    expect(installSteps(macOnly, 'windows').supported).toBe(false)
    expect(installSteps(macOnly, 'macos').command).toContain('git clone')
  })
  it('每日缓存判定', () => {
    const now = new Date('2026-12-13T10:00:00').getTime()
    expect(isCacheToday(new Date('2026-12-13T01:00:00').getTime(), now)).toBe(true)
    expect(isCacheToday(new Date('2026-12-12T23:00:00').getTime(), now)).toBe(false)
  })
})
