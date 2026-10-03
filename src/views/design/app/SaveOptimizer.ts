/**
 * SaveOptimizer - 保存性能优化器
 *
 * 20260321-徐志雄：优化数据保存和加载性能
 *
 * 背景说明（本模块不修改的功能）：
 * - 不修改现有 API 接口调用
 * - 不修改现有 Store 数据结构
 * - 本模块提供可选的性能改进，不影响现有保存逻辑
 *
 * 核心优化：
 * 1. 差异保存 - 只保存变更的部分
 * 2. Web Worker 序列化 - 避免阻塞主线程
 * 3. 批量保存节流 - 合并频繁的保存请求
 * 4. 缓存优化 - 避免重复序列号
 * 5. 离线队列 - 网络不佳时缓存请求
 *
 * 使用方式：
 * ```typescript
 * import { SaveOptimizer, initSaveOptimizer } from '@/views/design/app/SaveOptimizer'
 *
 * // 初始化
 * const saveOptimizer = initSaveOptimizer(store)
 *
 * // 启用优化
 * saveOptimizer.enable()
 *
 * // 监听变化（自动优化）
 * saveOptimizer.onCanvasChange(pageId, objects)
 * ```
 */
import { Disposable } from '@/views/design/utils/lifecycle';

/**
 * 20260321-徐志雄：保存变化类型
 */
export type ChangeType = 'add' | 'update' | 'delete' | 'move' | 'resize' | 'rotate';

/**
 * 20260321-徐志雄：变化记录
 */
interface ChangeRecord {
  /** 页面 ID */
  pageId: string;
  /** 元素 ID */
  elementId: string;
  /** 变化类型 */
  type: ChangeType;
  /** 变化时间 */
  timestamp: number;
  /** 变化前数据 */
  before?: any;
  /** 变化后数据 */
  after?: any;
  /** 元素索引 */
  index: number;
}

/**
 * 20260321-徐志雄：差异保存结果
 */
interface DiffResult {
  /** 是否有效差异 */
  hasDiff: boolean;
  /** 新增元素 */
  added: any[];
  /** 更新元素 */
  updated: any[];
  /** 删除元素 ID */
  deleted: string[];
  /** 完整数据（需要全量保存时） */
  fullData?: any;
}

/**
 * 20260321-徐志雄：保存任务
 */
interface SaveTask {
  /** 页面 ID */
  pageId: string;
  /** 保存类型 */
  type: 'full' | 'diff';
  /** 数据 */
  data: any;
  /** 创建时间 */
  createdAt: number;
  /** 是否已处理 */
  processed: boolean;
}

/**
 * 20260321-徐志雄：保存优化配置
 */
export interface SaveOptimizerConfig {
  /** 批量保存间隔（ms） */
  batchInterval?: number;
  /** 差异保存阈值（变化元素比例超过此值使用全量保存） */
  diffThreshold?: number;
  /** 是否启用 Web Worker 序列化 */
  enableWorkerSerialization?: boolean;
  /** 是否启用差异保存 */
  enableDiffSave?: boolean;
  /** 离线队列最大大小 */
  offlineQueueMaxSize?: number;
  /** 缓存最大数量 */
  cacheMaxSize?: number;
}

/**
 * 20260321-徐志雄：SaveOptimizer 类
 *
 * 提供高性能的数据保存优化
 */
export class SaveOptimizer extends Disposable {
  /** 20260321-徐志雄：配置 */
  private config: Required<SaveOptimizerConfig>;

  /** 20260321-徐志雄：当前页面数据缓存 */
  private pageCache: Map<string, any> = new Map();

  /** 20260321-徐志雄：元素 ID 缓存 */
  private elementIdCache: Map<string, Set<string>> = new Map();

  /** 20260321-徐志雄：变化记录队列 */
  private changeQueue: ChangeRecord[] = [];

  /** 20260321-徐志雄：保存任务队列 */
  private saveTaskQueue: SaveTask[] = [];

  /** 20260321-徐志雄：批量保存 RAF ID */
  private batchRafId: number | null = null;

  /** 20260321-徐志雄：离线队列 */
  private offlineQueue: SaveTask[] = [];

  /** 20260321-徐志雄：序列化 Worker */
  private worker: Worker | null = null;

