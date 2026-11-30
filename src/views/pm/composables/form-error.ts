// 20261127-chenweihua：表单校验失败统一定位——必填项常在折叠区/滚动区下方，
// 只给笼统提示用户看不到「到底缺哪一项」。这里把第一个校验失败项滚到视野中央。
// 依赖 Naive 渲染的错误反馈盒 .n-form-item-feedback（有内容即该项未通过）。

/**
 * 滚动到 scope 内第一个校验失败的表单项。
 * @param scope 表单容器选择器（如 '.wizard-modal'）；不传则全文档
 * @returns 命中的错误反馈元素（未命中返回 null）
 */
export function focusFirstFormError(scope?: string): Element | null {
  const root = scope ? document.querySelector(scope) : document;
  if (!root) return null;
  // 先找真正带文案的反馈盒，避免命中空的 feedback 占位
  const boxes = Array.from(root.querySelectorAll<HTMLElement>('.n-form-item-feedback'));
  const target = boxes.find(el => el.textContent && el.textContent.trim()) || boxes[0] || null;
  target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  return target;
}

/**
 * 从校验失败的表单里取第一条错误文案（用于拼提示语）。
 * Naive 的 validate() reject 结构不可靠，这里直接读 DOM 反馈盒更稳。
 */
export function firstFormErrorText(scope?: string): string {
  return focusFirstFormError(scope)?.textContent?.trim() ?? '';
}
