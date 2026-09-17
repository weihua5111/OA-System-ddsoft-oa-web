<script setup lang="ts">
/**
 * 20260916-chenweihua
 * 顶栏：文件信息 / 缩放与主题控制。
 *
 * 依赖：route.ts（ThemeMode）、core/constants.ts（缩放范围）
 * 被依赖：index.vue
 * 约束：
 *   1. 本组件不持有任何状态 —— 值全部来自 props，操作全部 emit 上抛。
 *      顶栏若自持一份缩放值，就会出现「顶栏显示 100% 而画布是 80%」的双真源问题。
 *   2. 这里没有形态切换（2026-09-17 移除）：设计 / 原型 / 白板是融合的同一个工具，
 *      顶栏一旦出现「三选一」控件，用户就会以为三者互斥，与融合口径相悖。
 */

import { computed } from 'vue';
import { MAX_ZOOM, MIN_ZOOM } from '../core/constants';
import type { ThemeMode } from '../route';

const props = defineProps<{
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
  (e: 'back'): void;
  (e: 'update:theme', value: ThemeMode): void;
  (e: 'zoomIn'): void;
  (e: 'zoomOut'): void;
  (e: 'zoomReset'): void;
}>();

// 组件名必须多词：单字名在 Vue Devtools 与递归组件场景下容易撞名
defineOptions({ name: 'StudioToolbar' });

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
      <!-- 编辑器是全屏页，没有浏览器的「返回」可用，必须自带出口 -->
      <button type="button" class="studio-icon-btn" title="返回文档列表" @click="emit('back')">
        <span class="i-lucide-arrow-left" />
      </button>
      <span class="studio-logo i-lucide-pen-tool" />
      <span class="studio-file-name">{{ docName }}</span>
    </div>

    <!-- 中部留空：三形态切换已随融合口径移除，等 M4 工具条接入后再填充 -->
    <div class="studio-topbar__center" />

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
