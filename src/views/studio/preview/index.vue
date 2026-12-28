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
 * 依赖：usePreviewSession、usePresentMode、usePrototypeRuntime、previewSettings、RuntimeCanvas
 * 被依赖：customRoutes studio_preview
 * 20261216-chenweihua：浏览器标签标题改为当前页面名称（原为路由 meta 的静态标题）。
 */

import { type CSSProperties, computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';
// 20261216-chenweihua：标签标题统一走该工具写入（含应用窗口的标题锁），本处不直接改 document.title
import { setDocumentTitle } from '@/utils/document-title';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
// 20261215：运行态改用 RuntimeCanvas —— 只渲染 + 原型事件，不加载设计态交互层（吸附/间距/标尺/覆盖层/选择/拖拽）。
import StudioRuntimeCanvas from '../engine/dom/RuntimeCanvas.vue';
// STUDIO-FE-08：渲染错误边界复用既有组件（只读引用），异步动作/取数异常走可恢复提示，不白屏
import StudioErrorBoundary from '../components/StudioErrorBoundary.vue';
import { recordBoundaryError } from '../core/errorBoundary';
import { isStudioDebugQuery } from '../core/debugMode';
import { setRuntimeDiagnosticsEnabled } from '../core/event/runtimeDiagnostics';
import { resolvePageAccess } from '../core/pageAccess';
import { usePreviewSession } from '../composables/usePreviewSession';
import { usePresentMode } from '../composables/usePresentMode';
import { usePrototypeRuntime } from '../composables/usePrototypeRuntime';
import { PROTOTYPE_OVERRIDE_KEY } from '../core/event/prototypeContext';
import { previewFrameStyle, resolvePagePreview } from '../core/previewSettings';
import { readElementLink, resolveLinkTarget } from '../core/elementLink';
import { useDocumentStore, usePrefsStore, useUiStore, useViewportStore } from '../stores';
// 20261214：预览是只读视图 —— 偏好 store 一创建就会跑同步（迁移台账、最近使用并集回写等），
// 每次打开预览都白打一条 POST /studio/preference/user。这里在创建 store 之前打开只读开关，
// 卸载时关闭（同一标签内从预览跳到编辑器时，编辑器仍能正常写偏好）。
import { setPreferencesReadonly } from '../stores/prefs';
// 20261022-chenweihua：预览页同样没有订阅深浅色来源，auto 时恒为亮色；
// 与列表页 / 编辑器页统一接入宿主应用主题跟随（理由见 useHostTheme.ts）。
import { useHostTheme } from '../composables/useHostTheme';
import PreviewAccessGate from './PreviewAccessGate.vue';
import '../styles/studio.css';

defineOptions({ name: 'StudioPreview' });

setPreferencesReadonly(true);

const route = useRoute();
const prefs = usePrefsStore();
const { resolvedTheme } = storeToRefs(prefs);
// 20261022-chenweihua：跟随 OA 应用的深浅色（Studio 自身偏好为 auto 时生效）
useHostTheme();
const docStore = useDocumentStore();
const viewport = useViewportStore();
const ui = useUiStore();
// STUDIO-FE-08：预览态强制开启低代码动作门控，保证预览与发布态一致（低代码动作不被 skipped）；
// 离开预览时恢复原值，避免影响同一标签内后续进入编辑器的会话状态。
const previousLowcodeEnabled = ui.lowcodeEnabled;
ui.setLowcodeEnabled(true);

const projectId = computed(() => String(route.params.projectId ?? ''));
const pageId = computed(() => {
  const raw = route.params.pageId;
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw)) return String(raw[0] ?? '');
  return '';
});

const { loading, errorText, reload } = usePreviewSession(projectId, pageId);
const { presenting } = usePresentMode();

/**
 * 页级访问闸门（隐藏 / 口令）：认 currentPageId 对应的页 —— URL 直达、原型 navigate 跳页
 * 都会经过这里，不必在 usePrototypeRuntime 里另插一道拦截。
 * 20261216-chenweihua
 */
const gatePage = computed(() => {
  const doc = docStore.doc;
  if (!doc) return null;
  return doc.pages.find(page => page.id === doc.currentPageId) ?? null;
});
const pageAllowed = computed(() => resolvePageAccess(gatePage.value ?? undefined) === 'open');

