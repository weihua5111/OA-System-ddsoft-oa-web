/**
 * ExtendedOptimizer - 扩展性能优化器
 *
 * 20260321-陈伟华-整合所有性能优化模块，提供统一的优化接口：
 *
 * 后台说明（本模块不修改的功能）：
 * - 所有现有的 Fabric.js 功能保持不变
 * - 本模块是可选择的性能增强层
 * - 如有兼容问题，可以整体移除，不影响原有功能
 *
 * 整合的优化组件：
 * - CanvasOptimizer: 基础优化（空闲渲染、特效缓存、对象池、Worker）
 * - ImageFilterOptimizer: 图像滤镜优化
 * - TextRenderOptimizer: 文本渲染优化
 * - ViewportOptimizer: 视口裁剪优化
 * - SelectionOptimizer: 选择操作优化
 * - MemoryOptimizer: 内存管理优化
 * - SaveOptimizer: 保存优化（增量保存、Worker 异步序列、离线队列）
 *
 * 使用方式：
 * ```typescript
 * import { ExtendedOptimizer } from '@/views/design/app/ExtendedOptimizer'
 *
 * // 创建优化器
 * const optimizer = new ExtendedOptimizer(canvas, {
 *   // 基础优化
 *   base: {
 *     enableLayer: true,
 *     enableBatchRender: true,
 *     enableObjectPool: true,
 *     enableWorker: true
 *   },
 *   // 图像优化
 *   enableImageFilter: true,
 *   // 文本优化
 *   enableTextRender: true,
 *   // 视口优化
 *   enableViewport: true,
 *   // 选择优化
 *   enableSelection: true,
 *   // 内存优化
 *   enableMemory: true,
 *   // 保存优化
 *   enableSave: true
 * })
 *
 * // 启用所有优化
 * optimizer.enable()
 *
 * // 获取性能统计
 * const stats = optimizer.getStats()
 * console.log(JSON.stringify(stats, null, 2))
 * ```
 */
import type { Canvas } from 'fabric';

// 20260321-陈伟华-导入所有优化组件
import { CanvasOptimizer } from './CanvasOptimizer';
import { ImageFilterOptimizer, getDefaultImageFilterOptimizer } from './ImageFilterOptimizer';
import { TextRenderOptimizer, getDefaultTextRenderOptimizer } from './TextRenderOptimizer';
import { ViewportOptimizer, setDefaultViewportOptimizer } from './ViewportOptimizer';
import { SelectionOptimizer, setDefaultSelectionOptimizer } from './SelectionOptimizer';
import { MemoryOptimizer, setDefaultMemoryOptimizer } from './MemoryOptimizer';
import { SaveOptimizer, initSaveOptimizer } from './SaveOptimizer';

/**
 * 20260321-陈伟华-扩展优化器配置
 */
export interface ExtendedOptimizerConfig {
  /** 基础优化配置 */
  base?: Parameters<typeof CanvasOptimizer>[1];
  /** 启用图像滤镜优化 */
  enableImageFilter?: boolean;
  /** 启用文本渲染优化 */
  enableTextRender?: boolean;
  /** 启用视口优化 */
  enableViewport?: boolean;
  /** 启用选择优化 */
  enableSelection?: boolean;
  /** 启用内存优化 */
  enableMemory?: boolean;
  /** 启用保存优化 */
  enableSave?: boolean;
  /** 调试模式 */
  debug?: boolean;
}

/**
 * 20260321-陈伟华-完整性能统计
 */
export interface FullStats {
  /** 基础优化统计 */
  base: ReturnType<typeof CanvasOptimizer.prototype.getStats>;
  /** 图像滤镜统计 */
  imageFilter?: {
    webglSupported: boolean;
    webglFilters: number;
    canvasFilters: number;
    avgTime: number;
  };
  /** 文本渲染统计 */
  textRender?: {
    cacheSize: number;
    cacheHitRate: number;
    cacheHits: number;
    cacheMisses: number;
  };
  /** 视口统计 */
  viewport?: {
    totalObjects: number;
    visibleObjects: number;
    cullingEfficiency: number;
    currentZoom: number;
  };
  /** 选择统计 */
  selection?: {
    selectionChanges: number;
    cacheHitRate: number;
    batchMoves: number;
  };
  /** 内存统计 */
  memory?: {
    objectCount: number;
    cachedImageCount: number;
    estimatedMemory: number;
  };
  /** 保存统计 */
  save?: {
    totalSaves: number;
    diffSaves: number;
    fullSaves: number;
    batchedSaves: number;
    offlineSaves: number;
    workerSaves: number;
  };
}

