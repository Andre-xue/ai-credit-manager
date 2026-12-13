import { describe, it, expect } from 'vitest'
import { RANK_CATALOG, RANK_CATS, filterRank, rankPage, mergeGh, assetPlat, assetPlatLabel, assetPurpose, installSteps, isCacheToday, parseStarsFile, seedRankItems, STARS_URL, groupAssets, assetArch, isMiscAsset } from './githubRank'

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
    // 624 平台页删通用 git clone，只留作者真安装命令（extractInstallCommands）
    expect(JSON.stringify(installSteps(macOnly, 'macos'))).not.toContain('git clone')
  })
  it('624 下载用途标注+darwin明示macOS+推荐包排前', () => {
    expect(assetPurpose('Ollama.dmg')).toContain('推荐安装')
    expect(assetPurpose('app-win-x64.zip')).toContain('解压版')
    expect(assetPurpose('ollama-darwin-arm64.tgz')).toContain('命令行版')
    expect(assetPurpose('setup.exe')).toContain('安装程序')
    expect(assetPurpose('app-portable.exe')).toContain('便携版')
    expect(assetPurpose('source.tar.gz')).toContain('源码')
    expect(assetPlat('ollama-darwin-arm64.tgz')).toBe('macos')
    expect(assetPlat('tool-windows-amd64.zip')).toBe('windows')
    expect(assetPlat('tool-linux-arm64.tar.gz')).toBe('linux')
    expect(assetPlatLabel('ollama-darwin-arm64.tgz')).toBe('macOS（darwin）')
    const a = (name: string) => ({ name, url: 'u', size: 1 })
    const g = groupAssets([a('app-darwin-arm64.tgz'), a('app-macos-arm64.zip'), a('Ollama.dmg')])
    expect(g.byPlat.macos.map(x => x.name)).toEqual(['Ollama.dmg', 'app-macos-arm64.zip', 'app-darwin-arm64.tgz'])
  })
  it('623 stars.json 解析与 raw 地址（不直连 API）', () => {
    expect(STARS_URL).toContain('raw.githubusercontent.com')
    expect(STARS_URL).not.toContain('api.github.com')
    const f = parseStarsFile({ updatedAt: '2026-12-13T01:23:00Z', date: '2026-12-13', repos: { 'yt-dlp/yt-dlp': { stars: 215104, forks: 19132, language: 'Python', license: 'Unlicense', homepage: '', updatedAt: '', release: null } } })
    expect(f.repos['yt-dlp/yt-dlp'].forks).toBe(19132)
    expect(() => parseStarsFile({ repos: {} })).toThrow()
    expect(() => parseStarsFile(null)).toThrow()
  })
  it('623 种子 fork 真值不为 0', () => {
    expect(seedRankItems().every(i => i.stars > 0 && i.forks > 0)).toBe(true)
  })
  it('623 资产按平台分组+校验折叠+架构标注', () => {
    const a = (name: string) => ({ name, url: 'u', size: 1 })
    const g = groupAssets([
      a('app-1.0-win-x64.exe'), a('app-1.0-macos-arm64.dmg'), a('app-1.0-linux-x86_64.AppImage'),
      a('app-1.0-android.apk'), a('app-1.0-ios.ipa'), a('latest.yml'), a('app.exe.blockmap'),
      a('SHA256SUMS'), a('app.AppImage.zsync'), a('source.tar.gz'),
    ])
    expect(g.byPlat.windows.map(x => x.name)).toEqual(['app-1.0-win-x64.exe'])
    expect(g.byPlat.macos).toHaveLength(1)
    expect(g.byPlat.linux).toHaveLength(1)
    expect(g.byPlat.android).toHaveLength(1)
    expect(g.byPlat.ios).toHaveLength(1)
    expect(g.misc.map(x => x.name)).toEqual(['latest.yml', 'app.exe.blockmap', 'SHA256SUMS', 'app.AppImage.zsync', 'source.tar.gz'])
    expect(assetArch('app-macos-arm64.dmg')).toBe('ARM64')
    expect(assetArch('app-linux-x86_64.AppImage')).toBe('x86_64')
    expect(assetArch('app-win-x64.exe')).toBe('x86_64')
    expect(assetArch('app.dmg')).toBeNull()
    expect(isMiscAsset('checksums.sha256')).toBe(true)
  })
  it('每日缓存判定', () => {
    const now = new Date('2026-12-13T10:00:00').getTime()
    expect(isCacheToday(new Date('2026-12-13T01:00:00').getTime(), now)).toBe(true)
    expect(isCacheToday(new Date('2026-12-12T23:00:00').getTime(), now)).toBe(false)
  })
})
