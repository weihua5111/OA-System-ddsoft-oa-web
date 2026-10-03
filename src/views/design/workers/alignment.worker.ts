/**
 * AlignmentWorker - 对齐计算 Web Worker
 *
 * 20260321-开发-替代 PixiJS Ticker 分离策略
 * - 将计算密集型任务移出主线程
 * - 在 Worker 线程中计算对齐和距离
 * - 不阻塞主线程，保持 UI 流畅
 *
 * 性能优势：
 * - 主线线程专属计算
 * - 对齐计算在后端执行
 * - 避免阻塞导致的卡顿
 *
 * 参考来源：https://github.com/pixijs/pixijs
 */

/**
 * 20260321-开发-对齐点类型
 */
interface AlignmentPoint {
  x: number;
  y: number;
  type: 'corner' | 'edge' | 'center';
  objectId: number;
}

/**
 * 20260321-开发-边界框类型
 */
interface BoundingBox {
  left: number;
  top: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

/**
 * 20260321-开发-对象数据类型
 */
interface ObjectData {
  id: number;
  left: number;
  top: number;
  width: number;
  height: number;
  angle?: number;
}

/**
 * 20260321-开发-吸附结果类型
 */
interface SnapResult {
  snapX: number | null;
  snapY: number | null;
  alignLines: AlignLine[];
}

/**
 * 20260321-开发-对齐线类型
 */
interface AlignLine {
  type: 'horizontal' | 'vertical';
  coord: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * 20260321-开发-距离结果类型
 */
interface SpacingResult {
  spacings: SpacingInfo[];
  equalSpacings: EqualSpacingInfo[];
}

/**
 * 20260321-开发-距离信息类型
 */
interface SpacingInfo {
  distance: number;
  isHorizontal: boolean;
  obj1Id: number;
  obj2Id: number;
}

/**
 * 20260321-开发-相等距离类型
 */
interface EqualSpacingInfo {
  spacing: number;
  pairs: [number, number][];
}

/**
 * 20260321-开发-空间哈希单元格类型
 */
interface SpatialCell {
  objects: ObjectData[];
}

/**
 * 20260321-开发-SpatialHash 空间哈希索引（Worker 专用）
 */
class WorkerSpatialHash {
  private cellSize: number;
  private cells: Map<string, ObjectData[]> = new Map();

  constructor(cellSize: number = 100) {
    this.cellSize = cellSize;
  }

  /**
   * 20260321-开发-构建索引
   */
  build(objects: ObjectData[]): void {
    this.cells.clear();

    for (const obj of objects) {
      const keys = this.getCellKeys(obj);
      for (const key of keys) {
        if (!this.cells.has(key)) {
          this.cells.set(key, []);
        }
        this.cells.get(key)!.push(obj);
      }
    }
  }

  /**
   * 20260321-开发-获取对象所在的单元格键
   */
  private getCellKeys(obj: ObjectData): string[] {
    const left = obj.left;
    const top = obj.top;
    const right = obj.left + obj.width;
    const bottom = obj.top + obj.height;

    const keys: string[] = [];
    const minX = Math.floor(left / this.cellSize);
    const maxX = Math.floor(right / this.cellSize);
    const minY = Math.floor(top / this.cellSize);
    const maxY = Math.floor(bottom / this.cellSize);

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        keys.push(`${x},${y}`);
      }
    }

    return keys;
  }

  /**
   * 20260321-开发-查询附近对象
   */
  queryNearby(obj: ObjectData, margin: number): ObjectData[] {
    const result = new Set<ObjectData>();

    const left = obj.left - margin;
    const top = obj.top - margin;
    const right = obj.left + obj.width + margin;
    const bottom = obj.top + obj.height + margin;

    const minX = Math.floor(left / this.cellSize);
    const maxX = Math.floor(right / this.cellSize);
    const minY = Math.floor(top / this.cellSize);
    const maxY = Math.floor(bottom / this.cellSize);

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        const cell = this.cells.get(`${x},${y}`);
        if (cell) {
          for (const o of cell) {
            if (o.id !== obj.id) {
              result.add(o);
            }
          }
        }
      }
    }

    return Array.from(result);
  }
}

/**
 * 20260321-开发-计算对象的对齐点
 */
