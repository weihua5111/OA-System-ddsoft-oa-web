/**
 * 20260917-chenweihua
 * 框选（marquee）：在画布空白处按下并拖动，划出一块区域批量选中。
 *
 * 依赖：core/spatial.ts、core/coords.ts、core/geometry.ts、core/constants.ts、stores/selection.ts
 * 被依赖：engine/dom/CanvasDom.vue
 * 约束：
 *   1. 判定方式是相交即选（AABB 相交），不是完全包含 —— 与 Figma 的手感一致。
 *      唯一的例外是反向框选（从右下往左上拖）：此时只选完全包含在框内的对象。
 *   2. 命中走空间索引，不做全量遍历：框选会持续多帧，全量遍历的累计成本可观。
 *      索引在起手时建一次（框选期间对象不动），期间数据被删的 id 在查表时自然落空并跳过。
 *   3. 隐藏对象不参与框选（调用方在 getNodes 里过滤）；锁定对象可选但不可拖拽。
 *   4. 位移小于阈值视为点击，由外壳去清空选中 —— 不在这里做，避免"点空白"与"框选"
 *      两条语义在同一个函数里纠缠。
 */

import { onBeforeUnmount, ref } from 'vue';
import type { Ref } from 'vue';
import { MARQUEE_MIN_SIZE_SCREEN } from '../core/constants';
import { clientToWorld } from '../core/coords';
import { buildSpatialIndex } from '../core/spatial';
import { boxRect, normalizeRect, rectContainsRect, rectsIntersect } from '../core/geometry';
import type { Point, Rect } from '../types/geometry';
import type { NodeBox, ViewState } from '../types/schema';

export interface UseMarqueeOptions {
  /** 画布视口元素，用于取容器矩形做坐标换算 */
  viewport: () => HTMLElement | null;
  getView: () => ViewState;
  /** 当前可参与框选的节点（已过滤隐藏对象） */
  getNodes: () => NodeBox[];
  /** 命中测试：按下的位置是否落在某个组件上。落在组件上时不启动框选 */
  hitTest: (world: Point) => boolean;
  /** 框选结束。additive 表示按住 Shift 追加 */
  onCommit: (ids: string[], additive: boolean) => void;
}

export interface UseMarqueeReturn {
  /** 当前框选区域（世界坐标）。未在框选中时为 null */
  rect: Ref<Rect | null>;
  /** 实时命中集合，供渲染层做"已进入范围"的高亮 */
  hits: Ref<string[]>;
  /** 交给画布在 pointerdown 时调用 */
  onPointerDown: (event: PointerEvent) => void;
}

export function useMarquee(options: UseMarqueeOptions): UseMarqueeReturn {
  const rect = ref<Rect | null>(null);
  const hits = ref<string[]>([]);

  /** 起手的屏幕坐标与世界坐标。屏幕坐标用于判方向，世界坐标用于算区域 */
  let startScreen: Point | null = null;
  let startWorld: Point | null = null;
  let additive = false;
  /** 起手时建一次的空间索引与节点快照，见文件头约束 2 */
  let snapshot: { index: ReturnType<typeof buildSpatialIndex>; byId: Map<string, NodeBox> } | null = null;
  /** pointermove 合批句柄与最后一次事件（优化清单 B3） */
  let moveRaf = 0;
  let pendingMove: PointerEvent | null = null;

  function collect(box: Rect, reversed: boolean): string[] {
    if (!snapshot) return [];
    const { index, byId } = snapshot;
    // 期间被删除的节点在查表时落空，filter 里自然被剔除
    return index.query(box).filter(id => {
      const node = byId.get(id);
      if (!node) return false;
      const nodeRect = boxRect(node);
      return reversed ? rectContainsRect(box, nodeRect) : rectsIntersect(box, nodeRect);
    });
  }

  function currentWorld(event: PointerEvent): Point | null {
    const el = options.viewport();
    if (!el) return null;
    const box = el.getBoundingClientRect();
    return clientToWorld({ x: event.clientX, y: event.clientY }, box, options.getView());
  }

  function onMove(event: PointerEvent) {
    // pointermove 合批（优化清单 B3 / P0-3）：原先每个指针事件都要
    // getBoundingClientRect + 空间索引 range query + filter，120Hz 指针下每帧跑两遍。
    // 现在只记最后一次事件，帧末统一算一次；松手前由 onUp 同步冲刷，最终结果不丢。
    pendingMove = event;
    if (moveRaf) return;
    moveRaf = requestAnimationFrame(() => {
      moveRaf = 0;
      const latest = pendingMove;
      pendingMove = null;
      if (latest) applyMove(latest);
    });
  }

  /** 把挂了的那一帧算掉（松手时必须调，否则选区停在上一个指针位置） */
  function flushMove(): void {
    if (moveRaf) {
      cancelAnimationFrame(moveRaf);
      moveRaf = 0;
    }
    const latest = pendingMove;
    pendingMove = null;
    if (latest) applyMove(latest);
  }

  function applyMove(event: PointerEvent) {
    if (!startScreen || !startWorld) return;
    const world = currentWorld(event);
    if (!world) return;

    // 位移过小不产生框选区域：避免"点一下空白"就被当成一次 0 面积框选。
    // 阈值是「屏幕像素」，起点与当前点也是屏幕坐标，直接比，不能再除以 zoom ——
    // 除以 zoom 会把阈值换算成世界坐标，与屏幕位移混比，缩放非 100% 时框选触发阈值
    // 随缩放漂移（放大容易误触发、缩小很难触发），文档 04 的 4px 是屏幕像素口径。
    const movedEnough =
      Math.abs(event.clientX - startScreen.x) >= MARQUEE_MIN_SIZE_SCREEN ||
      Math.abs(event.clientY - startScreen.y) >= MARQUEE_MIN_SIZE_SCREEN;
    if (!movedEnough) return;

    const next = normalizeRect(startWorld, world);
    rect.value = next;
    // 从右下往左上拖 = 反向框选，只选完全包含的对象
    const reversed = world.x < startWorld.x || world.y < startWorld.y;
    hits.value = collect(next, reversed);
  }

  function onUp() {
    // 先落地最后一帧，避免「松手位置与选区不一致」
    flushMove();
    if (startScreen && rect.value) {
      options.onCommit(hits.value, additive);
    }
    stop();
  }

  function stop() {
    if (moveRaf) {
      cancelAnimationFrame(moveRaf);
      moveRaf = 0;
    }
    pendingMove = null;
    startScreen = null;
    startWorld = null;
    snapshot = null;
    rect.value = null;
    hits.value = [];
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
  }

  function onPointerDown(event: PointerEvent) {
    // 只响应左键；中键是画布平移，右键留给上下文菜单
    if (event.button !== 0) return;
    const world = currentWorld(event);
    if (!world) return;
    // 落在组件上时不框选，交给组件自己的拖拽逻辑
    if (options.hitTest(world)) return;

    startScreen = { x: event.clientX, y: event.clientY };
    startWorld = world;
    additive = event.shiftKey;

    const nodes = options.getNodes();
    snapshot = {
      index: buildSpatialIndex(nodes),
      byId: new Map(nodes.map(node => [node.id, node]))
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  // 组件卸载时可能正处在框选中（例如切换到别的页面），必须清掉监听器
  onBeforeUnmount(stop);

  return { rect, hits, onPointerDown };
}
