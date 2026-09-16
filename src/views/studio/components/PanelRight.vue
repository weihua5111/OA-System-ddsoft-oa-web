<script setup lang="ts">
/**
 * 20260916-chenweihua
 * 右面板：设计（属性）/ 原型（交互）页签容器。
 *
 * 依赖：route.ts（RightPanelTab）
 * 被依赖：index.vue
 * 约束：M1 阶段只搭页签与空态。属性面板在 M6 接入，原型交互面板在 M10 接入。
 *       空态文案要说清「为什么空」，否则用户会以为是加载失败。
 */

import type { RightPanelTab } from '../route';

defineProps<{
  activeTab: RightPanelTab;
  collapsed: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:activeTab', value: RightPanelTab): void;
  // emit 名用 camelCase，模板端写作 @toggle-collapse 由 Vue 归一化匹配
  (e: 'toggleCollapse'): void;
}>();

/** 页签清单。图标写成字面量类名，供 UnoCSS 静态提取 */
const TABS: { value: RightPanelTab; label: string; icon: string }[] = [
  { value: 'design', label: '设计', icon: 'i-lucide-sliders-horizontal' },
  { value: 'prototype', label: '原型', icon: 'i-lucide-play' }
];
</script>

<template>
  <aside class="studio-panel studio-panel--right" :class="[{ 'is-collapsed': collapsed }]">
    <div class="studio-panel__head">
      <button
        type="button"
        class="studio-icon-btn"
        :title="collapsed ? '展开面板' : '折叠面板'"
        @click="emit('toggleCollapse')"
      >
        <span v-if="collapsed" class="i-lucide-chevron-left" />
        <span v-else class="i-lucide-chevron-right" />
      </button>

      <div class="studio-seg">
        <button
          v-for="tab in TABS"
          :key="tab.value"
          type="button"
          class="studio-seg__item"
          :class="[{ 'is-active': tab.value === activeTab }]"
          @click="emit('update:activeTab', tab.value)"
        >
          <span :class="tab.icon" />
          <span>{{ tab.label }}</span>
        </button>
      </div>
    </div>

    <div class="studio-panel__content">
      <p class="studio-panel__empty">
        未选中任何对象。
        <br />
        属性面板将在里程碑 M6 接入；原型交互面板在里程碑 M10 接入。
      </p>
    </div>
  </aside>
</template>