function calculateAlignmentPoints(obj: ObjectData): AlignmentPoint[] {
  const points: AlignmentPoint[] = [];
  const left = obj.left;
  const top = obj.top;
  const right = obj.left + obj.width;
  const bottom = obj.top + obj.height;
  const centerX = obj.left + obj.width / 2;
  const centerY = obj.top + obj.height / 2;

  // 四个角点
  points.push({ x: left, y: top, type: 'corner', objectId: obj.id });
  points.push({ x: right, y: top, type: 'corner', objectId: obj.id });
  points.push({ x: left, y: bottom, type: 'corner', objectId: obj.id });
  points.push({ x: right, y: bottom, type: 'corner', objectId: obj.id });

  // 四条边中点
  points.push({ x: centerX, y: top, type: 'edge', objectId: obj.id });
  points.push({ x: centerX, y: bottom, type: 'edge', objectId: obj.id });
  points.push({ x: left, y: centerY, type: 'edge', objectId: obj.id });
  points.push({ x: right, y: centerY, type: 'edge', objectId: obj.id });

  // 中心点
  points.push({ x: centerX, y: centerY, type: 'center', objectId: obj.id });

  return points;
}

/**
 * 20260321-开发-计算对齐吸附
 */
function calculateAlignment(objects: ObjectData[], target: ObjectData, threshold: number): SnapResult {
  const spatialHash = new WorkerSpatialHash(100);
  spatialHash.build(objects);

  const nearby = spatialHash.queryNearby(target, threshold + 50);
  const targetBounds: BoundingBox = {
    left: target.left,
    top: target.top,
    width: target.width,
    height: target.height,
    right: target.left + target.width,
    bottom: target.top + target.height
  };

  const snapXPoints: Map<number, { distance: number; point: AlignmentPoint }> = new Map();
  const snapYPoints: Map<number, { distance: number; point: AlignmentPoint }> = new Map();
  const alignLines: AlignLine[] = [];

  // 计算目标对象的关键点
  const targetPoints = calculateAlignmentPoints(target);

  for (const obj of nearby) {
    const objPoints = calculateAlignmentPoints(obj);

    for (const targetPoint of targetPoints) {
      for (const objPoint of objPoints) {
        // 水平对齐（Y 坐标相同）
        const yDiff = Math.abs(targetPoint.y - objPoint.y);
        if (yDiff < threshold) {
          const snapY = target.top + (targetPoint.y - targetBounds.top);
          const distEntry = snapYPoints.get(snapY);

          if (!distEntry || yDiff < distEntry.distance) {
            snapYPoints.set(snapY, { distance: yDiff, point: objPoint });

            // 添加对齐线
            alignLines.push({
              type: 'horizontal',
              coord: objPoint.y,
              x1: Math.min(targetPoint.x, objPoint.x) - 10,
              y1: objPoint.y,
              x2: Math.max(targetPoint.x, objPoint.x) + 10,
              y2: objPoint.y
            });
          }
        }

        // 垂直对齐（X 坐标相同）
        const xDiff = Math.abs(targetPoint.x - objPoint.x);
        if (xDiff < threshold) {
          const snapX = target.left + (targetPoint.x - targetBounds.left);
          const distEntry = snapXPoints.get(snapX);

          if (!distEntry || xDiff < distEntry.distance) {
            snapXPoints.set(snapX, { distance: xDiff, point: objPoint });

            // 添加对齐线
            alignLines.push({
              type: 'vertical',
              coord: objPoint.x,
              x1: objPoint.x,
              y1: Math.min(targetPoint.y, objPoint.y) - 10,
              x2: objPoint.x,
              y2: Math.max(targetPoint.y, objPoint.y) + 10
            });
          }
        }
      }
    }
  }

  // 计算最近的吸附点
  let snapX: number | null = null;
  let snapY: number | null = null;

  if (snapXPoints.size > 0) {
    const nearestX = Array.from(snapXPoints.entries()).sort(
      (a, b) => Math.abs(a[0] - targetBounds.left) - Math.abs(b[0] - targetBounds.left)
    )[0];
    snapX = nearestX[0];
  }

  if (snapYPoints.size > 0) {
    const nearestY = Array.from(snapYPoints.entries()).sort(
      (a, b) => Math.abs(a[0] - targetBounds.top) - Math.abs(b[0] - targetBounds.top)
    )[0];
    snapY = nearestY[0];
  }

  return { snapX, snapY, alignLines };
}

/**
 * 20260321-开发-计算距离
 */
