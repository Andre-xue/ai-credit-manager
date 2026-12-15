import { useEffect, useState, type ReactNode } from 'react'
import { Loader2, Play } from 'lucide-react'
import { SettingRow } from './PlatformDetail'
import { PoolModelSettingRows } from './PoolModelSelect'
import type { PoolCatalogPlatform } from '../core/poolModelCatalog'
import {
  POOL_STRATEGIES, loadPoolStrategy, loadStrategyOverride, saveStrategyOverride, type PoolStrategy,
} from '../core/poolCore'
import {
  POINTS_JOBS, POINTS_AUTO_EVENT, readPointsSettings, savePointsSettings, runPointsJob,
  type PointsJob,
} from '../core/pointsAuto'
import { t } from '../core/i18n'

/**
 * 平台设置区（v0.1.656）：池默认模型 + 模型列表/刷新 + 本平台分配策略覆盖
 * 明摆在各平台详情里（不再藏齿轮）；统一设置页只一览 + 跳转到这里改。
 */
export function PlatformSettingsSection({ platform, title, sessionPwd, notify, children }: {
  platform: PoolCatalogPlatform
  title: string
  sessionPwd?: string
  notify: (msg: string) => void
  children?: ReactNode
}) {
  const [, setNonce] = useState(0)
  const bump = () => setNonce(n => n + 1)
  return (
    <section className="plat-set" aria-label={`${title} ${t('平台设置')}`}>
      <h4>{t('平台设置')} <span className="home-pill">{title}</span></h4>
      <SettingRow label={t('分配策略')}>
        <select className="input" style={{ flex: 1, minWidth: 0 }}
          value={loadStrategyOverride(platform) ?? ''}
          onChange={e => {
            const v = e.target.value as PoolStrategy | ''
            saveStrategyOverride(platform, v || null)
            bump()
            notify(v
              ? t('本平台策略覆盖：{label}', { label: POOL_STRATEGIES.find(x => x.id === v)?.label ?? v })
              : t('已恢复继承全局策略'))
          }}>
          <option value="">{t('继承全局（{label}）', {
            label: POOL_STRATEGIES.find(x => x.id === loadPoolStrategy())?.label ?? '',
          })}</option>
          {POOL_STRATEGIES.map(x => <option key={x.id} value={x.id}>{t(x.label)}</option>)}
        </select>
      </SettingRow>
      <PoolModelSettingRows platform={platform} sessionPwd={sessionPwd} notify={notify} />
      {children}
    </section>
  )
}

/** WorkBuddy 四项任务的运行时点 + 立即运行（平台设置区内；开关在每账号小窗） */
export function WorkBuddyScheduleRows({ sessionPwd, notify }: {
  sessionPwd?: string
  notify: (msg: string) => void
}) {
  const [settings, setSettings] = useState(readPointsSettings)
  const [running, setRunning] = useState<string | null>(null)
  useEffect(() => {
    const refresh = () => setSettings(readPointsSettings())
    window.addEventListener(POINTS_AUTO_EVENT, refresh)
    return () => window.removeEventListener(POINTS_AUTO_EVENT, refresh)
  }, [])

  const runJob = async (job: PointsJob) => {
    setRunning(job)
    try {
      const r = await runPointsJob(job, sessionPwd || undefined)
      notify(r.entries.length
        ? t('{name}完成：{detail}', {
            name: t(POINTS_JOBS.find(j => j.id === job)?.name ?? job),
            detail: r.entries.map(e => e.message).join('；'),
          })
        : t('没有账号开启这一项，先在账号设置里打开'))
    } catch (e) {
      notify(e instanceof Error ? e.message : t('运行失败'))
    } finally {
      setRunning(null)
      setSettings(readPointsSettings())
    }
  }

  return (<>
    {POINTS_JOBS.map(j => (
      <SettingRow key={j.id} label={t('{name}时点', { name: t(j.name) })}>
        <select className="input" value={settings.hours[j.id][0]}
          aria-label={t('{name}时点', { name: t(j.name) })}
          onChange={e => {
            const h = Number(e.target.value)
            const hours = j.id === 'travel' ? [h, settings.hours.travel[1] ?? 21] : [h]
            const next = { ...readPointsSettings(), hours: { ...readPointsSettings().hours, [j.id]: hours } }
            savePointsSettings(next)
            setSettings(next)
          }}>
          {Array.from({ length: 24 }, (_, h) => (
            <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>
          ))}
        </select>
        <button type="button" className="btn sm" disabled={running !== null}
          onClick={() => void runJob(j.id)} style={{ whiteSpace: 'nowrap' }}>
          {running === j.id ? <Loader2 size={13} className="spin" /> : <Play size={13} />} {t('立即运行')}
        </button>
      </SettingRow>
    ))}
  </>)
}
