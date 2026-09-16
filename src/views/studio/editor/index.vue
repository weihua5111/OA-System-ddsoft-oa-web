<script setup lang="ts">
/**
 * 20260916-chenweihua
 * Studio 编辑器外壳：三栏布局装配、三形态切换、主题与面板状态。
 *
 * 依赖：../components/Toolbar.vue、../components/PanelLeft.vue、../components/PanelRight.vue、
 *       ../styles/studio.css、../route.ts、../core/constants.ts、../stores/
 * 被依赖：无（由 customRoutes 的 studio_editor 挂载，路径 /studio/editor/:projectId）
 * 约束：
 *   1. 本文件只做「装配 + 壳状态」。画布渲染、拖拽、数据读写一律下沉到
 *      engine/ 与 stores/，外壳不直接操作节点数据；
 *   2. 主题令牌挂在根元素 data-theme 上而非 html —— Studio 是全屏独立页，
 *      不能覆盖 OA 后台的主题变量，否则退出 Studio 后后台会残留深色样式；
 *   3. 缩放仍是外壳本地态：M4 接入 viewport store 后迁走。面板开合与主题已下沉到
 *      ../stores/ui.ts 与 ../stores/prefs.ts —— 它们要跨首页与编辑器存活，
 *      留在组件里会随卸载丢失（用户在编辑器里折起面板，返回首页再进来应当保持）。
 *   4. 文档数据的载入与自动保存由 ../composables/useDocumentSession.ts 编排，
 *      本文件只消费它给出的状态（loading / errorText / docName / pageLabel / canvasLabel），
 *      不直接触碰节点数据 —— 外壳保持「装配 + 壳状态」的定位。
 */

import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import PanelLeft from '../components/PanelLeft.vue';
import PanelRight from '../components/PanelRight.vue';
import Toolbar from '../components/Toolbar.vue';
import { MAX_ZOOM, MIN_ZOOM, ZOOM_STEP } from '../core/constants';
import { usePrefsStore, useUiStore } from '../stores';
import { STUDIO_HOME_PATH } from '../route';
import { useDocumentSession } from '../composables/useDocumentSession';
import '../styles/studio.css';

defineOptions({ name: 'StudioEditor' });

const route = useRoute();
const router = useRouter();
const prefs = usePrefsStore();
const ui = useUiStore();
const { theme, resolvedTheme } = storeToRefs(prefs);
const { leftTab, rightTab, leftCollapsed, rightCollapsed } = storeToRefs(ui);

/**
 * 路由参数可能是数组（同名参数重复时 vue-router 给数组）。
 * 这里统一取第一个，缺失给空串 —— 会话层会据此报「缺少项目 id」而不是抛异常。
 */
const projectId = computed(() => {
  const value = route.params.projectId;
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
});

// 文档会话：载入、自动保存、底栏文案都在这里，外壳只消费
const { loading, errorText, autosave, docName, pageLabel, canvasLabel, reload } = useDocumentSession(projectId);
const { saving } = autosave;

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
// 画布占位
// ============================================================

/**
 * 画布中央的形态说明。各渲染内核尚未接入，用文案说明进度而非留白。
 * 只有一个文案：设计 / 原型 / 白板是融合的同一个画布，不按形态给不同提示 ——
 * 分开提示等于暗示三者互斥。
 */
const canvasHint = {
  title: '统一画布',
  desc: '设计、原型、白板在同一张画布上融合使用。双拖拽引擎将在里程碑 M4 接入。'
};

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
  // 离开编辑器前把手头的改动落库。flush 是异步的，这里只负责发起：
  // 请求一旦发出就会完成，组件卸载不影响已发出的 PUT。
  // flush() 内部已吞掉异常（失败文案由 useDocumentSession 写到 errorText），
  // catch 只为满足 no-floating-promises
  autosave.flush().catch(() => undefined);
});

/** 返回首页。编辑器是全屏页，没有浏览器的「返回」可用，必须自带出口 */
function backToHome() {
  router.push(STUDIO_HOME_PATH);
}
</script>

<template>
  <div class="studio-app" :data-theme="resolvedTheme">
    <Toolbar
      :theme="theme"
      :doc-name="docName"
      :zoom="zoom"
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
        <!-- 加载 / 出错优先于形态提示：这两种状态下画布没有数据，展示提示反而误导 -->
        <p v-if="loading" class="studio-canvas__state">加载文档中…</p>

        <div v-else-if="errorText" class="studio-canvas__state is-error">
          <p>
            <span class="i-lucide-triangle-alert" />
            {{ errorText }}
          </p>
          <button class="studio-text-btn" type="button" @click="reload">重试</button>
        </div>

        <div v-else class="studio-canvas__hint">
          <div class="studio-canvas__hint-title">{{ canvasHint.title }}</div>
          <div>{{ canvasHint.desc }}</div>
          <button class="studio-text-btn" type="button" @click="backToHome">返回文档列表</button>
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
      <span class="studio-statusbar__slot">页面 {{ pageLabel }}</span>
      <!-- 只在保存进行中出现，避免常驻一个多数时间无意义的「已保存」 -->
      <span v-if="saving" class="studio-statusbar__slot">保存中…</span>
      <span class="studio-statusbar__spacer" />
      <span class="studio-statusbar__slot">画布 {{ canvasLabel }}</span>
      <span class="studio-statusbar__slot">缩放 {{ Math.round(zoom * 100) }}%</span>
    </footer>
  </div>
</template>
