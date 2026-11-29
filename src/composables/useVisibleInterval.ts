/**
 * 页面可见时才推进的定时器。
 *
 * studio 里若干时钟面板用 1s setInterval 更新时间，标签页隐藏时每秒的 Date 格式化
 * 与响应式写入毫无意义；这里统一在 visibilitychange 时停/起，卸载时清理。
 */
import { onMounted, onUnmounted } from 'vue';

/**
 * @param fn 每次 tick 执行的回调（挂载时立即执行一次）
 * @param intervalMs 间隔毫秒数
 */
export function useVisibleInterval(fn: () => void, intervalMs: number) {
  let timer: ReturnType<typeof setInterval> | null = null;

  function stop() {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  }

  function start() {
    if (timer !== null || (typeof document !== 'undefined' && document.hidden)) return;
    fn();
    timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fn();
    }, intervalMs);
  }

  function onVisibilityChange() {
    if (typeof document !== 'undefined' && document.hidden) stop();
    else start();
  }

  onMounted(() => {
    start();
    document.addEventListener('visibilitychange', onVisibilityChange);
  });

  onUnmounted(() => {
    stop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
  });
}