/**
 * 20261216-chenweihua：浏览器标签页显示当前页面名称（即左侧页面导航里那一行文字）。
 * 全局 afterEach 只会按路由 meta 写「studio_preview」这条静态标题，拿不到页面名，
 * 这里按 currentPageId 命中的页面补写一次。
 * · flush:'post'：vue-router 先同步触发 afterEach、再走渲染队列，post watcher 排在 afterEach 之后，
 *   原型内跳页（URL 换 pageId）时不会被守卫的静态标题盖回去；
 * · 页面名为空（文档还没加载完 / 名称被清空）时不写，保留守卫已写入的标题；
 * · 走 setDocumentTitle 而非直接改 document.title：应用宫格带 _title 打开的窗口有标题锁，
 *   同一路由内仍应保持应用名（口径见 utils/document-title.ts）。
 */
watch(
  () => gatePage.value?.name?.trim() ?? '',
  name => {
    if (name) setDocumentTitle(name);
  },
  { immediate: true, flush: 'post' }
);

/** 非演示态启原型点击；演示态仍以 F5 幻灯片为准（无壳，仅快捷键）；被闸门挡住时一律不响应 */
const prototypeOn = computed(() => !loading.value && !errorText.value && !presenting.value && pageAllowed.value);
const {
  onNodeClick,
  onNodeHover,
  onNodeLongPress,
  onNodeTrigger,
  closeTopOverlay,
  runtimeNotice,
  dismissRuntimeNotice,
  overrideBridge,
  pageFxActive,
  pageFxFromStyle,
  pageFxToStyle
} = usePrototypeRuntime(prototypeOn);

/**
 * STUDIO-FE-08：运行时诊断开关。
 * 默认关闭（零日志分配）；预览链接带 ?runtimeDebug=1 时打开结构化诊断缓冲，离开预览即收口。
 */
watch(
  () => route.query.runtimeDebug,
  raw => setRuntimeDiagnosticsEnabled(isStudioDebugQuery(raw)),
  { immediate: true }
);

/**
 * STUDIO-FE-08：异步动作 / 取数异常统一走可恢复提示，不吞异常也不把敏感原文打到界面。
 * 渲染期异常由 StudioErrorBoundary 捕获，这里处理事件回调返回的 Promise 拒绝。
 */
function reportUiRuntimeError(err: unknown): void {
  // recordBoundaryError 已负责脱敏 + 写入结构化诊断日志；同时给出可关闭的界面提示
  const record = recordBoundaryError(err, '预览运行时错误', 'preview');
  runtimeNotice.value = { kind: 'error', message: record.message };
}

/** 渲染期异常（StudioErrorBoundary 捕获）：同样脱敏落诊断日志，界面由边界自身降级展示 */
function onBoundaryError(err: unknown): void {
  recordBoundaryError(err, '预览渲染错误', 'preview');
}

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
  onNodeClick(nodeId).catch(reportUiRuntimeError);
}

function onPrototypeHover(nodeId: string | null) {
  onNodeHover(nodeId).catch(reportUiRuntimeError);
}

function onPrototypeLongPress(nodeId: string) {
  onNodeLongPress(nodeId).catch(reportUiRuntimeError);
}

function onPrototypeDoubleClick(nodeId: string) {
  onNodeTrigger(nodeId, 'doubleClick').catch(reportUiRuntimeError);
}

function onPrototypeContextMenu(nodeId: string) {
  onNodeTrigger(nodeId, 'contextMenu').catch(reportUiRuntimeError);
}

