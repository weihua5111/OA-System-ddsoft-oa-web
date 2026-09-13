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

  init() {
    if (typeof Worker === 'undefined') {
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

      this.worker.onerror = () => {
        // Worker 错误，静默处理
      };
    } catch {
      // 初始化失败，静默处理
    }
  }

  terminate() {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.pendingPromises.clear();
    }
  }

  private send(type: string, data?: any): Promise<any> {
    if (!this.worker) {
      return DesignWorkerManager.fallbackExecute(type, data);
    }

    const id = `msg_${this.messageId}`;
    this.messageId += 1;

    return new Promise((resolve, reject) => {
      this.pendingPromises.set(id, { resolve, reject });

      this.worker!.postMessage({
        id,
        type,
        data
      });

      setTimeout(() => {
        const pending = this.pendingPromises.get(id);
        if (pending) {
          pending.reject(new Error('Worker timeout'));
          this.pendingPromises.delete(id);
        }
      }, 30000);
    });
  }

  private static fallbackExecute(type: string, data?: any): Promise<any> {
    switch (type) {
      case 'validateTemplate':
        return Promise.resolve(DesignWorkerManager.validateTemplateData(data));
      case 'normalizeTemplate':
        return Promise.resolve(DesignWorkerManager.normalizeTemplateData(data));
      case 'processTemplates':
        return Promise.resolve(DesignWorkerManager.processTemplates(data));
      default:
        return Promise.reject(new Error(`Unknown type: ${type}`));
    }
  }

  async validateTemplate(data: any): Promise<boolean> {
    return this.send('validateTemplate', data);
  }

  async normalizeTemplate(data: any): Promise<any> {
    return this.send('normalizeTemplate', data);
  }

  async processTemplates(templates: any[]): Promise<any[]> {
    return this.send('processTemplates', templates);
  }

  async calculatePosition(
    object: any,
    canvasWidth: number,
    canvasHeight: number
  ): Promise<{ x: number; y: number; scaledX: number; scaledY: number }> {
    return this.send('calculatePosition', { object, canvasWidth, canvasHeight });
  }

  async calculateAllPositions(objects: any[], canvasWidth: number, canvasHeight: number): Promise<Map<string, any>> {
    return this.send('calculateAllPositions', { objects, canvasWidth, canvasHeight });
  }

  async validateObjects(objects: any[]): Promise<{ valid: any[]; invalid: any[] }> {
    return this.send('validateObjects', objects);
  }

  async searchObjects(objects: any[], keyword: string, fields?: string[]): Promise<any[]> {
    return this.send('searchObjects', { objects, keyword, fields });
  }

  async calculateTemplateStats(templates: any[]): Promise<{
    totalTemplates: number;
    totalObjects: number;
    avgObjectsPerTemplate: number;
    totalSize: number;
  }> {
    return this.send('calculateTemplateStats', templates);
  }

  private static validateTemplateData(data: any): boolean {
    if (!data || typeof data !== 'object') return false;
    if (!data.id || typeof data.id !== 'string') return false;
    if (!data.width || typeof data.width !== 'number') return false;
    if (!data.height || typeof data.height !== 'number') return false;
    if (!Array.isArray(data.objects)) return false;
    return true;
  }

  private static normalizeTemplateData(data: any): any {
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

  private static processTemplates(templates: any[]): any[] {
    return templates
      .map(template => {
        if (DesignWorkerManager.validateTemplateData(template)) {
          return DesignWorkerManager.normalizeTemplateData(template);
        }
        return null;
      })
      .filter((t): t is any => t !== null);
  }
}

export const designWorker = new DesignWorkerManager();

export function initDesignWorker() {
  designWorker.init();
}

export function terminateDesignWorker() {
  designWorker.terminate();
}
