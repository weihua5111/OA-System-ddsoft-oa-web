/**
 * 预览态「这次 pointerdown 要不要让给浏览器默认行为」的纯函数判定。
 *
 * 20261013-chenweihua
 *
 * 背景（真实故障）：CanvasDom 在预览态的 pointerdown 上无条件 `preventDefault()`，
 * 而 DOM 规范规定 pointerdown 被 preventDefault 后浏览器**不会执行默认聚焦**，
 * 于是画布上任何 input / textarea / select 都点不出焦点 —— 表现为
 * 「点输入框没反应、打不进字」，且控制台无任何报错。
 *
 * 为什么不直接用 `closest('input, textarea, select')`：
 * 预览页的表单控件在业务组件子树里（如 biz-loginPage 内的 naive-ui n-input），
 * 事件 target 可能是内层的 wrapper 而不是控件本身，必须沿祖先链找。
 * 判定为「真控件」后就不 preventDefault、不进原型点击手势 ——
 * 让浏览器原生行为（聚焦、选中文本、下拉展开）照常发生。
 */

/** 会在预览态吃掉焦点/吞掉原生交互的标签。 */
const NATIVE_INTERACTIVE_TAGS = ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'] as const;

/**
 * 事件目标自身或其祖先中是否存在「原生可交互控件」。
 *
 * 刻意**不含** a[href]：链接的预览态行为是「点击跳转」（走 resolveButtonLinkJump），
 * 与聚焦无关，放进来会让链接点击被静默吞掉。
 */
export function hasNativeFormControl(target: EventTarget | null): boolean {
  let node = target as
    (EventTarget & { tagName?: string; isContentEditable?: boolean; parentElement?: unknown }) | null;
  // 沿祖先链上溯，最多 12 层：再深的嵌套在画布里没有意义，
  // 上限是为了防异常 DOM（自引用）导致死循环。
  for (let depth = 0; node && depth < 12; depth += 1) {
    if (node.isContentEditable === true) return true;
    const tag = typeof node.tagName === 'string' ? node.tagName.toUpperCase() : '';
    if ((NATIVE_INTERACTIVE_TAGS as readonly string[]).includes(tag)) return true;
    node = node.parentElement as typeof node;
  }
  return false;
}
