import { describe, it, expect } from 'vitest'
import {
  README_ZH_CANDIDATES, README_EN_CANDIDATES, readmeRawUrl, rewriteReadmeLinks,
  isMostlyChinese, prepareForTranslate, restoreTranslated, extractDockerCommands, extractInstallCommands,
} from './readme'

describe('readme 双语 623', () => {
  it('中文候选优先于英文，raw 直链不走 API', () => {
    expect(README_ZH_CANDIDATES[0]).toBe('README.zh-CN.md')
    expect(README_EN_CANDIDATES[0]).toBe('README.md')
    const u = readmeRawUrl('yt-dlp/yt-dlp', 'master', 'README.md')
    expect(u).toBe('https://raw.githubusercontent.com/yt-dlp/yt-dlp/master/README.md')
    expect(u).not.toContain('api.github.com')
  })
  it('相对图片改 raw、相对链接改 blob、绝对不动', () => {
    const out = rewriteReadmeLinks(
      '![图](docs/a.png) [文档](docs/b.md) [外](https://example.com) <img src="./c.png"> <a href="d.md">x</a>',
      'o/r', 'main')
    expect(out).toContain('https://raw.githubusercontent.com/o/r/main/docs/a.png')
    expect(out).toContain('https://github.com/o/r/blob/main/docs/b.md')
    expect(out).toContain('https://example.com')
    expect(out).toContain('https://raw.githubusercontent.com/o/r/main/c.png')
    expect(out).toContain('https://github.com/o/r/blob/main/d.md')
  })
  it('中文内容识别', () => {
    expect(isMostlyChinese('这是一个中文项目介绍，包含很多中文内容用于测试识别功能是否正常工作。'.repeat(3))).toBe(true)
    expect(isMostlyChinese('This is an English project readme with lots of English words. '.repeat(3))).toBe(false)
  })
  it('623 Docker 命令从 README 提取，无则空', () => {
    const md = [
      '## Docker', '```bash', 'docker run -d --name app -p 8080:80 ' + String.fromCharCode(92), '  -v ./data:/data example/app:latest', '```',
      'Or compose:', '```yaml', 'services:', '  app:', '    image: example/app:latest', '```',
      '```bash', 'docker compose up -d', '```',
    ].join('\n')
    const cmds = extractDockerCommands(md)
    expect(cmds[0]).toContain('docker run -d')
    expect(cmds[0]).toContain('example/app:latest')
    expect(cmds.some(c => c.includes('services:'))).toBe(true)
    expect(cmds.some(c => c === 'docker compose up -d')).toBe(true)
    expect(extractDockerCommands('# Hello\nNo docker here.')).toEqual([])
  })
  it('机翻保护代码块/徽章/行内代码/链接目标，恢复无损', () => {
    const src = [
      '# Title', '',
      '[![badge](https://img.shields.io/x.svg)](https://example.com)', '',
      'Install with `npm i foo` then read [docs](https://example.com/docs).', '',
      '```bash', 'npm run build # comment', '```', '',
      'More prose here.',
    ].join('\n')
    const { doc, blocks } = prepareForTranslate(src)
    expect(doc).not.toContain('npm run build')
    expect(doc).not.toContain('img.shields.io')
    expect(doc).not.toContain('`npm i foo`')
    expect(doc).toContain('Install with')
    expect(restoreTranslated(doc, blocks)).toContain('npm run build # comment')
    expect(restoreTranslated(doc, blocks)).toContain('`npm i foo`')
    expect(restoreTranslated(doc, blocks)).toContain('https://example.com/docs')
  })
  it('624 ollama 形状：图标/代码块占位不泄漏，Windows/Ollama 不译', () => {
    const src = [
      '<p align="center"><img src="https://raw.githubusercontent.com/ollama/ollama/main/docs/ollama.png" width="200"></p>', '',
      '# Ollama', '',
      'Start building with open models.', '',
      '## Download', '',
      '### macOS', '',
      '```bash', 'curl -fsSL https://ollama.com/install.sh | sh', '```', '',
      'or [manual download](https://ollama.com/download/Ollama.dmg)', '',
      '### Windows', '',
      '```powershell', 'irm https://ollama.com/install.ps1 | iex', '```', '',
      '### Linux', '',
      'Docker images are available.',
    ].join('\n')
    const { doc, blocks } = prepareForTranslate(src, ['ollama'])
    // 送译文本不含图标/代码/专有名词，机翻无从改写
    expect(doc).not.toContain('ollama.png')
    expect(doc).not.toContain('curl -fsSL')
    expect(doc).not.toMatch(/Windows|macOS|Linux|Docker|Ollama/)
    expect(doc).toContain('[[acmblk')
    // 模拟机翻把占位改写成旧格式 〖区块N〗/全角括号空格/全角数字，仍须还原
    let n = 0
    const mangled = doc.replace(/\[\[acmblk(\d+)\]\]/g, (_, i) => {
      n++
      if (n === 1) return `〖区块${i}〗`
      if (n === 2) return `【 acmblk ${i} 】`
      if (n === 3) return `〖区块${String(i).replace(/\d/g, d => '０１２３４５６７８９'[Number(d)])}〗`
      return `[[acmblk${i}]]`
    }).replace('Start building with open models.', '开始使用开放模型进行构建。')
      .replace('## Download', '## 下载')
    const out = restoreTranslated(mangled, blocks)
    expect(out).toContain('ollama.png') // 图标回来
    expect(out).toContain('# Ollama') // 不译成奥拉马
    expect(out).toContain('curl -fsSL https://ollama.com/install.sh | sh')
    expect(out).toContain('### Windows') // 不译成窗口
    expect(out).toContain('### macOS')
    expect(out).toContain('### Linux')
    expect(out).toContain('Docker')
    expect(out).toContain('https://ollama.com/download/Ollama.dmg')
    expect(out).not.toMatch(/区块|acmblk|BLOCK/)
  })
  it('624 作者真安装命令按平台标题归类，git clone 排除', () => {
    const md = [
      '## Download', '### macOS', '```bash', 'curl -fsSL https://ollama.com/install.sh | sh', '```',
      '### Windows', '```powershell', 'irm https://ollama.com/install.ps1 | iex', '```',
      '### Linux', '```bash', 'curl -fsSL https://ollama.com/install.sh | sh', '```',
      '## Build from source', '```bash', 'git clone https://github.com/ollama/ollama.git', '```',
    ].join('\n')
    expect(extractInstallCommands(md, 'macos')).toEqual(['curl -fsSL https://ollama.com/install.sh | sh'])
    expect(extractInstallCommands(md, 'windows')).toEqual(['irm https://ollama.com/install.ps1 | iex'])
    expect(extractInstallCommands(md, 'linux')).toEqual(['curl -fsSL https://ollama.com/install.sh | sh'])
    const md2 = ['```bash', 'brew install yt-dlp', 'winget install yt-dlp', 'sudo apt install yt-dlp', 'pip install yt-dlp', 'git clone https://github.com/yt-dlp/yt-dlp.git', '```'].join('\n')
    expect(extractInstallCommands(md2, 'macos')).toEqual(['brew install yt-dlp', 'pip install yt-dlp'])
    expect(extractInstallCommands(md2, 'windows')).toEqual(['winget install yt-dlp', 'pip install yt-dlp'])
    expect(extractInstallCommands(md2, 'linux')).toEqual(['sudo apt install yt-dlp', 'pip install yt-dlp'])
    expect(extractInstallCommands('# Hi', 'macos')).toEqual([])
  })
  it('624 占位被机翻吞掉时原块兜底补回，不丢内容', () => {
    const src = ['<img src="https://example.com/icon.png">', '', 'Hello world.', '', '```bash', 'echo hi', '```'].join('\n')
    const { doc, blocks } = prepareForTranslate(src)
    const swallowed = doc.replace(/\[\[acmblk\d+\]\]/g, '').replace('Hello world.', '你好世界。')
    const out = restoreTranslated(swallowed, blocks)
    expect(out).toContain('icon.png')
    expect(out).toContain('echo hi')
    expect(out).toContain('你好世界')
  })
})
