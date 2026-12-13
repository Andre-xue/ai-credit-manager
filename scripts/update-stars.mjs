// 每日更新 stars.json（v0.1.623）：由 GitHub Actions 用 GITHUB_TOKEN 拉取
// 开源排行 + Skill 库全部仓库的星数/fork/语言/许可证/主页/最近更新，
// 排行项目另带最新 Release 与下载资产。App 只拉 raw 的 stars.json，
// 不再直连 api.github.com（未登录限额在共享出口 IP 上必撞 403）。
// 单仓失败保留旧值；全部失败才退出非零、不写文件。
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const root = new URL('..', import.meta.url).pathname
const auth = process.env['GITHUB_' + 'TOKEN'] || ''
const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'ai-cube-stars-updater',
  ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
}

function catalogRepos(file) {
  const src = readFileSync(`${root}${file}`, 'utf8')
  return [...src.matchAll(/\bS\('([^']+\/[^']+)'/g)].map(m => m[1])
}
const rankRepos = catalogRepos('src/core/githubRank.ts')
const skillRepos = catalogRepos('src/core/skillLib.ts')
const allRepos = [...new Map([...rankRepos, ...skillRepos].map(r => [r.toLowerCase(), r])).values()]
const rankSet = new Set(rankRepos.map(r => r.toLowerCase()))

const oldPath = `${root}stars.json`
const old = existsSync(oldPath) ? JSON.parse(readFileSync(oldPath, 'utf8')) : { repos: {} }

async function gh(path) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`https://api.github.com${path}`, { headers })
    if (res.status === 404) return null
    if (res.ok) return res.json()
    if ((res.status === 403 || res.status === 429) && attempt < 2) {
      const wait = Math.min(60, Number(res.headers.get('retry-after')) || 10) * 1000
      await new Promise(r => setTimeout(r, wait))
      continue
    }
    throw new Error(`${path} -> ${res.status}`)
  }
  throw new Error(`${path} -> 重试耗尽`)
}

async function pool(items, size, fn) {
  const out = new Array(items.length)
  let i = 0
  await Promise.all(Array.from({ length: size }, async () => {
    while (i < items.length) { const idx = i++; out[idx] = await fn(items[idx]) }
  }))
  return out
}

let ok = 0
const failed = []
const entries = await pool(allRepos, 8, async repo => {
  const key = repo.toLowerCase()
  try {
    const d = await gh(`/repos/${repo}`)
    if (!d) throw new Error('仓库不存在')
    const entry = {
      stars: d.stargazers_count,
      forks: d.forks_count,
      language: d.language ?? '',
      license: d.license?.spdx_id ?? '',
      homepage: d.homepage ?? '',
      updatedAt: d.pushed_at ?? '',
      defaultBranch: d.default_branch ?? 'main',
    }
    if (rankSet.has(key)) {
      const rel = await gh(`/repos/${repo}/releases/latest`)
      entry.release = rel ? {
        tag: rel.tag_name,
        publishedAt: rel.published_at,
        htmlUrl: rel.html_url,
        assets: (rel.assets ?? []).slice(0, 30).map(a => ({ name: a.name, url: a.browser_download_url, size: a.size })),
      } : null
    }
    ok++
    return [key, entry]
  } catch (e) {
    failed.push(`${repo}: ${e.message}`)
    return old.repos?.[key] ? [key, old.repos[key]] : null
  }
})

if (ok === 0) {
  console.error(`全部 ${allRepos.length} 个仓库拉取失败，不写 stars.json\n${failed.join('\n')}`)
  process.exit(1)
}
const repos = Object.fromEntries(entries.filter(Boolean).sort(([a], [b]) => a.localeCompare(b)))
const now = new Date()
const out = {
  updatedAt: now.toISOString(),
  date: now.toLocaleDateString('en-CA', { timeZone: 'Asia/Shanghai' }),
  repos,
}
writeFileSync(oldPath, JSON.stringify(out, null, 1) + '\n')
console.log(`stars.json 已写：${Object.keys(repos).length} 仓（排行 ${rankRepos.length} + Skill ${skillRepos.length}），成功 ${ok}，失败保留旧值 ${failed.length}`)
if (failed.length) console.log(failed.join('\n'))
