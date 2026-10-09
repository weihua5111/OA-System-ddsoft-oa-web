<script setup lang="ts">
/**
 * 站内只读预览：纯画布（无顶栏/底栏），视觉与编辑器画布一致。
 *
 * - 页面永久链：/studio/preview/:projectId/:pageId
 * - 排版读页级 preview（全屏/居中/定宽高）
 * - 画布按 100% 显示：画布多大（由画布属性决定）就显示多大，与编辑器缩放值无关。
 *   窗口装不下时居中裁边，不缩小 —— 详见 applyPreviewViewport
 *
 * 20260922-chenweihua（P1-T27-01）/ 20260923 纯画布 + 永久页链 + 预览设置
 * / 20261002 视口固定 100%（详见 applyPreviewViewport）
 * / 20261008 画框钳到不小于画布，「指定高宽」填小值不再把画布缩成缩略图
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
import { readElementLink, resolveLinkTarget } from '../core/elementLink';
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

/**
 * 元素超链接的模态弹窗状态；空表示未打开。
 * 尺寸在打开时一次性算成 CSS 字面量，避免每帧重算档位。20261005-chenweihua
 */
const linkModal = ref<{ url: string; width: string; height: string } | null>(null);

/**
 * 处理当前节点的元素超链接，返回 true 表示本次点击已被链接接管。
 * 顺序优先于 click 事件：链接是「点一下就跳」的直接声明，与事件同时存在时以它为准。
 * 20261005-chenweihua
 */
function openElementLink(nodeId: string | null): boolean {
  if (!prototypeOn.value || !nodeId) return false;
  const link = readElementLink(docStore.componentById.get(nodeId)?.link);
  if (!link) return false;
  const target = resolveLinkTarget(link);
  if (target.mode === 'blank') {
    window.open(target.url, '_blank', 'noopener,noreferrer');
    return true;
  }
  linkModal.value = { url: target.url, width: target.width, height: target.height };
  return true;
}

function closeLinkModal() {
  linkModal.value = null;
}

function onLinkModalKey(event: KeyboardEvent) {
  if (event.key === 'Escape') closeLinkModal();
}

// 只在弹窗打开期间挂 ESC 监听：常驻监听会平白吃掉预览页的按键事件
watch(linkModal, open => {
  if (open) window.addEventListener('keydown', onLinkModalKey);
  else window.removeEventListener('keydown', onLinkModalKey);
});

