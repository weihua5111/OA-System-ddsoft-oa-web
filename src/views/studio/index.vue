<script setup lang="ts">
/**
 * 20260916-chenweihua
 * Studio 综合设计工具的外壳：三栏布局装配、三形态切换、主题与面板状态。
 *
 * 依赖：components/Toolbar.vue、components/PanelLeft.vue、components/PanelRight.vue、
 *       styles/studio.css、route.ts、core/constants.ts
 * 被依赖：无（本视图由 customRoutes 直接挂载，是模块的唯一对外入口）
 * 约束：
 *   1. 本文件只做「装配 + 壳状态」。画布渲染、拖拽、数据读写一律下沉到
 *      engine/ 与 stores/，外壳不直接操作节点数据；
 *   2. 主题令牌挂在根元素 data-theme 上而非 html —— Studio 是全屏独立页，
 *      不能覆盖 OA 后台的主题变量，否则退出 Studio 后后台会残留深色样式；
 *   3. 缩放状态当前为外壳本地态，M4 接入 viewport store 后迁走，
 *      届时本文件只保留「读 store 渲染」的职责。
 */

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import PanelLeft from './components/PanelLeft.vue';
import PanelRight from './components/PanelRight.vue';
import Toolbar from './components/Toolbar.vue';
import { DEFAULT_CANVAS_HEIGHT, DEFAULT_CANVAS_WIDTH, MAX_ZOOM, MIN_ZOOM, ZOOM_STEP } from './core/constants';
import { LS_THEME } from './route';
import type { LeftPanelTab, ResolvedTheme, RightPanelTab, StudioSurface, ThemeMode } from './route';
import './styles/studio.css';

defineOptions({ name: 'StudioApp' });

// ============================================================
// 主题
// ============================================================

/** 系统深色偏好的媒体查询。auto 模式下由它决定实际主题 */
const THEME_MEDIA_QUERY = '(prefers-color-scheme: dark)';

/**
 * 读取持久化的主题偏好。
 * 读取失败（隐私模式下 localStorage 不可用）时降级为 auto：
 * 主题偏好读不到只是体验问题，不该让整个编辑器加载失败。
 */
function readThemeMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(LS_THEME);
    if (raw === 'auto' || raw === 'light' || raw === 'dark') return raw;
  } catch {
    /* 按 auto 处理 */
  }
  return 'auto';
}

function persistThemeMode(mode: ThemeMode) {
  try {
    localStorage.setItem(LS_THEME, mode);
  } catch {
    /* 写失败只影响下次打开，不影响本次会话 */
  }
}

const themeMode = ref<ThemeMode>(readThemeMode());
/** 系统当前是否深色。auto 模式下监听其变化 */
const systemDark = ref(false);
let themeMedia: MediaQueryList | null = null;

function handleSystemThemeChange(event: MediaQueryListEvent) {
  systemDark.value = event.matches;
}

/** 折算后的实际主题。data-theme 只接受具体值，CSS 因此只需维护两套变量 */
const resolvedTheme = computed<ResolvedTheme>(() => {
  if (themeMode.value === 'light') return 'light';
  if (themeMode.value === 'dark') return 'dark';
  return systemDark.value ? 'dark' : 'light';
});

watch(themeMode, persistThemeMode);

// ============================================================
// 形态与面板
// ============================================================

const surface = ref<StudioSurface>('design');
const leftTab = ref<LeftPanelTab>('layers');
const rightTab = ref<RightPanelTab>('design');
const leftCollapsed = ref(false);
const rightCollapsed = ref(false);

/**
 * 形态切换时同步右面板页签。
 * 原型形态的价值就在右面板的交互配置，切过去却还停在设计属性上会让人以为没生效；
 * 白板形态保持用户上次的选择不动（白板也有独立属性面板）。
 */
watch(surface, value => {
  if (value === 'prototype') rightTab.value = 'prototype';
  else if (value === 'design') rightTab.value = 'design';
});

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
  systemDark.value = themeMedia.matches;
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
      :theme="themeMode"
      doc-name="未命名项目"
      :zoom="zoom"
      @update:surface="surface = $event"
      @update:theme="themeMode = $event"
      @zoom-in="zoomIn"
      @zoom-out="zoomOut"
      @zoom-reset="zoomReset"
    />

    <div class="studio-body">
      <PanelLeft
        :active-tab="leftTab"
        :collapsed="leftCollapsed"
        @update:active-tab="leftTab = $event"
        @toggle-collapse="leftCollapsed = !leftCollapsed"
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
        @update:active-tab="rightTab = $event"
        @toggle-collapse="rightCollapsed = !rightCollapsed"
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
