/**
 * 20260913-chenweihua-灌画布前等待 Web 字体（与 Preview 对齐），超时则继续，不阻塞功能。
 * 不改变编辑/保存语义；仅降低「字体未就绪时文字度量抖动」并尽量与 load 准备并行。
 */
export function waitDocumentFontsReady(timeoutMs = 800): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.ready) {
    return Promise.resolve();
  }
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<void>(resolve => {
    timeoutId = setTimeout(resolve, timeoutMs);
  });
  return Promise.race([document.fonts.ready.then(() => undefined), timeoutPromise]).finally(() => {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  });
}