function onPrototypeClick(nodeId: string | null) {
  if (openElementLink(nodeId)) return;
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

/**
 * 画布逻辑尺寸 —— 预览画布的「100%」基准。
 * 必须显式读 version：doc 是 shallowRef，改画布尺寸后对象换新、computed 才会重算。
 * 20261008-chenweihua
 */
const canvasSize = computed(() => {
  void docStore.version;
  const doc = docStore.doc;
  return { width: doc?.width ?? 0, height: doc?.height ?? 0 };
});

const frameStyle = computed(() => previewFrameStyle(previewSettings.value, canvasAspect.value, canvasSize.value));

/** 非画布区域（letterbox）底色：页→画布→项目。20260923-chenweihua */
const workspaceStyle = computed(() => {
  void docStore.version;
  const color = docStore.effectiveWorkspaceBackground;
  return color ? ({ '--studio-workspace-bg': color } as Record<string, string>) : {};
});

const frameEl = ref<HTMLElement | null>(null);
let frameRo: ResizeObserver | null = null;

/**
 * 预览视口：画布按自身 100% 大小显示，并保证整张画布完整可见。
 *
 * 需求（20261008-chenweihua）：预览看到的画布尺寸 = 编辑时画布的设计尺寸，
 * 编辑器自己的缩放值是多少与预览无关。
 *
 * 做法：
 *   1. 画框由 previewFrameStyle 决定，且保证「画框 ≥ 画布」—— 这是 100% 成立的前提。
 *   2. zoom 恒为 1：画布的 100% 尺寸由画布属性决定（1280×720 / 1440×900 / 别的都行），
 *      预览不按窗口去 fit。窗口装不下时是「居中裁边」，不是缩小 ——
 *      缩放会改变字号/描边/间距的观感，那是编辑器该干的活（底栏缩放下拉）。
 *   3. 居中：屏幕坐标 = 世界坐标 * zoom + 偏移；zoom=1 时即「画框半宽 - 画布半宽」。
 *
 * writeBack:false：预览只是只读展示，它这份摆位不该被当成编辑器的视图——
 * 既不入 page.view，也不写后台 view_session，否则下次打开编辑器会被预览页的摆位顶掉。
 * 20261002-chenweihua / 20261006 去掉 persist 选项、补 writeBack
 * 20261008-chenweihua 固定 zoom=1 按画布 100% 显示（画框钳到不小于画布）
 */
function applyPreviewViewport() {
  if (loading.value || errorText.value || !docStore.doc) return;
  const el = frameEl.value;
  const frameW = el?.clientWidth ?? 0;
  const frameH = el?.clientHeight ?? 0;
  if (frameW <= 0 || frameH <= 0) return;

  // 画布逻辑尺寸与 CanvasDom 同源（doc.width/height），保证两边算的是同一张画布
  const cw = docStore.doc.width;
  const ch = docStore.doc.height;
  const zoom = 1;

  // 尺寸没变就不重复写：setSize 是普通赋值，但重复写没有意义，省掉一次无谓的响应式触发
  const cur = viewport.size;
  if (cur.width !== frameW || cur.height !== frameH) {
    viewport.setSize({ width: frameW, height: frameH });
  }

  // 坐标系：screen = world * zoom + (x, y)；zoom=1 时居中即「画框半宽 - 画布半宽」
  viewport.apply(
    {
      x: (frameW - cw * zoom) / 2,
      y: (frameH - ch * zoom) / 2,
      zoom
    },
    { writeBack: false }
  );

  // 诊断用：确认「画框 / 画布 / 缩放 / 数据来源」实际取值。定位完删除。
  const world = document.querySelector('.studio-world') as HTMLElement | null;
  // eslint-disable-next-line no-console
  console.log('[预览诊断] 视口', {
    docSize: [cw, ch],
    画框: [frameW, frameH],
    画框CSS_宽: el?.style.width,
    画框CSS_高: el?.style.height,
    zoom,
    布局: previewSettings.value.layout,
    预览设置: JSON.stringify(previewSettings.value),
    世界层CSS: world ? [world.style.width, world.style.height] : null,
    世界层变换: world ? getComputedStyle(world).transform : null
  });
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
  // 切回预览页时自动刷新，获取编辑器保存后的最新画布尺寸。20261009-chenweihua
  document.addEventListener('visibilitychange', onVisibilityChange);
  // 20261009-chenweihua：窗口获得焦点同样意味着「用户回到了这个预览页」，
  // 而标签切换未必派发 visibilitychange，故补一路 focus，保证切回来一定会重拉。
  window.addEventListener('focus', onWindowFocus);
});

watch(frameEl, (el, prev) => {
  if (prev && frameRo) frameRo.unobserve(prev);
  if (el && frameRo) frameRo.observe(el);
  else if (el && typeof ResizeObserver !== 'undefined') {
    frameRo = new ResizeObserver(() => applyPreviewViewport());
    frameRo.observe(el);
  }
});

/**
 * 预览页重新可见时同步最新数据。
 *
 * 20261009-chenweihua：原实现只挂 visibilitychange，且从不在挂载时主动拉一次「最新」，
 * 于是两种常见操作都拿不到编辑器刚保存的内容：
 *   ① 先开着预览标签 → 去编辑器改内容并保存 → 切回预览标签；
 *      若浏览器未派发 visibilitychange（标签切换不一定触发），预览不会刷新。
 *   ② 预览页早已打开着，编辑器在**另一个标签**保存 —— 预览页一直显示旧数据，
 *      而页面上没有任何提示，用户只能靠手动刷新。
 *
 * 改成「窗口获得焦点 + 页面变可见」双路触发，并加节流窗口避免连续切标签时反复打接口。
 * 这里刷新的是**只读预览**（不是编辑器内容），重拉一次代价很低，
 * 换来的是「切回来看到的一定是服务器上的最新版本」，符合预览的语义。
 */
function onVisibilityChange() {
  if (document.visibilityState === 'visible') {
    scheduleReload();
  }
}

/** 20261009-chenweihua：标签来回切会在短时间内连发多次事件，统一压到 1 次/300ms */
let reloadTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleReload() {
  if (reloadTimer !== null) return;
  reloadTimer = setTimeout(() => {
    reloadTimer = null;
    // 20261009-chenweihua：已经失败就别再自动重试了。
    // 失败态（含鉴权失败）下用户的正确操作是重新登录或点「重试」，
    // 自动重试既救不回来，又会在每次切标签时再刷一遍控制台。
    if (errorText.value) return;
    reload();
  }, 300);
}

