/**
 * 20260917-chenweihua
 * 画布视口状态：平移量与缩放比。
 *
 * 依赖：stores/document.ts、core/coords.ts、core/constants.ts、types/schema.ts、
 *       repository/remote/studioViewSessionHttp.ts
 * 被依赖：engine/dom/CanvasDom.vue、components/Toolbar.vue、composables/useCanvasZoom.ts
 * 约束：
 *   1. 视图最终写在页面上（StudioPage.view），每页各记一份。
 *      画布跟手读的是本 store 的 live；切页、加载时从新页抄回来，避免缩放跳回 100%。
 *   2. 换算全部走 core/coords.ts 的纯函数，这里不重复实现公式，
 *      也不直接读 DOM：容器矩形由调用方传入（否则单测无法驱动）。
 *   3. 画布读的是本 store 的 live 视图。平移/缩放先改它；松手立刻 markStruct 标脏，
 *      让自动保存（及 pagehide flush）能把视口落库。拖动过程中不能每帧 markStruct：
 *      那会抬高 document.version，所有节点按 revision 重画，空格平移就会一顿一顿。
 *   4. 同一帧里的多次 apply 合成一次写入（rAF）。
 *   5. 后台通时视口读写全部走后台（视图为止，文档 35 §7 后台优先）：
 *      localStorage 仅在本地草稿模式（后端不可达）作为离线草稿使用；
 *      后台恢复后草稿整体上推并清除，数据源切回后台。20261001-chenweihua
 *   6. 视口写后台防抖 500ms（跨设备同步，文档 35 §4.2.2/§6.1）；后台写失败
 *      落 localStorage 草稿兜底（瞬时离线不丢本机值）。20260930-chenweihua
 */

import { computed, ref, watch } from 'vue';
import { defineStore } from 'pinia';
import { MAX_ZOOM, MIN_ZOOM, ZOOM_STEP } from '../core/constants';
import { fitRect, zoomAt } from '../core/coords';
import type { ContainerSize } from '../core/coords';
import { isLocalDraftMode } from '../core/localDraftMode';
import { percentToZoom, zoomToPercent } from '../core/zoomPercent';
import type { Rect } from '../types/geometry';
import type { ViewState } from '../types/schema';
import { listViewSessions, notifyViewportPersisted, removeViewSession, writeViewSession } from '../core/viewSession';
import { studioViewSessionHttp } from '../repository/remote/studioViewSessionHttp';
import { useDocumentStore } from './document';

/** 页面尚未加载时给一个安全值，避免画布算出 NaN 变换 */
const DEFAULT_VIEW: ViewState = { x: 0, y: 0, zoom: 1 };

/** 视口写后台的防抖时长（毫秒；文档 35 §6.1：平移/缩放停止后 500ms 写入） */
const VIEW_SESSION_SYNC_DEBOUNCE_MS = 500;
/**
 * 防抖窗口内各页最新的待写视口（按 pageId 分槽）。
 * 同页连续平移/缩放只保留最后一次；窗口内切到别的页再平移也不互相覆盖。
 */
let pendingRemote = new Map<string, { projectId: string; view: ViewState }>();
let remoteTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * 视口写入后台（跨设备同步，文档 35 §4.2.2 步骤 1/3）。
 *
 * 防抖 500ms：同一窗口内同页的连续变更合并，只发各页最新值；
 * 跨页变更各走各的槽位，一次窗口到期把各页最新值一并发出。
 * 成功即清该页草稿（后台已最新，草稿是冗余副本）；
 * 失败落 localStorage 草稿兜底 —— 后台瞬时不可达时本机值不能丢，
 * 恢复在线后由 watch(isLocalDraftMode) 或加载流程整体上推。
 */
function scheduleViewSessionBackendSave(projectId: string, pageId: string, view: ViewState): void {
  if (!projectId || !pageId) return;
  pendingRemote.set(pageId, { projectId, view });
  if (remoteTimer) return;
  remoteTimer = setTimeout(() => {
    remoteTimer = null;
    const jobs = pendingRemote;
    pendingRemote = new Map();
    if (jobs.size === 0) return;
    for (const [jobPageId, job] of jobs) {
      studioViewSessionHttp
        .saveViewSession(job.projectId, jobPageId, job.view)
        .then(() => removeViewSession(job.projectId, jobPageId))
        .catch(() => writeViewSession(job.projectId, jobPageId, job.view));
    }
  }, VIEW_SESSION_SYNC_DEBOUNCE_MS);
}

/**
 * 视口统一写入口（文档 35 §7：后台通时读写全部走后台，禁 localStorage；
 * 本地草稿模式才落 localStorage，恢复后台后上推并切回后台源）。
 *
 * 草稿模式不防抖：localStorage 写入是本地内存级操作，无节流价值，直接落盘；
 * 在线模式走 500ms 防抖合并写后台（失败会落草稿兜底，不丢值）。
 */
