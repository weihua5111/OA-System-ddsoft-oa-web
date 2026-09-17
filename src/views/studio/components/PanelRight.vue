<script setup lang="ts">
/**
 * 20260916-chenweihua
 * 右面板：设计（属性）/ 原型（交互）页签容器。
 *
 * 依赖：route.ts（RightPanelTab）
 * 被依赖：editor/index.vue
 * 约束：
 *   1. 本组件不直接访问 store —— 选中数与开关状态由外壳以 props 传入，操作以 emit 上抛。
 *      与 PanelLeft 保持同一风格，也让本组件可以在没有 pinia 的环境下渲染。
 *   2. 未选中时给的是「为什么空」的说明而不是空白：空白会被误读成加载失败。
 *   3. 属性编辑（填充、描边、圆角等）在 M6 接入；本阶段只提供需求明确要求的
 *      锁定 / 隐藏（第 9 条）与层级（第 7 条）两项操作。
 */

import type { AlignMode, DistributeAxis } from '../core/arrange';
import type { RightPanelTab } from '../route';

defineProps<{
  activeTab: RightPanelTab;
  collapsed: boolean;
  /** 当前选中对象数。为 0 时展示空态 */
  selectedCount: number;
  /** 选中对象是否全部处于锁定态（全锁才显示「已锁定」） */
  allLocked: boolean;
  /** 选中对象是否全部隐藏 */
  allHidden: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:activeTab', value: RightPanelTab): void;
  // emit 名用 camelCase，模板端写作 @toggle-collapse 由 Vue 归一化匹配
  (e: 'toggleCollapse'): void;
  (e: 'setLocked', locked: boolean): void;
  (e: 'setHidden', hidden: boolean): void;
  (e: 'moveLayer', direction: 'up' | 'down' | 'front' | 'back'): void;
  (e: 'align', mode: AlignMode): void;
  (e: 'distribute', axis: DistributeAxis): void;
}>();

/** 页签清单。图标写成字面量类名，供 UnoCSS 静态提取 */
const TABS: { value: RightPanelTab; label: string; icon: string }[] = [
  { value: 'design', label: '设计', icon: 'i-lucide-sliders-horizontal' },
  { value: 'prototype', label: '原型', icon: 'i-lucide-play' }
];

/** 层级按钮。图标与快捷键一并声明，避免模板里散落魔法字符串 */
const LAYER_ACTIONS: { value: 'front' | 'up' | 'down' | 'back'; icon: string; title: string }[] = [
  { value: 'front', icon: 'i-lucide-chevrons-up', title: '置顶 Ctrl+Shift+]' },
  { value: 'up', icon: 'i-lucide-chevron-up', title: '上移一层 Ctrl+]' },
  { value: 'down', icon: 'i-lucide-chevron-down', title: '下移一层 Ctrl+[' },
  { value: 'back', icon: 'i-lucide-chevrons-down', title: '置底 Ctrl+Shift+[' }
];

/**
 * 排列按钮。按「先水平后竖直」分两行排布，与 Figma 的排列面板一致，
 * 每行末尾放该方向的等距分布 —— 分布与对齐在同一方向上，放在一起才好找。
 */
const ALIGN_ACTIONS: { mode: AlignMode; icon: string; title: string }[] = [
  { mode: 'left', icon: 'i-lucide-align-start-vertical', title: '左对齐 Alt+A' },
  { mode: 'hcenter', icon: 'i-lucide-align-center-vertical', title: '水平居中 Alt+H' },
  { mode: 'right', icon: 'i-lucide-align-end-vertical', title: '右对齐 Alt+D' },
  { mode: 'top', icon: 'i-lucide-align-start-horizontal', title: '顶对齐 Alt+W' },
  { mode: 'vcenter', icon: 'i-lucide-align-center-horizontal', title: '垂直居中 Alt+V' },
  { mode: 'bottom', icon: 'i-lucide-align-end-horizontal', title: '底对齐 Alt+S' }
];

/** 等间距分布。需要至少三个对象才有自由度，少于三个时按钮禁用 */
const DISTRIBUTE_ACTIONS: { axis: DistributeAxis; icon: string; title: string }[] = [
  { axis: 'horizontal', icon: 'i-lucide-align-horizontal-distribute-center', title: '水平等距分布 Alt+Shift+H' },
  { axis: 'vertical', icon: 'i-lucide-align-vertical-distribute-center', title: '竖直等距分布 Alt+Shift+V' }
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
      <template v-if="selectedCount > 0">
        <h4 class="studio-group__title">对象</h4>
        <div class="studio-btn-row">
          <button
            type="button"
            class="studio-chip"
            :class="[{ 'is-active': allLocked }]"
            :title="allLocked ? '解锁 Ctrl+Shift+L' : '锁定 Ctrl+Shift+L'"
            @click="emit('setLocked', !allLocked)"
          >
            <span :class="allLocked ? 'i-lucide-lock' : 'i-lucide-lock-open'" />
            <span>{{ allLocked ? '已锁定' : '锁定' }}</span>
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="[{ 'is-active': allHidden }]"
            :title="allHidden ? '显示 Ctrl+Shift+H' : '隐藏 Ctrl+Shift+H'"
            @click="emit('setHidden', !allHidden)"
          >
            <span :class="allHidden ? 'i-lucide-eye-off' : 'i-lucide-eye'" />
            <span>{{ allHidden ? '已隐藏' : '隐藏' }}</span>
          </button>
        </div>

        <h4 class="studio-group__title">层级</h4>
        <div class="studio-btn-row">
          <button
            v-for="action in LAYER_ACTIONS"
            :key="action.value"
            type="button"
            class="studio-icon-btn"
            :title="action.title"
            @click="emit('moveLayer', action.value)"
          >
            <span :class="action.icon" />
          </button>
        </div>

        <h4 class="studio-group__title">排列</h4>
        <div class="studio-btn-row">
          <button
            v-for="action in ALIGN_ACTIONS"
            :key="action.mode"
            type="button"
            class="studio-icon-btn"
            :title="action.title"
            @click="emit('align', action.mode)"
          >
            <span :class="action.icon" />
          </button>
        </div>
        <div class="studio-btn-row">
          <button
            v-for="action in DISTRIBUTE_ACTIONS"
            :key="action.axis"
            type="button"
            class="studio-icon-btn"
            :title="action.title"
            :disabled="selectedCount < 3"
            @click="emit('distribute', action.axis)"
          >
            <span :class="action.icon" />
          </button>
        </div>
        <p v-if="selectedCount < 3" class="studio-panel__hint">等距分布需要选中 3 个以上对象。</p>

        <p class="studio-panel__hint">
          已选中 {{ selectedCount }} 个对象。填充、描边、圆角等属性编辑将在里程碑 M6 接入。
        </p>
      </template>

      <p v-else class="studio-panel__empty">
        未选中任何对象。
        <br />
        属性面板将在里程碑 M6 接入；原型交互面板在里程碑 M10 接入。
      </p>
    </div>
  </aside>
</template>
