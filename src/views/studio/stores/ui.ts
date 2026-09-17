/**
 * 外壳界面状态：面板页签与开合
 *
 * 20260916-chenweihua
 * 依赖：route.ts（枚举与取值类型）
 * 被依赖：index.vue、components/Toolbar.vue、components/PanelLeft.vue、components/PanelRight.vue
 * 约束：
 *   1. 只放「与文档数据无关」的界面态。凡是能由文档推导出来的（比如当前页有几层）
 *      都归 stores/document.ts，放进这里会出现两份真相。
 *   2. 放在 store 而不是 index.vue 的本地 ref：M3 之后会在列表页与编辑器之间跳转，
 *      界面态若随组件销毁，用户每次返回都要重新展开面板、重选页签。
 *   3. 「当前工具」与「左栏素材分类」暂不在此 —— 它们属于 M4 的工具系统与素材注册表，
 *      现在没有任何调用方，提前写出来就是死代码。
 *   4. 这里没有「当前形态」：设计 / 原型 / 白板是融合的（见 route.ts 的说明），
 *      任何按形态联动的 watch 都属于把三者重新拆开，不要再加回来。
 */

import { ref } from 'vue';
import { defineStore } from 'pinia';
import type { LeftPanelTab, RightPanelTab } from '../route';

export const useUiStore = defineStore('studio-ui', () => {
  // 默认停在素材页签：进入编辑器后第一件事通常是往画布上放东西
  const leftTab = ref<LeftPanelTab>('materials');
  const rightTab = ref<RightPanelTab>('design');
  const leftCollapsed = ref(false);
  const rightCollapsed = ref(false);

  function setLeftTab(value: LeftPanelTab) {
    leftTab.value = value;
  }

  function setRightTab(value: RightPanelTab) {
    rightTab.value = value;
  }

  function toggleLeftCollapse() {
    leftCollapsed.value = !leftCollapsed.value;
  }

  function toggleRightCollapse() {
    rightCollapsed.value = !rightCollapsed.value;
  }

  return {
    leftTab,
    rightTab,
    leftCollapsed,
    rightCollapsed,
    setLeftTab,
    setRightTab,
    toggleLeftCollapse,
    toggleRightCollapse
  };
});
