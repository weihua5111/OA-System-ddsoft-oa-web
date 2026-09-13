/**
 * 性能监控工具
 * 用于监控设计器和其他页面的性能指标
 */

/**
 * 性能数据接口
 */
interface PerformanceData {
  name: string;
  startTime: number;
  endTime: number;
  duration: number;
  metadata?: Record<string, any>;
}

/**
 * 性能监控类
 */
class PerformanceMonitor {
  private measurements: Map<string, PerformanceData> = new Map();
  private enabled: boolean = true;

  /**
   * 启用性能监控
   */
  enable() {
    this.enabled = true;
  }

  /**
   * 禁用性能监控
   */
  disable() {
    this.enabled = false;
  }

  /**
   * 开始测量
   */
  start(name: string, metadata?: Record<string, any>): void {
    if (!this.enabled) return;

    this.measurements.set(name, {
      name,
      startTime: performance.now(),
      endTime: 0,
      duration: 0,
      metadata
    });

    if (import.meta.env.DEV) {
      console.log(`[性能监控] 开始测量: ${name}`, metadata);
    }
  }

  /**
   * 结束测量
   */
  end(name: string): number {
    if (!this.enabled) return 0;

    const measurement = this.measurements.get(name);
    if (!measurement) {
      console.warn(`[性能监控] 未找到测量: ${name}`);
      return 0;
    }

    measurement.endTime = performance.now();
    measurement.duration = measurement.endTime - measurement.startTime;

    if (import.meta.env.DEV) {
      console.log(`[性能监控] 结束测量: ${name}, 耗时: ${measurement.duration.toFixed(0)}ms`);
    }

    return measurement.duration;
  }

  /**
   * 获取测量结果
   */
  get(name: string): PerformanceData | undefined {
    return this.measurements.get(name);
  }

  /**
   * 获取所有测量结果
   */
  getAll(): PerformanceData[] {
    return Array.from(this.measurements.values());
  }

  /**
   * 清除测量结果
   */
  clear(): void {
    this.measurements.clear();
  }

  /**
   * 打印性能报告
   */
  printReport(): void {
    if (!this.enabled) return;

    const measurements = this.getAll();
    if (measurements.length === 0) {
      console.log('[性能监控] 没有测量数据');
      return;
    }

    console.group('[性能监控] 性能报告');
    console.table(
      measurements.map(m => ({
        名称: m.name,
        耗时: `${m.duration.toFixed(0)}ms`,
        元数据: JSON.stringify(m.metadata)
      }))
    );
    console.groupEnd();
  }
}

// 创建全局性能监控实例
export const performanceMonitor = new PerformanceMonitor();

/**
 * 性能测量装饰器
 */
export function measurePerformance(name: string, metadata?: Record<string, any>) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      performanceMonitor.start(name, metadata);

      try {
        const result = await originalMethod.apply(this, args);
        performanceMonitor.end(name);
        return result;
      } catch (error) {
        performanceMonitor.end(name);
        throw error;
      }
    };

    return descriptor;
  };
}

/**
 * 异步函数性能测量
 */
export async function measureAsync<T>(name: string, fn: () => Promise<T>, metadata?: Record<string, any>): Promise<T> {
  performanceMonitor.start(name, metadata);

  try {
    const result = await fn();
    performanceMonitor.end(name);
    return result;
  } catch (error) {
    performanceMonitor.end(name);
    throw error;
  }
}

/**
 * 页面加载性能监控
 */
export function monitorPageLoad() {
  if (typeof window === 'undefined') return;

  window.addEventListener('load', () => {
    const perfData = performance.getEntriesByType('navigation')[0] as any;

    if (perfData && import.meta.env.DEV) {
      console.group('[页面加载性能]');
      console.log(`DNS查询: ${perfData.domainLookupEnd - perfData.domainLookupStart}ms`);
      console.log(`TCP连接: ${perfData.connectEnd - perfData.connectStart}ms`);
      console.log(`请求响应: ${perfData.responseEnd - perfData.requestStart}ms`);
      console.log(`DOM解析: ${perfData.domCompleteEventEnd - perfData.domInteractive}ms`);
      console.log(`页面加载: ${perfData.loadEventEnd - perfData.fetchStart}ms`);
      console.groupEnd();
    }
  });
}

/**
 * 资源加载性能监控
 */
export function monitorResourceLoad() {
  if (typeof window === 'undefined') return;

  window.addEventListener('load', () => {
    const resources = performance.getEntriesByType('resource') as any[];

    if (import.meta.env.DEV) {
      const slowResources = resources.filter(r => r.duration > 1000);

      if (slowResources.length > 0) {
        console.group('[资源加载性能] 慢资源 (>1s)');
        console.table(
          slowResources.map(r => ({
            名称: r.name,
            耗时: `${r.duration.toFixed(0)}ms`,
            大小: `${(r.transferSize / 1024).toFixed(2)}KB`
          }))
        );
        console.groupEnd();
      }
    }
  });
}

// 页面加载时自动启动监控
if (typeof window !== 'undefined') {
  monitorPageLoad();
  monitorResourceLoad();
}
