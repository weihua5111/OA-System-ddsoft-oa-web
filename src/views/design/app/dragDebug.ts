/**
 * 2026-09-14 chenweihua：拖拽/缩放热路径调试开关。
 * 正式体验务必 false：DevTools 开着时 console.log 会明显掉帧。
 */
export const DESIGN_DRAG_DEBUG = false;

export function dragDebugLog(...args: unknown[]) {
  if (DESIGN_DRAG_DEBUG) console.log(...args);
}

export function dragDebugWarn(...args: unknown[]) {
  if (DESIGN_DRAG_DEBUG) console.warn(...args);
}
