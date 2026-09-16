/**
 * AlignmentWorkerManager - 对齐计算 Worker 管理器
 *
 * 20260321-徐志雄：管理 Web Worker 的生命周期和通信
 *
 * 2026-09-17 chenweihua：Phase5——设计编辑器吸附热路径**不启用**本 Worker（往返易半拍；主线程 LineMap+静物缓存已够用）。
 * CanvasOptimizer 若未 init 则不会创建本类。大 n 降级若以后要做，须另批阈值与接入点。
 *
 * 功能：
 * - Worker 实例管理
 * - 消息队列
 * - 请求/响应映射
 * - 错误处理
 */
import { Disposable } from '@/views/design/utils/lifecycle';

/**
 * 20260321-徐志雄：Worker 消息类型
 */
type WorkerMessageType =
  | 'CALCULATE_ALIGNMENT'
  | 'CALCULATE_SPACING'
  | 'BUILD_SPATIAL_INDEX'
  | 'ALIGNMENT_RESULT'
  | 'SPACING_RESULT'
  | 'SPATIAL_INDEX_BUILT'
  | 'ERROR'
  | 'READY';

/**
 * 20260321-徐志雄：请求配置类型
 */
interface RequestConfig {
  type: WorkerMessageType;
  objects: any[];
  target: any;
  threshold?: number;
}

/**
 * 20260321-徐志雄：请求回调类型
 */
type RequestCallback = (result: any) => void;

/**
 * 20260321-徐志雄：AlignmentWorkerManager 类
 */
export class AlignmentWorkerManager extends Disposable {
  /** 20260321-徐志雄：Worker 实例 */
  private worker: Worker | null = null;

  /** 20260321-徐志雄：是否支持 Worker */
  private supported: boolean = false;

  /** 20260321-徐志雄：是否已就绪 */
  private ready: boolean = false;

  /** 20260321-徐志雄：请求 ID 生成器 */
  private requestId: number = 0;

  /** 20260321-徐志雄：待处理的请求 */
  private pendingRequests: Map<number, RequestCallback> = new Map();

  /** 20260321-徐志雄：队列中的请求（Worker 未就绪时） */
  private queuedRequests: RequestConfig[] = [];

  /** 20260321-徐志雄：性能统计 */
  private stats = {
    totalRequests: 0,
    avgResponseTime: 0,
    lastResponseTime: 0
  };

  /**
   * 20260321-徐志雄：构造函数
   */
  constructor() {
    super();
    this.initWorker();
  }

  /**
   * 20260321-徐志雄：初始化 Worker
   */
  private initWorker(): void {
    // 20260321-徐志雄：检查浏览器支持
    if (typeof Worker === 'undefined') {
      console.warn('[AlignmentWorkerManager] 当前浏览器不支持 Web Worker');
      this.supported = false;
      return;
    }

    try {
      // 20260321-徐志雄：创建 Worker
      // 注意：实际使用时需要配置 Vite 的 worker 插件
      this.worker = new Worker(new URL('./alignment.worker.ts', import.meta.url), { type: 'module' });

      // 20260321-徐志雄：监听消息
      this.worker.onmessage = this.handleMessage.bind(this);

      // 20260321-徐志雄：监听错误
      this.worker.onerror = this.handleError.bind(this);

      this.supported = true;
      console.log('[AlignmentWorkerManager] Web Worker 已初始化');
    } catch (error) {
      console.error('[AlignmentWorkerManager] Worker 初始化失败', error);
      this.supported = false;
    }
  }

  /**
   * 20260321-徐志雄：处理 Worker 消息
   */
  private handleMessage(event: MessageEvent): void {
    const { type, requestId, result, elapsed, error } = event.data;

    switch (type) {
      case 'READY':
        // 20260321-徐志雄：Worker 就绪
        this.ready = true;
        console.log('[AlignmentWorkerManager] Worker 已就绪');
        this.processQueue();
        break;

      case 'ALIGNMENT_RESULT':
      case 'SPACING_RESULT':
      case 'SPATIAL_INDEX_BUILT':
        // 20260321-徐志雄：处理响应
        this.handleResponse(requestId, result, elapsed);
        break;

      case 'ERROR':
        // 20260321-徐志雄：处理错误
        console.error('[AlignmentWorkerManager] Worker 错误:', error);
        this.handleResponse(requestId, null, 0, error);
        break;
    }
  }

