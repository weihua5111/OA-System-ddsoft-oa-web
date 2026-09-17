/**
 * 2026-09-14 chenweihua：拖拽多源吸附一帧决议（统一专业吸附）
 * 模式 move：写 left/top；模式 resize：写被拖边世界坐标（钉固定边），禁止整块平移
 * 优先级见 snapPolicy：edge > spacing > grid
 *
 * 2026-09-17 chenweihua：拖拽热路径协议（学 ES Drager「拖中轻提交」，不引库）
 * 允许：Guide/Spacing/Grid → propose*；本类 RAF 一帧写 left/top 或钉边；
 *       BC Overlay 跟矩阵；topContext 画辅助线；内嵌字跟中心（节流）。
 * 禁止：object:moving 里写模板 JSON、历史快照、全局 Pinia 大同步、频繁 requestRenderAll 旁路。
 * 落库/历史：只在 object:modified（见 useCanvas.initEvent）。
 */
import type { Object as FabricObject } from 'fabric';
import {
  DESIGN_SNAP_PERF,
  dragDebugLog,
  dragDebugWarn,
  noteSnapFrameMs,
  snapPerfRecordFrame
} from '@/views/design/app/dragDebug';
import { clampObjectKeepInWorkspace } from '@/views/design/utils/designWorkspace';
import {
  MAX_SOFT_DELTA,
  SNAP_KIND_PRIORITY,
  SNAP_ON_LINE,
  SNAP_RELEASE,
  SNAP_TOLERANCE,
  type SnapAxisCandidate,
  type SnapKind,
  type StickyState,
  createStickyState,
  makeCandidate,
  pickBestPerAxis
} from '@/views/design/app/snapPolicy';

/** @deprecated 兼容旧调用，映射到 SnapKind */
export type SnapSource = 'guide' | 'spacing' | 'grid';

export type SnapMode = 'move' | 'resize';

export type ResizeEdge = 'left' | 'right' | 'top' | 'bottom';

type AxisProposal = { value: number; kind: SnapKind; priority: number };

type ResizeProposal = {
  corner: string;
  start: { left: number; right: number; top: number; bottom: number };
  edges: Partial<Record<ResizeEdge, { value: number; kind: SnapKind }>>;
};

function sourceToKind(source: SnapSource): SnapKind {
  if (source === 'guide') return 'edge';
  return source;
}

class DragSnapCoordinator {
  private propX: AxisProposal | null = null;
  private propY: AxisProposal | null = null;
  private target: FabricObject | null = null;
  private works = new Map<string, () => void>();
  private rafId: number | null = null;
  private releasePin: { obj: FabricObject; left: number; top: number } | null = null;
  private needsRender = false;
  /** 本帧 RAF 执行中，禁止 propose 再开第二帧 */
  private runningFrame = false;

  private mode: SnapMode = 'move';
  private sticky: StickyState = createStickyState();
  private frameCandidates: SnapAxisCandidate[] = [];
  private resizeProp: ResizeProposal | null = null;
  private settleOwner = false;

  /** 缩放后置钉边回调（由 FabricSpacing 注册） */
  private resizeApplyHandler:
    | ((
        obj: FabricObject,
        corner: string,
        start: ResizeProposal['start'],
        edges: Partial<Record<ResizeEdge, number>>
      ) => void)
    | null = null;

  setMode(mode: SnapMode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.propX = null;
    this.propY = null;
    this.frameCandidates = [];
    this.resizeProp = null;
    this.sticky = createStickyState();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.works.clear();
    this.target = null;
    this.releasePin = null;
    dragDebugLog('[SNAP] mode', mode);
  }

  getMode() {
    return this.mode;
  }

  /** 兼容旧 API：resize 时相当于 setMode('resize')，move 解锁 */
  setScalingLock(locked: boolean) {
    this.setMode(locked ? 'resize' : 'move');
  }

  isScalingLocked() {
    return this.mode === 'resize';
  }

  onResizeApply(
    handler: (
      obj: FabricObject,
      corner: string,
      start: ResizeProposal['start'],
      edges: Partial<Record<ResizeEdge, number>>
    ) => void
  ) {
    this.resizeApplyHandler = handler;
  }

  /** 收集本帧候选，RAF flush 时统一仲裁（消灭双 guide 抢写） */
  addCandidate(c: SnapAxisCandidate, obj: FabricObject) {
    this.target = obj;
    this.frameCandidates.push(c);
    this.schedule();
  }

  proposeX(value: number, source: SnapSource, obj: FabricObject) {
    if (this.mode === 'resize') return;
    this.target = obj;
    const kind = sourceToKind(source);
    const cur = obj.left ?? 0;
    this.frameCandidates.push(makeCandidate('x', value, cur, kind));
    this.schedule();
  }