/**
 * 20260321-陈伟华-ExtendedOptimizer 类
 *
 * 整合所有性能优化组件
 */
export class ExtendedOptimizer {
  /** 20260321-陈伟华-基础优化器 */
  public base: CanvasOptimizer;

  /** 20260321-陈伟华-图像滤镜优化器 */
  public imageFilter: ImageFilterOptimizer | null = null;

  /** 20260321-陈伟华-文本渲染优化器 */
  public textRender: TextRenderOptimizer | null = null;

  /** 20260321-陈伟华-视口优化器 */
  public viewport: ViewportOptimizer | null = null;

  /** 20260321-陈伟华-选择优化器 */
  public selection: SelectionOptimizer | null = null;

  /** 20260321-陈伟华-内存优化器 */
  public memory: MemoryOptimizer | null = null;

  /** 20260321-陈伟华-保存优化器 */
  public save: SaveOptimizer | null = null;

  /** 20260321-陈伟华-配置 */
  private config: ExtendedOptimizerConfig;

  /** 20260321-陈伟华-Canvas 引用 */
  private canvas: Canvas;

  /** 20260321-陈伟华-是否启用 */
  private enabled: boolean = false;

  /** 20260321-陈伟华-调试模式 */
  private debug: boolean = false;

  /**
   * 20260321-陈伟华-构造函数
   */
  constructor(canvas: Canvas, config: ExtendedOptimizerConfig = {}) {
    this.canvas = canvas;
    this.config = {
      debug: false,
      ...config
    };

    this.debug = this.config.debug || false;

    // 20260321-陈伟华-初始化基础优化器
    this.base = new CanvasOptimizer(canvas, {
      debug: this.debug,
      ...this.config.base
    });

    // 20260321-陈伟华-按需初始化各优化器
    this.initComponents();

    console.log('[ExtendedOptimizer] 扩展性能优化器初始化完成');
  }

  /**
   * 20260321-陈伟华-初始化各优化组件
   */
  private initComponents(): void {
    // 20260321-陈伟华-初始化图像滤镜优化器
    if (this.config.enableImageFilter !== false) {
      this.imageFilter = getDefaultImageFilterOptimizer();
      if (this.debug) {
        this.imageFilter.setDebug(true);
      }
    }

    // 20260321-陈伟华-初始化文本渲染优化器
    if (this.config.enableTextRender !== false) {
      this.textRender = getDefaultTextRenderOptimizer();
      if (this.debug) {
        this.textRender.setDebug(true);
      }
    }

    // 20260321-陈伟华-初始化视口优化器
    if (this.config.enableViewport !== false) {
      this.viewport = new ViewportOptimizer(this.canvas);
      setDefaultViewportOptimizer(this.viewport);
      if (this.debug) {
        this.viewport.setDebug(true);
      }
    }

    // 20260321-陈伟华-初始化选择优化器
    if (this.config.enableSelection !== false) {
      this.selection = new SelectionOptimizer(this.canvas);
      setDefaultSelectionOptimizer(this.selection);
      if (this.debug) {
        this.selection.setDebug(true);
      }
    }

    // 20260321-陈伟华-初始化内存优化器
    if (this.config.enableMemory !== false) {
      this.memory = new MemoryOptimizer(this.canvas);
      setDefaultMemoryOptimizer(this.memory);
      if (this.debug) {
        this.memory.setDebug(true);
      }

      // 20260321-陈伟华-启动定时清理
      this.memory.startCleanupTimer();
    }

    // 20260321-陈伟华-初始化保存优化器
    if (this.config.enableSave !== false) {
      this.save = initSaveOptimizer();
      if (this.debug) {
        this.save.setDebug(true);
      }
    }
  }

  /**
   * 20260321-陈伟华-启用所有优化
   */
  public enable(): void {
    this.enabled = true;
    this.base.enable();

    if (this.save) {
      this.save.enable();
    }

    console.log('[ExtendedOptimizer] 所有优化已启用');
  }