  /**
   * 20260321-徐志雄：处理响应
   */
  private handleResponse(requestId: number, result: any, elapsed: number, error?: string): void {
    const callback = this.pendingRequests.get(requestId);

    if (callback) {
      this.pendingRequests.delete(requestId);
      callback(result);

      // 20260321-徐志雄：更新统计
      if (elapsed > 0) {
        this.stats.lastResponseTime = elapsed;
        this.stats.avgResponseTime =
          (this.stats.avgResponseTime * (this.stats.totalRequests - 1) + elapsed) / this.stats.totalRequests;
      }
    }
  }

  /**
   * 20260321-徐志雄：处理 Worker 错误
   */
  private handleError(error: ErrorEvent): void {
    console.error('[AlignmentWorkerManager] Worker 错误:', error);
  }

  /**
   * 20260321-徐志雄：发送请求
   */
  private sendRequest(config: RequestConfig): Promise<any> {
    return new Promise((resolve, reject) => {
      if (!this.supported) {
        reject(new Error('Web Worker 不支持'));
        return;
      }

      const requestId = ++this.requestId;
      this.pendingRequests.set(requestId, resolve);

      // 20260321-徐志雄：如果 Worker 未就绪，加入队列
      if (!this.ready) {
        this.queuedRequests.push({ ...config, requestId } as any);
        return;
      }

      // 20260321-徐志雄：发送消息
      this.worker!.postMessage({
        ...config,
        requestId
      });

      this.stats.totalRequests++;
    });
  }

  /**
   * 20260321-徐志雄：处理队列中的请求
   */
  private processQueue(): void {
    while (this.queuedRequests.length > 0) {
      const request = this.queuedRequests.shift()!;
      this.sendRequest(request);
    }
  }

  /**
   * 20260321-徐志雄：计算对齐
   * @param objects - 所有对象
   * @param target - 目标对象
   * @param threshold - 吸附阈值
   */
  public calculateAlignment(objects: any[], target: any, threshold: number = 10): Promise<any> {
    return this.sendRequest({
      type: 'CALCULATE_ALIGNMENT',
      objects,
      target,
      threshold
    });
  }

  /**
   * 20260321-徐志雄：计算间距
   * @param objects - 所有对象
   * @param target - 目标对象
   */
  public calculateSpacing(objects: any[], target: any): Promise<any> {
    return this.sendRequest({
      type: 'CALCULATE_SPACING',
      objects,
      target
    });
  }

  /**
   * 20260321-徐志雄：构建空间索引
   * @param objects - 所有对象
   */
  public buildSpatialIndex(objects: any[]): Promise<any> {
    return this.sendRequest({
      type: 'BUILD_SPATIAL_INDEX',
      objects,
      target: null
    });
  }

  /**
   * 20260321-徐志雄：是否支持 Worker
   */
  public isSupported(): boolean {
    return this.supported;
  }

  /**
   * 20260321-徐志雄：是否已就绪
   */
  public isReady(): boolean {
    return this.ready;
  }

  /**
   * 20260321-徐志雄：获取统计
   */
  public getStats(): { totalRequests: number; avgResponseTime: number; lastResponseTime: number } {
    return { ...this.stats };
  }

  /**
   * 20260321-徐志雄：终止 Worker
   */
  public terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.pendingRequests.clear();
    this.queuedRequests = [];
    this.ready = false;
  }

  /**
   * 20260321-徐志雄：销毁
   */
  public dispose(): void {
    super.dispose();
    this.terminate();
    console.log('[AlignmentWorkerManager] 资源已清理');
  }
}