function onWindowFocus() {
  scheduleReload();
}

onBeforeUnmount(() => {
  frameRo?.disconnect();
  frameRo = null;
  if (reloadTimer !== null) {
    clearTimeout(reloadTimer);
    reloadTimer = null;
  }
  window.removeEventListener('keydown', onLinkModalKey);
  document.removeEventListener('visibilitychange', onVisibilityChange);
  window.removeEventListener('focus', onWindowFocus);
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
      <!--
        20261006-chenweihua：这里不再放「加载预览中…」。
        应用外壳本身有全局加载遮罩，两层加载提示叠在一起观感很差；
        加载期间让画布保持空白即可，外层遮罩足够表达「还在准备」。
        失败态必须保留——全局遮罩只覆盖加载，加载失败后它就没了，没有重试入口用户会卡死。

        画框必须等 loading 结束再挂载，不能提前渲染占位：文档就绪前 canvasAspect
        取的是默认 16:9，文档到位后换成真实比例，画框会被拉高一次；而居中偏移是按
        画框尺寸算的（applyPreviewViewport），且 loading 期间它直接 return 不重算，
        结果就是内容都显示出来了，画布才整体下移一段。加载完成再挂载，画框一开始
        就是真实比例，尺寸一次到位，居中也就只算一次。20261006-chenweihua
      -->
      <div v-if="errorText" class="studio-canvas__state is-error">
        <p>{{ errorText }}</p>
        <button class="studio-text-btn" type="button" @click="reload">重试</button>
      </div>
      <div v-else-if="!loading" ref="frameEl" class="studio-preview-app__frame" :style="frameStyle">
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

    <!--
      元素超链接的模态弹窗：遮罩层用 button（与上面浮层遮罩一致，天然可聚焦、可点击），
      ESC 监听只在打开期间挂（见 watch(linkModal)）；iframe 内拿到焦点时 ESC 不生效，
      此时用标题栏的「关闭」或点遮罩。20261005-chenweihua
    -->
    <div v-if="linkModal" class="studio-link-modal">
      <button type="button" class="studio-link-modal__mask" aria-label="关闭弹窗" @click="closeLinkModal" />
      <div class="studio-link-modal__panel" :style="{ width: linkModal.width, height: linkModal.height }">
        <div class="studio-link-modal__bar">
          <span class="studio-link-modal__url" :title="linkModal.url">{{ linkModal.url }}</span>
          <button type="button" class="studio-link-modal__close" @click="closeLinkModal">关闭</button>
        </div>
        <iframe :src="linkModal.url" class="studio-link-modal__frame" title="链接内容" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.studio-preview-app__frame {
  position: relative;
}
/* 刷新按钮：常驻右上角，获取编辑器保存后的最新数据。20261009-chenweihua
   20261009-chenweihua：按钮已移除（预览页是纯只读画面，右上角不该有编辑器控件）。
     预览取数本就该由「切回预览时自动 reload」承担（见 onVisibilityChange），
     这按钮是当时代码取不到新数据而加的补丁；补丁掩盖问题、且与只读定位冲突，故删除。
     样式一并清理，避免留下无引用的死 CSS。 */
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
.studio-link-modal {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
}
.studio-link-modal__mask {
  position: absolute;
  inset: 0;
  margin: 0;
  padding: 0;
  border: 0;
  background: rgba(0, 0, 0, 0.5);
  cursor: pointer;
}
.studio-link-modal__panel {
  position: relative;
  display: flex;
  flex-direction: column;
  /* 自填 90vw/90vh 这类尺寸时不至于把关闭按钮顶出视口 */
  max-width: 95vw;
  max-height: 95vh;
  overflow: hidden;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
}
.studio-link-modal__bar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 32px;
  padding: 0 8px 0 12px;
  background: #f5f5f5;
  border-bottom: 1px solid #e0e0e0;
}
.studio-link-modal__url {
  overflow: hidden;
  font-size: 12px;
  color: #666;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.studio-link-modal__close {
  flex: 0 0 auto;
  padding: 0;
  font: inherit;
  font-size: 12px;
  color: #666;
  background: none;
  border: 0;
  cursor: pointer;
}
.studio-link-modal__frame {
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  border: 0;
}
</style>
