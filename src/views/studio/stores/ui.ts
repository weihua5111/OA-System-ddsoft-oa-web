/**
 * 外壳界面状态：形态切换、面板页签与开合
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
 */

import { ref, watch } from 'vue';
import { defineStore } from 'pinia';
import type { LeftPanelTab, RightPanelTab, StudioSurface } from '../route';

export const useUiStore = defineStore('studio-ui', () => {
  /** 顶栏形态：设计 / 原型 / 白板 */
  const surface = ref<StudioSurface>('design');
  const leftTab = ref<LeftPanelTab>('layers');
  const rightTab = ref<RightPanelTab>('design');
  const leftCollapsed = ref(false);
  const rightCollapsed = ref(false);

  /**
   * 形态切换时同步右面板页签
   *
   * 原型形态的价值就在右面板的交互配置上，切过去却还停在使用设计属性，会让人以为切换没生效；
   * 白板形态保持用户上次的选择不动（白板也有独立属性面板，没有必然要跳的页签）。
   */
  watch(surface, value => {
    if (value === 'prototype') rightTab.value = 'prototype';
    else if (value === 'design') rightTab.value = 'design';
  });

  function setSurface(value: StudioSurface) {
    surface.value = value;
  }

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
    surface,
    leftTab,
    rightTab,
    leftCollapsed,
    rightCollapsed,
    setSurface,
    setLeftTab,
    setRightTab,
    toggleLeftCollapse,
    toggleRightCollapse
  };
});
