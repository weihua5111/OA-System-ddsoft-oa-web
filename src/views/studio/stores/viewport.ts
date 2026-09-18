/**
 * 20260917-chenweihua
 * 画布视口状态：平移量与缩放比。
 *
 * 依赖：stores/document.ts、core/coords.ts、core/constants.ts、types/schema.ts
 * 被依赖：engine/dom/CanvasDom.vue、components/Toolbar.vue、composables/useCanvasZoom.ts
 * 约束：
 *   1. 视图状态**存在页面里**（StudioPage.view），不由本 store 另持一份 ——
 *      需求要求"每页独立记忆缩放"，存两份就会出现"切页后缩放跳回 100%"的漂移。
 *      本 store 只是对当前页 view 的读写封装。
 *   2. 换算全部走 core/coords.ts 的纯函数，这里不重复实现公式，
 *      也不直接读 DOM：容器矩形由调用方传入（否则单测无法驱动）。
 *   3. 改视图会调 markStruct()，因此会触发一次自动保存 —— 这是有意的，
 *      视图属于页面数据，下次打开应该停在用户上次的位置。
 *   4. 同帧多次缩放/平移只 markStruct 一次（rAF 合并），避免滚轮把浅拷贝打满 60 次。
 */

import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { MAX_ZOOM, MIN_ZOOM, ZOOM_STEP } from '../core/constants';
import { fitRect, zoomAt } from '../core/coords';
import type { ContainerSize } from '../core/coords';
import { percentToZoom, zoomToPercent } from '../core/zoomPercent';
import type { Rect } from '../types/geometry';
import type { ViewState } from '../types/schema';
import { useDocumentStore } from './document';

/** 页面尚未加载时给一个安全值，避免画布算出 NaN 变换 */
const DEFAULT_VIEW: ViewState = { x: 0, y: 0, zoom: 1 };

export const useViewportStore = defineStore('studio-viewport', () => {
  const document = useDocumentStore();

  /**
   * 画布视口的尺寸（屏幕像素）。
   * 由画布容器挂载后与 ResizeObserver 写入 —— 顶栏的缩放按钮要以视口中心为锚点，
   * 而顶栏拿不到画布元素，只能从这里读。
   */
  const size = ref<ContainerSize>({ width: 0, height: 0 });

  /** 同帧 markStruct 合并句柄 */
  let markRaf = 0;

  function setSize(next: ContainerSize) {
    size.value = next;
  }

  /**
   * 当前页的视图状态。
   *
   * 直接查 doc 而不是走 document.currentPage：后者是 computed，
   * markStruct 之后它重算出来仍是同一个页面对象，Vue 判定「值没变」不会通知下游，
   * 缩放读数就会一直停在旧值（与 document.ts 的 orderedComponents 同一类坑）。
   */
  const view = computed<ViewState>(() => {
    const doc = document.doc;
    if (!doc) return DEFAULT_VIEW;
    const page = doc.pages.find(item => item.id === doc.currentPageId);
    return page?.view ?? DEFAULT_VIEW;
  });

  const zoomPercent = computed(() => zoomToPercent(view.value.zoom));
  const canZoomOut = computed(() => view.value.zoom > MIN_ZOOM + 1e-6);
  const canZoomIn = computed(() => view.value.zoom < MAX_ZOOM - 1e-6);

  /** 同帧多次 apply 只触发一次浅拷贝通知 */
  function scheduleMark() {
    if (markRaf) return;
    markRaf = requestAnimationFrame(() => {
      markRaf = 0;
      document.markStruct();
    });
  }

  /**
   * 写入当前页。没有当前页时静默忽略：编辑器在加载失败态下也可能收到缩放操作。
   *
   * 整对象替换而不是就地改三个字段：就地改的话 view computed 重算后返回的还是
   * 同一个引用，下游（状态栏缩放读数、画布的 transform）都不会更新。
   */
  function apply(next: ViewState) {
    const page = document.currentPage;
    if (!page) return;
    page.view = { x: next.x, y: next.y, zoom: next.zoom };
    scheduleMark();
  }

  /**
   * 以某个容器局部点为锚点缩放。
   * 组件把光标位置换算成局部坐标传进来 —— store 不碰 DOM，这条边界不能破。
   */
  function zoomTo(nextZoom: number, localX: number, localY: number) {
    apply(zoomAt(view.value, { x: localX, y: localY }, nextZoom));
  }

  /** 以视口中心为锚点做步进缩放（顶栏按钮与缩放快捷键走这里） */
  function zoomStep(direction: 1 | -1) {
    const next = direction > 0 ? view.value.zoom * ZOOM_STEP : view.value.zoom / ZOOM_STEP;
    zoomTo(next, size.value.width / 2, size.value.height / 2);
  }

  function zoomReset() {
    zoomTo(1, size.value.width / 2, size.value.height / 2);
  }

  /**
   * 按百分比设缩放（底栏输入 / 滚轮）。以视口中心为锚点。
   * 20260918-chenweihua
   */
  function setZoomPercent(percent: number) {
    if (!Number.isFinite(percent)) return;
    zoomTo(percentToZoom(percent), size.value.width / 2, size.value.height / 2);
  }

  /** 平移。dx/dy 是屏幕像素，直接叠加到 x/y 上（世界坐标不受影响） */
  function panBy(dx: number, dy: number) {
    const current = view.value;
    apply({ ...current, x: current.x + dx, y: current.y + dy });
  }

  /** 把整块画布适配进视口（首次进入画布时使用）。尺寸未就绪时跳过，避免算出 NaN */
  function fitToCanvas(canvas: ContainerSize) {
    if (size.value.width <= 0 || size.value.height <= 0) return;
    apply(fitRect({ left: 0, top: 0, width: canvas.width, height: canvas.height }, size.value));
  }

  /** 把任意世界矩形适配进视口（适应选中） */
  function fitToRect(rect: Rect) {
    if (size.value.width <= 0 || size.value.height <= 0) return;
    if (rect.width <= 0 || rect.height <= 0) return;
    apply(fitRect(rect, size.value));
  }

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
    fitToCanvas,
    fitToRect
  };
});
