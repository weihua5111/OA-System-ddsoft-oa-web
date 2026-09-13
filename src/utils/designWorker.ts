/**
 * Design Editor Web Worker 工具
 * 封装 Web Worker 调用，提供简洁的 API
 */

interface WorkerMessage {
  id: string;
  type: string;
  data?: any;
  success: boolean;
  result?: any;
  error?: string;
}

class DesignWorkerManager {
  private worker: Worker | null = null;
  private pendingPromises: Map<
    string,
    {
      resolve: (value: any) => void;
      reject: (error: Error) => void;
    }
  > = new Map();
  private messageId: number = 0;

  /**
   * 初始化 Web Worker
   */
  init() {
    if (typeof Worker === 'undefined') {
      console.warn('[Design Worker] 浏览器不支持 Web Worker');
      return;
    }

    try {
      this.worker = new Worker('/design-worker.js');

      this.worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
        const { id, success, result, error } = event.data;
        const pending = this.pendingPromises.get(id);

        if (pending) {
          if (success) {
            pending.resolve(result);
          } else {
            pending.reject(new Error(error || 'Worker error'));
          }
          this.pendingPromises.delete(id);
        }
      };

      this.worker.onerror = error => {
        console.error('[Design Worker] 错误:', error);
      };

      console.log('[Design Worker] 初始化成功');
    } catch (error) {
      console.error('[Design Worker] 初始化失败:', error);
    }
  }

  /**
   * 终止 Web Worker
   */
  terminate() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.pendingPromises.clear();
      console.log('[Design Worker] 已终止');
    }
  }

  /**
   * 发送消息到 Web Worker
   */
  private send(type: string, data?: any): Promise<any> {
    if (!this.worker) {
      // 如果 Worker 未初始化，在主线程直接执行（降级方案）
      return this.fallbackExecute(type, data);
    }

    const id = `msg_${this.messageId++}`;

    return new Promise((resolve, reject) => {
      this.pendingPromises.set(id, { resolve, reject });

      this.worker!.postMessage({
        id,
        type,
        data
      });

      // 设置超时（30秒）
      setTimeout(() => {
        const pending = this.pendingPromises.get(id);
        if (pending) {
          pending.reject(new Error('Worker timeout'));
          this.pendingPromises.delete(id);
        }
      }, 30000);
    });
  }

  /**
   * 降级方案：在主线程执行
   */
  private fallbackExecute(type: string, data?: any): Promise<any> {
    console.warn('[Design Worker] 在主线程执行（降级方案）:', type);

    // 简单的降级实现
    switch (type) {
      case 'validateTemplate':
        return Promise.resolve(this.validateTemplateData(data));
      case 'normalizeTemplate':
        return Promise.resolve(this.normalizeTemplateData(data));
      case 'processTemplates':
        return Promise.resolve(this.processTemplates(data));
      default:
        return Promise.reject(new Error(`Unknown type: ${type}`));
    }
  }

  // ==================== 公共 API ====================

  /**
   * 验证模板数据
   */
  async validateTemplate(data: any): Promise<boolean> {
    return this.send('validateTemplate', data);
  }

  /**
   * 标准化模板数据
   */
  async normalizeTemplate(data: any): Promise<any> {
    return this.send('normalizeTemplate', data);
  }

  /**
   * 批量处理模板数据
   */
  async processTemplates(templates: any[]): Promise<any[]> {
    return this.send('processTemplates', templates);
  }

  /**
   * 计算对象位置
   */
  async calculatePosition(
    object: any,
    canvasWidth: number,
    canvasHeight: number
  ): Promise<{ x: number; y: number; scaledX: number; scaledY: number }> {
    return this.send('calculatePosition', { object, canvasWidth, canvasHeight });
  }

  /**
   * 批量计算对象位置
   */
  async calculateAllPositions(objects: any[], canvasWidth: number, canvasHeight: number): Promise<Map<string, any>> {
    return this.send('calculateAllPositions', { objects, canvasWidth, canvasHeight });
  }

  /**
   * 验证对象
   */
  async validateObjects(objects: any[]): Promise<{ valid: any[]; invalid: any[] }> {
    return this.send('validateObjects', objects);
  }

  /**
   * 搜索对象
   */
  async searchObjects(objects: any[], keyword: string, fields?: string[]): Promise<any[]> {
    return this.send('searchObjects', { objects, keyword, fields });
  }

  /**
   * 计算模板统计信息
   */
  async calculateTemplateStats(templates: any[]): Promise<{
    totalTemplates: number;
    totalObjects: number;
    avgObjectsPerTemplate: number;
    totalSize: number;
  }> {
    return this.send('calculateTemplateStats', templates);
  }

  // ==================== 降级实现 ====================

  private validateTemplateData(data: any): boolean {
    if (!data || typeof data !== 'object') return false;
    if (!data.id || typeof data.id !== 'string') return false;
    if (!data.width || typeof data.width !== 'number') return false;
    if (!data.height || typeof data.height !== 'number') return false;
    if (!Array.isArray(data.objects)) return false;
    return true;
  }

  private normalizeTemplateData(data: any): any {
    return {
      id: data.id || '',
      name: data.name || '未命名',
      width: data.width || 1920,
      height: data.height || 1080,
      objects: Array.isArray(data.objects) ? data.objects : [],
      version: data.version || '6.0.0',
      zoom: data.zoom || 1,
      opacity: data.opacity || 1,
      angle: data.angle || 0,
      ...data
    };
  }

  private processTemplates(templates: any[]): any[] {
    return templates
      .map(template => {
        if (this.validateTemplateData(template)) {
          return this.normalizeTemplateData(template);
        }
        return null;
      })
      .filter((t): t is any => t !== null);
  }
}

// 创建全局单例
export const designWorker = new DesignWorkerManager();

/**
 * 初始化 Web Worker
 */
export function initDesignWorker() {
  designWorker.init();
}

/**
 * 终止 Web Worker
 */
export function terminateDesignWorker() {
  designWorker.terminate();
}