  /**
   * 20260321-陈伟华-禁用所有优化
   *
   * 20260321-陈伟华-注意：使用后不影响原有功能，只是性能优化不再生效
   */
  public disable(): void {
    this.enabled = false;
    this.base.disable();

    if (this.viewport) {
      this.viewport.setCullingEnabled(false);
    }

    if (this.selection) {
      this.selection.setEnabled(false);
    }

    if (this.memory) {
      this.memory.setEnabled(false);
    }

    if (this.save) {
      this.save.disable();
    }

    console.log('[ExtendedOptimizer] 所有优化已禁用');
  }

  /**
   * 20260321-陈伟华-是否已启动
   */
  public isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * 20260321-陈伟华-获取完整性能统计
   */
  public getStats(): FullStats {
    const stats: FullStats = {
      base: this.base.getStats()
    };

    // 20260321-陈伟华-图像滤镜统计
    if (this.imageFilter) {
      const filterStats = this.imageFilter.getStats();
      stats.imageFilter = {
        webglSupported: filterStats.webglSupported,
        webglFilters: filterStats.webglFilters,
        canvasFilters: filterStats.canvasFilters,
        avgTime: filterStats.avgTime
      };
    }

    // 20260321-陈伟华-文本渲染统计
    if (this.textRender) {
      const textStats = this.textRender.getStats();
      stats.textRender = {
        cacheSize: textStats.cacheSize,
        cacheHitRate: textStats.cacheHitRate,
        cacheHits: textStats.cacheHits,
        cacheMisses: textStats.cacheMisses
      };
    }

    // 20260321-陈伟华-视口统计
    if (this.viewport) {
      const viewportStats = this.viewport.getStats();
      stats.viewport = {
        totalObjects: viewportStats.totalObjects,
        visibleObjects: viewportStats.visibleObjects,
        cullingEfficiency: viewportStats.cullingEfficiency,
        currentZoom: viewportStats.currentZoom
      };
    }

    // 20260321-陈伟华-选择统计
    if (this.selection) {
      const selectionStats = this.selection.getStats();
      stats.selection = {
        selectionChanges: selectionStats.selectionChanges,
        cacheHitRate: selectionStats.cacheHitRate,
        batchMoves: selectionStats.batchMoves
      };
    }

    // 20260321-陈伟华-内存统计
    if (this.memory) {
      const memoryStats = this.memory.getStats();
      stats.memory = {
        objectCount: memoryStats.objectCount,
        cachedImageCount: memoryStats.cachedImageCount,
        estimatedMemory: memoryStats.estimatedMemory
      };
    }

    // 20260321-陈伟华-保存统计
    if (this.save) {
      const saveStats = this.save.getStats();
      stats.save = {
        totalSaves: saveStats.totalSaves,
        diffSaves: saveStats.diffSaves,
        fullSaves: saveStats.fullSaves,
        batchedSaves: saveStats.batchedSaves,
        offlineSaves: saveStats.offlineSaves,
        workerSaves: saveStats.workerSaves
      };
    }

    return stats;
  }

  /**
   * 20260321-陈伟华-打印性能统计到控制台
   */
  public logStats(): void {
    const stats = this.getStats();

    console.group('[ExtendedOptimizer] 性能统计');

    console.group('基础优化');
    console.log('空间哈希:', stats.base.spatialHash);
    console.log('批量渲染:', stats.base.batchRender);
    console.log('对象池:', stats.base.linePool);
    console.log('Worker:', stats.base.worker);
    console.groupEnd();

    if (stats.imageFilter) {
      console.group('图像滤镜');
      console.log('WebGL 支持:', stats.imageFilter.webglSupported);
      console.log('WebGL 滤镜:', stats.imageFilter.webglFilters);
      console.log('Canvas 滤镜:', stats.imageFilter.canvasFilters);
      console.groupEnd();
    }

    if (stats.textRender) {
      console.group('文本渲染');
      console.log('缓存大小:', stats.textRender.cacheSize);
      console.log('缓存击中率:', `${(stats.textRender.cacheHitRate * 100).toFixed(1)}%`);
      console.groupEnd();
    }

    if (stats.viewport) {
      console.group('视口裁剪');
      console.log('总对象数:', stats.viewport.totalObjects);
      console.log('可见对象:', stats.viewport.visibleObjects);
      console.log('裁剪效率:', `${(stats.viewport.cullingEfficiency * 100).toFixed(1)}%`);
      console.groupEnd();
    }

    if (stats.selection) {
      console.group('选择操作');
      console.log('选择变化:', stats.selection.selectionChanges);
      console.log('缓存击中率:', `${(stats.selection.cacheHitRate * 100).toFixed(1)}%`);
      console.groupEnd();
    }

    if (stats.memory) {
      console.group('内存管理');
      console.log('对象数:', stats.memory.objectCount);
      console.log('缓存图像:', stats.memory.cachedImageCount);
      console.log('预计内存:', `${stats.memory.estimatedMemory.toFixed(2)}MB`);
      console.groupEnd();
    }

    if (stats.save) {
      console.group('保存优化');
      console.log('总保存次数:', stats.save.totalSaves);
      console.log('增量保存:', stats.save.diffSaves);
      console.log('全量保存:', stats.save.fullSaves);
      console.log('批量保存:', stats.save.batchedSaves);
      console.log('离线保存:', stats.save.offlineSaves);
      console.log('Worker 保存:', stats.save.workerSaves);
      console.groupEnd();
    }

    console.groupEnd();
  }

