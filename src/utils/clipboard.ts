/**
 * 20261114-chenweihua：跨环境复制文本。
 *
 * 背景：`navigator.clipboard` 只在安全上下文（https / localhost / 127.0.0.1）可用；
 * 公网 http（如 http://113.250.182.194:9527）下 `navigator.clipboard` 为 undefined，
 * 直接调用会抛错、复制静默失败。本地复现不出来，只有公网访问才犯。
 *
 * 降级策略：优先用现代 Clipboard API；不可用时退回
 * 隐藏 textarea + document.execCommand('copy')（兼容旧内核/非安全上下文）。
 *
 * 返回 true 表示复制成功，false 表示失败（调用方据此提示）。
 */
export async function copyText(text: string): Promise<boolean> {
  if (!text) return false;

  // 1) 现代 Clipboard API（安全上下文）
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext !== false) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 落到下面的降级
    }
  }

  // 2) 降级：隐藏 textarea + execCommand
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    ta.setAttribute('readonly', '');
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
