/**
 * 外链安全打开工具。
 *
 * 背景：菜单 href、按钮 url、通知 contentUrl 等由后台配置，直接 window.open
 * 意味着配置者可以塞 `javascript:` / `data:` 载荷，点击即执行。
 * 这里统一做协议白名单，并在新窗口场景显式带上 noopener（阻断反向标签劫持）。
 */

/** 允许跳转的协议；javascript:、data:、vbscript:、file: 一律拒绝 */
const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

/**
 * 归一化为安全的绝对 URL，不满足白名单时返回空串。
 * 相对路径以当前站点为基准解析，因此结果协议必为 http/https。
 */
export function resolveSafeUrl(raw?: string | null): string {
  if (!raw) return '';
  const text = String(raw).trim();
  if (!text) return '';
  try {
    const parsed = new URL(text, window.location.href);
    return SAFE_PROTOCOLS.has(parsed.protocol) ? parsed.href : '';
  } catch {
    return '';
  }
}

/**
 * 安全打开外链，返回是否成功打开。
 * 调用方可据返回值决定是否提示用户（被白名单拦截时静默失败会让人以为功能坏了）。
 */
export function safeOpenUrl(raw?: string | null, target = '_blank', features?: string): boolean {
  const url = resolveSafeUrl(raw);
  if (!url) return false;

  // 当前窗口类 target 不能带 features，否则浏览器会当成弹窗另开新窗口
  if (target === '_self' || target === '_top' || target === '_parent') {
    return Boolean(window.open(url, target));
  }

  const extra = features ? `${features},noopener,noreferrer` : 'noopener,noreferrer';
  return Boolean(window.open(url, target, extra));
}