  /** 20260321-徐志雄：是否启用 */
  private enabled: boolean = false;

  /** 20260321-徐志雄：是否支持 Worker */
  private workerSupported: boolean = false;

  /** 20260321-徐志雄：是否在线 */
  private online: boolean = true;

  /** 20260321-徐志雄：调试模式 */
  private debug: boolean = false;

  /** 20260321-徐志雄：性能统计 */
  private stats = {
    totalSaves: 0,
    diffSaves: 0,
    fullSaves: 0,
    batchedSaves: 0,
    offlineSaves: 0,
    workerSaves: 0,
    cacheHits: 0,
    avgSaveTime: 0,
    totalSaveTime: 0
  };

  /**
   * 20260321-徐志雄：构造函数
   */
  constructor(config: SaveOptimizerConfig = {}) {
    super();

    // 20260321-徐志雄：设置默认配置
    this.config = {
      batchInterval: config.batchInterval ?? 500,
      diffThreshold: config.diffThreshold ?? 0.3,
      enableWorkerSerialization: config.enableWorkerSerialization ?? true,
      enableDiffSave: config.enableDiffSave ?? true,
      offlineQueueMaxSize: config.offlineQueueMaxSize ?? 50,
      cacheMaxSize: config.cacheMaxSize ?? 100
    };

    // 20260321-徐志雄：初始化 Worker
    if (this.config.enableWorkerSerialization && typeof Worker !== 'undefined') {
      this.initWorker();
    }

    // 20260321-徐志雄：设置在线/离线监听
    this.setupOnlineListener();

    console.log('[SaveOptimizer] 保存优化器初始化完成');
  }

  /**
   * 20260321-徐志雄：初始化 Web Worker
   */
  private initWorker(): void {
    try {
      // 20260321-徐志雄：创建 Worker（使用 Vite worker 语法）
      this.worker = new Worker(new URL('./save.worker.ts', import.meta.url), { type: 'module' });

      this.worker.onmessage = this.handleWorkerMessage.bind(this);
      this.worker.onerror = this.handleWorkerError.bind(this);

      this.workerSupported = true;

      if (this.debug) {
        console.log('[SaveOptimizer] Worker 已启动');
      }
    } catch (error) {
      this.workerSupported = false;

      if (this.debug) {
        console.warn('[SaveOptimizer] Worker 初始化失败', error);
      }
    }
  }

  /**
   * 20260321-徐志雄：处理 Worker 消息
   */
  private handleWorkerMessage(event: MessageEvent): void {
    const { type, result, error } = event.data;

    if (error) {
      console.error('[SaveOptimizer] Worker 错误:', error);
      return;
    }

    if (type === 'SERIALIZE_RESULT') {
      // 20260321-徐志雄：处理序列化结果
      this.handleSerializeResult(result);
    }
  }

  /**
   * 20260321-徐志雄：处理 Worker 错误
   */
  private handleWorkerError(error: ErrorEvent): void {
    console.error('[SaveOptimizer] Worker 错误:', error);
  }

  /**
   * 20260321-徐志雄：处理序列化结果
   */
  private handleSerializeResult(result: any): void {
    // 20260321-徐志雄：结果已通过 Worker 处理
    if (this.debug) {
      console.log('[SaveOptimizer] Worker 序列化完成');
    }
  }

  /**
   * 20260321-徐志雄：设置在线/离线监听
   */
  private setupOnlineListener(): void {
    if (typeof window === 'undefined') return;

    window.addEventListener('online', () => {
      this.online = true;
      this.flushOfflineQueue();
    });

    window.addEventListener('offline', () => {
      this.online = false;

      if (this.debug) {
        console.log('[SaveOptimizer] 网络已断开，启动离线队列');
      }
    });
  }

  /**
   * 20260321-徐志雄：启用优化
   */
  public enable(): void {
    this.enabled = true;
    console.log('[SaveOptimizer] 保存优化已启用');
  }

  /**
   * 20260321-徐志雄：禁用优化
   */
  public disable(): void {
    this.enabled = false;
    console.log('[SaveOptimizer] 保存优化已禁用');
  }

