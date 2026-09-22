/**
 * Canvas2D 四级渲染请求（文档 01 §3.3 / 03 §5.2.6 / P1-T28-01）。
 *
 * 意图：内容变 → 静态层失效；平移/活动对象 → 可复用离屏缓冲；缩放 → 先 blit 预览再锐化。
 * 纯状态机，不碰 DOM。20260923-chenweihua
 */

export type RenderRequestKind = 'full' | 'pan' | 'zoom' | 'active' | 'overlay';

export interface RenderRequestState {
  /** 场景内容需重绘（可能 blit 或全量） */
  needScene: boolean;
  /** 覆盖层（选中框/辅助线） */
  needOverlay: boolean;
  /** 静态离屏缓冲是否仍有效 */
  bufValid: boolean;
  /** 缩放预览截止时间戳（ms，performance.now）；0 = 无 */
  zoomPreviewUntil: number;
  /** 仅重绘这些活动对象 id；空 = 不限 */
  activeIds: ReadonlySet<string> | null;
}

export function createRenderRequestState(): RenderRequestState {
  return {
    needScene: true,
    needOverlay: true,
    bufValid: false,
    zoomPreviewUntil: 0,
    activeIds: null
  };
}

/** 内容变化：静态层作废 */
export function requestRender(s: RenderRequestState): void {
  s.needScene = true;
  s.needOverlay = true;
  s.bufValid = false;
  s.activeIds = null;
}

/** 仅视口平移：可复用静态层 blit */
export function requestPan(s: RenderRequestState): void {
  s.needScene = true;
  s.needOverlay = true;
}

/**
 * 缩放：大场景可先贴静态层过渡；调用方负责 scheduleSharpRedraw。
 * @param now performance.now()
 * @param previewMs 预览窗口，默认 180
 */
export function requestZoom(
  s: RenderRequestState,
  now: number,
  opts?: { enablePreview?: boolean; previewMs?: number; objectCount?: number }
): void {
  s.needScene = true;
  s.needOverlay = true;
  const enable = opts?.enablePreview !== false;
  const count = opts?.objectCount ?? 0;
  if (enable && s.bufValid && count >= 400) {
    s.zoomPreviewUntil = now + (opts?.previewMs ?? 180);
  }
}

/** 少量活动对象变化：静态层可复用 */
export function requestRenderActive(s: RenderRequestState, ids?: Iterable<string>): void {
  s.needScene = true;
  s.needOverlay = true;
  s.activeIds = ids ? new Set(ids) : null;
}

export function requestOverlay(s: RenderRequestState): void {
  s.needOverlay = true;
}

export function invalidateBuffer(s: RenderRequestState): void {
  s.bufValid = false;
  s.needScene = true;
}

/** 一帧画完后清标志；保留 bufValid / zoomPreviewUntil 由调用方写 */
export function clearFrameFlags(s: RenderRequestState): void {
  s.needScene = false;
  s.needOverlay = false;
  s.activeIds = null;
}

export function isZoomPreviewActive(s: RenderRequestState, now: number): boolean {
  return s.zoomPreviewUntil > 0 && now < s.zoomPreviewUntil;
}
