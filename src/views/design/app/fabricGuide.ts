import type { ActiveSelection, Canvas, Object as FabricObject, Group, StaticCanvas } from 'fabric';
import { Point, util } from 'fabric';
import { Disposable } from '@/views/design/utils/lifecycle';
import { check } from '@/views/design/utils/check';
import { AlignLineMap, topKOffsets } from '@/views/design/app/alignLineMap';
import { GeomCache } from '@/views/design/app/geomCache';
import { dragSnapCoordinator } from '@/views/design/app/dragSnapCoordinator';
import { isSnapEligibleObject } from '@/views/design/app/getSnapCandidates';
import { SNAP_ON_LINE, worldSnapTolerance } from '@/views/design/app/snapPolicy';
import { WorkSpaceDrawType } from '@/views/design/configs/canvas';

type VerticalLineCoords = {
  x: number;
  y1: number;
  y2: number;
};

type HorizontalLineCoords = {
  y: number;
  x1: number;
  x2: number;
};

type IgnoreObjTypes<T = keyof FabricObject> = {
  key: T;
  value: any;
}[];

type ACoordsAppendCenter = NonNullable<FabricObject['aCoords']> & {
  c: Point;
};

const Keys = <T extends object>(obj: T): (keyof T)[] => {
  return Object.keys(obj) as (keyof T)[];
};

export class FabricGuide extends Disposable {
  private canvasEvents;

  private aligningLineWidth = 1;
  private aligningLineColor = '#F68066';

  private verticalLines: VerticalLineCoords[] = [];
  private horizontalLines: HorizontalLineCoords[] = [];
  private activeObj: FabricObject | undefined;
  private ignoreObjTypes: IgnoreObjTypes = [];
  private pickObjTypes: IgnoreObjTypes = [];
  private dirty = false;

  // 20260321-陈伟华：性能优化：将耗时的 traversAllObjects 计算推迟到 RAF，与 Fabric.js 渲染帧同步，
  // 避免每次 object:moving 都执行 O(n) 对象遍历 + O(n²) 对齐计算，显著减少渲染掉帧卡顿
  private guidePendingTarget: FabricObject | null = null;
  // 2026-09-14 chenweihua：同一次拖拽内复用兄弟列表
  private guideSiblingCache: FabricObject[] | null = null;
  // 2026-09-17 chenweihua：Phase2 LineMap + 静物几何缓存（拖拽内建一次）
  private alignLineMap = new AlignLineMap();
  private geomCache = new GeomCache();
  private lineMapReady = false;

  constructor(private readonly canvas: Canvas) {
    super();

    const mouseUp = () => {
      dragSnapCoordinator.settleRelease();
      this.guidePendingTarget = null;
      this.guideSiblingCache = null;
      this.lineMapReady = false;
      this.alignLineMap.clear();
      this.geomCache.clear();
      if (this.horizontalLines.length || this.verticalLines.length) {
        this.clearGuideline();
        this.clearStretLine();
      }
    };

    this.canvasEvents = {
      'before:render': this.clearGuideline.bind(this),
      'after:render': this.drawGuideLines.bind(this),
      'object:moving': this.objectMoving.bind(this),
      'mouse:up': mouseUp
    };

    canvas.on(this.canvasEvents as any);
  }

  private objectMoving({ target }: any) {
    // 2026-09-17 chenweihua：resize 分模——缩放中不跑移动对齐，避免 propose left/top
    if (dragSnapCoordinator.getMode() === 'resize') return;

    this.clearStretLine();
    if (check.isCircle(target)) {
      return false;
    }
    const transform = this.canvas._currentTransform;
    if (!transform) return;

    this.activeObj = target;

    // 2026-09-14 chenweihua：拖拽过程中兄弟列表只建一次
    if (!this.guideSiblingCache) {
      this.guideSiblingCache = this.collectGuideSiblings(target);
      this.rebuildAlignLineMap(this.guideSiblingCache);
    }

    this.guidePendingTarget = target;
    dragSnapCoordinator.requestWork('guide', target, () => {
      if (!this.guidePendingTarget) return;
      if (dragSnapCoordinator.getMode() === 'resize') return;
      // 2026-09-17 chenweihua：匹配走拖拽内 LineMap，不再每帧扫候选对象
      this.traversAllObjects(this.guidePendingTarget);
      this.dirty = true;
      // 不在此 requestRenderAll；由 coordinator RAF 末尾统一一帧一绘
    });
  }

