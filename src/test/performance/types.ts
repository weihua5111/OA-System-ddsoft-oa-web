/**
 * 性能监控类型定义
 *
 * @module performance/types
 */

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

/** 页面性能测试结果 */
export interface PagePerformanceResult {
  pageName: string;
  url: string;
  loadTime: number;
  ttfb?: number;
  domContentLoaded?: number;
  domComplete?: number;
  firstPaint?: number;
  firstContentfulPaint?: number;
  largestContentfulPaint?: number;
  cumulativeLayoutShift?: number;
  firstInputDelay?: number;
  passed: boolean;
  warnings: string[];
}

/** API 性能测试结果 */
export interface ApiPerformanceResult {
  apiName: string;
  url: string;
  method: string;
  responseTime: number;
  status?: number;
  responseSize?: number;
  passed: boolean;
  warnings: string[];
}

/** 基准测试配置 */
export interface BenchmarkConfig {
  name: string;
  iterations: number;
  warmupIterations: number;
  timeout: number;
  thresholds: {
    maxDuration: number;
    avgDuration: number;
    p95Duration: number;
    p99Duration: number;
  };
}

/** 基准测试结果 */
export interface BenchmarkResult {
  name: string;
  iterations: number;
  durations: number[];
  warmupDurations: number[];
  min: number;
  max: number;
  mean: number;
  median: number;
  p95: number;
  p99: number;
  stdDev: number;
  ops: number;
  passed: boolean;
  warnings: string[];
}
