<script setup lang="ts">
/**
 * 站内只读预览 + 演示骨架（P1-T27-01）；分享权限（P1-T27-02）；原型点击运行时（P1-T27-04）。
 *
 * 性能归属：L9 首屏（并行拉 + 快照缓存）；L0 翻页（仅 viewport）；L4 复用 Dom 裁剪。
 * 高并发：零写路径（无 autosave / 无协作写）；同 revision 内存快照复用。
 *
 * 20260922-chenweihua
 * 依赖：usePreviewSession、usePresentMode、usePrototypeRuntime、share/access、CanvasDom readonly
 * 被依赖：customRoutes studio_preview
 */

import { computed, nextTick, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import StudioCanvasDom from '../engine/dom/CanvasDom.vue';
import { usePreviewSession } from '../composables/usePreviewSession';
import { usePresentMode } from '../composables/usePresentMode';
import { collabConnected } from '../composables/useOnlineCollab';
import { collabRole } from '../core/collab/bus';
import { resolveShareAccess } from '../core/share/access';
import { usePrototypeRuntime } from '../composables/usePrototypeRuntime';
import { STUDIO_HOME_PATH, studioEditorPath } from '../route';
import { previewBudgetDigest } from '../core/previewBudget';
import { useDocumentStore, usePrefsStore, useViewportStore } from '../stores';
import '../styles/studio.css';

defineOptions({ name: 'StudioPreview' });

const route = useRoute();
const router = useRouter();
const prefs = usePrefsStore();
const { resolvedTheme } = storeToRefs(prefs);
const document = useDocumentStore();
const viewport = useViewportStore();

const projectId = computed(() => String(route.params.projectId ?? ''));
const shareToken = computed(() => {
  const q = route.query.share;
  return typeof q === 'string' ? q : Array.isArray(q) ? String(q[0] ?? '') : '';
});

const shareAccess = computed(() =>
  resolveShareAccess({
    projectId: projectId.value,
    token: shareToken.value,
    onlineRole: collabRole.value,
    onlineConnected: collabConnected.value
  })
);

const allowEditor = computed(() => shareAccess.value.allowEditor);
const roleBadge = computed(() => {
  const role = shareAccess.value.role;
  if (!shareToken.value || !role) return '';
  if (role === 'viewer') return '仅查看';
  if (role === 'commenter') return '可评论';
  if (role === 'editor') return '可编辑';
  if (role === 'owner') return '所有者';
  return '';
});

const { loading, errorText, noticeText, docName, pageLabel, fromCache, reload } =
  usePreviewSession(projectId);
const { presenting, slideLabel, slideCount, toggle: togglePresent } = usePresentMode();

/** 非演示态启原型点击；演示态仍以 F5 幻灯片为准 */
const prototypeOn = computed(() => !loading.value && !errorText.value && !presenting.value);
const { onNodeClick, canBack } = usePrototypeRuntime(prototypeOn);

const canvasSize = computed(() => ({
  width: document.doc?.width ?? 1440,
  height: document.doc?.height ?? 900
}));

function backHome() {
  router.push(STUDIO_HOME_PATH).catch(() => undefined);
}

function openEditor() {
  if (!allowEditor.value) return;
  const id = projectId.value;
  if (!id) return;
  // 不把只读 share 带到编辑器，避免再被踢回
  router.push(studioEditorPath(id)).catch(() => undefined);
}

function onPrototypeClick(nodeId: string | null) {
  onNodeClick(nodeId).catch(() => undefined);
}

/** 首屏装入后适应整画布；演示中不抢 viewport */
function fitIfIdle() {
  if (presenting.value) return;
  if (!document.doc) return;
  viewport.fitToCanvas(canvasSize.value);
}

watch(
  () => [loading.value, document.version] as const,
  ([busy]) => {
    if (busy) return;
    nextTick(() => fitIfIdle()).catch(() => undefined);
  }
);
</script>

<template>
  <div
    class="studio-preview"
    :data-theme="resolvedTheme"
    :data-preview-budget="previewBudgetDigest()"
  >
    <header class="studio-preview__bar">
      <button type="button" class="studio-text-btn" @click="backHome">返回列表</button>
      <h1 class="studio-preview__title">{{ docName }}</h1>
      <span class="studio-preview__meta">{{ pageLabel }}</span>
      <span v-if="fromCache" class="studio-preview__badge" title="本机快照缓存命中">缓存</span>
      <span v-if="roleBadge" class="studio-preview__badge" title="分享权限">{{ roleBadge }}</span>
      <div class="studio-preview__spacer" />
      <button
        type="button"
        class="studio-text-btn"
        :class="{ 'is-active': presenting }"
        title="F5 进入/退出演示"
        @click="togglePresent"
      >
        {{ presenting ? '退出演示' : '演示 (F5)' }}
      </button>
      <span v-if="presenting" class="studio-preview__meta">{{ slideLabel }}</span>
      <span v-if="presenting && slideCount === 0" class="studio-preview__meta">（请先在编辑器添加画框）</span>
      <span v-if="!presenting && canBack" class="studio-preview__meta">可后退</span>
      <button v-if="allowEditor" type="button" class="studio-share-btn" @click="openEditor">打开编辑器</button>
      <span v-else class="studio-preview__meta">只读预览</span>
    </header>

    <p v-if="noticeText" class="studio-preview__notice">{{ noticeText }}</p>

    <main class="studio-preview__stage">
      <p v-if="loading" class="studio-canvas__state">加载预览中…</p>
      <div v-else-if="errorText" class="studio-canvas__state is-error">
        <p>{{ errorText }}</p>
        <button class="studio-text-btn" type="button" @click="reload">重试</button>
      </div>
      <StudioCanvasDom v-else readonly @prototype-click="onPrototypeClick" />
    </main>

    <footer v-if="presenting" class="studio-preview__hint">
      ← → 翻页 · Esc / F5 退出 · 拖动画布平移
    </footer>
    <footer v-else class="studio-preview__hint">
      点击带交互的节点跳转 · 拖动平移 · F5 画框演示
    </footer>
  </div>
</template>

<style scoped>
.studio-preview {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  color: var(--st-text, #1a1a1a);
  background: var(--st-bg, #f5f5f5);
}

.studio-preview__bar {
  display: flex;
  gap: 10px;
  align-items: center;
  height: 44px;
  padding: 0 12px;
  border-bottom: 1px solid var(--st-border, #e5e5e5);
  background: var(--st-panel, #fff);
}

.studio-preview__title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

.studio-preview__meta {
  font-size: 12px;
  color: var(--st-text-2, #666);
}

.studio-preview__badge {
  padding: 1px 6px;
  font-size: 11px;
  color: var(--st-text-2, #666);
  border: 1px solid var(--st-border, #ddd);
  border-radius: 4px;
}

.studio-preview__spacer {
  flex: 1;
}

.studio-preview__notice {
  margin: 0;
  padding: 6px 12px;
  font-size: 12px;
  color: var(--st-text-2, #666);
  background: var(--st-bg-2, #fafafa);
}

.studio-preview__stage {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
}

.studio-preview__hint {
  padding: 6px 12px;
  font-size: 12px;
  color: var(--st-text-3, #999);
  text-align: center;
  border-top: 1px solid var(--st-border, #e5e5e5);
  background: var(--st-panel, #fff);
}

.studio-text-btn.is-active {
  font-weight: 600;
  color: var(--st-accent, #0b57d0);
}
</style>