  /**
   * 2026-09-17 chenweihua：静物角点+中心入 AlignLineMap（拖拽内复用 geomCache）。
   * 另注入工作区垂直/水平中线，支持居中吸附。
   */
  private rebuildAlignLineMap(objects: FabricObject[]) {
    this.alignLineMap.clear();
    for (let i = 0; i < objects.length; i++) {
      const { corners, center } = this.geomCache.get(objects[i]);
      const xs = [corners.tl.x, corners.tr.x, corners.br.x, corners.bl.x, center.x];
      const ys = [corners.tl.y, corners.tr.y, corners.br.y, corners.bl.y, center.y];
      let minX = xs[0];
      let maxX = xs[0];
      let minY = ys[0];
      let maxY = ys[0];
      for (let j = 1; j < 5; j++) {
        if (xs[j] < minX) minX = xs[j];
        if (xs[j] > maxX) maxX = xs[j];
        if (ys[j] < minY) minY = ys[j];
        if (ys[j] > maxY) maxY = ys[j];
      }
      const uniqX = new Set(xs);
      const uniqY = new Set(ys);
      uniqX.forEach(x => this.alignLineMap.addVertical(x, minY, maxY));
      uniqY.forEach(y => this.alignLineMap.addHorizontal(y, minX, maxX));
    }
    // 2026-09-17 chenweihua：工作区中线（画布内容区居中）
    const ws = this.canvas.getObjects().find((o: any) => o.id === WorkSpaceDrawType);
    if (ws && typeof (ws as any).getBoundingRect === 'function') {
      const r = (ws as FabricObject).getBoundingRect();
      const left = r.left;
      const top = r.top;
      const right = left + (r.width ?? 0);
      const bottom = top + (r.height ?? 0);
      const cx = (left + right) / 2;
      const cy = (top + bottom) / 2;
      this.alignLineMap.addVertical(cx, top, bottom);
      this.alignLineMap.addHorizontal(cy, left, right);
    }
    this.lineMapReady = true;
  }

  /** 收集可参与对齐的兄弟对象（排除自身与选区） */
  private collectGuideSiblings(target: FabricObject): FabricObject[] {
    const activeObjects = this.canvas.getActiveObjects();
    const canvasObjects: FabricObject[] = [];
    const add = (group: Group | Canvas | StaticCanvas | ActiveSelection) => {
      const objects = group.getObjects().filter(obj => {
        if (this.ignoreObjTypes.length) {
          return !this.ignoreObjTypes.some(item => obj.get(item.key) === item.value);
        }
        if (this.pickObjTypes.length) {
          return this.pickObjTypes.some(item => obj.get(item.key) === item.value);
        }
        if (activeObjects.includes(obj)) {
          return false;
        }
        // 2026-09-17 chenweihua：与 Spacing 共用可见/工作区/参考线排除
        if (!isSnapEligibleObject(obj, target)) {
          return false;
        }
        if (check.isActiveSelection(obj)) {
          add(obj);
          return false;
        }
        if (check.isCollection(obj) && target.group && obj === target.group) {
          add(obj);
          return false;
        }
        return true;
      });
      canvasObjects.push(...(objects as FabricObject[]));
    };

    if (check.isActiveSelection(target)) {
      // 2026-09-17 chenweihua：P1.3 审计——多选按现网 forEachObject 收集兄弟画线；不改为仅外包络（会少线）
      const needAddParent = new Set<Group | Canvas | StaticCanvas>();
      target.forEachObject(obj => {
        const parent = obj.group ? obj.group : this.canvas;
        if (parent) needAddParent.add(parent as Group);
      });
      needAddParent.forEach(parent => {
        if (check.isNativeGroup(parent)) {
          canvasObjects.push(parent);
        }
        add(parent);
      });
    } else {
      const parent = target.group ? target.group : this.canvas;
      if (check.isNativeGroup(parent)) {
        canvasObjects.push(parent);
      }
      add(parent);
    }
    return canvasObjects;
  }

