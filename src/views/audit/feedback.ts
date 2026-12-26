/**
 * 20261225-chenweihua：内控审计页面统一提示封装。
 * 复用主项目挂载在 window 上的 naive-ui 全局 message（不重复挂 Provider）；失败信息原样透出后端 msg。
 */
function msg(): any {
  return (window as any).$message;
}

export function toastOk(text: string): void {
  msg()?.success?.(text);
}

export function toastError(e: unknown, fallback = '操作失败'): void {
  let text = fallback;
  if (e instanceof Error && e.message) text = e.message;
  else if (typeof e === 'string' && e) text = e;
  msg()?.error?.(text);
}

/** 取错误文案（用于页面内联提示） */
export function errText(e: unknown, fallback = '数据加载失败'): string {
  if (e instanceof Error && e.message) return e.message;
  if (typeof e === 'string' && e) return e;
  return fallback;
}