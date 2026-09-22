/**
 * Alt 悬停量测会话。
 *
 * 依赖：core/measure.ts、core/spatial.ts、core/geometry.ts、core/coords.ts
 * 被依赖：engine/dom/CanvasDom.vue
 * 约束：
 *   1. 结果放普通对象，不进响应式 —— 与 useSnapEngine 同一条铁律（文档 09 §4-P1）。
 *   2. 拖拽 / 参考线拖动 / 输入态时不量测（文档 16 §3.2）；Alt 拖动四边距改由 snap 帧画。
 *   3. 松 Alt 立即 clear，禁止残影。
 *   4. 按住 Alt 时画选区/悬停对象到画布四边距。20260922-chenweihua
 *
 * 20260918-chenweihua
 */

import { onScopeDispose } from 'vue';
import { clientToWorld } from '../core/coords';
import type { ContainerBox } from '../core/coords';
import { boxRect, unionRects } from '../core/geometry';
import { computeMeasure } from '../core/measure';
import { buildSpatialIndex, hitTopIdAt } from '../core/spatial';
import type { SpatialIndex } from '../core/spatial';
import type { GapMark, Point, Rect } from '../types/geometry';
import type { NodeBox, ViewState } from '../types/schema';

export interface MeasureFrame {
  gaps: GapMark[];
}

export interface UseMeasureHoverOptions {
  getViewportEl: () => HTMLElement | null;
  getView: () => ViewState;
  /** 可见节点（已过滤 hidden）；无共享索引时用于自建 */
  getNodes: () => NodeBox[];
  /**
   * 与 CanvasDom 点命中共用同一份网格，避免 version 变更时建两遍索引。
   * 返回 null 时回落 getNodes 自建。
   */
  getSharedSpatial?: () => {
    index: SpatialIndex;
    byId: Map<string, NodeBox>;
    zOrder: Map<string, number>;
  } | null;
  getSelectedIds: () => string[];
  /** 画布世界矩形，供 Alt 四边距。20260922-chenweihua */
  getPageRect: () => Rect;
  isBusy: () => boolean;
  /** 预览等场景彻底关掉量测监听。20260923-chenweihua */
  isEnabled?: () => boolean;
  onInvalidate: () => void;
}

export interface UseMeasureHoverReturn {
  frame: MeasureFrame;
  /** 供外部在 document.version 变化时重建索引 */
  rebuildIndex: () => void;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export function useMeasureHover(options: UseMeasureHoverOptions): UseMeasureHoverReturn {
  const frame: MeasureFrame = { gaps: [] };

  let altDown = false;
  let pointerWorld: Point | null = null;
  let index = buildSpatialIndex([]);
  let boxesById = new Map<string, NodeBox>();
  let zOrder = new Map<string, number>();

  function rebuildIndex() {
    const shared = options.getSharedSpatial?.() ?? null;
    if (shared) {
      index = shared.index;
      boxesById = shared.byId;
      zOrder = shared.zOrder;
      return;
    }
    const nodes = options.getNodes();
    boxesById = new Map(nodes.map(n => [n.id, n]));
    zOrder = new Map(nodes.map((n, i) => [n.id, i]));
    index = buildSpatialIndex(nodes);
  }

  function clear() {
    if (frame.gaps.length === 0) return;
    frame.gaps = [];
    options.onInvalidate();
  }

  function referenceRect(): Rect | null {
    const ids = options.getSelectedIds();
    if (ids.length === 0) return null;
    const rects: Rect[] = [];
    for (const id of ids) {
      const box = boxesById.get(id);
      if (box) rects.push(boxRect(box));
    }
    return unionRects(rects);
  }

  /**
   * 取指针下最顶层对象（zIndex 最大 = ordered 列表靠后）。
   * 点查询走空间索引；精判用 rectContainsPoint。
   */
  function hitTopmost(world: Point): NodeBox | null {
    const id = hitTopIdAt(index, world, { byId: boxesById, zOrder });
    return id ? (boxesById.get(id) ?? null) : null;
  }

  function refresh() {
    if (!altDown || options.isBusy() || isTypingTarget(document.activeElement)) {
      clear();
      return;
    }
    const page = options.getPageRect();
    const reference = referenceRect();

    // 刚按下 Alt、指针尚未移动：有选区就画四边距。20260922-chenweihua
    if (!pointerWorld) {
      const next = computeMeasure({ reference, target: null, page });
      if (next.length === 0) {
        clear();
        return;
      }
      frame.gaps = next;
      options.onInvalidate();
      return;
    }

    const hit = hitTopmost(pointerWorld);
    if (!hit) {
      const next = computeMeasure({ reference, target: null, page });
      if (next.length === 0) {
        clear();
        return;
      }
      frame.gaps = next;
      options.onInvalidate();
      return;
    }

    const selected = new Set(options.getSelectedIds());
    const target = boxRect(hit);
    let ref = reference;
    if (ref && selected.has(hit.id) && selected.size === 1) {
      ref = target;
    }
    frame.gaps = computeMeasure({ reference: ref, target, page });
    options.onInvalidate();
  }

  function readWorld(event: PointerEvent | MouseEvent): Point | null {
    const el = options.getViewportEl();
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const box: ContainerBox = { left: rect.left, top: rect.top };
    return clientToWorld({ x: event.clientX, y: event.clientY }, box, options.getView());
  }

  function onKeyDown(event: KeyboardEvent) {
    if (options.isEnabled && !options.isEnabled()) return;
    if (event.code !== 'AltLeft' && event.code !== 'AltRight') return;
    if (event.repeat) return;
    altDown = true;
    rebuildIndex();
    refresh();
  }

  function onKeyUp(event: KeyboardEvent) {
    if (event.code !== 'AltLeft' && event.code !== 'AltRight') return;
    altDown = false;
    clear();
  }

  function onPointerMove(event: PointerEvent) {
    if (options.isEnabled && !options.isEnabled()) return;
    if (!altDown) return;
    // Alt+其它修饰时不量测（留给对齐快捷键）
    if (event.ctrlKey || event.metaKey || event.shiftKey) {
      clear();
      return;
    }
    pointerWorld = readWorld(event);
    refresh();
  }

  function onBlur() {
    altDown = false;
    clear();
  }

  // 预览等关闭量测时不挂监听，避免无用开销。20260923-chenweihua
  if (!options.isEnabled || options.isEnabled()) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('blur', onBlur);
    onScopeDispose(() => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('blur', onBlur);
    });
  }

  return { frame, rebuildIndex };
}
