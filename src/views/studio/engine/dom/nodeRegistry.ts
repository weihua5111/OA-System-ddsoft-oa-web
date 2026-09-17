/**
 * 20260917-chenweihua
 * 节点 DOM 引用注册表。
 *
 * 依赖：无
 * 被依赖：engine/dom/DomNode.vue（写入）、composables/useBatchDrag.ts（读取）
 * 约束：
 *   1. 批量移动需要**绕过 Vue 直接改 DOM style**（只改被移动的那几个元素，
 *      而不是让 300 个组件走一遍 patch），所以必须能按节点 id 拿到元素。
 *   2. 节点卸载时必须删除，否则反复进出页面会让 Map 单调增长 —— 这是最常见的内存泄漏点，
 *      因此 DomNode.vue 的 onBeforeUnmount 里必须调用 unregister。
 *   3. 全应用只允许一个画布实例：本表是模块级单例，多画布会互相串（与 es-drager 的
 *      候选采集是文档级 `querySelectorAll` 是同一个限制）。
 */

const registry = new Map<string, HTMLElement>();

export const nodeRegistry = {
  register(id: string, el: HTMLElement) {
    registry.set(id, el);
  },
  unregister(id: string) {
    registry.delete(id);
  },
  get(id: string): HTMLElement | undefined {
    return registry.get(id);
  },
  /** 当前登记数，供调试与单测断言 */
  size(): number {
    return registry.size;
  }
};