function calculateSpacing(objects: ObjectData[], target: ObjectData): SpacingResult {
  const spatialHash = new WorkerSpatialHash(100);
  spatialHash.build(objects);

  const nearby = spatialHash.queryNearby(target, 200);
  const spacings: SpacingInfo[] = [];

  const targetBounds: BoundingBox = {
    left: target.left,
    top: target.top,
    width: target.width,
    height: target.height,
    right: target.left + target.width,
    bottom: target.top + target.height
  };

  for (const obj of nearby) {
    if (obj.id === target.id) continue;

    const objBounds: BoundingBox = {
      left: obj.left,
      top: obj.top,
      width: obj.width,
      height: obj.height,
      right: obj.left + obj.width,
      bottom: obj.top + obj.height
    };

    // 水平距离
    if (objBounds.right < targetBounds.left) {
      const distance = targetBounds.left - objBounds.right;
      spacings.push({
        distance,
        isHorizontal: true,
        obj1Id: target.id,
        obj2Id: obj.id
      });
    } else if (objBounds.left > targetBounds.right) {
      const distance = objBounds.left - targetBounds.right;
      spacings.push({
        distance,
        isHorizontal: true,
        obj1Id: obj.id,
        obj2Id: target.id
      });
    }

    // 垂直距离
    if (objBounds.bottom < targetBounds.top) {
      const distance = targetBounds.top - objBounds.bottom;
      spacings.push({
        distance,
        isHorizontal: false,
        obj1Id: target.id,
        obj2Id: obj.id
      });
    } else if (objBounds.top > targetBounds.bottom) {
      const distance = objBounds.top - targetBounds.bottom;
      spacings.push({
        distance,
        isHorizontal: false,
        obj1Id: obj.id,
        obj2Id: target.id
      });
    }
  }

  // 检测相等间距
  const equalSpacings: EqualSpacingInfo[] = [];
  const horizontalSpacings = spacings.filter(s => s.isHorizontal);
  const verticalSpacings = spacings.filter(s => !s.isHorizontal);

  // 检测水平相等间距
  const horizontalEqual = findEqualPairs(horizontalSpacings, 3);
  equalSpacings.push(...horizontalEqual);

  // 检测垂直相等间距
  const verticalEqual = findEqualPairs(verticalSpacings, 3);
  equalSpacings.push(...verticalEqual);

  return { spacings, equalSpacings };
}

/**
 * 20260321-开发-查找相等距离对
 */
function findEqualPairs(spacings: SpacingInfo[], tolerance: number): EqualSpacingInfo[] {
  if (spacings.length < 2) return [];

  const result: EqualSpacingInfo[] = [];
  const sorted = [...spacings].sort((a, b) => a.distance - b.distance);

  for (let i = 0; i < sorted.length - 1; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const diff = Math.abs(sorted[i].distance - sorted[j].distance);
      if (diff <= tolerance) {
        const avgSpacing = (sorted[i].distance + sorted[j].distance) / 2;
        result.push({
          spacing: avgSpacing,
          pairs: [
            [sorted[i].obj1Id, sorted[i].obj2Id],
            [sorted[j].obj1Id, sorted[j].obj2Id]
          ]
        });
      }
    }
  }

  return result;
}

/**
 * 20260321-开发-Worker 消息处理
 */
addEventListener('message', ({ data }) => {
  const { type, objects, target, threshold, requestId } = data;

  const startTime = performance.now();

  try {
    switch (type) {
      case 'CALCULATE_ALIGNMENT': {
        const result = calculateAlignment(objects, target, threshold);
        const elapsed = performance.now() - startTime;

        postMessage({
          type: 'ALIGNMENT_RESULT',
          requestId,
          result,
          elapsed
        });
        break;
      }

      case 'CALCULATE_SPACING': {
        const result = calculateSpacing(objects, target);
        const elapsed = performance.now() - startTime;

        postMessage({
          type: 'SPACING_RESULT',
          requestId,
          result,
          elapsed
        });
        break;
      }

      case 'BUILD_SPATIAL_INDEX': {
        const spatialHash = new WorkerSpatialHash(100);
        spatialHash.build(objects);

        postMessage({
          type: 'SPATIAL_INDEX_BUILT',
          requestId,
          elapsed: performance.now() - startTime
        });
        break;
      }

      default:
        console.warn('[AlignmentWorker] 未知消息类型:', type);
    }
  } catch (error) {
    postMessage({
      type: 'ERROR',
      requestId,
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * 20260321-开发-通知主线程Worker 已就绪
 */
postMessage({ type: 'READY' });