function persistViewSession(projectId: string, pageId: string, view: ViewState): void {
  if (isLocalDraftMode()) {
    writeViewSession(projectId, pageId, view);
    return;
  }
  scheduleViewSessionBackendSave(projectId, pageId, view);
}

/** 模块级 flag：单测里 createPinia 会反复跑 setup，pagehide 只需绑定一次 */
let pageHideBound = false;

/**
 * 页面卸载兜底：把防抖窗口内尚未发出的待发视口 keepalive 补发后台。
 *
 * 后台通时视口不落 localStorage，500ms 防抖窗口内关页面会让最后一批丢在内存里；
 * keepalive fetch 保证页面销毁后仍发出。草稿模式不打这里 —— 草稿直接落盘，
 * 无待发载荷。网络不可达时静默：视口已同步写入 page.view 并 markStruct，
 * 文档侧 autosave 的 pagehide flush 会把 view 随文档落库，是另一路保险。
 * 2026-10-01 chenweihua
 */
function bindViewportPageHideFlush(): void {
  if (pageHideBound) return;
  pageHideBound = true;
  window.addEventListener('pagehide', () => {
    if (remoteTimer) {
      clearTimeout(remoteTimer);
      remoteTimer = null;
    }
    const jobs = pendingRemote;
    pendingRemote = new Map();
    for (const [jobPageId, job] of jobs) {
      studioViewSessionHttp.flushViewSessionOnUnload(job.projectId, jobPageId, job.view);
    }
  });
}

