<script setup lang="ts">
/**
 * 20260916-chenweihua
 * Studio 综合设计工具的外壳：三栏布局装配、三形态切换、主题与面板状态。
 *
 * 依赖：components/Toolbar.vue、components/PanelLeft.vue、components/PanelRight.vue、
 *       styles/studio.css、route.ts、core/constants.ts、stores/
 * 被依赖：无（本视图由 customRoutes 直接挂载，是模块的唯一对外入口）
 * 约束：
 *   1. 本文件只做「装配 + 壳状态」。画布渲染、拖拽、数据读写一律下沉到
 *      engine/ 与 stores/，外壳不直接操作节点数据；
 *   2. 主题令牌挂在根元素 data-theme 上而非 html —— Studio 是全屏独立页，
 *      不能覆盖 OA 后台的主题变量，否则退出 Studio 后后台会残留深色样式；
 *   3. 缩放仍是外壳本地态：M4 接入 viewport store 后迁走，届时本文件只保留
 *      「读 store 渲染」的职责。面板开合与主题已下沉到 stores/ui.ts 与 stores/prefs.ts，
 *      它们要跨列表页与编辑器存活，留在组件里会随卸载丢失。
 */

import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import PanelLeft from './components/PanelLeft.vue';
import PanelRight from './components/PanelRight.vue';
import Toolbar from './components/Toolbar.vue';
import { DEFAULT_CANVAS_HEIGHT, DEFAULT_CANVAS_WIDTH, MAX_ZOOM, MIN_ZOOM, ZOOM_STEP } from './core/constants';
import { usePrefsStore, useUiStore } from './stores';
import type { StudioSurface } from './route';
import './styles/studio.css';

defineOptions({ name: 'StudioApp' });

const prefs = usePrefsStore();
const ui = useUiStore();
const { theme, resolvedTheme } = storeToRefs(prefs);
const { surface, leftTab, rightTab, leftCollapsed, rightCollapsed } = storeToRefs(ui);

// ============================================================
// 系统深色偏好
// ============================================================

/** 系统深色偏好的媒体查询。auto 模式下由它决定实际主题 */
const THEME_MEDIA_QUERY = '(prefers-color-scheme: dark)';

let themeMedia: MediaQueryList | null = null;

function handleSystemThemeChange(event: MediaQueryListEvent) {
  prefs.setSystemDark(event.matches);
}

// ============================================================
// 形态与面板
// ============================================================

/** 画布中央的形态说明。M1 各渲染内核尚未接入，用文案说明进度而非留白 */
const canvasHint = computed(() => {
  const map: Record<StudioSurface, { title: string; desc: string }> = {
    design: { title: '设计画布', desc: 'DOM 渲染内核与双拖拽引擎将在里程碑 M4 接入。' },
    prototype: { title: '原型与预览', desc: '交互连线与 Schema 驱动的预览运行时将在里程碑 M10 接入。' },
    whiteboard: { title: '白板画布', desc: 'Canvas2D 渲染内核将在里程碑 M12 从现有白板全量迁移。' }
  };
  return map[surface.value];
});

// ============================================================
// 缩放
// ============================================================

const zoom = ref(1);

/**
 * 缩放取整到两位小数。
 * 连续乘 1.2 会产生 2.4883199999999994 这类尾数，既让读数出现 249% 的怪值，
 * 也让「连续放大再连续缩小」回不到原位。
 */
function normalizeZoom(value: number) {
  return Number(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value)).toFixed(2));
}

function zoomIn() {
  zoom.value = normalizeZoom(zoom.value * ZOOM_STEP);
}

function zoomOut() {
  zoom.value = normalizeZoom(zoom.value / ZOOM_STEP);
}

function zoomReset() {
  zoom.value = 1;
}

// ============================================================
// 生命周期
// ============================================================

onMounted(() => {
  themeMedia = window.matchMedia(THEME_MEDIA_QUERY);
  prefs.setSystemDark(themeMedia.matches);
  themeMedia.addEventListener('change', handleSystemThemeChange);
});

onBeforeUnmount(() => {
  themeMedia?.removeEventListener('change', handleSystemThemeChange);
  themeMedia = null;
});

/** 画布逻辑尺寸由文档数据提供，M1 尚无数据，先取默认值用于底栏展示 */
const canvasSizeText = computed(() => `${DEFAULT_CANVAS_WIDTH} × ${DEFAULT_CANVAS_HEIGHT}`);
</script>

<template>
  <div class="studio-app" :data-theme="resolvedTheme">
    <Toolbar
      :surface="surface"
      :theme="theme"
      doc-name="未命名项目"
      :zoom="zoom"
      @update:surface="ui.setSurface($event)"
      @update:theme="prefs.setTheme($event)"
      @zoom-in="zoomIn"
      @zoom-out="zoomOut"
      @zoom-reset="zoomReset"
    />

    <div class="studio-body">
      <PanelLeft
        :active-tab="leftTab"
        :collapsed="leftCollapsed"
        @update:active-tab="ui.setLeftTab($event)"
        @toggle-collapse="ui.toggleLeftCollapse()"
      />

      <main class="studio-canvas">
        <div class="studio-canvas__hint">
          <div class="studio-canvas__hint-title">{{ canvasHint.title }}</div>
          <div>{{ canvasHint.desc }}</div>
        </div>
      </main>

      <PanelRight
        :active-tab="rightTab"
        :collapsed="rightCollapsed"
        @update:active-tab="ui.setRightTab($event)"
        @toggle-collapse="ui.toggleRightCollapse()"
      />
    </div>

    <footer class="studio-statusbar">
      <span class="studio-statusbar__slot">页面 1 / 1</span>
      <span class="studio-statusbar__spacer" />
      <span class="studio-statusbar__slot">画布 {{ canvasSizeText }}</span>
      <span class="studio-statusbar__slot">缩放 {{ Math.round(zoom * 100) }}%</span>
    </footer>
  </div>
</template>
