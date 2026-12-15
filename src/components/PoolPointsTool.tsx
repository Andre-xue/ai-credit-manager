import { useState } from 'react'
import { Settings } from 'lucide-react'
import { AccountPoolTool } from './AccountPoolTool'
import { PointsAutoTool } from './PointsAutoTool'
import { CrumbBar, SettingRow, MiniToggle } from './PlatformDetail'
import {
  POOL_STRATEGIES, loadPoolStrategy, savePoolStrategy, loadStrategyOverride,
  loadPoolDefaultModel, type PoolStrategy,
} from '../core/poolCore'
import {
  getAutoCheckinEnabled, setAutoCheckinEnabled,
  CHECKIN_SCHEDULE_TIMES, getCheckinScheduleTime, setCheckinScheduleTime,
} from '../core/checkinRun'
import { CHECKIN_PLATFORMS, platformMeta, type CheckinPlatformId } from '../core/checkinPlatforms'
import { currentPoolModels, type PoolCatalogPlatform } from '../core/poolModelCatalog'
import { getPoolModelPref } from '../core/wbPool'
import { t } from '../core/i18n'

/**
 * 账号/签到整合页（656 设置下沉，预览定版）：全模块只剩主页右上角一个
 * 带文字「设置」按钮进统一设置页；返回工坊/全部平台合并为一行返回按钮 +
 * 面包屑；平台页/账号卡不用齿轮。统一设置页只放全局分配策略 + 自动签到
 * 调度，各平台卡一览 + 跳转（池默认模型/模型列表在平台详情改）。
 */

const POOL_VIEW_NAMES: Record<string, string> = {
  wbpool: 'WorkBuddy', marvis: 'Marvis', autoclaw: 'AutoClaw', doubao: '豆包',
  antigravity: 'Antigravity', codex: 'Codex', kimi: 'Kimi Code',
  qwen: 'Qwen Code', claude: 'Claude Code',
}

const INDEX_PLATFORMS: { id: PoolCatalogPlatform; name: string; short: string; color: string }[] = [
  { id: 'workbuddy', name: 'WorkBuddy', short: 'W', color: '#5b8def' },
  { id: 'marvis', name: 'Marvis', short: 'M', color: '#2aa198' },
  { id: 'autoclaw', name: 'AutoClaw', short: 'A', color: '#e0653a' },
  { id: 'doubao', name: '豆包', short: '豆', color: '#4a7dd4' },
  { id: 'teleagent', name: '天翼 AI', short: '天', color: '#d6455b' },
  { id: 'minimax', name: 'MiniMax', short: 'M', color: '#c0272d' },
  { id: 'lingxi', name: 'WPS 灵犀', short: 'W', color: '#e03e2d' },
  { id: 'dumate', name: '百度 DuMate', short: '百', color: '#306eff' },
  { id: 'xiaohuanxiong', name: '商汤小浣熊', short: '小', color: '#7a5af8' },
  { id: 'qoder-cn', name: 'Qoder（国内版）', short: 'Q', color: '#3c404c' },
  { id: 'qoder-intl', name: 'Qoder（国际版）', short: 'Q', color: '#3c404c' },
]

