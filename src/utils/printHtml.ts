/**
 * 将完整 HTML 文档在独立窗口打开并调起打印。
 *
 * 通过 Blob URL 导航替代 document.write，避免将字符串直接写入打印窗口文档；
 * 调用方负责对拼入 HTML 的所有动态字段做转义（见 escapeHtml）。
 * 弹窗被拦截时返回 null，由调用方决定回退或提示。
 */
export function openPrintWindow(html: string): Window | null {
  const win = window.open('', '_blank', 'width=960,height=1000');
  if (!win) return null;
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const release = (): void => URL.revokeObjectURL(url);
  win.addEventListener(
    'load',
    () => {
      window.setTimeout(() => {
        try {
          win.focus();
          win.print();
        } catch {
          // 打印窗口异常时保留页面内容，用户可手动 Ctrl+P
        } finally {
          window.setTimeout(release, 1000);
        }
      }, 150);
    },
    { once: true }
  );
  win.location.href = url;
  return win;
}