  /**
   * 20260321-徐志雄：缓存页面数据
   *
   * 20260321-徐志雄：用于后续差异比较
   */
  public cachePageData(pageId: string, data: any): void {
    // 20260321-徐志雄：检查缓存大小
    if (this.pageCache.size >= this.config.cacheMaxSize) {
      // 20260321-徐志雄：删除最早的缓存
      const firstKey = this.pageCache.keys().next().value;
      this.pageCache.delete(firstKey);
    }

    // 20260321-徐志雄：深度克隆数据
    const clonedData = this.deepClone(data);

    // 20260321-徐志雄：提取元素 ID
    const elementIds = new Set<string>();
    if (clonedData.objects) {
      for (const obj of clonedData.objects) {
        if (obj.id) {
          elementIds.add(obj.id);
        }
      }
    }

    this.pageCache.set(pageId, clonedData);
    this.elementIdCache.set(pageId, elementIds);
  }

  /**
   * 20260321-徐志雄：深度克隆
   */
  private deepClone(obj: any): any {
    try {
      // 20260321-徐志雄：优先使用 structuredClone
      return structuredClone(obj);
    } catch {
      // 20260321-徐志雄：回退到 JSON 方法
      return JSON.parse(JSON.stringify(obj));
    }
  }

  /**
   * 20260321-徐志雄：记录变化
   */
  public recordChange(
    pageId: string,
    elementId: string,
    type: ChangeType,
    before?: any,
    after?: any,
    index?: number
  ): void {
    if (!this.enabled) return;

    this.changeQueue.push({
      pageId,
      elementId,
      type,
      timestamp: Date.now(),
      before,
      after,
      index: index ?? 0
    });

    // 20260321-徐志雄：调度批量保存检查
    this.scheduleBatchSave();
  }

  /**
   * 20260321-徐志雄：计算差异
   *
   * 20260321-徐志雄：比较新旧数据，返回差异
   */
  public calculateDiff(pageId: string, newData: any): DiffResult {
    const cachedData = this.pageCache.get(pageId);

    // 20260321-徐志雄：无缓存，执行全量保存
    if (!cachedData) {
      this.cachePageData(pageId, newData);
      return { hasDiff: true, added: [], updated: [], deleted: [], fullData: newData };
    }

    // 20260321-徐志雄：差异比较
    const oldObjects = cachedData.objects || [];
    const newObjects = newData.objects || [];

    const added: any[] = [];
    const updated: any[] = [];
    const deleted: string[] = [];

    // 20260321-徐志雄：构建旧数据映射
    const oldMap = new Map<string, any>();
    for (const obj of oldObjects) {
      if (obj.id) {
        oldMap.set(obj.id, obj);
      }
    }

    // 20260321-徐志雄：构建新数据映射
    const newMap = new Map<string, any>();
    for (const obj of newObjects) {
      if (obj.id) {
        newMap.set(obj.id, obj);
      }
    }

    // 20260321-徐志雄：查找新增和更新的元素
    for (const obj of newObjects) {
      if (!obj.id) continue;

      const oldObj = oldMap.get(obj.id);

      if (!oldObj) {
        // 20260321-徐志雄：新增
        added.push(obj);
      } else if (this.isObjectChanged(oldObj, obj)) {
        // 20260321-徐志雄：更新
        updated.push({
          id: obj.id,
          changes: this.getObjectChanges(oldObj, obj)
        });
      }
    }

    // 20260321-徐志雄：查找删除的元素
    for (const obj of oldObjects) {
      if (obj.id && !newMap.has(obj.id)) {
        deleted.push(obj.id);
      }
    }

    // 20260321-徐志雄：计算变化比例
    const totalCount = Math.max(oldObjects.length, newObjects.length);
    const changeCount = added.length + updated.length + deleted.length;
    const changeRatio = totalCount > 0 ? changeCount / totalCount : 0;

    // 20260321-徐志雄：如果变化比例超过阈值，使用全量保存
    if (changeRatio > this.config.diffThreshold) {
      if (this.debug) {
        console.log(`[SaveOptimizer] 变化比例 ${changeRatio.toFixed(2)} 超过阈值，使用全量保存`);
      }
      return { hasDiff: true, added, updated, deleted, fullData: newData };
    }

    // 20260321-徐志雄：更新缓存
    this.cachePageData(pageId, newData);

    // 20260321-徐志雄：返回差异
    return {
      hasDiff: added.length > 0 || updated.length > 0 || deleted.length > 0,
      added,
      updated,
      deleted
    };
  }

