/**
 * CanvasOptimizer - Canvas 性能优化器
 *
 * 20260321-徐志雄：整合所有优化组模块，提供统一的优化接口：
 * - 空间哈希索引
 * - 分层管理器
 * - 批量渲染管理器
 * - 对象池
 * - Worker 线程计算（可选）
 *
 * 使用方式：
 * ```typescript
 * import { CanvasOptimizer } from '@/views/design/app/CanvasOptimizer'
 *
 * const optimizer = new CanvasOptimizer(canvas)
 * optimizer.enable()
 * ```
 */
import type { Canvas, FabricObject } from 'fabric';
import { Disposable } from '@/views/design/utils/lifecycle';
import { SpatialHash } from './SpatialHash';
import { CanvasLayer, LayerManager } from './LayerManager';
import { BatchRenderManager } from './BatchRenderManager';
import type { LinePool } from './LinePool';
import { getDefaultLinePool } from './LinePool';
import { AlignmentWorkerManager } from './AlignmentWorkerManager';

/**
 * 20260321-徐志雄：优化配置类型
 */
export interface OptimizerConfig {
  /** 是否启用分层 */
  enableLayer?: boolean;
  /** 是否启用批量渲染 */
  enableBatchRender?: boolean;
  /** 是否启用对象池 */
  enableObjectPool?: boolean;
  /** 是否启用 Worker */
  enableWorker?: boolean;
  /** 空间哈希单元大小 */
  spatialHashCellSize?: number;
  /** 对齐阈值 */
  alignmentThreshold?: number;
  /** 是否调试 */
  debug?: boolean;
}

/**
 * 20260321-徐志雄：性能统计类型
 */
export interface OptimizerStats {
  /** 空间哈希统计 */
  spatialHash: { cellCount: number; objectCount: number };
  /** 批量渲染统计 */
  batchRender: {
    enabled: boolean;
    isRendering: boolean;
    pendingTasks: number;
    dirtyLayers: string[];
    fps: number;
  };
  /** 对象池统计 */
  linePool: {
    poolSize: number;
    activeSize: number;
    hitRate: number;
  };
  /** Worker 统计 */
  worker: {
    supported: boolean;
    ready: boolean;
    totalRequests: number;
    avgResponseTime: number;
  };
}

/**
 * 20260321-徐志雄：CanvasOptimizer 类 - Canvas 性能优化器
 */
export class CanvasOptimizer extends Disposable {
  /** 20260321-徐志雄：空间哈希 */
  private spatialHash: SpatialHash;

  /** 20260321-徐志雄：分层管理器 */
  private layerManager: LayerManager | null = null;

  /** 20260321-徐志雄：批量渲染管理器 */
  private batchRenderManager: BatchRenderManager | null = null;

  /** 20260321-徐志雄：对象池 */
  private linePool: LinePool;

  /** 20260321-徐志雄：Worker 管理器 */
  private workerManager: AlignmentWorkerManager | null = null;

  /** 20260321-徐志雄：配置 */
  private config: OptimizerConfig;

  /** 20260321-徐志雄：Canvas 引用 */
  private canvas: Canvas;

  /** 20260321-徐志雄：是否启用 */
  private enabled: boolean = false;

  /** 20260321-徐志雄：性能统计采样间隔（ms） */
  private statsInterval: number = 5000;

  /** 20260822-性能优化：统计定时器句柄（原实现匿名 setInterval 永不清理，现保存以便禁用时回收） */
  private statsTimer: ReturnType<typeof setInterval> | null = null;

  /** 20260321-徐志雄：上次统计时间 */
  private lastStatsTime: number = 0;

