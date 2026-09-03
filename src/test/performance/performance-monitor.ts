/**
 * 性能监控工具 - Performance Monitor
 *
 * 提供前端性能监控能力：
 * - 页面加载时间监控
 * - 组件渲染时间监控
 * - API 请求时间监控
 * - 内存使用监控
 * - FPS 监控
 * - 性能报告生成
 *
 * @module performance/performance-monitor
 */

import type { AxiosRequestConfig } from 'axios';
import { getLocale } from '@/utils/format';

// ============= 类型定义 =============

/** 性能指标基类 */
export interface PerformanceMetric {
  name: string;
  value: number;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

/** 页面加载指标 */
export interface PageLoadMetric extends PerformanceMetric {
  name: 'pageLoad';
  metadata: {
    url: string;
    navigationType: string;
    ttfb?: number;
    domContentLoaded?: number;
    domComplete?: number;
    loadComplete?: number;
  };
}

/** 组件渲染指标 */
export interface ComponentRenderMetric extends PerformanceMetric {
  name: 'componentRender';
  metadata: {
    componentName: string;
    renderType: 'mount' | 'update' | 'unmount';
  };
}

/** API 请求指标 */
export interface ApiRequestMetric extends PerformanceMetric {
  name: 'apiRequest';
  metadata: {
    url: string;
    method: string;
    status?: number;
    statusText?: string;
    requestSize?: number;
    responseSize?: number;
    error?: string;
  };
}

/** 内存使用指标 */
export interface MemoryMetric extends PerformanceMetric {
  name: 'memory';
  metadata: {
    usedJSHeapSize?: number;
    totalJSHeapSize?: number;
    jsHeapSizeLimit?: number;
  };
}

/** FPS 指标 */
export interface FpsMetric extends PerformanceMetric {
  name: 'fps';
  metadata: {
    droppedFrames: number;
    totalFrames: number;
  };
}

/** 性能报告 */
export interface PerformanceReport {
  generatedAt: number;
  duration: number;
  summary: {
    totalMetrics: number;
    avgLoadTime?: number;
    avgRenderTime?: number;
    avgApiTime?: number;
    avgFps?: number;
    memoryPeak?: number;
  };
  pageLoadMetrics: PageLoadMetric[];
  componentRenderMetrics: ComponentRenderMetric[];
  apiRequestMetrics: ApiRequestMetric[];
  memoryMetrics: MemoryMetric[];
  fpsMetrics: FpsMetric[];
  warnings: string[];
  errors: string[];
}

/** 性能阈值配置 */
export interface PerformanceThreshold {
  pageLoadTime: number;
  apiResponseTime: number;
  renderTime: number;
  fps: number;
  memoryUsage: number;
}

/** 监控配置 */
export interface MonitorConfig {
  enabled: boolean;
  thresholds: PerformanceThreshold;
  enablePageLoadMonitoring: boolean;
  enableApiMonitoring: boolean;
  enableFpsMonitoring: boolean;
  enableMemoryMonitoring: boolean;
  sampleRate: number;
}

// ============= 常量定义 =============

/** 默认性能阈值 */
export const DEFAULT_THRESHOLDS: PerformanceThreshold = {
  pageLoadTime: 3000,
  apiResponseTime: 1000,
  renderTime: 16.67,
  fps: 30,
  memoryUsage: 524288000,
};

/** 默认监控配置 */
export const DEFAULT_CONFIG: MonitorConfig = {
  enabled: true,
  thresholds: DEFAULT_THRESHOLDS,
  enablePageLoadMonitoring: true,
  enableApiMonitoring: true,
  enableFpsMonitoring: true,
  enableMemoryMonitoring: true,
  sampleRate: 1.0,
};

// ============= 性能监控器类 =============

/**
 * 性能监控器
 *
 * 提供统一的性能监控能力
 */
export class PerformanceMonitor {
  private config: MonitorConfig;
  private pageLoadMetrics: PageLoadMetric[] = [];
  private componentRenderMetrics: ComponentRenderMetric[] = [];
  private apiRequestMetrics: ApiRequestMetric[] = [];
  private memoryMetrics: MemoryMetric[] = [];
  private fpsMetrics: FpsMetric[] = [];
  private warnings: string[] = [];
  private errors: string[] = [];
  private startTime: number;
  private fpsObserver: FPSObserver | null = null;
  private apiInterceptorId: number | null = null;
  private boundHandleLoad: (() => void) | null = null;

  constructor(config: Partial<MonitorConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.startTime = Date.now();
  }

