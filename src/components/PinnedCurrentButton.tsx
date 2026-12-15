import { loadPinnedCurrent, savePinnedCurrent } from '../core/poolCore'

/** 账号卡「设为当前 / 取消固定」（650）：固定后覆盖分配策略，可取消恢复自动 */
export function PinnedCurrentButton({ platform, accountId, onChange }: {
  platform: string
  accountId: string
  onChange: () => void
}) {
  const pinned = loadPinnedCurrent(platform) === accountId
  return (
    <button
      className={pinned ? 'btn sm primary' : 'btn sm'}
      onClick={e => {
        e.stopPropagation()
        savePinnedCurrent(platform, pinned ? null : accountId)
        onChange()
      }}
    >
      {pinned ? '已固定 · 取消' : '设为当前'}
    </button>
  )
}
