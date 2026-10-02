<script setup lang="ts">
/**
 * 站内只读预览：纯画布（无顶栏/底栏），视觉与编辑器画布一致。
 *
 * - 页面永久链：/studio/preview/:projectId/:pageId
 * - 排版读页级 preview（全屏/居中/定宽高）
 * - 画布固定按 100% 显示（zoom=1）：不做等比 fit，所见即设计稿真实尺寸
 *
 * 20260922-chenweihua（P1-T27-01）/ 20260923 纯画布 + 永久页链 + 预览设置
 * / 20261002 视口固定 100%（详见 applyPreviewViewport）
 * 依赖：usePreviewSession、usePresentMode、usePrototypeRuntime、previewSettings、CanvasDom readonly
 * 被依赖：customRoutes studio_preview
 */

import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';
import StudioCanvasDom from '../engine/dom/CanvasDom.vue';
import { usePreviewSession } from '../composables/usePreviewSession';
import { usePresentMode } from '../composables/usePresentMode';
import { usePrototypeRuntime } from '../composables/usePrototypeRuntime';
import { PROTOTYPE_OVERRIDE_KEY } from '../core/event/prototypeContext';
import { previewFrameStyle, resolvePagePreview } from '../core/previewSettings';
import { useDocumentStore, usePrefsStore, useViewportStore } from '../stores';
import '../styles/studio.css';

defineOptions({ name: 'StudioPreview' });

const route = useRoute();
const prefs = usePrefsStore();
const { resolvedTheme } = storeToRefs(prefs);
const docStore = useDocumentStore();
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
const {
  onNodeClick,
  onNodeHover,
  onNodeLongPress,
  onNodeTrigger,
  closeTopOverlay,
  overrideBridge,
  pageFxActive,
  pageFxFromStyle,
  pageFxToStyle
} = usePrototypeRuntime(prototypeOn);

provide(PROTOTYPE_OVERRIDE_KEY, overrideBridge);

/** 浮层遮罩：有 openOverlay 栈时显示，点击关闭栈顶。20260923-chenweihua */
const overlayDepth = computed(() => overrideBridge.value?.overlayDepth ?? 0);

/** 页过渡 from 层：切页前克隆画布 DOM。20260923-chenweihua */
const fromLayerHtml = ref<string | null>(null);

watch(pageFxActive, async (on, was) => {
  if (on && !was) {
    await nextTick();
    const host = frameEl.value?.querySelector('.studio-world');
    fromLayerHtml.value = host ? host.outerHTML : null;
  }
  if (!on) fromLayerHtml.value = null;
});

function onPrototypeClick(nodeId: string | null) {
  onNodeClick(nodeId).catch(() => undefined);
}

function onPrototypeHover(nodeId: string | null) {
  onNodeHover(nodeId).catch(() => undefined);
}

function onPrototypeLongPress(nodeId: string) {
  onNodeLongPress(nodeId).catch(() => undefined);
}

function onPrototypeDoubleClick(nodeId: string) {
  onNodeTrigger(nodeId, 'doubleClick').catch(() => undefined);
}

function onPrototypeContextMenu(nodeId: string) {
  onNodeTrigger(nodeId, 'contextMenu').catch(() => undefined);
}

function onPrototypeForm(nodeId: string, trigger: 'focus' | 'blur' | 'change' | 'input') {
  onNodeTrigger(nodeId, trigger).catch(() => undefined);
}

watch(
  () => [pageId.value, loading.value, docStore.version] as const,
  ([pid, busy]) => {
    if (busy || !docStore.doc) return;
    if (pid && docStore.doc.pages.some(p => p.id === pid) && docStore.doc.currentPageId !== pid) {
      docStore.setCurrentPage(pid);
      viewport.hydrateFromDocument();
    }
  }
);

/**
 * 当前页的预览设置。
 * 必须显式读 version：doc 是 shallowRef，markStruct 只把文档对象换新，
 * currentPage 重算后取出的仍是同一个页面对象，Vue 按 Object.is 判定「值没变」，
 * 不会通知下游 —— 页预览参数改了画框不跟随。与下方 workspaceStyle 同因。20260930-chenweihua
 */
const previewSettings = computed(() => {
  void docStore.version;
  return resolvePagePreview(docStore.currentPage?.preview);
});

const canvasAspect = computed(() => {
  const doc = docStore.doc;
  if (!doc || doc.height <= 0) return 16 / 9;
  return doc.width / doc.height;
});

const frameStyle = computed(() => previewFrameStyle(previewSettings.value, canvasAspect.value));

/** 非画布区域（letterbox）底色：页→画布→项目。20260923-chenweihua */
const workspaceStyle = computed(() => {
  void docStore.version;
  const color = docStore.effectiveWorkspaceBackground;
  return color ? ({ '--studio-workspace-bg': color } as Record<string, string>) : {};
});

const frameEl = ref<HTMLElement | null>(null);
let frameRo: ResizeObserver | null = null;