  proposeY(value: number, source: SnapSource, obj: FabricObject) {
    if (this.mode === 'resize') return;
    this.target = obj;
    const kind = sourceToKind(source);
    const cur = obj.top ?? 0;
    this.frameCandidates.push(makeCandidate('y', value, cur, kind));
    this.schedule();
  }

  proposeLeftTop(left: number | null, top: number | null, source: SnapSource, obj: FabricObject) {
    if (this.mode === 'resize') return;
    if (left != null) this.proposeX(left, source, obj);
    if (top != null) this.proposeY(top, source, obj);
  }

  /**
   * 缩放：提案被拖边的世界坐标目标
   */
  proposeResizeEdge(
    edge: ResizeEdge,
    worldCoord: number,
    kind: SnapKind,
    obj: FabricObject,
    corner: string,
    start: ResizeProposal['start']
  ) {
    if (this.mode !== 'resize') return;
    this.target = obj;
    if (!this.resizeProp || this.resizeProp.corner !== corner) {
      this.resizeProp = { corner, start: { ...start }, edges: {} };
    }
    const cur =
      edge === 'left' || edge === 'right'
        ? edge === 'left'
          ? obj.getBoundingRect().left
          : obj.getBoundingRect().left + obj.getBoundingRect().width
        : edge === 'top'
          ? obj.getBoundingRect().top
          : obj.getBoundingRect().top + obj.getBoundingRect().height;
    const delta = worldCoord - cur;
    const axis: 'x' | 'y' = edge === 'left' || edge === 'right' ? 'x' : 'y';
    this.frameCandidates.push({
      axis,
      value: worldCoord,
      kind,
      priority: SNAP_KIND_PRIORITY[kind],
      delta
    });
    const prev = this.resizeProp.edges[edge];
    const pri = SNAP_KIND_PRIORITY[kind];
    if (
      !prev ||
      pri > SNAP_KIND_PRIORITY[prev.kind] ||
      (pri === SNAP_KIND_PRIORITY[prev.kind] && Math.abs(delta) < Math.abs(worldCoord - prev.value))
    ) {
      this.resizeProp.edges[edge] = { value: worldCoord, kind };
    }
    this.schedule();
  }

  ensureFrame(obj: FabricObject) {
    this.target = obj;
    this.schedule();
  }

  requestWork(key: string, obj: FabricObject, work: () => void) {
    this.target = obj;
    this.works.set(key, work);
    this.schedule();
  }

  notePosition(obj: FabricObject) {
    if (this.mode === 'resize') return;
    const left = obj.left;
    const top = obj.top;
    if (left == null || top == null) return;
    if (!Number.isFinite(left) || !Number.isFinite(top)) return;
    this.releasePin = { obj, left, top };
  }