  /** 启动监控 */
  start(): void {
    if (!this.config.enabled) return;

    if (this.config.enablePageLoadMonitoring) {
      this.startPageLoadMonitoring();
    }

    if (this.config.enableApiMonitoring) {
      this.startApiMonitoring();
    }

    if (this.config.enableFpsMonitoring) {
      this.startFpsMonitoring();
    }

    if (this.config.enableMemoryMonitoring) {
      this.startMemoryMonitoring();
    }
  }

  /** 停止监控 */
  stop(): void {
    this.stopPageLoadMonitoring();
    this.stopApiMonitoring();
    this.stopFpsMonitoring();
    this.stopMemoryMonitoring();
  }

  /** 重置所有指标 */
  reset(): void {
    this.pageLoadMetrics = [];
    this.componentRenderMetrics = [];
    this.apiRequestMetrics = [];
    this.memoryMetrics = [];
    this.fpsMetrics = [];
    this.warnings = [];
    this.errors = [];
    this.startTime = Date.now();
  }

  /** 获取性能报告 */
  getReport(): PerformanceReport {
    const { thresholds } = this.config;

    // 计算平均值
    const avgPageLoadTime = this.calculateAverage(
      this.pageLoadMetrics.map((m) => m.value)
    );
    const avgRenderTime = this.calculateAverage(
      this.componentRenderMetrics.map((m) => m.value)
    );
    const avgApiTime = this.calculateAverage(
      this.apiRequestMetrics.map((m) => m.value)
    );
    const avgFps = this.calculateAverage(this.fpsMetrics.map((m) => m.value));
    const memoryPeak = this.getMemoryPeak();

    // 检查阈值并添加警告
    this.checkThresholds({
      avgPageLoadTime,
      avgRenderTime,
      avgApiTime,
      avgFps,
      memoryPeak,
      thresholds,
    });

    return {
      generatedAt: Date.now(),
      duration: Date.now() - this.startTime,
      summary: {
        totalMetrics:
          this.pageLoadMetrics.length +
          this.componentRenderMetrics.length +
          this.apiRequestMetrics.length +
          this.memoryMetrics.length +
          this.fpsMetrics.length,
        avgLoadTime: avgPageLoadTime,
        avgRenderTime: avgRenderTime,
        avgApiTime: avgApiTime,
        avgFps: avgFps,
        memoryPeak: memoryPeak,
      },
      pageLoadMetrics: [...this.pageLoadMetrics],
      componentRenderMetrics: [...this.componentRenderMetrics],
      apiRequestMetrics: [...this.apiRequestMetrics],
      memoryMetrics: [...this.memoryMetrics],
      fpsMetrics: [...this.fpsMetrics],
      warnings: [...this.warnings],
      errors: [...this.errors],
    };
  }

  /** 记录组件渲染时间 */
  recordComponentRender(
    componentName: string,
    renderType: 'mount' | 'update' | 'unmount',
    duration: number
  ): void {
    const metric: ComponentRenderMetric = {
      name: 'componentRender',
      value: duration,
      timestamp: Date.now(),
      metadata: {
        componentName,
        renderType,
      },
    };
    this.componentRenderMetrics.push(metric);

    if (duration > this.config.thresholds.renderTime * 10) {
      this.warnings.push(
        `[${componentName}] 渲染时间过长: ${duration.toFixed(2)}ms`
      );
    }
  }

  /** 手动记录 API 请求 */
  recordApiRequest(
    url: string,
    method: string,
    duration: number,
    metadata: Partial<ApiRequestMetric['metadata']> = {}
  ): void {
    const metric: ApiRequestMetric = {
      name: 'apiRequest',
      value: duration,
      timestamp: Date.now(),
      metadata: {
        url,
        method,
        ...metadata,
      },
    };
    this.apiRequestMetrics.push(metric);

    if (duration > this.config.thresholds.apiResponseTime) {
      this.warnings.push(`API ${method} ${url} 响应时间过长: ${duration.toFixed(2)}ms`);
    }
  }

  /** 记录页面加载 */
  private startPageLoadMonitoring(): void {
    if (typeof window === 'undefined') return;

    this.boundHandleLoad = () => {
      const timing = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      if (timing) {
        const metric: PageLoadMetric = {
          name: 'pageLoad',
          value: timing.loadEventEnd - timing.fetchStart,
          timestamp: Date.now(),
          metadata: {
            url: window.location.href,
            navigationType: timing.type,
            ttfb: timing.responseStart - timing.requestStart,
            domContentLoaded:
              timing.domContentLoadedEventEnd - timing.fetchStart,
            domComplete: timing.domComplete - timing.fetchStart,
            loadComplete: timing.loadEventEnd - timing.fetchStart,
          },
        };
        this.pageLoadMetrics.push(metric);

        if (metric.value > this.config.thresholds.pageLoadTime) {
          this.warnings.push(
            `页面加载时间过长: ${metric.value.toFixed(2)}ms (阈值: ${this.config.thresholds.pageLoadTime}ms)`
          );
        }
      }
    };

    if (document.readyState === 'complete') {
      this.boundHandleLoad();
    } else {
      window.addEventListener('load', this.boundHandleLoad);
    }
  }

