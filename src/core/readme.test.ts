import { describe, it, expect } from 'vitest'
import {
  README_ZH_CANDIDATES, README_EN_CANDIDATES, readmeRawUrl, rewriteReadmeLinks,
  isMostlyChinese, prepareForTranslate, restoreTranslated, extractDockerCommands,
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
})
