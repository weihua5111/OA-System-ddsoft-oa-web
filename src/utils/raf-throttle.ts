/**
 * 用 requestAnimationFrame 合并高频事件（如 scroll/resize）。
 * 每帧最多执行一次回调，避免滚动时反复 getBoundingClientRect 触发强制同步布局。
 */
export function rafThrottle<T extends (...args: any[]) => void>(fn: T) {
  let frame: number | null = null;
  let lastArgs: Parameters<T> | null = null;

  const throttled = (...args: Parameters<T>) => {
    lastArgs = args;
    if (frame !== null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      if (lastArgs) fn(...lastArgs);
    });
  };

  throttled.cancel = () => {
    if (frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
    }
  };

  return throttled;
}