  /**
   * 20260321-徐志雄：构造函数
   * @param canvas - Fabric Canvas 实例
   * @param config - 优化配置
   */
  constructor(canvas: Canvas, config: OptimizerConfig = {}) {
    super();

    this.canvas = canvas;
    this.config = {
      enableLayer: true,
      enableBatchRender: true,
      enableObjectPool: true,
      enableWorker: typeof Worker !== 'undefined',
      spatialHashCellSize: 100,
      alignmentThreshold: 10,
      debug: false,
      ...config
    };

    // 20260321-徐志雄：初始化空间哈希
    this.spatialHash = new SpatialHash(this.config.spatialHashCellSize!);

    // 20260321-徐志雄：初始化分层管理器
    if (this.config.enableLayer) {
      this.layerManager = new LayerManager(canvas as any);
    }

    // 20260321-徐志雄：初始化批量渲染管理器
    if (this.config.enableBatchRender) {
      this.batchRenderManager = new BatchRenderManager(canvas);
    }

    // 20260321-徐志雄：初始化对象池
    if (this.config.enableObjectPool) {
      this.linePool = getDefaultLinePool();
    }

    // 20260321-徐志雄：初始化 Worker 管理器
    if (this.config.enableWorker) {
      this.workerManager = new AlignmentWorkerManager();
    }

    // 20260321-徐志雄：设置事件监听
    this.setupEventListeners();

    // 20260321-徐志雄：设置性能统计
    this.setupStatsCollection();

    console.log('[CanvasOptimizer] 性能优化器初始化完成', this.config);
  }

  /**
   * 20260321-徐志雄：设置事件监听
   */
  private setupEventListeners(): void {
    // 20260321-徐志雄：监听对象添加
    this.canvas.on('object:added', e => {
      const obj = e.target as FabricObject;
      if (obj) {
        this.spatialHash.insert(obj);
      }
    });

    // 20260321-徐志雄：监听对象移除
    this.canvas.on('object:removed', e => {
      const obj = e.target as FabricObject;
      if (obj) {
        this.spatialHash.remove(obj);
      }
    });

    // 20260321-徐志雄：监听对象移动
    this.canvas.on('object:moving', e => {
      const obj = e.target as FabricObject;
      if (obj) {
        this.spatialHash.update(obj);
      }
    });

    // 20260321-徐志雄：监听对象修改
    this.canvas.on('object:modified', () => {
      this.rebuildSpatialIndex();
    });
  }

  /**
   * 20260321-徐志雄：设置性能统计收集
   */
  private setupStatsCollection(): void {
    if (!this.config.debug) return;

    // 20260822-性能优化：保存定时器句柄（原先匿名 setInterval 无法清理），
    // 并防止重复创建导致统计定时器叠加
    if (this.statsTimer) return;

    // 20260321-徐志雄：定期输出性能统计
    this.statsTimer = setInterval(() => {
      if (!this.enabled) return;
      const stats = this.getStats();
      console.log('[CanvasOptimizer] 性能统计:', JSON.stringify(stats, null, 2));
    }, this.statsInterval);
  }

  /**
   * 20260321-徐志雄：启用优化
   */
  public enable(): void {
    this.enabled = true;

    // 20260321-徐志雄：启用分层
    if (this.layerManager) {
      this.layerManager.setEnabled(true);
    }

    // 20260321-徐志雄：启用批量渲染
    if (this.batchRenderManager) {
      this.batchRenderManager.resume();
    }

    // 20260321-徐志雄：启用调试
    if (this.layerManager) {
      this.layerManager.setDebug(this.config.debug!);
    }
    if (this.batchRenderManager) {
      this.batchRenderManager.setDebug(this.config.debug!);
    }
    if (this.linePool) {
      this.linePool.setDebug(this.config.debug!);
    }

    console.log('[CanvasOptimizer] 性能优化已启用');
  }

  /**
   * 20260321-徐志雄：禁用优化
   */
  public disable(): void {
    this.enabled = false;

    // 20260321-徐志雄：禁用分层
    if (this.layerManager) {
      this.layerManager.setEnabled(false);
    }

    // 20260321-徐志雄：暂停批量渲染
    if (this.batchRenderManager) {
      this.batchRenderManager.pause();
    }

    // 20260822-性能优化：清理统计定时器，防止优化器销毁后定时器仍在后台运行
    if (this.statsTimer) {
      clearInterval(this.statsTimer);
      this.statsTimer = null;
    }

    console.log('[CanvasOptimizer] 性能优化已禁用');
  }

  /**
   * 20260321-徐志雄：获取空间哈希
   */
  public getSpatialHash(): SpatialHash {
    return this.spatialHash;
  }

  /**
   * 20260321-徐志雄：获取分层管理器
   */
  public getLayerManager(): LayerManager | null {
    return this.layerManager;
  }

  /**
   * 20260321-徐志雄：获取批量渲染管理器
   */
  public getBatchRenderManager(): BatchRenderManager | null {
    return this.batchRenderManager;
  }

  /**
   * 20260321-徐志雄：获取对象池
   */
  public getLinePool(): LinePool {
    return this.linePool;
  }

