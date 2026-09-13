import type { ActiveSelection, Canvas, Object as FabricObject, Group, StaticCanvas } from 'fabric';
import { Point, util } from 'fabric';
import { Disposable } from '@/views/design/utils/lifecycle';
import { check } from '@/views/design/utils/check';
import { SpatialHash } from '@/views/design/app/SpatialHash';
import { dragSnapCoordinator } from '@/views/design/app/dragSnapCoordinator';
import { SNAP_ON_LINE, SNAP_TOLERANCE } from '@/views/design/app/snapPolicy';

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

  private aligningLineMargin = SNAP_TOLERANCE; // 2026-09-14：统一专业吸附容差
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
  private guidePendingCanvasObjects: FabricObject[] | null = null;
  // 2026-09-13 chenweihua：仅作候选预过滤，traversAllObjects/snap 语义不变
  private spatialHash = new SpatialHash(100);
  // 2026-09-14 chenweihua：同一次拖拽内复用兄弟列表与空间索引
  private guideSiblingCache: FabricObject[] | null = null;
  private spatialHashReady = false;

  constructor(private readonly canvas: Canvas) {
    super();

    const mouseUp = () => {
      dragSnapCoordinator.settleRelease();
      this.guidePendingTarget = null;
      this.guidePendingCanvasObjects = null;
      this.guideSiblingCache = null;
      this.spatialHashReady = false;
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
    }

    this.guidePendingTarget = target;
    this.guidePendingCanvasObjects = this.guideSiblingCache;
    dragSnapCoordinator.requestWork('guide', target, () => {
      if (!this.guidePendingTarget || !this.guidePendingCanvasObjects) return;
      const active = this.guidePendingTarget;
      const candidates = this.filterCandidatesBySpatialHash(active, this.guidePendingCanvasObjects);
      this.traversAllObjects(active, candidates);
      this.dirty = true;
      // 不在此 requestRenderAll；由 coordinator RAF 末尾统一一帧一绘
    });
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
        if (!obj.visible) {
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

  /**
   * 2026-09-13 chenweihua：SpatialHash 预过滤候选；margin 取齐线容差 + 活动对象外接尺寸，避免漏掉可吸对象
   */
  private filterCandidatesBySpatialHash(activeObject: FabricObject, canvasObjects: FabricObject[]) {
    if (canvasObjects.length <= 20) return canvasObjects;

    // 2026-09-14 chenweihua：静物不动，索引拖拽内只建一次
    if (!this.spatialHashReady) {
      this.spatialHash.rebuildBatch(canvasObjects);
      this.spatialHashReady = true;
    }
    const zoom = this.canvas.getZoom() || 1;
    const rect = activeObject.getBoundingRect();
    const margin = this.aligningLineMargin / zoom + Math.max(rect.width || 0, rect.height || 0) + 50;
    const nearby = this.spatialHash.queryNearby(activeObject, margin);
    if (nearby.length === 0) return canvasObjects;

    const nearbySet = new Set(nearby);
    const filtered = canvasObjects.filter(obj => nearbySet.has(obj));
    return filtered.length > 0 ? filtered : canvasObjects;
  }

  private clearStretLine() {
    this.verticalLines.length = this.horizontalLines.length = 0;
  }

  private getObjDraggingObjCoords(activeObject: FabricObject): ACoordsAppendCenter {
    const coords = this.getCoords(activeObject);
    const centerPoint = this.calcCenterPointByACoords(coords).subtract(activeObject.getCenterPoint());
    const newCoords = Keys(coords).map(key => coords[key].subtract(centerPoint));
    return {
      tl: newCoords[0],
      tr: newCoords[1],
      br: newCoords[2],
      bl: newCoords[3],
      c: activeObject.getCenterPoint()
    };
  }

  private getObjMaxWidthHeightByCoords(coords: ACoordsAppendCenter) {
    const { c, tl, tr } = coords;
    const objHeight = Math.max(Math.abs(c.y - tl.y), Math.abs(c.y - tr.y)) * 2;
    const objWidth = Math.max(Math.abs(c.x - tl.x), Math.abs(c.x - tr.x)) * 2;
    return { objHeight, objWidth };
  }

  // 当对象被旋转时，需要筛选一些坐标，例如水平辅助线只取最上、最下的坐标（参考 figma）
  private omitCoords(objCoords: ACoordsAppendCenter, type: 'vertical' | 'horizontal') {
    const newCoords = objCoords;
    const axis = type === 'vertical' ? 'x' : 'y';
    Keys(objCoords).forEach(key => {
      if (objCoords[key][axis] < newCoords.tl[axis]) {
        newCoords[key] = objCoords[key];
      }
      if (objCoords[key][axis] > newCoords.tl[axis]) {
        newCoords[key] = objCoords[key];
      }
    });
    return newCoords;
  }

  /**
   * 检查 value1 和 value2 是否在指定的范围内，用于对齐线的计算
   */
  private isInRange(value1: number, value2: number) {
    // 2026-09-14 chenweihua：世界坐标统一容差，不随 zoom 缩到吸不到
    return Math.abs(value1 - value2) <= SNAP_TOLERANCE;
  }

  private getCoords(obj: FabricObject) {
    const [tl, tr, br, bl] = obj.getCoords();
    return { tl, tr, br, bl };
  }

  /**
   * fabric.Object.getCenterPoint will return the center point of the object calc by mouse moving & dragging distance.
   * calcCenterPointByACoords will return real center point of the object position.
   */
  private calcCenterPointByACoords(coords: NonNullable<FabricObject['aCoords']>): Point {
    return new Point((coords.tl.x + coords.br.x) / 2, (coords.tl.y + coords.br.y) / 2);
  }

  private traversAllObjects(activeObject: FabricObject, canvasObjects: FabricObject[]) {
    const objCoordsByMovingDistance = this.getObjDraggingObjCoords(activeObject);
    const snapXPoints: Set<number> = new Set();
    const snapYPoints: Set<number> = new Set();

    for (let i = canvasObjects.length; i--;) {
      const other = canvasObjects[i];
      const objCoords = {
        ...this.getCoords(other),
        c: other.getCenterPoint()
      } as ACoordsAppendCenter;
      const { objHeight, objWidth } = this.getObjMaxWidthHeightByCoords(objCoords);
      Keys(objCoordsByMovingDistance).forEach(activeObjPoint => {
        const newCoords = other.angle !== 0 ? this.omitCoords(objCoords, 'horizontal') : objCoords;

        function calcHorizontalLineCoords(objPoint: keyof ACoordsAppendCenter, activeObjCoords: ACoordsAppendCenter) {
          let x1: number;
          let x2: number;
          if (objPoint === 'c') {
            x1 = Math.min(objCoords.c.x - objWidth / 2, activeObjCoords[activeObjPoint].x);
            x2 = Math.max(objCoords.c.x + objWidth / 2, activeObjCoords[activeObjPoint].x);
          } else {
            x1 = Math.min(objCoords[objPoint].x, activeObjCoords[activeObjPoint].x);
            x2 = Math.max(objCoords[objPoint].x, activeObjCoords[activeObjPoint].x);
          }
          return { x1, x2 };
        }

        Keys(newCoords).forEach(objPoint => {
          if (this.isInRange(objCoordsByMovingDistance[activeObjPoint].y, objCoords[objPoint].y)) {
            const y = objCoords[objPoint].y;

            const offset = objCoordsByMovingDistance[activeObjPoint].y - y;
            snapYPoints.add(objCoordsByMovingDistance.c.y - offset);

            const aCoords = this.getCoords(activeObject);
            const { x1, x2 } = calcHorizontalLineCoords(objPoint, {
              ...aCoords,
              c: this.calcCenterPointByACoords(aCoords)
            } as ACoordsAppendCenter);
            this.horizontalLines.push({ y, x1, x2 });
          }
        });
      });

      Keys(objCoordsByMovingDistance).forEach(activeObjPoint => {
        const newCoords = other.angle !== 0 ? this.omitCoords(objCoords, 'vertical') : objCoords;

        function calcVerticalLineCoords(objPoint: keyof ACoordsAppendCenter, activeObjCoords: ACoordsAppendCenter) {
          let y1: number;
          let y2: number;
          if (objPoint === 'c') {
            y1 = Math.min(newCoords.c.y - objHeight / 2, activeObjCoords[activeObjPoint].y);
            y2 = Math.max(newCoords.c.y + objHeight / 2, activeObjCoords[activeObjPoint].y);
          } else {
            y1 = Math.min(objCoords[objPoint].y, activeObjCoords[activeObjPoint].y);
            y2 = Math.max(objCoords[objPoint].y, activeObjCoords[activeObjPoint].y);
          }
          return { y1, y2 };
        }

        Keys(newCoords).forEach(objPoint => {
          if (this.isInRange(objCoordsByMovingDistance[activeObjPoint].x, objCoords[objPoint].x)) {
            const x = objCoords[objPoint].x;

            const offset = objCoordsByMovingDistance[activeObjPoint].x - x;
            snapXPoints.add(objCoordsByMovingDistance.c.x - offset);

            const aCoords = this.getCoords(activeObject);
            const { y1, y2 } = calcVerticalLineCoords(objPoint, {
              ...aCoords,
              c: this.calcCenterPointByACoords(aCoords)
            } as ACoordsAppendCenter);
            this.verticalLines.push({ x, y1, y2 });
          }
        });
      });
    }

    this.snap({
      activeObject,
      draggingObjCoords: objCoordsByMovingDistance,
      snapXPoints,
      snapYPoints
    });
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
