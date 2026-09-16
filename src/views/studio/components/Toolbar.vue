<script setup lang="ts">
/**
 * 20260916-chenweihua
 * 顶栏：文件信息 / 三形态切换 / 缩放与主题控制。
 *
 * 依赖：route.ts（ThemeMode、StudioSurface）、core/constants.ts（缩放范围）
 * 被依赖：index.vue
 * 约束：本组件不持有任何状态 —— 值全部来自 props，操作全部 emit 上抛。
 *       顶栏若自持一份缩放值，就会出现「顶栏显示 100% 而画布是 80%」的双真源问题。
 */

import { computed } from 'vue';
import { MAX_ZOOM, MIN_ZOOM } from '../core/constants';
import type { StudioSurface, ThemeMode } from '../route';

const props = defineProps<{
  /** 当前形态 */
  surface: StudioSurface;
  /** 文档名。未落库时由外壳传入占位名 */
  docName: string;
  /** 当前缩放比，1 表示 100% */
  zoom: number;
  /** 主题偏好 */
  theme: ThemeMode;
}>();

// emit 名统一用 camelCase：模板里的 @zoom-in 会被 Vue 归一化为 onZoomIn 匹配到 'zoomIn'，
// 写成 kebab-case 则会触发 vue/custom-event-name-casing
const emit = defineEmits<{
  (e: 'update:surface', value: StudioSurface): void;
  (e: 'update:theme', value: ThemeMode): void;
  (e: 'zoomIn'): void;
  (e: 'zoomOut'): void;
  (e: 'zoomReset'): void;
}>();

// 组件名必须多词：单字名在 Vue Devtools 与递归组件场景下容易撞名
defineOptions({ name: 'StudioToolbar' });

/**
 * 三形态清单。
 * 图标类名必须以字面量形式出现在源码里 —— 用变量拼接时 UnoCSS 扫不到，
 * 构建后图标会静默丢失（表现为一个空白方块）。
 */
const SURFACES: { value: StudioSurface; label: string; icon: string }[] = [
  { value: 'design', label: '设计', icon: 'i-lucide-pen-tool' },
  { value: 'prototype', label: '原型', icon: 'i-lucide-play' },
  { value: 'whiteboard', label: '白板', icon: 'i-lucide-layout-grid' }
];

const zoomPercent = computed(() => `${Math.round(props.zoom * 100)}%`);
/** 到达两端时禁用按钮，避免用户点了没反应以为卡住 */
const canZoomOut = computed(() => props.zoom > MIN_ZOOM + 1e-6);
const canZoomIn = computed(() => props.zoom < MAX_ZOOM - 1e-6);

/** 主题按钮在 auto / light / dark 之间轮转，顺序与 Figma 的习惯一致 */
function cycleTheme() {
  if (props.theme === 'auto') {
    emit('update:theme', 'light');
  } else if (props.theme === 'light') {
    emit('update:theme', 'dark');
  } else {
    emit('update:theme', 'auto');
  }
}

const themeTitle = computed(() => {
  const map: Record<ThemeMode, string> = { auto: '主题：跟随系统', light: '主题：浅色', dark: '主题：深色' };
  return map[props.theme];
});
</script>

<template>
  <header class="studio-topbar">
    <div class="studio-topbar__left">
      <span class="studio-logo i-lucide-pen-tool" />
      <span class="studio-file-name">{{ docName }}</span>
    </div>

    <div class="studio-topbar__center">
      <div class="studio-seg" role="tablist">
        <button
          v-for="item in SURFACES"
          :key="item.value"
          type="button"
          role="tab"
          :aria-selected="item.value === surface"
          class="studio-seg__item"
          :class="[{ 'is-active': item.value === surface }]"
          @click="emit('update:surface', item.value)"
        >
          <span :class="item.icon" />
          <span>{{ item.label }}</span>
        </button>
      </div>
    </div>

    <div class="studio-topbar__right">
      <button type="button" class="studio-icon-btn" title="缩小" :disabled="!canZoomOut" @click="emit('zoomOut')">
        <span class="i-lucide-zoom-out" />
      </button>
      <span class="studio-zoom-text" title="点击恢复 100%" @click="emit('zoomReset')">{{ zoomPercent }}</span>
      <button type="button" class="studio-icon-btn" title="放大" :disabled="!canZoomIn" @click="emit('zoomIn')">
        <span class="i-lucide-zoom-in" />
      </button>

      <button type="button" class="studio-icon-btn" :title="themeTitle" @click="cycleTheme">
        <span v-if="theme === 'auto'" class="i-lucide-monitor" />
        <span v-else-if="theme === 'light'" class="i-lucide-sun" />
        <span v-else class="i-lucide-moon" />
      </button>
    </div>
  </header>
</template>