function UnifiedSettings({ notify, onJump }: {
  notify: (msg: string) => void
  onJump: (platform: PoolCatalogPlatform) => void
}) {
  const [globalStrategy, setGlobalStrategy] = useState<PoolStrategy>(loadPoolStrategy)
  const [, setNonce] = useState(0)
  const bump = () => setNonce(n => n + 1)
  const strategyName = (id: PoolStrategy) =>
    t(POOL_STRATEGIES.find(x => x.id === id)?.label.replace(/（默认）$/, '') ?? id)

  return (<>
    <div className="home-head">
      <h3>{t('设置')}</h3>
      <span className="home-pill">{t('账号/签到')}</span>
    </div>
    <div className="set-grid">
      <section className="set-panel" aria-label={t('全局')}>
        <h4>{t('全局')}</h4>
        <SettingRow label={t('全局分配策略')}>
          <select className="input" style={{ flex: 1, minWidth: 0 }} value={globalStrategy}
            aria-label={t('全局分配策略')}
            onChange={e => {
              const v = e.target.value as PoolStrategy
              setGlobalStrategy(v)
              savePoolStrategy(v)
              notify(t('全局分配策略：{label}', { label: strategyName(v) }))
            }}>
            {POOL_STRATEGIES.map(x => (
              <option key={x.id} value={x.id}>{t(x.label)}</option>
            ))}
          </select>
        </SettingRow>
        <SettingRow label={t('池默认模型')}>
          <span style={{ color: 'var(--text-3)', fontSize: 13.5 }}>{t('在各平台详情里设')} ↓</span>
        </SettingRow>
      </section>
      <section className="set-panel" aria-label={t('自动签到调度')}>
        <h4>{t('自动签到调度')}</h4>
        <SettingRow label={t('打开 App 后自动签到')}>
          <MiniToggle label={t('打开 App 后自动签到')} checked={getAutoCheckinEnabled()}
            onChange={v => { setAutoCheckinEnabled(v); bump() }} />
        </SettingRow>
        <SettingRow label={t('每日调度时间')}>
          <select className="input" value={getCheckinScheduleTime()} aria-label={t('每日调度时间')}
            onChange={e => { setCheckinScheduleTime(e.target.value); bump() }}>
            {CHECKIN_SCHEDULE_TIMES.map(time => <option key={time} value={time}>{time}</option>)}
          </select>
        </SettingRow>
      </section>
    </div>

    <div className="home-head" style={{ marginTop: 22 }}>
      <h3 style={{ fontSize: 19 }}>{t('各平台一览')}</h3>
      <span className="home-pill">{t('改池默认模型 / 看模型列表 → 进平台')}</span>
    </div>
    <div className="index-grid">
      {INDEX_PLATFORMS.map(p => {
        const catalog = currentPoolModels(p.id)
        const def = p.id === 'workbuddy' ? getPoolModelPref() : loadPoolDefaultModel(p.id)
        const defName = def
          ? (catalog.models.find(m => m.id === def)?.name ?? def)
          : 'Auto'
        const override = loadStrategyOverride(p.id)
        const updated = catalog.source === 'live' && catalog.fetchedAt
          ? `${t('自动获取')} · ${new Date(catalog.fetchedAt).toLocaleString([], {
              month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
            })}`
          : t('写死清单')
        return (
          <div key={p.id} className="index-card">
            <div className="iname">
              <span className="acct-avatar" style={{ background: p.color, width: 32, height: 32, borderRadius: 9, fontSize: 14 }}>
                {t(p.short)}
              </span>
              {t(p.name)}
            </div>
            <div className="irow"><span>{t('池默认模型')}</span><b>{defName}</b></div>
            <div className="irow">
              <span>{t('模型列表')}</span>
              <b>{catalog.models.length} {t('个模型')} · {updated}</b>
            </div>
            <div className="irow">
              <span>{t('分配策略')}</span>
              <b>{override
                ? strategyName(override)
                : t('继承全局（{label}）', { label: strategyName(globalStrategy) })}</b>
            </div>
            <button type="button" className="btn sm" onClick={() => onJump(p.id)}>
              {t('去平台设置')} →
            </button>
          </div>
        )
      })}
    </div>
  </>)
}

