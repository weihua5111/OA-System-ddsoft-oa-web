<script setup lang="ts">
/**
 * 站内只读预览：纯画布（无顶栏/底栏），视觉与编辑器画布一致。
 *
 * - 页面永久链：/studio/preview/:projectId/:pageId
 * - 新标签打开；颜色令牌走 .studio-app + studio.css（与编辑器同源）
 * - 视口用该页 page.view，不做 fitToCanvas 改色改构图
 *
 * 20260922-chenweihua（P1-T27-01）/ 20260923 纯画布 + 永久页链
 * 依赖：usePreviewSession、usePresentMode、usePrototypeRuntime、CanvasDom readonly
 * 被依赖：customRoutes studio_preview
 */

import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';
import StudioCanvasDom from '../engine/dom/CanvasDom.vue';
import { usePreviewSession } from '../composables/usePreviewSession';
import { usePresentMode } from '../composables/usePresentMode';
import { usePrototypeRuntime } from '../composables/usePrototypeRuntime';
import { useDocumentStore, usePrefsStore, useViewportStore } from '../stores';
import '../styles/studio.css';

defineOptions({ name: 'StudioPreview' });

const route = useRoute();
const prefs = usePrefsStore();
const { resolvedTheme } = storeToRefs(prefs);
const document = useDocumentStore();
const viewport = useViewportStore();

const projectId = computed(() => String(route.params.projectId ?? ''));
const pageId = computed(() => {
  const raw = route.params.pageId;
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw)) return String(raw[0] ?? '');
  return '';
});

const { loading, errorText, reload } = usePreviewSession(projectId, pageId);
const { presenting } = usePresentMode();

/** 非演示态启原型点击；演示态仍以 F5 幻灯片为准（无壳，仅快捷键） */
const prototypeOn = computed(() => !loading.value && !errorText.value && !presenting.value);
const { onNodeClick } = usePrototypeRuntime(prototypeOn);

function onPrototypeClick(nodeId: string | null) {
  onNodeClick(nodeId).catch(() => undefined);
}

/** URL 换页（同项目内）时切页并还原该页视口 */
watch(
  () => [pageId.value, loading.value, document.version] as const,
  ([pid, busy]) => {
    if (busy || !document.doc) return;
    if (pid && document.doc.pages.some(p => p.id === pid) && document.doc.currentPageId !== pid) {
      document.setCurrentPage(pid);
      viewport.hydrateFromDocument();
    }
  }
);
</script>

<template>
  <!-- 与编辑器同用 studio-app 令牌根，颜色/画布底 100% 一致。20260923-chenweihua -->
  <div class="studio-app studio-preview-app" :data-theme="resolvedTheme">
    <main class="studio-canvas studio-preview-app__stage">
      <p v-if="loading" class="studio-canvas__state">加载预览中…</p>
      <div v-else-if="errorText" class="studio-canvas__state is-error">
        <p>{{ errorText }}</p>
        <button class="studio-text-btn" type="button" @click="reload">重试</button>
      </div>
      <StudioCanvasDom v-else readonly @prototype-click="onPrototypeClick" />
    </main>
  </div>
</template>
