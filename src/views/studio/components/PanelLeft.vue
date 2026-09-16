<script setup lang="ts">
/**
 * 20260916-chenweihua
 * 左面板：图层 / 组件 / 变量 / 资源 四个页签的容器。
 *
 * 依赖：route.ts（LeftPanelTab）
 * 被依赖：index.vue
 * 约束：M1 阶段只搭页签结构与占位说明，不渲染任何真实数据。
 *       各页签的真实内容按里程碑接入：图层树 M7、组件与变量 M10、资源 M6。
 *       页签切换必须真实生效 —— 点了没反应会让人误判为功能故障。
 */

import type { LeftPanelTab } from '../route';

const props = defineProps<{
  activeTab: LeftPanelTab;
  collapsed: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:activeTab', value: LeftPanelTab): void;
  // emit 名用 camelCase，模板端写作 @toggle-collapse 由 Vue 归一化匹配
  (e: 'toggleCollapse'): void;
}>();

/** 页签清单。图标写成字面量类名，UnoCSS 才能静态提取（拼接变量会静默丢图标） */
const TABS: { value: LeftPanelTab; label: string; icon: string; hint: string }[] = [
  { value: 'layers', label: '图层', icon: 'i-lucide-layers', hint: '图层树将在里程碑 M7 接入。' },
  { value: 'components', label: '组件', icon: 'i-lucide-component', hint: '组件库与变体将在里程碑 M10 接入。' },
  { value: 'variables', label: '变量', icon: 'i-lucide-braces', hint: 'Design Token 变量体系将在里程碑 M10 接入。' },
  { value: 'assets', label: '资源', icon: 'i-lucide-image', hint: '图片与素材管理将在里程碑 M6 接入。' }
];

/** 当前页签的元信息，用于面板标题与占位说明 */
function currentTab() {
  return TABS.find(tab => tab.value === props.activeTab) ?? TABS[0];
}
</script>

<template>
  <aside class="studio-panel studio-panel--left" :class="[{ 'is-collapsed': collapsed }]">
    <div class="studio-panel__head">
      <span class="studio-panel__title">{{ currentTab().label }}</span>
      <button
        type="button"
        class="studio-icon-btn"
        :title="collapsed ? '展开面板' : '折叠面板'"
        @click="emit('toggleCollapse')"
      >
        <span v-if="collapsed" class="i-lucide-chevron-right" />
        <span v-else class="i-lucide-chevron-left" />
      </button>
    </div>

    <div class="studio-panel__body">
      <div class="studio-rail">
        <button
          v-for="tab in TABS"
          :key="tab.value"
          type="button"
          class="studio-icon-btn"
          :class="[{ 'is-active': tab.value === activeTab }]"
          :title="tab.label"
          @click="emit('update:activeTab', tab.value)"
        >
          <span :class="tab.icon" />
        </button>
      </div>

      <div class="studio-panel__content">
        <p class="studio-panel__empty">{{ currentTab().hint }}</p>
      </div>
    </div>
  </aside>
</template>
