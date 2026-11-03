/**
 * 20261029-chenweihua：接入 naive-ui NTabs（type="line" 下划线档）的两个通用辅助。
 *
 * 背景：/wecom/workbench 的五组切换器 + 服务大厅的同类「多选一」控件统一改用框架
 * NTabs。每接入一处都要重复处理框架自带的两个毛病，因此从页面里抽出来共享
 * （原先是各页面各写一份几乎同构的实现）。
 */
import { type ComponentPublicInstance, nextTick, type Ref } from 'vue';
import type { TabsInst } from 'naive-ui';

/**
 * syncTabsBar：函数式 ref，写在每组 NTabs 的 :ref 上，负责「选中下划线首帧兜底」。
 *
 * 下划线的宽度/位移由 naive-ui 内部 ResizeObserver 回调测量（Tabs.mjs 的 _handleNavResize），
 * 而那条回调有两个「直接 return」的条件：① contentRect 宽高均为 0 —— 首帧容器还没参与布局时
 * 正是这个状态；② 宽度与上次相同。任一命中，下划线就停在初始的 width: 0（看不见），
 * 必须点一次 Tab 才出现（实例也只监听 currentName 变化，不会自己补测）。
 * 因此实例就绪后外部补调一次框架公开的 syncBarPosition()，nextTick + requestAnimationFrame
 * 保证测量发生在浏览器完成布局之后。
 *
 * 用函数式 ref 而不是给每组各写一个 ref + watch：Vue 每次 patch 都会调用函数式 ref，
 * 天然覆盖「NTabs 实例晚于本组件挂载才出现」「切到该 Tab 才真正参与布局」两种情况；
 * WeakSet 按实例去重，避免同一实例在重渲染时被反复排帧回调（键为实例，不阻止 GC）。
 * WeakSet 放在模块作用域：实例本身全局唯一，跨组件共享一份登记表即可，无需按组件建。
 */
const barSynced = new WeakSet<ComponentPublicInstance>();

export function syncTabsBar(inst: ComponentPublicInstance | null) {
  if (!inst || barSynced.has(inst)) return;
  barSynced.add(inst);
  nextTick(() => {
    requestAnimationFrame(() => (inst as unknown as TabsInst).syncBarPosition());
  });
}

/**
 * onTabChange：value 类型收窄工厂。
 * NTabs 的 value 是 string | number，而各组绑定的 state 往往是更窄的字面量联合
 * （如 ref<'todo' | 'notice'>），直接 v-model:value 过不了 vue-tsc 的严格模板检查；
 * 统一改用 :value + @update:value，由这里把事件值断言回目标类型
 * （name 全部来自各组 key，取值集合可控，断言安全）。
 *
 * 注意：调用本工厂的 state 必须先声明（否则会踩 TDZ），所以绑定项都紧跟各自 state。
 */
export function onTabChange<T extends string | number>(target: Ref<T>) {
  return (name: string | number) => {
    target.value = name as T;
  };
}
