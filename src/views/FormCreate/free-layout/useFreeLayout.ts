/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * 20261215-chenweihua：表单设计器「自由布局」交互层。
 *
 * 做法：画布仍然由现有 form-create（DragBox + DragTool）渲染，本文件只负责
 *   1. 把可定位项的 DOM 外壳改成绝对定位（直接写 style，绕开 form-create 的重渲染）；
 *   2. 自己接管指针事件：点选、多选、拖动、八向缩放；
 *   3. 吸附/对齐直接复用 Studio 的纯算法（core/snap、core/align、core/arrange），
 *      不引入 Studio 的 store、渲染层与后端；
 *   4. 落点写回字段规则的 `layout`，撤销栈仍走设计器原有的 addOperationRecord。
 *
 * 关闭自由布局时本层完全不介入（enabled=false 时不挂监听、不写 DOM），
 * 原设计器行为逐字不变。
 */
import { nextTick, reactive, ref, shallowRef, watch } from 'vue';
import { buildAlignIndex } from '@/views/studio/core/align';
import { resolveResizeSnap, resolveSnap } from '@/views/studio/core/snap';
import type { AlignIndex, ResizeSide } from '@/views/studio/core/snap';
import { alignItems, distributeItems, unionRect } from '@/views/studio/core/arrange';
import type { AlignMode, DistributeAxis } from '@/views/studio/core/arrange';
import { arrowDirection } from '@/views/studio/core/nudge';
import type { GuideLine, Rect } from '@/views/studio/types/geometry';
import type { NodeBox, ViewState } from '@/views/studio/types/schema';
import { DEFAULT_ITEM_HEIGHT, readLayout, rectOf, roundRect, stackLayouts, writeLayout } from './layout';
import type { LayoutRect } from './layout';

/** 自由布局不做缩放，视口恒为 1:1（吸附阈值按屏幕像素 ÷ zoom 换算） */
const VIEW: ViewState = { x: 0, y: 0, zoom: 1 };

const DRAG_THRESHOLD = 3;
const MIN_SIZE = 24;
const NUDGE_STEP = 1;
const NUDGE_STEP_FAST = 10;

/** 网格间距可选项（世界坐标 px） */
export const GRID_SIZE_OPTIONS = [4, 8, 16, 24];

/** 偏好落本地即可：这是「编辑器手感」，不该跟着表单内容走，也不该改后端 */
const PREFS_KEY = 'fc-free-layout-prefs';

export interface FreePrefs {
  /** 是否在画布上画网格（纯显示，不影响吸附） */
  showGrid: boolean;
  /** 是否吸附对齐线（参考线）。与 snapToGrid 互斥且网格优先 */
  snapToGuide: boolean;
  /** 是否吸附网格 */
  snapToGrid: boolean;
  /** 网格间距（世界坐标 px） */
  gridSize: number;
}

/**
 * 默认与 Studio 一致：对齐线吸附开、网格吸附关。
 *
 * 「吸附对齐线」与「吸附网格」互斥且网格优先（core/snap.ts 是
 * `if (gridEnabled) … else if (guideEnabled)`），所以默认必须是 guide=true / grid=false 这一组：
 * 两者同真会出现「两个开关都亮但只有网格生效」，两者同假等于默认不吸附。
 */
const DEFAULT_PREFS: FreePrefs = {
  showGrid: false,
  snapToGuide: true,
  snapToGrid: false,
  gridSize: 8
};

function readPrefs(): FreePrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const src = JSON.parse(raw) as Partial<FreePrefs>;
    return {
      showGrid: typeof src.showGrid === 'boolean' ? src.showGrid : DEFAULT_PREFS.showGrid,
      snapToGuide: typeof src.snapToGuide === 'boolean' ? src.snapToGuide : DEFAULT_PREFS.snapToGuide,
      snapToGrid: typeof src.snapToGrid === 'boolean' ? src.snapToGrid : DEFAULT_PREFS.snapToGrid,
      gridSize: typeof src.gridSize === 'number' && src.gridSize > 0 ? src.gridSize : DEFAULT_PREFS.gridSize
    };
  } catch {
    // 隐私模式 / 手改坏 JSON：按默认值走，不因为读偏好把画布搞崩
    return { ...DEFAULT_PREFS };
  }
}

export interface FreeEntry {
  /** 字段规则的 _fc_id，作为选中与回写的唯一标识 */
  id: string;
  /** 顶层项（设计器里是 DragTool 壳） */
  item: any;
  /** 真实字段规则，layout 挂在它上面 */
  fieldRule: any;
}

