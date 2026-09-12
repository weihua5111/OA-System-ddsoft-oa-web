/**
 * IM WS 调试日志（localStorage imWsDebug=1 开启）
 */
const enabled = () => import.meta.env.DEV && localStorage.getItem('imWsDebug') === '1';

export function imWsLog(...args: unknown[]) {
  if (enabled()) console.log(...args);
}

export function imWsWarn(...args: unknown[]) {
  if (enabled()) console.warn(...args);
}

export function imWsError(...args: unknown[]) {
  if (enabled()) console.error(...args);
}