  /**
   * 20260321-陈伟华-执行清理
   */
  public cleanup(): void {
    if (this.memory) {
      this.memory.cleanup();
    }
    if (this.save) {
      this.save.clearCache();
    }
  }

  /**
   * 20260321-陈伟华-启用/禁用调试模式
   */
  public setDebug(debug: boolean): void {
    this.debug = debug;

    if (this.imageFilter) {
      this.imageFilter.setDebug(debug);
    }
    if (this.textRender) {
      this.textRender.setDebug(debug);
    }
    if (this.viewport) {
      this.viewport.setDebug(debug);
    }
    if (this.selection) {
      this.selection.setDebug(debug);
    }
    if (this.memory) {
      this.memory.setDebug(debug);
    }
    if (this.save) {
      this.save.setDebug(debug);
    }
  }

  /**
   * 20260321-陈伟华-销毁
   *
   * 20260321-陈伟华-如需移除所有优化，调用此方法
   */
  public dispose(): void {
    // 20260321-陈伟华-禁用优化
    this.disable();

    // 20260321-陈伟华-销毁各组件
    if (this.viewport) {
      this.viewport.dispose();
    }
    if (this.selection) {
      this.selection.dispose();
    }
    if (this.memory) {
      this.memory.dispose();
    }
    if (this.save) {
      this.save.dispose();
    }

    this.base.dispose();

    console.log('[ExtendedOptimizer] 资源已清理');
  }
}

// 20260321-陈伟华-导出所有优化组件
export {
  CanvasOptimizer,
  ImageFilterOptimizer,
  TextRenderOptimizer,
  ViewportOptimizer,
  SelectionOptimizer,
  MemoryOptimizer,
  SaveOptimizer,
  getDefaultImageFilterOptimizer,
  getDefaultTextRenderOptimizer,
  getDefaultViewportOptimizer,
  setDefaultViewportOptimizer,
  getDefaultSelectionOptimizer,
  setDefaultSelectionOptimizer,
  getDefaultMemoryOptimizer,
  setDefaultMemoryOptimizer,
  initSaveOptimizer,
  getSaveOptimizer,
  disposeSaveOptimizer
};

// 20260321-陈伟华-创建默认实例（单例）
let defaultOptimizer: ExtendedOptimizer | null = null;

/**
 * 20260321-陈伟华-初始化扩展优化器
 */
export function initExtendedOptimizer(canvas: Canvas, config?: ExtendedOptimizerConfig): ExtendedOptimizer {
  if (defaultOptimizer) {
    defaultOptimizer.dispose();
  }
  defaultOptimizer = new ExtendedOptimizer(canvas, config);
  return defaultOptimizer;
}

/**
 * 20260321-陈伟华-获取默认实例
 */
export function getExtendedOptimizer(): ExtendedOptimizer | null {
  return defaultOptimizer;
}

/**
 * 20260321-陈伟华-销毁默认实例
 */
export function disposeExtendedOptimizer(): void {
  if (defaultOptimizer) {
    defaultOptimizer.dispose();
    defaultOptimizer = null;
  }
}