export interface FreeLayoutHost {
  container: () => HTMLElement | null;
  entries: () => FreeEntry[];
  api: () => any;
  /** 选中某字段：交给设计器原有的 toolActive，右侧属性面板原样复用 */
  activate: (fieldRule: any) => void;
  clearActive: () => void;
  /** 记一次撤销点并刷新大纲 */
  commit: () => void;
  remove: (fieldRules: any[]) => void;
  copy: (fieldRule: any) => void;
  addMenuAt: (menu: any, x: number, y: number) => void;
  canvasWidth: () => number;
  undo: () => void;
  redo: () => void;
  /** 录入数据模式下不接管键盘与指针 */
  isInputMode: () => boolean;
}

export interface OverlayItem {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  selected: boolean;
}

interface DragState {
  mode: 'move' | 'resize';
  side: ResizeSide;
  ids: string[];
  startX: number;
  startY: number;
  rects: Map<string, LayoutRect>;
  bounds: Rect;
  alignIndex: AlignIndex;
  moved: boolean;
}

interface PaletteState {
  menu: any;
  startX: number;
  startY: number;
  moved: boolean;
  ghost: HTMLElement | null;
  over: boolean;
}

export function useFreeLayout(host: FreeLayoutHost) {
  const enabled = ref(false);
  const selectedIds = ref<string[]>([]);
  const overlayItems = shallowRef<OverlayItem[]>([]);
  const guides = shallowRef<GuideLine[]>([]);
  const readout = ref('');
  const dragging = ref(false);
  /** 网格显示 / 对齐线吸附 / 网格吸附 / 网格间距。落 localStorage，跨会话保留 */
  const prefs = reactive<FreePrefs>(readPrefs());

  watch(
    () => ({ ...prefs }),
    next => {
      if (typeof window === 'undefined') return;
      try {
        window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // 存不下就算了：偏好丢失只影响手感，不该打断设计
      }
    },
    { deep: true }
  );

  /** 拖拽中的临时矩形：只写 DOM，不进 rule，避免每帧触发 form-create 重渲染 */
  const transient = new Map<string, LayoutRect>();
  let drag: DragState | null = null;
  let palette: PaletteState | null = null;
  let nudgeTimer: ReturnType<typeof setTimeout> | null = null;
  let attached = false;

  function entries(): FreeEntry[] {
    return host.entries();
  }

  function entryById(id: string): FreeEntry | undefined {
    return entries().find(entry => entry.id === id);
  }

  function currentRect(id: string): LayoutRect | null {
    const temp = transient.get(id);
    if (temp) return temp;
    const entry = entryById(id);
    return entry ? readLayout(entry.fieldRule) : null;
  }

  function getRootBox(): HTMLElement | null {
    const con = host.container();
    if (!con) return null;
    return (
      (con.querySelector('.el-form > .fc-form-row > ._fd-drag-box') as HTMLElement | null) ||
      (con.querySelector('._fd-drag-box') as HTMLElement | null)
    );
  }

  /**
   * 逐项解析 DOM：优先用 form-create 的 api.el（按 ctx 精确取），拿不到再按顺序兜底。
   * 顺序兜底要求 vuedraggable 严格按数组顺序渲染——自由布局下根容器已禁用排序，成立。
   */
  function resolveEls(list: FreeEntry[]): (HTMLElement | null)[] {
    const api = host.api();
    const rootBox = getRootBox();
    const domItems = rootBox
      ? (Array.from(rootBox.children) as HTMLElement[]).filter(el => el.classList.contains('_fc-draggable-item'))
      : [];
    return list.map((entry, index) => {
      const rule = entry.item && entry.item.type === 'DragTool' ? entry.item : entry.fieldRule;
      // eslint-disable-next-line no-underscore-dangle -- form-create 把上下文挂在 rule.__fc__ 上
      const ctx = rule && rule.__fc__;
      const ctxId = ctx && ctx.id;
      if (api && ctxId && typeof api.el === 'function') {
        const vm = api.el(ctxId);
        const el = vm && (vm.$el || (typeof HTMLElement !== 'undefined' && vm instanceof HTMLElement ? vm : null));
        if (el) return el as HTMLElement;
      }
      const wrap = domItems[index];
      return wrap ? (wrap.firstElementChild as HTMLElement) : null;
    });
  }

  function applyRect(el: HTMLElement, rect: LayoutRect) {
    el.style.position = 'absolute';
    el.style.left = `${rect.x}px`;
    el.style.top = `${rect.y}px`;
    el.style.width = `${rect.w}px`;
    el.style.height = `${rect.h}px`;
    el.style.boxSizing = 'border-box';
  }

  function refreshOverlay() {
    const selected = new Set(selectedIds.value);
    overlayItems.value = entries()
      .map(entry => {
        const rect = currentRect(entry.id);
        if (!rect) return null;
        return { id: entry.id, ...rect, selected: selected.has(entry.id) };
      })
      .filter(Boolean) as OverlayItem[];
  }

  /** 把当前矩形写进 DOM，并撑开画布高度 */
  function applyDom() {
    if (!enabled.value) return;
    const list = entries();
    const els = resolveEls(list);
    let maxBottom = 0;
    list.forEach((entry, index) => {
      const rect = currentRect(entry.id);
      const el = els[index];
      if (!rect) return;
      maxBottom = Math.max(maxBottom, rect.y + rect.h);
      if (el) applyRect(el, rect);
    });
    const rootBox = getRootBox();
    if (rootBox) {
      rootBox.style.position = 'relative';
      rootBox.style.height = `${Math.max(maxBottom + 160, 480)}px`;
    }
    refreshOverlay();
  }

  /**
   * 首次进入自由布局：给没有 layout 的项按渲染高度自上而下排布。
   * 必须在应用绝对定位之前调用（此时元素还在文档流里，offsetHeight 才是自然高度）。
   */
  function initMissingLayouts() {
    const list = entries();
    const els = resolveEls(list);
    const missing = list.filter(entry => !readLayout(entry.fieldRule));
    if (!missing.length) return;
    const heights = missing.map(entry => {
      const index = list.indexOf(entry);
      const el = els[index];
      const height = el ? el.offsetHeight : 0;
      return height > 0 ? height : DEFAULT_ITEM_HEIGHT;
    });
    const rects = stackLayouts(heights, host.canvasWidth());
    missing.forEach((entry, index) => writeLayout(entry.fieldRule, roundRect(rects[index])));
  }

  function sync() {
    if (!enabled.value) return;
    applyDom();
  }

  function nodeBoxes(excludeIds: string[] = []): NodeBox[] {
    const exclude = new Set(excludeIds);
    const boxes: NodeBox[] = [];
    entries().forEach(entry => {
      if (exclude.has(entry.id)) return;
      const rect = currentRect(entry.id);
      if (!rect) return;
      boxes.push({ id: entry.id, ...rectOf(rect) });
    });
    return boxes;
  }

  function selectIds(ids: string[], activate = true) {
    selectedIds.value = ids;
    const entry = ids.length === 1 ? entryById(ids[0]) : undefined;
    if (entry && activate) host.activate(entry.fieldRule);
    refreshOverlay();
  }

  function clearSelection() {
    selectedIds.value = [];
    refreshOverlay();
  }

  function selectAll() {
    selectIds(
      entries().map(entry => entry.id),
      false
    );
  }

  function entryFromTarget(target: HTMLElement): { entry: FreeEntry; el: HTMLElement } | null {
    const list = entries();
    const els = resolveEls(list);
    for (let i = 0; i < list.length; i += 1) {
      const el = els[i];
      if (el && el.contains(target)) return { entry: list[i], el };
    }
    return null;
  }

  /**
   * 注意：名字不能叫 buildAlignIndex——那会遮蔽上面从 Studio 导入的同名函数，
   * 变成自己调自己（无限递归后在 new Set(对象) 处抛错，拖拽静默失效）。
   */
  function makeAlignIndex(ids: string[], bounds: Rect): AlignIndex {
    const con = host.container();
    return buildAlignIndex({
      nodes: nodeBoxes(ids),
      draggingIds: ids,
      dragBox: bounds,
      viewSize: { width: con ? con.clientWidth : 1200, height: con ? con.clientHeight : 800 }
    });
  }

  function startDrag(options: { mode: 'move' | 'resize'; ids: string[]; side: ResizeSide; event: PointerEvent }) {
    const { mode, ids, side, event } = options;
    const rects = new Map<string, LayoutRect>();
    ids.forEach(id => {
      const rect = currentRect(id);
      if (rect) rects.set(id, { ...rect });
    });
    if (!rects.size) return;
    const bounds = unionRect([...rects.values()].map(rectOf));
    if (!bounds) return;
    drag = {
      mode,
      side,
      ids,
      startX: event.clientX,
      startY: event.clientY,
      rects,
      bounds,
      alignIndex: makeAlignIndex(ids, bounds),
      moved: false
    };
    dragging.value = true;
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  }

  function onPointerMove(event: PointerEvent) {
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
    drag.moved = true;

    // 按住 Alt 临时抑制全部吸附（与 Studio 一致），方便把对象「硬拖」到任意位置
    const suppress = event.altKey;
    const guideEnabled = prefs.snapToGuide && !suppress;
    const gridEnabled = prefs.snapToGrid && !suppress;
    const gridSize = prefs.gridSize;
    if (drag.mode === 'move') {
      const raw: Rect = {
        left: drag.bounds.left + dx,
        top: drag.bounds.top + dy,
        width: drag.bounds.width,
        height: drag.bounds.height
      };
      const decision = resolveSnap({
        box: raw,
        alignIndex: drag.alignIndex,
        spacingIndex: null,
        view: VIEW,
        guideEnabled,
        gridEnabled,
        gridSize
      });
      const fx = dx + decision.dx;
      const fy = dy + decision.dy;
      drag.ids.forEach(id => {
        const base = drag!.rects.get(id);
        if (base) transient.set(id, { x: base.x + fx, y: base.y + fy, w: base.w, h: base.h });
      });
      guides.value = decision.lines;
      readout.value = `${Math.round(raw.left + decision.dx)}, ${Math.round(raw.top + decision.dy)}`;
    } else {
      const id = drag.ids[0];
      const base = drag.rects.get(id);
      if (!base) return;
      const next = resizeRect({ base, side: drag.side, dx, dy });
      const decision = resolveResizeSnap({
        side: drag.side,
        box: rectOf(next),
        alignIndex: drag.alignIndex,
        view: VIEW,
        guideEnabled,
        gridEnabled,
        gridSize,
        minSize: MIN_SIZE
      });
      const final: LayoutRect = {
        x: next.x + decision.dLeft,
        y: next.y + decision.dTop,
        w: next.w + decision.dWidth,
        h: next.h + decision.dHeight
      };
      transient.set(id, final);
      guides.value = decision.lines;
      readout.value = `${Math.round(final.w)} × ${Math.round(final.h)}`;
    }
    applyDom();
  }

  function onPointerUp() {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    const state = drag;
    drag = null;
    dragging.value = false;
    guides.value = [];
    readout.value = '';
    if (!state || !state.moved) {
      transient.clear();
      return;
    }
    state.ids.forEach(id => {
      const rect = transient.get(id);
      const entry = entryById(id);
      if (rect && entry) writeLayout(entry.fieldRule, roundRect(rect));
    });
    transient.clear();
    applyDom();
    host.commit();
  }

  function resizeRect(options: { base: LayoutRect; side: ResizeSide; dx: number; dy: number }): LayoutRect {
    const { side, dx, dy } = options;
    let { x, y, w, h } = options.base;
    if (side.includes('left')) {
      const nextX = Math.min(x + dx, x + w - MIN_SIZE);
      w += x - nextX;
      x = nextX;
    }
    if (side.includes('right')) w = Math.max(MIN_SIZE, w + dx);
    if (side.includes('top')) {
      const nextY = Math.min(y + dy, y + h - MIN_SIZE);
      h += y - nextY;
      y = nextY;
    }
    if (side.includes('bottom')) h = Math.max(MIN_SIZE, h + dy);
    return { x, y, w, h };
  }

  function onPointerDown(event: PointerEvent) {
    if (!enabled.value || host.isInputMode()) return;
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (!target || target.closest('.fc-free-toolbar, .fc-free-handle')) return;
    const hit = entryFromTarget(target);
    if (!hit) {
      clearSelection();
      host.clearActive();
      return;
    }
    event.preventDefault();
    const id = hit.entry.id;
    let ids: string[];
    if (event.shiftKey) {
      ids = selectedIds.value.includes(id) ? selectedIds.value.filter(item => item !== id) : [...selectedIds.value, id];
    } else {
      ids = selectedIds.value.includes(id) ? [...selectedIds.value] : [id];
    }
    selectIds(ids);
    if (!ids.length) return;
    startDrag({ mode: 'move', ids, side: 'right', event });
  }

  function startResize(side: ResizeSide, event: PointerEvent) {
    if (!enabled.value || selectedIds.value.length !== 1) return;
    event.preventDefault();
    event.stopPropagation();
    startDrag({ mode: 'resize', ids: [...selectedIds.value], side, event });
  }

  function commitLater() {
    if (nudgeTimer) clearTimeout(nudgeTimer);
    nudgeTimer = setTimeout(() => {
      nudgeTimer = null;
      host.commit();
    }, 400);
  }

  function writeRects(rects: Map<string, LayoutRect>, commit = true) {
    rects.forEach((rect, id) => {
      const entry = entryById(id);
      if (entry) writeLayout(entry.fieldRule, roundRect(rect));
    });
    applyDom();
    if (commit) host.commit();
  }

  const NUDGE_DELTA: Record<'left' | 'right' | 'up' | 'down', [number, number]> = {
    left: [-1, 0],
    right: [1, 0],
    up: [0, -1],
    down: [0, 1]
  };

  function nudge(direction: 'left' | 'right' | 'up' | 'down', fast: boolean) {
    if (!selectedIds.value.length) return;
    const step = fast ? NUDGE_STEP_FAST : NUDGE_STEP;
    const [ux, uy] = NUDGE_DELTA[direction];
    const dx = ux * step;
    const dy = uy * step;
    const rects = new Map<string, LayoutRect>();
    selectedIds.value.forEach(id => {
      const rect = currentRect(id);
      if (rect) rects.set(id, { x: rect.x + dx, y: rect.y + dy, w: rect.w, h: rect.h });
    });
    rects.forEach((rect, id) => transient.set(id, rect));
    applyDom();
    transient.clear();
    writeRects(rects, false);
    commitLater();
  }

  function arrangeItems() {
    return selectedIds.value
      .map(id => {
        const rect = currentRect(id);
        return rect ? { id, rect: rectOf(rect), locked: false } : null;
      })
      .filter(Boolean) as { id: string; rect: Rect; locked: boolean }[];
  }

  function align(mode: AlignMode) {
    const items = arrangeItems();
    if (items.length < 2) return;
    const frame = unionRect(items.map(item => item.rect));
    if (!frame) return;
    const moves = alignItems(items, mode, frame);
    const rects = new Map<string, LayoutRect>();
    moves.forEach(move => {
      const item = items.find(entry => entry.id === move.id);
      if (item) rects.set(move.id, { x: move.left, y: move.top, w: item.rect.width, h: item.rect.height });
    });
    writeRects(rects);
  }

  function distribute(axis: DistributeAxis) {
    const items = arrangeItems();
    if (items.length < 3) return;
    const moves = distributeItems(items, axis);
    const rects = new Map<string, LayoutRect>();
    moves.forEach(move => {
      const item = items.find(entry => entry.id === move.id);
      if (item) rects.set(move.id, { x: move.left, y: move.top, w: item.rect.width, h: item.rect.height });
    });
    writeRects(rects);
  }

  function removeSelected() {
    const rules = selectedIds.value.map(id => entryById(id)?.fieldRule).filter(Boolean);
    if (!rules.length) return;
    clearSelection();
    host.remove(rules);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!enabled.value || host.isInputMode()) return;
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    const isMod = event.ctrlKey || event.metaKey;
    const direction = arrowDirection(event.key);
    if (direction) {
      event.preventDefault();
      event.stopImmediatePropagation();
      nudge(direction, event.shiftKey);
      return;
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      if (!selectedIds.value.length) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      removeSelected();
      return;
    }
    if (isMod && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.shiftKey) host.redo();
      else host.undo();
      return;
    }
    if (isMod && event.key.toLowerCase() === 'a') {
      event.preventDefault();
      event.stopImmediatePropagation();
      selectAll();
      return;
    }
    if (event.key === 'Escape') {
      clearSelection();
      host.clearActive();
    }
  }

  /**
   * 组件面板 → 自由画布的拖入。
   *
   * 设计器的 vuedraggable 走 Sortable 的 fallback 模式（面板项 draggable="false"，
   * 开关前后都一样），全程不派发原生 dragstart / dragover / drop，
   * 所以挂在原生 DnD 上的处理器永远不会触发。自由布局下改用自建指针拖拽：
   * mousedown 时拦掉 Sortable（否则它会自己起一个拖拽并和我们的幽灵层打架），
   * 之后用 pointermove 跟一个幽灵元素，pointerup 落在画布内就按落点建字段。
   */
  function startPaletteDrag(menu: any, event: MouseEvent) {
    if (!enabled.value || host.isInputMode() || !menu) return;
    palette = { menu, startX: event.clientX, startY: event.clientY, moved: false, ghost: null, over: false };
    window.addEventListener('pointermove', onPaletteMove);
    window.addEventListener('pointerup', onPaletteUp);
  }

  function isOverCanvas(clientX: number, clientY: number): boolean {
    const con = host.container();
    if (!con) return false;
    const box = con.getBoundingClientRect();
    return clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom;
  }

  function onPaletteMove(event: PointerEvent) {
    const state = palette;
    if (!state) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.moved) {
      if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
      state.moved = true;
      const ghost = document.createElement('div');
      ghost.className = 'fc-free-ghost';
      ghost.textContent = String(state.menu.label || state.menu.name || '');
      document.body.appendChild(ghost);
      state.ghost = ghost;
    }
    if (state.ghost) {
      state.ghost.style.transform = `translate(${event.clientX + 12}px, ${event.clientY + 12}px)`;
    }
    state.over = isOverCanvas(event.clientX, event.clientY);
    if (state.ghost) state.ghost.classList.toggle('is-over', state.over);
  }

  function onPaletteUp(event: PointerEvent) {
    const state = palette;
    palette = null;
    window.removeEventListener('pointermove', onPaletteMove);
    window.removeEventListener('pointerup', onPaletteUp);
    if (state && state.ghost) state.ghost.remove();
    if (!state || !state.moved || !state.over) return;
    const point = clientToCanvas(event.clientX, event.clientY);
    host.addMenuAt(state.menu, Math.max(0, point.x - 120), Math.max(0, point.y - 20));
  }

  function clientToCanvas(clientX: number, clientY: number): { x: number; y: number } {
    const rootBox = getRootBox();
    const box = rootBox ? rootBox.getBoundingClientRect() : { left: 0, top: 0 };
    return { x: Math.round(clientX - box.left), y: Math.round(clientY - box.top) };
  }

  /**
   * 画布里的字段是真实控件，点一下就会把焦点给到内部 <input>，
   * 之后方向键 / Delete 全被输入框吃掉，微移和删除静默失效。
   * pointerdown 上的 preventDefault 拦不住聚焦（只有 mousedown 能），
   * 所以这里单独在画布上拦一次。设计态本来就不需要在画布里录入，
   * 真正的录入走 inputForm 模式（isInputMode 为真时本函数直接放行）。
   */
  function onCanvasMouseDown(event: MouseEvent) {
    if (!enabled.value || host.isInputMode()) return;
    const target = event.target as HTMLElement | null;
    if (!target || target.closest('.fc-free-toolbar, .fc-free-handle')) return;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
      event.preventDefault();
    }
  }

  function attach() {
    if (attached) return;
    attached = true;
    document.addEventListener('keydown', onKeyDown, true);
    const con = host.container();
    if (con) con.addEventListener('mousedown', onCanvasMouseDown, true);
  }

  function detach() {
    if (!attached) return;
    attached = false;
    document.removeEventListener('keydown', onKeyDown, true);
    const con = host.container();
    if (con) con.removeEventListener('mousedown', onCanvasMouseDown, true);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    drag = null;
    transient.clear();
  }

  /** 进入自由布局：等 form-create 渲染完再量高度、排默认位置、套绝对定位 */
  async function enter() {
    enabled.value = true;
    attach();
    await refresh();
  }

  /** 规则树重建后（setRule / 增删字段 / 撤销重做）重新套位置 */
  async function refresh() {
    if (!enabled.value) return;
    await nextTick();
    await nextTick();
    initMissingLayouts();
    applyDom();
  }

  function exit() {
    enabled.value = false;
    detach();
    if (palette) {
      if (palette.ghost) palette.ghost.remove();
      palette = null;
      window.removeEventListener('pointermove', onPaletteMove);
      window.removeEventListener('pointerup', onPaletteUp);
    }
    clearSelection();
    guides.value = [];
    readout.value = '';
  }

  return {
    enabled,
    selectedIds,
    overlayItems,
    guides,
    readout,
    dragging,
    prefs,
    gridSizeOptions: GRID_SIZE_OPTIONS,
    enter,
    exit,
    refresh,
    sync,
    clearSelection,
    selectAll,
    align,
    distribute,
    startResize,
    onPointerDown,
    startPaletteDrag,
    removeSelected
  };
}
