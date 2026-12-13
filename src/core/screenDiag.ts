// 随身桌面手机画面诊断（v0.1.620）：连接成功≠已连接——只有解码出首帧
// 才算已连接；无首帧时按逐段计数明示卡在哪一段，不许黑卡假装。
export interface ScreenDiagEvent {
  stage: string
  framesReceived: number
  keyframes: number
  framesDecoded: number
  firstFrame: boolean
  surfaceAttached: boolean
  codecConfigured: boolean
  decodeError?: string
  viewWidth?: number
  viewHeight?: number
  viewVisible?: boolean
}

export const SCREEN_STAGE_LABEL: Record<string, string> = {
  'check-plugin': '查原生插件', 'probe-channel': '探测直连通道',
  'request-session': '向 Mac 要会话', 'unseal-key': '解配对密钥',
  'start-native': '启动原生播放层', 'native-started': '原生已启动等帧',
  'no-session': '原生无会话', 'session-created': '原生会话已建',
  'tcp-connecting': '原生连 Mac 中', 'handshake': '原生握手中',
  'connected-waiting-frame': '已连上等首帧', 'frames-arriving': '帧已到达',
  'decode-error': '解码出错', live: '画面直播中', error: '原生报错',
}
export function stageLabel(stage: string | null | undefined): string {
  if (!stage) return ''
  return SCREEN_STAGE_LABEL[stage] ?? stage
}

export function diagLabel(d: ScreenDiagEvent | null, jsStage?: string | null): string {
  if (!d) return `诊断：${jsStage ? `卡在「${stageLabel(jsStage)}」· ` : ''}等待原生层回报…`
  const parts = [
    `阶段 ${stageLabel(d.stage)}`,
    `收帧 ${d.framesReceived}（关键帧 ${d.keyframes}）`,
    `解码 ${d.framesDecoded}`,
    d.firstFrame ? '首帧已出' : '首帧未出',
    d.surfaceAttached ? '画面层已挂' : '画面层未挂',
    d.codecConfigured ? '解码器已配' : '解码器未配',
  ]
  if (d.viewWidth) parts.push(`画面区 ${d.viewWidth}×${d.viewHeight}${d.viewVisible ? '' : '（隐藏）'}`)
  if (d.decodeError) parts.push(`错误：${d.decodeError}`)
  return `诊断：${parts.join(' · ')}`
}

/** 已连接门控：首帧解码出来之前一律不算已连接 */
export function isReallyConnected(d: ScreenDiagEvent | null): boolean {
  return !!d && d.firstFrame && d.framesDecoded > 0
}