  /**
   * 20260321-徐志雄：获取 Worker 管理器
   */
  public getWorkerManager(): AlignmentWorkerManager | null {
    return this.workerManager;
  }

  /**
   * 20260321-徐志雄：重建空间索引
   */
  public rebuildSpatialIndex(): void {
    const objects = this.canvas.getObjects();
    this.spatialHash.rebuild(objects);

    if (this.config.debug) {
      console.log(`[CanvasOptimizer] 空间索引已重建，共${objects.length} 个对象`);
    }
  }

  /**
   * 20260321-徐志雄：查询邻近对象
   * @param target - 目标对象
   * @param margin - 边距
   */
  public queryNearby(target: FabricObject, margin: number = 50): FabricObject[] {
    return this.spatialHash.queryNearby(target, margin);
  }

  /**
   * 20260321-徐志雄：获取性能统计
   */
  public getStats(): OptimizerStats {
    return {
      spatialHash: this.spatialHash.getStats(),
      batchRender: this.batchRenderManager?.getStatus() || {
        enabled: false,
        isRendering: false,
        pendingTasks: 0,
        dirtyLayers: [],
        fps: 0
      },
      linePool: this.linePool.getStats(),
      worker: this.workerManager
        ? {
            supported: this.workerManager.isSupported(),
            ready: this.workerManager.isReady(),
            totalRequests: this.workerManager.getStats().totalRequests,
            avgResponseTime: this.workerManager.getStats().avgResponseTime
          }
        : {
            supported: false,
            ready: false,
            totalRequests: 0,
            avgResponseTime: 0
          }
    };
  }

  /**
   * 20260321-徐志雄：绘制对齐线
   * @param ctx - Canvas 上下文
   * @param lines - 线段数据
   * @param style - 样式
   */
  public drawAlignLines(
    ctx: CanvasRenderingContext2D,
    lines: { x1: number; y1: number; x2: number; y2: number }[],
    style?: { strokeStyle?: string; lineWidth?: number }
  ): void {
    for (const line of lines) {
      this.linePool.drawLine(ctx, line.x1, line.y1, line.x2, line.y2, style);
    }
  }

  /**
   * 20260321-徐志雄：绘制间距线
   * @param ctx - Canvas 上下文
   * @param spacings - 间距数据
   */
  public drawSpacing(
    ctx: CanvasRenderingContext2D,
    spacings: { x1: number; y1: number; x2: number; y2: number; distance: number }[],
    style?: { strokeStyle?: string; lineWidth?: number }
  ): void {
    for (const spacing of spacings) {
      this.linePool.drawLine(ctx, spacing.x1, spacing.y1, spacing.x2, spacing.y2, style);
    }
  }

  /**
   * 20260321-徐志雄：标记层为脏
   */
  public markDirty(layer: 'objects' | 'guides' | 'spacing' | 'selection' | 'grid' | 'overlay'): void {
    if (this.batchRenderManager) {
      this.batchRenderManager.markDirty(layer);
    }
  }

  /**
   * 20260321-徐志雄：是否启用
   */
  public isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * 20260321-徐志雄：销毁
   */
  public dispose(): void {
    super.dispose();

    if (this.layerManager) {
      this.layerManager.dispose();
    }

    if (this.batchRenderManager) {
      this.batchRenderManager.dispose();
    }

    if (this.workerManager) {
      this.workerManager.dispose();
    }

    console.log('[CanvasOptimizer] 资源已清理');
  }
}

/**
 * 20260321-徐志雄：创建默认优化器实例（单例）
 */
let defaultOptimizer: CanvasOptimizer | null = null;

/**
 * 20260321-徐志雄：初始化优化器
 */
export function initOptimizer(canvas: Canvas, config?: OptimizerConfig): CanvasOptimizer {
  if (defaultOptimizer) {
    defaultOptimizer.dispose();
  }
  defaultOptimizer = new CanvasOptimizer(canvas, config);
  return defaultOptimizer;
}

/**
 * 20260321-徐志雄：获取默认优化器
 */
export function getOptimizer(): CanvasOptimizer | null {
  return defaultOptimizer;
}

/**
 * 20260321-徐志雄：销毁默认优化器
 */
export function disposeOptimizer(): void {
  if (defaultOptimizer) {
    defaultOptimizer.dispose();
    defaultOptimizer = null;
  }
}