  clear() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.propX = null;
    this.propY = null;
    this.frameCandidates = [];
    this.resizeProp = null;
    this.works.clear();
    this.target = null;
  }

  /**
   * 松手：仅第一个调用者执行（避免 Guide+Spacing 双 settle）
   */
  settleRelease(obj?: FabricObject) {
    if (this.settleOwner) return;
    this.settleOwner = true;
    try {
      if (this.mode === 'resize') {
        if (this.rafId !== null) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
          const jobs = [...this.works.values()];
          this.works.clear();
          for (const job of jobs) job();
          this.flush();
        }
        this.clear();
        this.releasePin = null;
        this.sticky = createStickyState();
        this.setMode('move');
        return;
      }

      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
        const jobs = [...this.works.values()];
        this.works.clear();
        for (const job of jobs) job();
        this.flush();
      } else {
        this.propX = null;
        this.propY = null;
        this.works.clear();
        this.target = null;
      }

      const pin = this.releasePin;
      this.releasePin = null;
      this.propX = null;
      this.propY = null;
      this.frameCandidates = [];
      this.works.clear();
      this.target = null;
      this.sticky = createStickyState();
      if (!pin) return;
      if (obj && pin.obj !== obj) return;
      this.applyPin(pin);
    } finally {
      queueMicrotask(() => {
        this.settleOwner = false;
      });
    }
  }

  private applyPin(pin: { obj: FabricObject; left: number; top: number }) {
    const { obj, left, top } = pin;
    if (obj.left !== left || obj.top !== top) {
      obj.set({ left, top });
      obj.setCoords();
    }
    // 2026-09-17 chenweihua：松手钉位后仍禁止整块出工作区
    clampObjectKeepInWorkspace(obj, obj.canvas, 1);
    const canvas = obj.canvas as { requestRenderAll?: () => void } | undefined;
    canvas?.requestRenderAll?.();
  }

  private schedule() {
    if (this.rafId !== null || this.runningFrame) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      this.runningFrame = true;
      // 2026-09-17 chenweihua：每帧计时（智能降级始终要；PERF 额外打报表）
      const t0 = performance.now();
      try {
        const obj = this.target;
        const left0 = obj?.left;
        const top0 = obj?.top;
        const sx0 = obj?.scaleX;
        const sy0 = obj?.scaleY;
        this.needsRender = false;
        // 2026-09-14 chenweihua：避免每帧复制 Map values 数组
        const jobs = this.works;
        this.works = new Map();
        for (const job of jobs.values()) {
          job();
        }
        this.flush();
        const changed =
          Boolean(obj) && (obj.left !== left0 || obj.top !== top0 || obj.scaleX !== sx0 || obj.scaleY !== sy0);
        if (changed || this.needsRender) {
          this.needsRender = false;
          const canvas = obj?.canvas as { requestRenderAll?: () => void } | undefined;
          canvas?.requestRenderAll?.();
        }
      } finally {
        const dt = performance.now() - t0;
        if (DESIGN_SNAP_PERF) snapPerfRecordFrame(dt);
        else noteSnapFrameMs(dt);
        this.runningFrame = false;
      }
    });
  }

  private syncActiveTransformOriginal(obj: FabricObject) {
    const canvas = obj.canvas as any;
    const t = canvas?._currentTransform;
    if (!t || t.target !== obj || !t.original) return;
    t.original.left = obj.left;
    t.original.top = obj.top;
  }

  /** 缩放钉边后同步位置到 Fabric transform.original，避免下一帧弹回 */
  syncResizeTransform(obj: FabricObject) {
    this.syncActiveTransformOriginal(obj);
  }

  private flush() {
    if (this.mode === 'resize') {
      this.flushResize();
      return;
    }
    this.flushMove();
  }

  private flushMove() {
    const obj = this.target;
    const candidates = this.frameCandidates;
    this.frameCandidates = [];
    this.propX = null;
    this.propY = null;
    if (!obj) return;

    const canvas = obj.canvas as any;
    const gridOn = Boolean(canvas?.gridEnabled);
    const gridSize = Math.max(canvas?.gridSize || 10, 1);
    const { x, y } = pickBestPerAxis(candidates, this.sticky, gridOn ? gridSize : undefined);
    let px = x ? { value: x.value, kind: x.kind, priority: x.priority } : null;
    let py = y ? { value: y.value, kind: y.kind, priority: y.priority } : null;

    const curLeft = obj.left ?? 0;
    const curTop = obj.top ?? 0;

    if (px) {
      const d = px.value - curLeft;
      if (px.kind !== 'grid' && Math.abs(d) > MAX_SOFT_DELTA) {
        dragDebugWarn('[MOVE-GUARD] drop oversized snap X', { kind: px.kind, d });
        px = null;
        this.sticky.x = null;
      }
    }
    if (py) {
      const d = py.value - curTop;
      if (py.kind !== 'grid' && Math.abs(d) > MAX_SOFT_DELTA) {
        dragDebugWarn('[MOVE-GUARD] drop oversized snap Y', { kind: py.kind, d });
        py = null;
        this.sticky.y = null;
      }
    }
    // 2026-09-14 chenweihua：开网格时最终必须视觉左/上贴格
    // 2026-09-17 chenweihua：仅网格时也走 pinAabbToGrid（moving 不再同步 set）
    if (gridOn) {
      const edgeOrSpacing = (px && px.kind !== 'grid') || (py && py.kind !== 'grid');
      if (edgeOrSpacing) {
        const nl = px ? px.value : obj.left;
        const nt = py ? py.value : obj.top;
        if (nl != null && nt != null && Number.isFinite(nl) && Number.isFinite(nt)) {
          if (nl !== obj.left || nt !== obj.top) {
            obj.set({ left: nl, top: nt });
            obj.setCoords();
          }
        }
      }
      this.pinAabbToGrid(obj, gridSize);
      // 2026-09-17 chenweihua：贴格后再钳，避免整块出工作区
      clampObjectKeepInWorkspace(obj, canvas, 1);
      this.notePosition(obj);
      this.needsRender = true;
      return;
    }

    if (!px && !py) {
      clampObjectKeepInWorkspace(obj, canvas, 1);
      this.notePosition(obj);
      return;
    }

    const nextLeft = px ? px.value : obj.left;
    const nextTop = py ? py.value : obj.top;
    if (nextLeft == null || nextTop == null) return;
    if (!Number.isFinite(nextLeft) || !Number.isFinite(nextTop)) return;
    if (nextLeft === obj.left && nextTop === obj.top) {
      clampObjectKeepInWorkspace(obj, canvas, 1);
      this.notePosition(obj);
      return;
    }

    obj.set({ left: nextLeft, top: nextTop });
    obj.setCoords();
    clampObjectKeepInWorkspace(obj, canvas, 1);
    this.syncActiveTransformOriginal(obj);
    this.notePosition(obj);
    this.needsRender = true;
  }

  private quantizeWorldLeftTop(
    left: number,
    top: number,
    gridSize: number,
    canvas: any
  ): { left: number; top: number } {
    let ox = 0;
    let oy = 0;
    if (typeof canvas?.getGridOrigin === 'function') {
      const o = canvas.getGridOrigin();
      ox = o?.x ?? 0;
      oy = o?.y ?? 0;
    } else {
      const ws = canvas?.getObjects?.()?.find?.((o: any) => o.id === 'WorkSpaceDrawType');
      if (ws?.getBoundingRect) {
        const r = ws.getBoundingRect();
        ox = r.left;
        oy = r.top;
      } else {
        ox = ws?.left ?? 0;
        oy = ws?.top ?? 0;
      }
    }
    return {
      left: Math.round((left - ox) / gridSize) * gridSize + ox,
      top: Math.round((top - oy) / gridSize) * gridSize + oy
    };
  }

  /** 视觉 AABB 左/上贴格（兼容中心原点） */
  private pinAabbToGrid(obj: FabricObject, gridSize: number) {
    const canvas = obj.canvas as any;
    if (typeof canvas?.snapObjectAabbToGrid === 'function') {
      const changed = canvas.snapObjectAabbToGrid(obj);
      this.syncActiveTransformOriginal(obj);
      this.notePosition(obj);
      if (changed) this.needsRender = true;
      return;
    }
    const rect = obj.getBoundingRect();
    const q = this.quantizeWorldLeftTop(rect.left, rect.top, gridSize, canvas);
    const dx = q.left - rect.left;
    const dy = q.top - rect.top;
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) {
      this.notePosition(obj);
      return;
    }
    obj.set({
      left: (obj.left ?? 0) + dx,
      top: (obj.top ?? 0) + dy
    });
    obj.setCoords();
    this.syncActiveTransformOriginal(obj);
    this.notePosition(obj);
    this.needsRender = true;
  }

  private pinLeftTopToGrid(obj: FabricObject, gridSize: number) {
    this.pinAabbToGrid(obj, gridSize);
  }

  private flushResize() {
    const obj = this.target;
    const prop = this.resizeProp;
    this.frameCandidates = [];
    this.resizeProp = null;
    if (!obj || !prop || !this.resizeApplyHandler) return;

    const live = obj.getBoundingRect();
    const curEdge: Record<ResizeEdge, number> = {
      left: live.left,
      right: live.left + (live.width ?? 0),
      top: live.top,
      bottom: live.top + (live.height ?? 0)
    };

    const edges: Partial<Record<ResizeEdge, number>> = {};
    const canvas = obj.canvas as any;
    const gridSize = Math.max(canvas?.gridSize || 10, 1);
    for (const edge of Object.keys(prop.edges) as ResizeEdge[]) {
      const info = prop.edges[edge];
      if (!info) continue;
      const cur = curEdge[edge];
      const delta = info.value - cur;
      const axis: 'x' | 'y' = edge === 'left' || edge === 'right' ? 'x' : 'y';
      const stick = this.sticky[axis];
      const isSticky = Boolean(stick && Math.abs(stick.value - info.value) < 0.5);
      // 网格：半格容差，避免 gridSize>6 时右边/下边吸不上
      const tol =
        info.kind === 'grid'
          ? isSticky
            ? Math.max(gridSize / 2, SNAP_RELEASE)
            : Math.max(gridSize / 2, SNAP_TOLERANCE)
          : isSticky
            ? SNAP_RELEASE
            : SNAP_TOLERANCE;
      if (Math.abs(delta) > tol) continue;
      if (info.kind !== 'grid' && Math.abs(delta) > MAX_SOFT_DELTA) continue;
      edges[edge] = info.value;
      this.sticky[axis] = { value: info.value, kind: info.kind };
    }

    if (Object.keys(edges).length === 0) return;

    this.resizeApplyHandler(obj, prop.corner, prop.start, edges);
    // 同步 transform，避免下一帧 Fabric 按旧 original 弹回
    this.syncActiveTransformOriginal(obj);
    const tr = canvas?._currentTransform;
    if (tr?.original && tr.target === obj) {
      tr.original.scaleX = obj.scaleX;
      tr.original.scaleY = obj.scaleY;
      if ('width' in tr.original) tr.original.width = (obj as any).width;
      if ('height' in tr.original) tr.original.height = (obj as any).height;
    }
    this.needsRender = true;
  }

  /** 供绘制：当前轴是否处于 sticky 吸附 */
  isAxisSnapped(axis: 'x' | 'y', worldCoord: number): boolean {
    const s = this.sticky[axis];
    if (!s) return false;
    return Math.abs(s.value - worldCoord) <= SNAP_ON_LINE;
  }
}

export const dragSnapCoordinator = new DragSnapCoordinator();