function onPrototypeForm(nodeId: string, trigger: 'focus' | 'blur' | 'change' | 'input') {
  onNodeTrigger(nodeId, trigger).catch(reportUiRuntimeError);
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

  // 20261013-chenweihua：此处原有的「[预览诊断]」console.log 已删除。
  // 它是当初排查画布居中问题时临时加的，注释里也写了「定位完删除」，但一直没删。
  // 危害不只是违反禁 console.log 的规范：它挂在 ResizeObserver 触发的链路上，
  // 拖窗口/改布局时每次都会执行，且每次都做两次 getComputedStyle，强制回流。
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

/**
 * 预览取数：只在进入页面（或点「重试」）时拉一次，之后不再自动重拉。
 *
 * 20261009-chenweihua：此前挂在 visibilitychange / window focus 上的自动刷新已移除 ——
 *   ① 刚进入页面窗口就会拿到焦点，等于一进来立刻多打一次接口（用户看到「自动刷新了一次」）；
 *   ② 只读预览中途静默重拉会打断正在进行的原型交互（切页 / 浮层 / 表单输入会被重置）。
 * 取最新数据的正确方式是用户自己刷新（F5 / Ctrl+R），或失败态下的「重试」按钮。
 * usePreviewSession 返回的 reload 现仅服务于「重试」。
 */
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
  window.removeEventListener('keydown', onLinkModalKey);
  // 20261214：离开预览即恢复偏好可写（同一标签内跳到编辑器时不受影响）
  setPreferencesReadonly(false);
  // STUDIO-FE-08：诊断开关随预览卸载收口，避免影响其它路由
  setRuntimeDiagnosticsEnabled(false);
  // STUDIO-FE-08：恢复进入预览前的低代码门控状态
  ui.setLowcodeEnabled(previousLowcodeEnabled);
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
      <!--
        页被隐藏或口令未通过时不渲染画布，只出闸门卡片：
        画布 DOM 里带着隐藏页的文案与结构，留着它就等于没拦。20261216-chenweihua
      -->
      <PreviewAccessGate v-else-if="!loading && !pageAllowed" :page="gatePage" />
      <div v-else-if="!loading" ref="frameEl" class="studio-preview-app__frame" :style="frameStyle as CSSProperties">
        <div
          v-if="fromLayerHtml"
          class="studio-preview-fx studio-preview-fx--from"
          :style="pageFxFromStyle ?? undefined"
          aria-hidden="true"
          v-html="sanitizeRichTextHtml(fromLayerHtml)"
        />
        <div class="studio-preview-fx studio-preview-fx--to" :style="pageFxToStyle ?? undefined">
          <!-- STUDIO-FE-08：渲染期异常降级为可重试错误面板，不白屏、不破坏画布定位 -->
          <StudioErrorBoundary title="预览运行出错" @error="onBoundaryError">
            <StudioRuntimeCanvas
              @prototype-click="onPrototypeClick"
              @prototype-hover="onPrototypeHover"
              @prototype-long-press="onPrototypeLongPress"
              @prototype-double-click="onPrototypeDoubleClick"
              @prototype-context-menu="onPrototypeContextMenu"
              @prototype-form="onPrototypeForm"
            />
          </StudioErrorBoundary>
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

    <!--
      STUDIO-FE-08：运行时提示条（校验失败 / 取数失败 / 提交待确认），固定悬浮不参与布局，
      不影响画布 100% 居中；仅展示脱敏后的提示文案，HITL 待确认给出回执号，不伪造成功。
    -->
    <div
      v-if="runtimeNotice"
      class="studio-runtime-notice"
      :class="`is-${runtimeNotice.kind}`"
      :role="runtimeNotice.kind === 'error' ? 'alert' : 'status'"
      aria-live="polite"
    >
      <p class="studio-runtime-notice__msg">{{ runtimeNotice.message }}</p>
      <p v-if="runtimeNotice.receipt?.hitlId" class="studio-runtime-notice__receipt">
        待人工确认·回执号：{{ runtimeNotice.receipt.hitlId }}
      </p>
      <button type="button" class="studio-runtime-notice__close" aria-label="关闭提示" @click="dismissRuntimeNotice">
        关闭
      </button>
    </div>
  </div>
</template>

<style scoped>
.studio-preview-app__frame {
  position: relative;
}
/* 刷新按钮：常驻右上角，获取编辑器保存后的最新数据。20261009-chenweihua
   20261009-chenweihua：按钮已移除（预览页是纯只读画面，右上角不该有编辑器控件）。
     自动 reload（visibilitychange / focus）随后也一并移除 —— 取最新数据交给用户 F5，
     见 onMounted 上方的说明。这按钮是当时代码取不到新数据而加的补丁，
     补丁掩盖问题、且与只读定位冲突，故删除；样式一并清理，避免留下无引用的死 CSS。 */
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
.studio-runtime-notice {
  position: fixed;
  left: 50%;
  bottom: 24px;
  z-index: 9500;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  max-width: min(560px, calc(100vw - 32px));
  padding: 10px 14px;
  border: 1px solid rgba(15, 23, 42, 0.12);
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.18);
  transform: translateX(-50%);
  font-size: 13px;
  line-height: 1.5;
  color: #1e293b;
}
.studio-runtime-notice.is-error {
  border-color: rgba(220, 38, 38, 0.4);
  background: #fef2f2;
  color: #991b1b;
}
.studio-runtime-notice.is-pending {
  border-color: rgba(217, 119, 6, 0.45);
  background: #fffbeb;
  color: #92400e;
}
.studio-runtime-notice__msg {
  margin: 0;
  flex: 1 1 220px;
  word-break: break-word;
}
.studio-runtime-notice__receipt {
  margin: 0;
  flex: 1 1 100%;
  font-size: 12px;
  opacity: 0.85;
}
.studio-runtime-notice__close {
  flex: 0 0 auto;
  padding: 2px 8px;
  font: inherit;
  font-size: 12px;
  color: inherit;
  background: transparent;
  border: 1px solid currentColor;
  border-radius: 4px;
  cursor: pointer;
}
</style>
