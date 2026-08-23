/**
 * 性能测试模块导出
 *
 * @module performance/index
 */

// 类型导出
export * from './types';

// 性能监控器导出
export {
  PerformanceMonitor,
  createPerformanceMonitor,
  measureExecutionTime,
  measureAsyncExecutionTime,
  createApiMonitorInterceptor,
  formatPerformanceReport,
  useComponentPerformanceMonitor,
  DEFAULT_THRESHOLDS,
  DEFAULT_CONFIG,
} from './performance-monitor';

// 基准测试配置导出
export {
  DEFAULT_BENCHMARK_CONFIG,
  PAGE_LOAD_BENCHMARKS,
  API_RESPONSE_BENCHMARKS,
  COMPONENT_RENDER_BENCHMARKS,
  DATA_PROCESSING_BENCHMARKS,
  generateTestData,
  formatBenchmarkResult,
  createBenchmark,
  runBenchmarks,
  compareBenchmarkResults,
  formatBenchmarkComparison,
} from './benchmark';

// 类型重导出
export type {
  PerformanceMetric,
  PageLoadMetric,
  ComponentRenderMetric,
  ApiRequestMetric,
  MemoryMetric,
  FpsMetric,
  PerformanceReport,
  PerformanceThreshold,
  MonitorConfig,
  PagePerformanceResult,
  ApiPerformanceResult,
  BenchmarkConfig,
  BenchmarkResult,
} from './types';
