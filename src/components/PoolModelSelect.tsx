import { useCallback, useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import {
  listPoolMeta, getPoolModelPref, setPoolModelPref, onPoolModelPrefChange,
} from '../core/wbPool'
import { loadPoolDefaultModel, savePoolDefaultModel } from '../core/poolCore'
import {
  currentPoolModels, refreshPoolModels, POOL_MODELS_EVENT,
  type PoolCatalogPlatform, type PoolCatalogResult,
} from '../core/poolModelCatalog'
import { SettingRow } from './PlatformDetail'
import { t } from '../core/i18n'

/**
 * 池模型选择（654）：清单走 poolModelCatalog——打开自动拉、缓存一天、
 * 拉不到回落写死清单；池默认模型 per 平台，只在各平台详情齿轮里改。
 * WorkBuddy 默认模型沿用既有偏好（acm.wbpool.model，翻译面板共用），
 * 其余平台用 poolCore 的 per 平台默认模型。
 */

function usePoolCatalog(platform: PoolCatalogPlatform, sessionPwd?: string) {
  const [result, setResult] = useState<PoolCatalogResult>(() => currentPoolModels(platform))
  const [refreshing, setRefreshing] = useState(false)
  const aliveRef = useRef(true)
  useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false } }, [])

  const refresh = useCallback(async (force: boolean) => {
    setRefreshing(true)
    try {
      const r = await refreshPoolModels(platform, { force, sessionPwd })
      if (aliveRef.current) setResult(r)
      return r
    } finally {
      if (aliveRef.current) setRefreshing(false)
    }
  }, [platform, sessionPwd])

  // 打开即自动拉（缓存一天内 refreshPoolModels 直接回缓存，不发请求）
  useEffect(() => { void refresh(false) }, [refresh])
  // 别处拉到新清单（助手/另一入口）即时同步
  useEffect(() => {
    const onEvt = (e: Event) => {
      const p = (e as CustomEvent<{ platform: string }>).detail?.platform
      if (p === platform) setResult(currentPoolModels(platform))
    }
    window.addEventListener(POOL_MODELS_EVENT, onEvt)
    return () => window.removeEventListener(POOL_MODELS_EVENT, onEvt)
  }, [platform])

  return { result, refreshing, refresh }
}

function catalogStatus(result: PoolCatalogResult): string {
  if (result.source === 'live' && result.fetchedAt) {
    const d = new Date(result.fetchedAt)
    const p2 = (n: number) => String(n).padStart(2, '0')
    return `已更新 ${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`
  }
  return `写死清单 · ${result.fallbackAt}`
}

/** 平台设置区「池默认模型 + 模型列表/刷新」（656：从齿轮面板搬进平台详情明摆） */
export function PoolModelSettingRows({ platform, sessionPwd, notify }: {
  platform: PoolCatalogPlatform
  sessionPwd?: string
  notify?: (msg: string) => void
}) {
  const { result, refreshing, refresh } = usePoolCatalog(platform, sessionPwd)
  const [model, setModel] = useState(() => platform === 'workbuddy' ? getPoolModelPref() : loadPoolDefaultModel(platform))
  useEffect(() => {
    if (platform !== 'workbuddy') return
    return onPoolModelPrefChange(m => setModel(m))
  }, [platform])

  const pick = (v: string) => {
    setModel(v)
    if (platform === 'workbuddy') setPoolModelPref(v)
    else savePoolDefaultModel(platform, v)
  }
  const prefMissing = !!model && !result.models.some(m => m.id === model)
  const isPool = ['workbuddy', 'marvis', 'autoclaw', 'doubao'].includes(platform)
  return (<>
    <SettingRow label={t(isPool ? '池默认模型' : '默认模型')}>
      <select className="input" value={model} onChange={e => pick(e.target.value)} aria-label={t('默认模型')}
        style={{ flex: 1, minWidth: 0 }}>
        <option value="">{t('自动（清单第一个）')}</option>
        {prefMissing && <option value={model}>{model}{t('（当前已选）')}</option>}
        {result.models.map(m => (
          <option key={m.id} value={m.id}>{m.name}{m.note ? `（${m.note}）` : ''}</option>
        ))}
      </select>
    </SettingRow>
    <div className="set-row" style={{ alignItems: 'flex-start' }}>
      <span className="set-label" style={{ paddingTop: 8 }}>{t('模型列表')}</span>
      <div className="model-list">
        {result.models.map(m => (
          <div key={m.id} className="model-row">
            <span className="mname">{m.name}</span>
            {m.note && <span className="mtag">{m.note}</span>}
          </div>
        ))}
        <div className="model-meta">
          <span title={result.error ?? ''}>
            {result.source === 'live' ? t('自动获取') : t('写死清单')} · {result.models.length} {t('个模型')} · {catalogStatus(result)}
          </span>
          <button type="button" className="btn sm" disabled={refreshing}
            onClick={() => {
              void refresh(true).then(r => {
                notify?.(r.source === 'live' && !r.error
                  ? t('模型清单已更新（{n} 个）', { n: r.models.length })
                  : t('模型目录没拉到，继续用{src}{err}', {
                      src: r.source === 'live' ? t('上次清单') : t('写死清单'),
                      err: r.error ? `：${r.error}` : '',
                    }))
              })
            }}>
            <RefreshCw size={13} className={refreshing ? 'spin' : ''} /> {t('刷新模型')}
          </button>
        </div>
      </div>
    </div>
  </>)
}

/**
 * WorkBuddy 池模型选择器（翻译面板共用）：与齿轮行同一偏好、同一目录，
 * 改一处经 onPoolModelPrefChange 广播另一处即时同步。
 */
export function PoolModelSelect({ sessionPwd, noteClassName }: {
  sessionPwd: string
  noteClassName?: string
}) {
  const { result } = usePoolCatalog('workbuddy', sessionPwd)
  const [model, setModel] = useState(() => getPoolModelPref())
  useEffect(() => onPoolModelPrefChange(m => setModel(m)), [])
  useEffect(() => {
    const onFocus = () => setModel(getPoolModelPref())
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [])

  if (listPoolMeta().length === 0) {
    return (
      <span className={noteClassName} style={noteClassName ? undefined : { fontSize: 12.5, color: 'var(--text-3)' }}>
        账号池是空的：先到「账号/签到」添加 WorkBuddy 账号，再回来选池模型。
      </span>
    )
  }
  const prefMissing = !!model && !result.models.some(m => m.id === model)
  return (
    <select className="select" value={model}
      onChange={e => { setModel(e.target.value); setPoolModelPref(e.target.value) }}>
      <option value="">自动（清单第一个）</option>
      {prefMissing && <option value={model}>{model}（当前已选）</option>}
      {result.models.map(m => (
        <option key={m.id} value={m.id}>{m.name}{m.note ? `（${m.note}）` : ''}</option>
      ))}
    </select>
  )
}