/**
 * 预览视口：固定按画布 100% 显示（zoom = 1），不缩放、不读 page.view。
 *
 * 为什么固定 100%：预览要的是设计稿 1:1 的真实观感 —— 字号、描边、间距就该是属性面板里填的那个数。
 * 早先按画框等比 fit，画布一被缩放，这些值全部跟着缩：同一份设计在不同分辨率的屏幕上看起来不一样，
 * 也和编辑器里的数值对不上。所以这里不看 contentMode、不做 fit，一律 zoom=1，只把画布摆到画框中间
 * （画布比画框大时上下左右均匀溢出，由画框裁切）。
 *
 * 为什么 persist:false：预览不该把「100%」写回 page.view —— 那会改掉编辑器下次打开的视图，
 * 还会 markStruct 触发一次没有内容变化的内容自动保存。20261002-chenweihua
 */
function applyPreviewViewport() {
  if (loading.value || errorText.value || !docStore.doc) return;
  const el = frameEl.value;
  const w = el?.clientWidth ?? 0;
  const h = el?.clientHeight ?? 0;
  if (w <= 0 || h <= 0) return;
  viewport.setSize({ width: w, height: h });
  // 坐标系：screen = world * zoom + (x, y)；zoom=1 时居中即偏移半屏差
  viewport.apply(
    {
      x: (w - docStore.doc.width) / 2,
      y: (h - docStore.doc.height) / 2,
      zoom: 1
    },
    { persist: false }
  );
}

watch(
  () =>
    [
      loading.value,
      errorText.value,
      docStore.version,
      // 不再监听 contentMode：视口固定 zoom=1 后它对摆放没有任何影响，监听只会白跑一次居中
      previewSettings.value.layout,
      frameStyle.value.width,
      frameStyle.value.height
    ] as const,
  () => {
    void nextTick(() => applyPreviewViewport());
  }
);

onMounted(() => {
  void nextTick(() => {
    applyPreviewViewport();
    const el = frameEl.value;
    if (!el || typeof ResizeObserver === 'undefined') return;
    frameRo = new ResizeObserver(() => applyPreviewViewport());
    frameRo.observe(el);
  });
});

watch(frameEl, (el, prev) => {
  if (prev && frameRo) frameRo.unobserve(prev);
  if (el && frameRo) frameRo.observe(el);
  else if (el && typeof ResizeObserver !== 'undefined') {
    frameRo = new ResizeObserver(() => applyPreviewViewport());
    frameRo.observe(el);
  }
});

onBeforeUnmount(() => {
  frameRo?.disconnect();
  frameRo = null;
});
</script>

<template>
  <!--
    data-content 已摘除（原本输出 previewSettings.contentMode）：预览视口固定 100% 之后它没有任何
    消费方 —— studio.css 里没有对应规则、脚本也不读，留着就是个死属性。
    contentMode 字段本身仍保留在 page.preview 里（老数据带着它），完整理由见 PreviewSettingsPanel。
    20261002-chenweihua
  -->
  <div
    class="studio-app studio-preview-app"
    :data-theme="resolvedTheme"
    :data-layout="previewSettings.layout"
    :style="workspaceStyle"
  >
    <main class="studio-canvas studio-preview-app__stage">
      <p v-if="loading" class="studio-canvas__state">加载预览中…</p>
      <div v-else-if="errorText" class="studio-canvas__state is-error">
        <p>{{ errorText }}</p>
        <button class="studio-text-btn" type="button" @click="reload">重试</button>
      </div>
      <div v-else ref="frameEl" class="studio-preview-app__frame" :style="frameStyle">
        <div
          v-if="fromLayerHtml"
          class="studio-preview-fx studio-preview-fx--from"
          :style="pageFxFromStyle ?? undefined"
          aria-hidden="true"
          v-html="fromLayerHtml"
        />
        <div class="studio-preview-fx studio-preview-fx--to" :style="pageFxToStyle ?? undefined">
          <StudioCanvasDom
            readonly
            @prototype-click="onPrototypeClick"
            @prototype-hover="onPrototypeHover"
            @prototype-long-press="onPrototypeLongPress"
            @prototype-double-click="onPrototypeDoubleClick"
            @prototype-context-menu="onPrototypeContextMenu"
            @prototype-form="onPrototypeForm"
          />
        </div>
        <!-- 浮层遮罩：视觉压暗 + 点空白关栈顶。20260923-chenweihua -->
        <button
          v-if="overlayDepth > 0"
          type="button"
          class="studio-preview-overlay-mask"
          aria-label="关闭浮层"
          @click="closeTopOverlay"
        />
      </div>
    </main>
  </div>
</template>

<style scoped>
.studio-preview-app__frame {
  position: relative;
}
.studio-preview-fx {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.studio-preview-fx--from {
  z-index: 1;
  overflow: hidden;
  pointer-events: none;
}
.studio-preview-fx--to {
  z-index: 2;
}
.studio-preview-overlay-mask {
  position: absolute;
  inset: 0;
  z-index: 9000;
  margin: 0;
  padding: 0;
  border: 0;
  background: rgba(15, 23, 42, 0.35);
  cursor: pointer;
}
</style>