export const useViewportStore = defineStore('studio-viewport', () => {
  const document = useDocumentStore();

  /**
   * 画布视口的尺寸（屏幕像素）。
   * 由画布容器挂载后与 ResizeObserver 写入 —— 顶栏的缩放按钮要以视口中心为锚点，
   * 而顶栏拿不到画布元素，只能从这里读。
   */
  const size = ref<ContainerSize>({ width: 0, height: 0 });

  /**
   * 画布正在用的视图。不挂在 document.version 上。
   * 切页、加载、恢复版本时由下面的 watch 从页面抄过来。
   * 20260921-chenweihua
   */
  const live = ref<ViewState>({ ...DEFAULT_VIEW });

  /** 本帧尚未落下去的视图。同一帧多次平移要叠在它上面，不能叠在旧 live 上。 */
  let pending: ViewState | null = null;
  /** 本帧落库是否 markStruct；导图跟进可传 false 避免二次全量重绘。20260923-chenweihua */
  let pendingPersist = true;
  /**
   * 拖动中的视图。不进响应式：一写 live，画布组件就会整页重绘。
   * 20260921-chenweihua
   */
  let gesture: ViewState | null = null;
  let frame = 0;

  function setSize(next: ContainerSize) {
    size.value = next;
  }

  /** 画布、缩放读数都读这份。改它不会重渲染节点。 */
  const view = computed<ViewState>(() => live.value);

  const zoomPercent = computed(() => zoomToPercent(view.value.zoom));
  const canZoomOut = computed(() => view.value.zoom > MIN_ZOOM + 1e-6);
  const canZoomIn = computed(() => view.value.zoom < MAX_ZOOM - 1e-6);

  function pageView(): ViewState | null {
    const doc = document.doc;
    if (!doc) return null;
    const page = doc.pages.find(item => item.id === doc.currentPageId);
    return page?.view ?? null;
  }

  /**
   * 文档换了新对象时，把页面上的视图抄进 live。
   * 平移只改 page.view、不换 doc，这条不会在拖动中途跑。
   */
  watch(
    () => {
      const next = pageView();
      if (!next) return '';
      return `${next.x},${next.y},${next.zoom}`;
    },
    () => {
      const next = pageView();
      if (!next) {
        live.value = { ...DEFAULT_VIEW };
        return;
      }
      const cur = live.value;
      if (cur.x === next.x && cur.y === next.y && cur.zoom === next.zoom) return;
      live.value = { x: next.x, y: next.y, zoom: next.zoom };
    },
    { immediate: true }
  );

  /**
   * 视口写入 page.view 后立刻 markStruct：标脏给自动保存。
   * 持久化按模式分流：后台通防抖写后台（禁 localStorage），
   * 草稿模式落 localStorage 草稿。20260922-chenweihua / 20260930 增加后台同步
   * / 20261001 后台优先策略
   */
  function persistView(pageId: string, value: ViewState) {
    const projectId = document.doc?.id ?? '';
    persistViewSession(projectId, pageId, value);
    document.markStruct();
    notifyViewportPersisted();
  }

  /** 本帧已经叠过、还没画上去的视图。拖动中的 gesture 优先，避免缩放把平移盖掉。 */
  function draft(): ViewState {
    return gesture ?? pending ?? live.value;
  }

  /** 画布跟手读这个。拖动中它不等于 view，所以不会触发节点重绘。 */
  function peek(): ViewState {
    return gesture ?? pending ?? live.value;
  }

  function isPreviewing(): boolean {
    return gesture !== null;
  }

  /**
   * 拖动中的临时视图。只改内存，不改 live、不 markStruct。
   * 调用方自己把 transform 写到 DOM 上。
   */
  function preview(next: ViewState) {
    gesture = { x: next.x, y: next.y, zoom: next.zoom };
  }

  /** 松手或滚轮停住：把临时视图交回 live，并立刻标脏落库。 */
  function commitPreview() {
    const value = gesture;
    if (!value) return;
    gesture = null;
    const cur = live.value;
    if (cur.x === value.x && cur.y === value.y && cur.zoom === value.zoom) return;
    const page = document.currentPage;
    if (page) page.view = { x: value.x, y: value.y, zoom: value.zoom };
    live.value = { x: value.x, y: value.y, zoom: value.zoom };
    if (page) persistView(page.id, live.value);
  }

  /**
   * 写入当前页，并让画布在下一帧跟上。
   * persist:false 时只改 live/page.view + session，不 markStruct（导图 Tab 跟进用）。
   * 20260923-chenweihua
   */
  function apply(next: ViewState, opts?: { persist?: boolean }) {
    gesture = null;
    pending = { x: next.x, y: next.y, zoom: next.zoom };
    if (opts?.persist === false) {
      if (!frame) pendingPersist = false;
    } else {
      pendingPersist = true;
    }
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const value = pending;
      const doPersist = pendingPersist;
      pending = null;
      pendingPersist = true;
      if (!value) return;
      const page = document.currentPage;
      if (page) page.view = { x: value.x, y: value.y, zoom: value.zoom };
      const cur = live.value;
      if (cur.x === value.x && cur.y === value.y && cur.zoom === value.zoom) return;
      live.value = { x: value.x, y: value.y, zoom: value.zoom };
      if (!page) return;
      if (doPersist) {
        persistView(page.id, live.value);
      } else {
        // persist:false（导图跟进）不改文档版本，但视口仍要持久化：
        // 后台通走后台防抖，草稿模式落本地草稿。20261001-chenweihua
        persistViewSession(document.doc?.id ?? '', page.id, live.value);
      }
    });
  }

  /**
   * 从当前页 page.view 强制抄进 live（载入叠本地缓存后调用，不依赖 watch 时序）。
   * 20260922-chenweihua
   */
  function hydrateFromDocument() {
    gesture = null;
    pending = null;
    pendingPersist = true;
    const next = pageView();
    if (!next) {
      live.value = { ...DEFAULT_VIEW };
      return;
    }
    live.value = { x: next.x, y: next.y, zoom: next.zoom };
  }

  /**
   * 以某个容器局部点为锚点缩放。
   * 组件把光标位置换算成局部坐标传进来 —— store 不碰 DOM，这条边界不能破。
   */
  function zoomTo(nextZoom: number, localX: number, localY: number) {
    apply(zoomAt(draft(), { x: localX, y: localY }, nextZoom));
  }

  /** 以视口中心为锚点做步进缩放（顶栏按钮与缩放快捷键走这里） */
  function zoomStep(direction: 1 | -1) {
    const current = draft();
    const next = direction > 0 ? current.zoom * ZOOM_STEP : current.zoom / ZOOM_STEP;
    apply(zoomAt(current, { x: size.value.width / 2, y: size.value.height / 2 }, next));
  }

  /**
   * 视图复位：比例回到 100%，并让画布重新落在视口正中（底栏「恢复」按钮）。
   *
   * 不复用 zoomTo(1, 视口中心)：那条只是换个锚点把比例拉回 100%，
   * 画布已被平移到视口外时它照样停在原地 —— 复位要的是「一键把画布找回来」，
   * 所以位置按画布尺寸重算，与当前平移量无关。
   * 尺寸没就绪（画布未挂载 / 文档未加载）时退化为只复位比例，
   * 避免除零算出 NaN 变换把画布甩到无穷远。
   * 20261002-chenweihua
   */
  function zoomReset() {
    const canvas = document.currentCanvas;
    const width = canvas?.width ?? document.doc?.width ?? 0;
    const height = canvas?.height ?? document.doc?.height ?? 0;
    if (size.value.width <= 0 || size.value.height <= 0 || width <= 0 || height <= 0) {
      zoomTo(1, size.value.width / 2, size.value.height / 2);
      return;
    }
    apply({ zoom: 1, x: size.value.width / 2 - width / 2, y: size.value.height / 2 - height / 2 });
  }

  /**
   * 按百分比设缩放（底栏输入 / 滚轮）。以视口中心为锚点。
   * 20260918-chenweihua
   */
  function setZoomPercent(percent: number) {
    if (!Number.isFinite(percent)) return;
    zoomTo(percentToZoom(percent), size.value.width / 2, size.value.height / 2);
  }

  /** 平移。dx/dy 是屏幕像素。persist:false 不抬 document.version。20260923-chenweihua */
  function panBy(dx: number, dy: number, opts?: { persist?: boolean }) {
    const current = draft();
    apply({ x: current.x + dx, y: current.y + dy, zoom: current.zoom }, opts);
  }

  /** 把整块画布适配进视口（首次进入画布时使用）。尺寸未就绪时跳过，避免算出 NaN */
  function fitToCanvas(canvas: ContainerSize) {
    if (size.value.width <= 0 || size.value.height <= 0) return;
    apply(fitRect({ left: 0, top: 0, width: canvas.width, height: canvas.height }, size.value));
  }

  /** 把任意世界矩形适配进视口（缩放到选区） */
  function fitToRect(rect: Rect) {
    if (size.value.width <= 0 || size.value.height <= 0) return;
    if (rect.width <= 0 || rect.height <= 0) return;
    apply(fitRect(rect, size.value));
  }

  /** 把世界点移到视口中心（迷你地图点击/拖拽）。 */
  function centerOn(worldX: number, worldY: number) {
    if (!Number.isFinite(worldX) || !Number.isFinite(worldY)) return;
    if (size.value.width <= 0 || size.value.height <= 0) return;
    const current = draft();
    const zoom = current.zoom > 0 ? current.zoom : 1;
    apply({
      x: size.value.width / 2 - worldX * zoom,
      y: size.value.height / 2 - worldY * zoom,
      zoom
    });
  }

  function ensureWorldRectVisibleNow(rect: Rect, padScreen: number): boolean {
    if (size.value.width <= 0 || size.value.height <= 0) return false;
    if (rect.width <= 0 || rect.height <= 0) return true;
    const v = draft();
    const zoom = v.zoom > 0 ? v.zoom : 1;
    const left = rect.left * zoom + v.x;
    const top = rect.top * zoom + v.y;
    const right = left + rect.width * zoom;
    const bottom = top + rect.height * zoom;
    let dx = 0;
    let dy = 0;
    if (left < padScreen) dx = padScreen - left;
    else if (right > size.value.width - padScreen) dx = size.value.width - padScreen - right;
    if (top < padScreen) dy = padScreen - top;
    else if (bottom > size.value.height - padScreen) dy = size.value.height - padScreen - bottom;
    if (dx !== 0 || dy !== 0) panBy(dx, dy, { persist: false });
    return true;
  }

  /**
   * 世界矩形若不在视口内，仅平移（不改 zoom、不 markStruct）。
   * size 未就绪时 rAF 再试一次。20260923-chenweihua
   */
  function ensureWorldRectVisible(rect: Rect, padScreen = 48) {
    if (ensureWorldRectVisibleNow(rect, padScreen)) return;
    if (typeof requestAnimationFrame === 'undefined') return;
    requestAnimationFrame(() => {
      ensureWorldRectVisibleNow(rect, padScreen);
    });
  }

  /**
   * 后台恢复（草稿模式 → 在线）：把本项目全部视口草稿整体上推后台并清除。
   *
   * 草稿模式期间平移缩放只落 localStorage（本地草稿），后台恢复后这些本机视口
   * 必须同步到后台才跨设备可见；清掉草稿避免下次再推（重复推无害，但保持数据干净）。
   * 上推失败保留草稿 —— 下次恢复在线或加载流程还会再推，值不丢。
   * 2026-10-01 chenweihua
   */
  watch(isLocalDraftMode, isLocal => {
    if (isLocal) return;
    const projectId = document.doc?.id;
    if (!projectId) return;
    // 解构出的 view 与外层「画布视图」computed 重名，改名避免遮蔽后者
    for (const { pageId, view: sessionView } of listViewSessions(projectId)) {
      studioViewSessionHttp
        .saveViewSession(projectId, pageId, sessionView)
        .then(() => removeViewSession(projectId, pageId))
        .catch(() => undefined);
    }
  });

  bindViewportPageHideFlush();

  return {
    size,
    view,
    zoomPercent,
    canZoomIn,
    canZoomOut,
    setSize,
    apply,
    zoomTo,
    zoomStep,
    zoomReset,
    setZoomPercent,
    panBy,
    peek,
    preview,
    commitPreview,
    isPreviewing,
    hydrateFromDocument,
    centerOn,
    ensureWorldRectVisible,
    fitToCanvas,
    fitToRect
  };
});