  /**
   * 20260321-徐志雄：检查对象是否变化
   */
  private isObjectChanged(oldObj: any, newObj: any): boolean {
    const propsToCompare = [
      'left',
      'top',
      'width',
      'height',
      'scaleX',
      'scaleY',
      'angle',
      'text',
      'fill',
      'stroke',
      'opacity',
      'visible'
    ];

    for (const prop of propsToCompare) {
      if (oldObj[prop] !== newObj[prop]) {
        return true;
      }
    }

    // 20260321-徐志雄：比较其他关键属性
    return JSON.stringify(oldObj) !== JSON.stringify(newObj);
  }

  /**
   * 20260321-徐志雄：获取对象变化
   */
  private getObjectChanges(oldObj: any, newObj: any): any {
    const changes: any = {};

    for (const key of Object.keys(newObj)) {
      if (JSON.stringify(oldObj[key]) !== JSON.stringify(newObj[key])) {
        changes[key] = {
          old: oldObj[key],
          new: newObj[key]
        };
      }
    }

    return changes;
  }

  /**
   * 20260321-徐志雄：调度批量保存
   */
  private scheduleBatchSave(): void {
    if (this.batchRafId !== null) return;

    this.batchRafId = requestAnimationFrame(() => {
      this.batchRafId = null;
      this.processBatchSave();
    });
  }

  /**
   * 20260321-徐志雄：处理批量保存
   */
  private processBatchSave(): void {
    if (this.changeQueue.length === 0) return;

    // 20260321-徐志雄：按页面分组
    const changesByPage = new Map<string, ChangeRecord[]>();

    for (const change of this.changeQueue) {
      if (!changesByPage.has(change.pageId)) {
        changesByPage.set(change.pageId, []);
      }
      changesByPage.get(change.pageId)!.push(change);
    }

    // 20260321-徐志雄：清空队列
    this.changeQueue = [];

    // 20260321-徐志雄：创建保存任务
    for (const [pageId, changes] of changesByPage) {
      this.createSaveTask(pageId, changes);
    }

    this.stats.batchedSaves++;
  }

  /**
   * 20260321-徐志雄：创建保存任务
   */
  private createSaveTask(pageId: string, changes: ChangeRecord[]): void {
    const task: SaveTask = {
      pageId,
      type: 'diff',
      data: changes,
      createdAt: Date.now(),
      processed: false
    };

    this.saveTaskQueue.push(task);
    this.scheduleFlushQueue();
  }

  /**
   * 20260321-徐志雄：调度刷新队列
   */
  private scheduleFlushQueue(): void {
    // 20260321-徐志雄：延迟处理，合并多个任务
    setTimeout(() => {
      this.flushSaveQueue();
    }, this.config.batchInterval);
  }

  /**
   * 20260321-徐志雄：刷新保存队列
   */
  private flushSaveQueue(): void {
    if (this.saveTaskQueue.length === 0) return;

    const tasks = this.saveTaskQueue.splice(0);

    for (const task of tasks) {
      if (this.online) {
        // 20260321-徐志雄：在线，发送到服务器
        this.sendSaveRequest(task);
      } else {
        // 20260321-徐志雄：离线，加入离线队列
        this.addToOfflineQueue(task);
      }
    }
  }

  /**
   * 20260321-徐志雄：发送保存请求（需要外部实现）
   */
  private sendSaveRequest(task: SaveTask): void {
    // 20260321-徐志雄：此方法应由外部实现，用于实际发送请求
    // 这里只记录统计
    this.stats.totalSaves++;

    if (task.type === 'diff') {
      this.stats.diffSaves++;
    } else {
      this.stats.fullSaves++;
    }
  }

  /**
   * 20260321-徐志雄：添加到离线队列
   */
  private addToOfflineQueue(task: SaveTask): void {
    if (this.offlineQueue.length >= this.config.offlineQueueMaxSize) {
      // 20260321-徐志雄：队列满了，删除最旧的
      this.offlineQueue.shift();
    }

    this.offlineQueue.push(task);
    this.stats.offlineSaves++;
  }

