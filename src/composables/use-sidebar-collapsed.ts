import { type Ref, reactive, toRef } from 'vue';

/**
 * 20261228-chenweihua：独立子系统侧栏收起状态（按模块 key 共享）。
 * 背景：侧栏组件与顶栏收起/展开按钮分处两个组件（如 InfoSidebar / InfoTopbar），
 * 按钮需放在顶栏面包屑左侧并与侧栏状态联动，因此用模块级响应式表共享同一状态。
 * 约束：仅在当前页面会话内保留，刷新后恢复默认展开；不同模块使用不同 key 互不影响。
 */
const states = reactive<Record<string, boolean>>({});

/** 获取指定模块的侧栏收起状态（可读写 ref，默认 false 展开） */
export function useSidebarCollapsed(key: string): Ref<boolean> {
  if (!(key in states)) {
    states[key] = false;
  }
  return toRef(states, key) as Ref<boolean>;
}