  private clearStretLine() {
    this.verticalLines.length = this.horizontalLines.length = 0;
  }

  private getObjDraggingObjCoords(activeObject: FabricObject): ACoordsAppendCenter {
    const coords = this.getCoords(activeObject);
    const center = activeObject.getCenterPoint();
    const centerPoint = this.calcCenterPointByACoords(coords).subtract(center);
    const newCoords = Keys(coords).map(key => coords[key].subtract(centerPoint));
    return {
      tl: newCoords[0],
      tr: newCoords[1],
      br: newCoords[2],
      bl: newCoords[3],
      c: center
    };
  }

  private getCoords(obj: FabricObject) {
    // 2026-09-17 chenweihua：活动对象每帧变，不走缓存；静物走 geomCache
    if (obj === this.activeObj) {
      const [tl, tr, br, bl] = obj.getCoords();
      return { tl, tr, br, bl };
    }
    return this.geomCache.get(obj).corners;
  }

  /**
   * fabric.Object.getCenterPoint will return the center point of the object calc by mouse moving & dragging distance.
   * calcCenterPointByACoords will return real center point of the object position.
   */
  private calcCenterPointByACoords(coords: NonNullable<FabricObject['aCoords']>): Point {
    return new Point((coords.tl.x + coords.br.x) / 2, (coords.tl.y + coords.br.y) / 2);
  }

  /**
   * 2026-09-17 chenweihua：Phase2 用 AlignLineMap 匹配（语义对齐原角点/中心吸附）。
   * 产出 snap 中心点集合 + 辅助线；每轴 Top-K 限制线数量。
   */
  private traversAllObjects(activeObject: FabricObject) {
    if (!this.lineMapReady) {
      if (this.guideSiblingCache) this.rebuildAlignLineMap(this.guideSiblingCache);
      else return;
    }

    const objCoordsByMovingDistance = this.getObjDraggingObjCoords(activeObject);
    const snapXPoints: Set<number> = new Set();
    const snapYPoints: Set<number> = new Set();
    this.verticalLines = [];
    this.horizontalLines = [];

    const activeACoords = this.getCoords(activeObject);
    const activeObjCoordsForLine = {
      ...activeACoords,
      c: this.calcCenterPointByACoords(activeACoords)
    } as ACoordsAppendCenter;

    const tol = worldSnapTolerance();
    const keys = Keys(objCoordsByMovingDistance);

    // 横向：活动点 y 对静物 y
    for (let ki = 0; ki < keys.length; ki++) {
      const activeObjPoint = keys[ki];
      const ap = objCoordsByMovingDistance[activeObjPoint];
      const segs = this.alignLineMap.queryHorizontal(ap.y, tol);
      for (let si = 0; si < segs.length; si++) {
        const seg = segs[si];
        const y = seg.offset;
        const offset = ap.y - y;
        snapYPoints.add(objCoordsByMovingDistance.c.y - offset);
        this.horizontalLines.push({
          y,
          x1: Math.min(seg.start, activeObjCoordsForLine[activeObjPoint].x),
          x2: Math.max(seg.end, activeObjCoordsForLine[activeObjPoint].x)
        });
      }
    }

    // 竖向：活动点 x 对静物 x
    for (let ki = 0; ki < keys.length; ki++) {
      const activeObjPoint = keys[ki];
      const ap = objCoordsByMovingDistance[activeObjPoint];
      const segs = this.alignLineMap.queryVertical(ap.x, tol);
      for (let si = 0; si < segs.length; si++) {
        const seg = segs[si];
        const x = seg.offset;
        const offset = ap.x - x;
        snapXPoints.add(objCoordsByMovingDistance.c.x - offset);
        this.verticalLines.push({
          x,
          y1: Math.min(seg.start, activeObjCoordsForLine[activeObjPoint].y),
          y2: Math.max(seg.end, activeObjCoordsForLine[activeObjPoint].y)
        });
      }
    }

    // 2026-09-17 chenweihua：同轴多线保留，但每轴最多 K 条 offset，避免线爆炸
    this.verticalLines = this.pruneLinesByOffset(this.verticalLines, 'x', objCoordsByMovingDistance.c.x);
    this.horizontalLines = this.pruneLinesByOffset(this.horizontalLines, 'y', objCoordsByMovingDistance.c.y);

    this.snap({
      activeObject,
      draggingObjCoords: objCoordsByMovingDistance,
      snapXPoints,
      snapYPoints
    });
  }