  /**
   * 20260321-徐志雄：刷新离线队列
   */
  private flushOfflineQueue(): void {
    if (this.offlineQueue.length === 0) return;

    if (this.debug) {
      console.log(`[SaveOptimizer] 刷新离线队列: ${this.offlineQueue.length} 个任务`);
    }

    const tasks = this.offlineQueue.splice(0);

    for (const task of tasks) {
      this.sendSaveRequest(task);
    }
  }

  /**
   * 20260321-徐志雄：使用 Worker 序列化
   */
  public serializeWithWorker(data: any): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!this.worker) {
        // 20260321-徐志雄：无 Worker，使用主线程
        try {
          resolve(JSON.stringify(data));
        } catch (error) {
          reject(error);
        }
        return;
      }

      // 20260321-徐志雄：发送到 Worker
      const requestId = Date.now();

      const handler = (event: MessageEvent) => {
        if (event.data.requestId === requestId) {
          this.worker!.removeEventListener('message', handler);
          resolve(event.data.result);
          this.stats.workerSaves++;
        }
      };

      this.worker.addEventListener('message', handler);

      this.worker.postMessage({
        type: 'SERIALIZE',
        requestId,
        data
      });
    });
  }

  /**
   * 20260321-徐志雄：清空页面缓存
   */
  public clearPageCache(pageId?: string): void {
    if (pageId) {
      this.pageCache.delete(pageId);
      this.elementIdCache.delete(pageId);
    } else {
      this.pageCache.clear();
      this.elementIdCache.clear();
    }
  }

  /**
   * 20260321-徐志雄：获取统计
   */
  public getStats(): {
    totalSaves: number;
    diffSaves: number;
    fullSaves: number;
    batchedSaves: number;
    offlineSaves: number;
    workerSaves: number;
    cacheSize: number;
    queueSize: number;
    offlineQueueSize: number;
    avgSaveTime: number;
    diffSaveRatio: number;
  } {
    const avgSaveTime = this.stats.totalSaves > 0 ? this.stats.totalSaveTime / this.stats.totalSaves : 0;
    const diffSaveRatio = this.stats.totalSaves > 0 ? this.stats.diffSaves / this.stats.totalSaves : 0;

    return {
      totalSaves: this.stats.totalSaves,
      diffSaves: this.stats.diffSaves,
      fullSaves: this.stats.fullSaves,
      batchedSaves: this.stats.batchedSaves,
      offlineSaves: this.stats.offlineSaves,
      workerSaves: this.stats.workerSaves,
      cacheSize: this.pageCache.size,
      queueSize: this.changeQueue.length,
      offlineQueueSize: this.offlineQueue.length,
      avgSaveTime,
      diffSaveRatio
    };
  }

  /**
   * 20260321-徐志雄：启用/禁用调试
   */
  public setDebug(debug: boolean): void {
    this.debug = debug;
  }

  /**
   * 20260321-徐志雄：销毁
   */
  public dispose(): void {
    super.dispose();

    // 20260321-徐志雄：取消 RAF
    if (this.batchRafId !== null) {
      cancelAnimationFrame(this.batchRafId);
    }

    // 20260321-徐志雄：终止 Worker
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }

    // 20260321-徐志雄：清空队列
    this.changeQueue = [];
    this.saveTaskQueue = [];
    this.offlineQueue = [];
    this.pageCache.clear();
    this.elementIdCache.clear();

    console.log('[SaveOptimizer] 资源已清理');
  }
}

/**
 * 20260321-徐志雄：创建默认实例（单例）
 */
let defaultInstance: SaveOptimizer | null = null;

/**
 * 20260321-徐志雄：初始化保存优化器
 */
export function initSaveOptimizer(config?: SaveOptimizerConfig): SaveOptimizer {
  if (defaultInstance) {
    defaultInstance.dispose();
  }
  defaultInstance = new SaveOptimizer(config);
  return defaultInstance;
}

/**
 * 20260321-徐志雄：获取默认实例
 */
export function getSaveOptimizer(): SaveOptimizer | null {
  return defaultInstance;
}

/**
 * 20260321-徐志雄：销毁默认实例
 */
export function disposeSaveOptimizer(): void {
  if (defaultInstance) {
    defaultInstance.dispose();
    defaultInstance = null;
  }
}