  private stopPageLoadMonitoring(): void {
    if (this.boundHandleLoad) {
      window.removeEventListener('load', this.boundHandleLoad);
      this.boundHandleLoad = null;
    }
  }

  /** API 监控 */
  private startApiMonitoring(): void {
    // API 监控在测试环境中通过 mock 实现
    // 生产环境可通过 axios interceptor 实现
  }

  private stopApiMonitoring(): void {
    if (this.apiInterceptorId !== null) {
      // 移除 interceptor
      this.apiInterceptorId = null;
    }
  }

  /** FPS 监控 */
  private startFpsMonitoring(): void {
    this.fpsObserver = new FPSObserver((fps, droppedFrames, totalFrames) => {
      const metric: FpsMetric = {
        name: 'fps',
        value: fps,
        timestamp: Date.now(),
        metadata: {
          droppedFrames,
          totalFrames,
        },
      };
      this.fpsMetrics.push(metric);

      if (fps < this.config.thresholds.fps) {
        this.warnings.push(
          `FPS 过低: ${fps} (阈值: ${this.config.thresholds.fps})`
        );
      }
    });
    this.fpsObserver.start();
  }

  private stopFpsMonitoring(): void {
    this.fpsObserver?.stop();
    this.fpsObserver = null;
  }

  /** 内存监控 */
  private startMemoryMonitoring(): void {
    // 定期收集内存数据
    const collectMemory = () => {
      const memory = this.getMemoryInfo();
      if (memory) {
        const metric: MemoryMetric = {
          name: 'memory',
          value: memory.usedJSHeapSize,
          timestamp: Date.now(),
          metadata: memory,
        };
        this.memoryMetrics.push(metric);

        if (memory.usedJSHeapSize > this.config.thresholds.memoryUsage) {
          this.warnings.push(
            `内存使用过高: ${(memory.usedJSHeapSize / 1024 / 1024).toFixed(2)}MB (阈值: ${(this.config.thresholds.memoryUsage / 1024 / 1024).toFixed(2)}MB)`
          );
        }
      }
    };

    // 每 5 秒采集一次
    const intervalId = setInterval(collectMemory, 5000);

    // 清理函数会在 stop 时调用
    this._memoryIntervalId = intervalId;
  }

  private _memoryIntervalId: ReturnType<typeof setInterval> | null = null;

  private stopMemoryMonitoring(): void {
    if (this._memoryIntervalId !== null) {
      clearInterval(this._memoryIntervalId);
      this._memoryIntervalId = null;
    }
  }

  /** 获取内存信息 */
  private getMemoryInfo(): MemoryMetric['metadata'] | null {
    if (
      typeof window !== 'undefined' &&
      'memory' in performance &&
      'memory' in (performance as unknown as { memory?: PerformanceMemory })
    ) {
      const memory = (performance as unknown as { memory: PerformanceMemory }).memory;
      return {
        usedJSHeapSize: memory.usedJSHeapSize,
        totalJSHeapSize: memory.totalJSHeapSize,
        jsHeapSizeLimit: memory.jsHeapSizeLimit,
      };
    }
    return null;
  }

  /** 获取内存峰值 */
  private getMemoryPeak(): number | undefined {
    if (this.memoryMetrics.length === 0) return undefined;
    return Math.max(...this.memoryMetrics.map((m) => m.value));
  }

  /** 计算平均值 */
  private calculateAverage(values: number[]): number | undefined {
    if (values.length === 0) return undefined;
    return values.reduce((a, b) => a + b, 0) / values.length;
  }