export function PoolPointsTool({ sessionPwd, onUnlock, notify, onBack, backLabel, onOpenAgents, initialTab = 'pool' }: {
  sessionPwd: string
  onUnlock?: (pwd: string) => void
  notify: (msg: string) => void
  onBack: () => void
  /** 返回目的地名（桌面工坊 / 手机更多），面包屑首项同名 */
  backLabel?: string
  onOpenAgents: () => void
  initialTab?: 'pool' | 'points'
}) {
  const [tab, setTab] = useState<'pool' | 'points'>(initialTab)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [poolView, setPoolView] = useState('home')
  const [pointsSelected, setPointsSelected] = useState<string | null>(null)
  const rootLabel = backLabel ?? t('工坊')
  const isHome = tab === 'pool' ? poolView === 'home' : !pointsSelected
  const detailName = tab === 'pool'
    ? (poolView.startsWith('checkin:')
        ? platformMeta(poolView.slice(8) as CheckinPlatformId).name
        : t(POOL_VIEW_NAMES[poolView] ?? poolView))
    : (CHECKIN_PLATFORMS.find(p => p.id === pointsSelected)?.name ?? pointsSelected ?? '')
  const goHome = () => {
    setSettingsOpen(false)
    if (tab === 'pool') setPoolView('home')
    else setPointsSelected(null)
  }
  const jumpToPlatform = (platform: PoolCatalogPlatform) => {
    setSettingsOpen(false)
    setTab('pool')
    setPoolView(platform === 'workbuddy' ? 'wbpool'
      : platform === 'marvis' || platform === 'autoclaw' || platform === 'doubao' ? platform
      : `checkin:${platform}`)
  }
  const tabBtn = (id: 'pool' | 'points', label: string) => (
    <button key={id} type="button" role="tab" aria-selected={tab === id}
      onClick={() => { setTab(id); setSettingsOpen(false) }}
      style={{
        padding: '8px 20px', borderRadius: 999, fontSize: 14, fontWeight: 600, cursor: 'pointer',
        border: '1px solid var(--border)', minHeight: 38,
        background: tab === id
          ? 'linear-gradient(135deg, var(--accent, #6a3df0), #8b3dff)' : 'var(--panel)',
        color: tab === id ? '#fff' : 'inherit',
      }}>{label}</button>
  )

  if (settingsOpen) {
    return (
      <div>
        <CrumbBar backLabel={t('账号/签到')} onBack={() => setSettingsOpen(false)}
          crumbs={[
            { label: rootLabel, onClick: onBack },
            { label: t('账号/签到'), onClick: () => setSettingsOpen(false) },
          ]}
          current={t('设置')} />
        <UnifiedSettings notify={notify} onJump={jumpToPlatform} />
      </div>
    )
  }

  return (
    <div>
      <div role="tablist" aria-label={t('账户池与积分自动化')}
        style={{ display: 'flex', gap: 9, flexWrap: 'wrap', alignItems: 'center' }}>
        {tabBtn('pool', t('账户池'))}
        {tabBtn('points', t('积分自动化'))}
      </div>
      {isHome ? (<>
        <CrumbBar backLabel={rootLabel} onBack={onBack}
          crumbs={[{ label: rootLabel, onClick: onBack }]} current={t('账号/签到')} />
        <div className="home-head">
          <h3>{tab === 'pool' ? t('账号/签到') : t('积分自动化')}</h3>
          {tab === 'pool' ? (<>
            <span className="home-pill">{t('国内')} 10</span>
            <span className="home-pill">{t('国外')} 6</span>
          </>) : (<>
            <span className="home-pill">{t('国内')} {CHECKIN_PLATFORMS.filter(p => p.regionLabel === '国内').length}</span>
            <span className="home-pill">{t('国外')} {CHECKIN_PLATFORMS.filter(p => p.regionLabel === '国外').length}</span>
          </>)}
          <button type="button" className="settings-btn" onClick={() => setSettingsOpen(true)}>
            <Settings size={17} /> {t('设置')}
          </button>
        </div>
      </>) : (
        <CrumbBar backLabel={t('全部平台')} onBack={goHome}
          crumbs={[
            { label: rootLabel, onClick: onBack },
            { label: t('账号/签到'), onClick: goHome },
          ]}
          current={detailName} />
      )}
      {tab === 'pool'
        ? <AccountPoolTool sessionPwd={sessionPwd} onUnlock={onUnlock ?? (() => {})}
            notify={notify} onOpenAgents={onOpenAgents} view={poolView} setView={setPoolView} />
        : <PointsAutoTool sessionPwd={sessionPwd} notify={notify} onUnlock={onUnlock}
            onOpenPool={() => { setTab('pool'); setPoolView('wbpool') }}
            selected={pointsSelected} setSelected={setPointsSelected} />}
    </div>
  )
}
