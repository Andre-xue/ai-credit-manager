// 详情简介双语 README（v0.1.623）：中文在前页签、English 原文保留页签。
// 作者有中文 README 直接用；无则英文原文 + 免费通道机翻中文（分段+缓存），
// 译失败明示只显原文。注明来源仓库与文件。
import { useEffect, useState } from 'react'
import { Loader2, RefreshCw, ExternalLink } from 'lucide-react'
import { fetchReadme, translateReadme, isMostlyChinese, type ReadmeResult } from '../core/readme'
import { MarkdownText } from './MarkdownText'
import { openExternal } from '../core/openExternal'

interface State {
  zh: { text: string; source: string } | null
  en: ReadmeResult | null
  note: string
}

export function ReadmeView({ repo, defaultBranch, fallbackDesc }: {
  repo: string; defaultBranch?: string; fallbackDesc: string
}) {
  const [tab, setTab] = useState<'zh' | 'en'>('zh')
  const [state, setState] = useState<State | null>(null)
  const [err, setErr] = useState('')
  const [progress, setProgress] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let dead = false
    setState(null); setErr(''); setProgress('正在拉取作者 README…')
    void (async () => {
      const [zhR, enR] = await Promise.allSettled([
        fetchReadme(repo, 'zh', defaultBranch),
        fetchReadme(repo, 'en', defaultBranch),
      ])
      if (dead) return
      const zhFile = zhR.status === 'fulfilled' ? zhR.value : null
      const en = enR.status === 'fulfilled' ? enR.value : null
      if (!zhFile && !en) {
        setErr(`README 拉取失败：${enR.status === 'rejected' ? (enR.reason instanceof Error ? enR.reason.message : String(enR.reason)) : '未知错误'}`)
        setProgress('')
        return
      }
      const notes: string[] = []
      if (en?.stale || zhFile?.stale) notes.push('网络拉取失败，显示缓存的 README')
      // 作者中文 README 直接用
      if (zhFile) {
        setState({
          zh: { text: zhFile.text, source: `来源：${repo} 仓库 ${zhFile.file}（${zhFile.branch}），作者中文原文` },
          en, note: notes.join('；'),
        })
        setTab('zh'); setProgress('')
        return
      }
      // 英文文件其实是中文内容：直接当中文原文
      if (en && isMostlyChinese(en.text)) {
        setState({
          zh: { text: en.text, source: `来源：${repo} 仓库 ${en.file}（${en.branch}），作者中文原文` },
          en: null, note: notes.join('；'),
        })
        setTab('zh'); setProgress('')
        return
      }
      // 无中文 README：英文原文保留，免费通道机翻中文
      if (en) {
        setState({ zh: null, en, note: notes.join('；') })
        setProgress('无中文 README，正在用免费翻译通道分段译中文…')
        try {
          const tr = await translateReadme(repo, en.text, (done, total) => {
            if (!dead) setProgress(`正在机翻中文 ${done}/${total} 段…`)
          })
          if (dead) return
          setState({
            zh: { text: tr.text, source: `来源：${repo} 仓库 ${en.file}（${en.branch}），中文为${tr.engine}机翻${tr.fromCache ? '（缓存）' : ''}` },
            en, note: notes.join('；'),
          })
          setTab('zh')
        } catch (e) {
          if (dead) return
          setState({
            zh: null, en,
            note: [...notes, `中文机翻失败（${e instanceof Error ? e.message : String(e)}），只显示英文原文`].join('；'),
          })
          setTab('en')
        } finally {
          if (!dead) setProgress('')
        }
      }
    })()
    return () => { dead = true }
  }, [repo, defaultBranch, retry])

  const onLinkClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a')
    if (!a) return
    e.preventDefault()
    const href = a.getAttribute('href') ?? ''
    if (/^https?:/i.test(href)) void openExternal(href)
  }

  if (err) {
    return (
      <div className="gr-readme-wrap">
        <p className="gr-intro-desc">{fallbackDesc}</p>
        <div className="gr-note">{err}，上方为简短介绍。</div>
        <button className="btn sm" onClick={() => setRetry(r => r + 1)}><RefreshCw size={14} /> 重试拉取 README</button>
      </div>
    )
  }
  if (!state) {
    return <div className="gr-note"><Loader2 size={14} className="spin" /> {progress || '正在拉取作者 README…'}</div>
  }
  const showZh = tab === 'zh' && state.zh
  const current = showZh ? state.zh!.text : state.en?.text ?? state.zh?.text ?? ''
  const source = showZh
    ? state.zh!.source
    : state.en ? `来源：${repo} 仓库 ${state.en.file}（${state.en.branch}），英文原文` : state.zh?.source ?? ''
  return (
    <div className="gr-readme-wrap">
      <div className="gr-detail-tabs" role="tablist" aria-label="简介语言">
        <button role="tab" aria-selected={tab === 'zh'} disabled={!state.zh}
          className={`gr-tab ${tab === 'zh' ? 'on' : ''}`} onClick={() => setTab('zh')}>中文</button>
        <button role="tab" aria-selected={tab === 'en'} disabled={!state.en}
          className={`gr-tab ${tab === 'en' ? 'on' : ''}`} onClick={() => setTab('en')}>English 原文</button>
        <button className="btn sm ghost" onClick={() => void openExternal(`https://github.com/${repo}`)}>
          <ExternalLink size={13} /> {repo}
        </button>
      </div>
      {progress && <div className="gr-note"><Loader2 size={14} className="spin" /> {progress}</div>}
      {state.note && <div className="gr-note">{state.note}</div>}
      <div className="gr-note">{source}</div>
      <div onClick={onLinkClick}>
        <MarkdownText className="gr-readme" text={current} />
      </div>
    </div>
  )
}