  /** 检查阈值 */
  private checkThresholds(data: {
    avgPageLoadTime?: number;
    avgRenderTime?: number;
    avgApiTime?: number;
    avgFps?: number;
    memoryPeak?: number;
    thresholds: PerformanceThreshold;
  }): void {
    const { thresholds } = data;

    if (data.avgPageLoadTime && data.avgPageLoadTime > thresholds.pageLoadTime) {
      this.warnings.push(
        `平均页面加载时间超过阈值: ${data.avgPageLoadTime.toFixed(2)}ms`
      );
    }

    if (data.avgApiTime && data.avgApiTime > thresholds.apiResponseTime) {
      this.warnings.push(
        `平均 API 响应时间超过阈值: ${data.avgApiTime.toFixed(2)}ms`
      );
    }

    if (data.avgFps && data.avgFps < thresholds.fps) {
      this.warnings.push(
        `平均 FPS 低于阈值: ${data.avgFps.toFixed(2)}`
      );
    }

    if (data.memoryPeak && data.memoryPeak > thresholds.memoryUsage) {
      this.warnings.push(
        `内存峰值超过阈值: ${(data.memoryPeak / 1024 / 1024).toFixed(2)}MB`
      );
    }
  }
}

// ============= FPS 观察器 =============

/**
 * FPS 观察器
 *
 * 使用 requestAnimationFrame 监测页面帧率
 */
class FPSObserver {
  private callback: (fps: number, droppedFrames: number, totalFrames: number) => void;
  private rafId: number | null = null;
  private lastTime: number = 0;
  private frameCount: number = 0;
  private fps: number = 0;
  private droppedFrames: number = 0;
  private isRunning: boolean = false;
  private fpsHistory: number[] = [];
  private readonly maxHistoryLength = 60;

  constructor(
    callback: (fps: number, droppedFrames: number, totalFrames: number) => void,
    sampleInterval: number = 1000
  ) {
    this.callback = callback;
    this.sampleInterval = sampleInterval;
  }

  private sampleInterval: number;
  private lastSampleTime: number = 0;

  start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTime = performance.now();
    this.lastSampleTime = this.lastTime;
    this.frameCount = 0;
    this.droppedFrames = 0;
    this.fps = 0;
    this.fpsHistory = [];
    this.tick();
  }