  /** 按 offset 去重后 Top-K，再展开为线列表 */
  private pruneLinesByOffset<T extends { x?: number; y?: number }>(lines: T[], axis: 'x' | 'y', probe: number): T[] {
    if (lines.length <= 5) return lines;
    const byOffset = new Map<number, T>();
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const offset = axis === 'x' ? (line as VerticalLineCoords).x : (line as HorizontalLineCoords).y;
      const prev = byOffset.get(offset);
      if (!prev) {
        byOffset.set(offset, line);
        continue;
      }
      // 合并跨度
      if (axis === 'x') {
        const a = prev as VerticalLineCoords;
        const b = line as VerticalLineCoords;
        a.y1 = Math.min(a.y1, b.y1);
        a.y2 = Math.max(a.y2, b.y2);
      } else {
        const a = prev as HorizontalLineCoords;
        const b = line as HorizontalLineCoords;
        a.x1 = Math.min(a.x1, b.x1);
        a.x2 = Math.max(a.x2, b.x2);
      }
    }
    const kept = topKOffsets([...byOffset.keys()], probe, 5);
    const keepSet = new Set(kept);
    const out: T[] = [];
    byOffset.forEach((line, offset) => {
      if (keepSet.has(offset)) out.push(line);
    });
    return out;
  }

  /**
   * 自动吸附对象
   */
  private snap({
    activeObject,
    draggingObjCoords,
    snapXPoints,
    snapYPoints
  }: {
    /** 当前活动对象 */
    activeObject: FabricObject;
    /** 活动对象的坐标 */
    draggingObjCoords: ACoordsAppendCenter;
    /** 横向吸附点列表 */
    snapXPoints: Set<number>;
    /** 纵向吸附点列表 */
    snapYPoints: Set<number>;
  }) {
    if (snapXPoints.size === 0 && snapYPoints.size === 0) return;

    // 获取最近的吸附点
    const sortPoints = (list: Set<number>, originPoint: number): number => {
      if (list.size === 0) {
        return originPoint;
      }

      const sortedList = [...list].sort((a, b) => Math.abs(originPoint - a) - Math.abs(originPoint - b));

      return sortedList[0];
    };

    // 2026-09-13 chenweihua：只提案中心对齐换算后的 left/top，由 coordinator 一帧 flush（优先级 guide）
    const nextCx = sortPoints(snapXPoints, draggingObjCoords.c.x);
    const nextCy = sortPoints(snapYPoints, draggingObjCoords.c.y);
    const cur = draggingObjCoords.c;
    const left = activeObject.left ?? 0;
    const top = activeObject.top ?? 0;
    const nextLeft = snapXPoints.size > 0 ? left + (nextCx - cur.x) : null;
    const nextTop = snapYPoints.size > 0 ? top + (nextCy - cur.y) : null;
    dragSnapCoordinator.proposeLeftTop(nextLeft, nextTop, 'guide', activeObject);
  }

  private drawSign(x: number, y: number) {
    const ctx = this.canvas.getTopContext();

    ctx.strokeStyle = this.aligningLineColor;
    ctx.beginPath();

    const size = 3;
    ctx.moveTo(x - size, y - size);
    ctx.lineTo(x + size, y + size);
    ctx.moveTo(x + size, y - size);
    ctx.lineTo(x - size, y + size);
    ctx.stroke();
  }

  private drawLine(x1: number, y1: number, x2: number, y2: number) {
    const ctx = this.canvas.getTopContext();
    const point1 = util.transformPoint(new Point(x1, y1), this.canvas.viewportTransform);
    const point2 = util.transformPoint(new Point(x2, y2), this.canvas.viewportTransform);

    // use origin canvas api to draw guideline
    ctx.save();
    ctx.lineWidth = this.aligningLineWidth;
    ctx.strokeStyle = this.aligningLineColor;
    ctx.beginPath();

    ctx.moveTo(point1.x, point1.y);
    ctx.lineTo(point2.x, point2.y);

    ctx.stroke();

    this.drawSign(point1.x, point1.y);
    this.drawSign(point2.x, point2.y);

    ctx.restore();

    this.dirty = true;
  }

  private drawVerticalLine(coords: VerticalLineCoords, movingCoords: ACoordsAppendCenter) {
    // 2026-09-14 chenweihua：已吸判定用 SNAP_ON_LINE，避免浮点导致线不显示
    const onLine = Object.values(movingCoords).filter(coord => Math.abs(coord.x - coords.x) <= SNAP_ON_LINE);
    if (onLine.length === 0) return;
    let y1 = Math.min(coords.y1, coords.y2);
    let y2 = Math.max(coords.y1, coords.y2);
    for (let i = 0; i < onLine.length; i++) {
      const y = onLine[i].y;
      if (y < y1) y1 = y;
      if (y > y2) y2 = y;
    }
    this.drawLine(coords.x, y1, coords.x, y2);
  }

  private drawHorizontalLine(coords: HorizontalLineCoords, movingCoords: ACoordsAppendCenter) {
    // 2026-09-14 chenweihua：仅当活动对象仍贴齐线时绘制；端点用实时坐标延展，避免线长短于真元素
    const onLine = Object.values(movingCoords).filter(coord => Math.abs(coord.y - coords.y) <= SNAP_ON_LINE);
    if (onLine.length === 0) return;
    let x1 = Math.min(coords.x1, coords.x2);
    let x2 = Math.max(coords.x1, coords.x2);
    for (let i = 0; i < onLine.length; i++) {
      const x = onLine[i].x;
      if (x < x1) x1 = x;
      if (x > x2) x2 = x;
    }
    this.drawLine(x1, coords.y, x2, coords.y);
  }

  private drawGuideLines(e: any) {
    if (!e.ctx || (!this.verticalLines.length && !this.horizontalLines.length) || !this.activeObj) {
      return;
    }

    const movingCoords = this.getObjDraggingObjCoords(this.activeObj);

    for (let i = this.verticalLines.length; i--;) {
      this.drawVerticalLine(this.verticalLines[i], movingCoords);
    }
    for (let i = this.horizontalLines.length; i--;) {
      this.drawHorizontalLine(this.horizontalLines[i], movingCoords);
    }
    // this.canvas.calcOffset()
  }

  private clearGuideline() {
    if (!this.dirty) return;
    this.dirty = false;
    this.canvas.clearContext(this.canvas.getTopContext());
  }

  public dispose(): void {
    super.dispose();
    this.canvas.off(this.canvasEvents);
  }
}