  stop(): void {
    this.isRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  getFps(): number {
    return this.fps;
  }

  getDroppedFrames(): number {
    return this.droppedFrames;
  }

  private tick = (): void => {
    if (!this.isRunning) return;

    const currentTime = performance.now();
    const delta = currentTime - this.lastTime;
    this.lastTime = currentTime;
    this.frameCount++;

    // 每秒计算一次 FPS
    if (currentTime - this.lastSampleTime >= this.sampleInterval) {
      this.fps = Math.round((this.frameCount * 1000) / (currentTime - this.lastSampleTime));

      // 计算丢帧数(期望帧数 - 实际帧数)
      const expectedFrames = Math.round((currentTime - this.lastSampleTime) / (1000 / 60));
      this.droppedFrames += Math.max(0, expectedFrames - this.frameCount);

      // 更新历史记录
      this.fpsHistory.push(this.fps);
      if (this.fpsHistory.length > this.maxHistoryLength) {
        this.fpsHistory.shift();
      }

      // 计算平均 FPS
      const avgFps =
        this.fpsHistory.reduce((a, b) => a + b, 0) / this.fpsHistory.length;

      this.callback(Math.round(avgFps), this.droppedFrames, this.frameCount);

      this.lastSampleTime = currentTime;
      this.frameCount = 0;
    }

    this.rafId = requestAnimationFrame(this.tick);
  };
}

// ============= 辅助函数 =============

/**
 * 创建性能监控器实例
 */
export function createPerformanceMonitor(
  config?: Partial<MonitorConfig>
): PerformanceMonitor {
  return new PerformanceMonitor(config);
}

/**
 * 测量函数执行时间
 */
export function measureExecutionTime<T>(
  fn: () => T,
  name?: string
): { result: T; duration: number } {
  const start = performance.now();
  const result = fn();
  const duration = performance.now() - start;

  if (name) {
    console.log(`[Performance] ${name}: ${duration.toFixed(2)}ms`);
  }

  return { result, duration };
}

/**
 * 测量异步函数执行时间
 */
export async function measureAsyncExecutionTime<T>(
  fn: () => Promise<T>,
  name?: string
): Promise<{ result: T; duration: number }> {
  const start = performance.now();
  const result = await fn();
  const duration = performance.now() - start;

  if (name) {
    console.log(`[Performance] ${name}: ${duration.toFixed(2)}ms`);
  }

  return { result, duration };
}

/**
 * 创建 API 请求拦截器用于性能监控
 */
export function createApiMonitorInterceptor(
  monitor: PerformanceMonitor
): {
  requestInterceptor: (config: AxiosRequestConfig) => AxiosRequestConfig;
  responseInterceptor: {
    onSuccess: (response: { config: AxiosRequestConfig; data: unknown }) => void;
    onError: (error: { config?: AxiosRequestConfig; message?: string }) => void;
  };
} {
  const requestTimes = new Map<string, number>();

  return {
    requestInterceptor: (config: AxiosRequestConfig) => {
      const key = `${config.method || 'GET'}:${config.url}`;
      requestTimes.set(key, performance.now());
      return config;
    },
    responseInterceptor: {
      onSuccess: (response: { config: AxiosRequestConfig; data: unknown }) => {
        const key = `${response.config.method || 'GET'}:${response.config.url}`;
        const startTime = requestTimes.get(key);
        if (startTime) {
          const duration = performance.now() - startTime;
          const responseSize = JSON.stringify(response.data).length;

          monitor.recordApiRequest(
            response.config.url || '',
            response.config.method || 'GET',
            duration,
            {
              status: 200,
              statusText: 'OK',
              responseSize,
            }
          );

          requestTimes.delete(key);
        }
        return response;
      },
      onError: (error: { config?: AxiosRequestConfig; message?: string }) => {
        const key = `${error.config?.method || 'GET'}:${error.config?.url}`;
        const startTime = requestTimes.get(key);
        if (startTime) {
          const duration = performance.now() - startTime;

          monitor.recordApiRequest(
            error.config?.url || '',
            error.config?.method || 'GET',
            duration,
            {
              status: 0,
              statusText: 'Error',
              error: error.message || 'Unknown error',
            }
          );

          requestTimes.delete(key);
        }
        return Promise.reject(error);
      },
    },
  };
}

/**
 * 格式化性能报告为可读字符串
 */
export function formatPerformanceReport(report: PerformanceReport): string {
  const lines: string[] = [
    '='.repeat(60),
    '性能报告',
    '='.repeat(60),
    `生成时间: ${new Date(report.generatedAt).toLocaleString(getLocale())}`,
    `监控时长: ${(report.duration / 1000).toFixed(2)}s`,
    '-'.repeat(60),
    '概要统计',
    '-'.repeat(60),
    `总指标数: ${report.summary.totalMetrics}`,
  ];

  if (report.summary.avgLoadTime !== undefined) {
    lines.push(`平均页面加载时间: ${report.summary.avgLoadTime.toFixed(2)}ms`);
  }
  if (report.summary.avgRenderTime !== undefined) {
    lines.push(`平均组件渲染时间: ${report.summary.avgRenderTime.toFixed(2)}ms`);
  }
  if (report.summary.avgApiTime !== undefined) {
    lines.push(`平均 API 响应时间: ${report.summary.avgApiTime.toFixed(2)}ms`);
  }
  if (report.summary.avgFps !== undefined) {
    lines.push(`平均 FPS: ${report.summary.avgFps.toFixed(2)}`);
  }
  if (report.summary.memoryPeak !== undefined) {
    lines.push(
      `内存峰值: ${(report.summary.memoryPeak / 1024 / 1024).toFixed(2)}MB`
    );
  }

  if (report.warnings.length > 0) {
    lines.push('-'.repeat(60));
    lines.push(`警告 (${report.warnings.length})`);
    lines.push(...report.warnings.map((w) => `  \u2714 ${w}`));
  }

  if (report.errors.length > 0) {
    lines.push('-'.repeat(60));
    lines.push(`错误 (${report.errors.length})`);
    lines.push(...report.errors.map((e) => `  \u2718 ${e}`));
  }

  lines.push('='.repeat(60));

  return lines.join('\n');
}

// ============= Vue 组合式函数 =============

/**
 * Vue 组合式函数：组件渲染性能监控
 */
export function useComponentPerformanceMonitor() {
  const metrics: ComponentRenderMetric[] = [];

  function measureRender(
    componentName: string,
    renderType: 'mount' | 'update' | 'unmount',
    callback: () => void
  ) {
    const start = performance.now();
    callback();
    const duration = performance.now() - start;

    const metric: ComponentRenderMetric = {
      name: 'componentRender',
      value: duration,
      timestamp: Date.now(),
      metadata: {
        componentName,
        renderType,
      },
    };

    metrics.push(metric);
    return metric;
  }

  function getMetrics() {
    return [...metrics];
  }

  function getAverageRenderTime(): number {
    if (metrics.length === 0) return 0;
    return metrics.reduce((a, b) => a + b.value, 0) / metrics.length;
  }

  function clearMetrics() {
    metrics.length = 0;
  }

  return {
    measureRender,
    getMetrics,
    getAverageRenderTime,
    clearMetrics,
  };
}

// 导出所有类型
export type {
  PerformanceMonitor,
  PageLoadMetric,
  ComponentRenderMetric,
  ApiRequestMetric,
  MemoryMetric,
  FpsMetric,
  PerformanceReport,
  PerformanceThreshold,
  MonitorConfig,
} from './types';
