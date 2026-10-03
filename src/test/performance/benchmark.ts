/**
 * 性能基准测试配置 - Performance Benchmark Configuration
 *
 * 提供标准化的性能基准测试框架
 *
 * @module performance/benchmark
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { BenchmarkConfig, BenchmarkResult } from './types';

// ============= 常量定义 =============

/** 默认基准测试配置 */
const DEFAULT_BENCHMARK_CONFIG: BenchmarkConfig = {
  name: 'default',
  iterations: 100,
  warmupIterations: 10,
  timeout: 30000,
  thresholds: {
    maxDuration: 1000,
    avgDuration: 100,
    p95Duration: 500,
    p99Duration: 800
  }
};

/** 页面加载基准阈值 */
const PAGE_LOAD_BENCHMARKS: BenchmarkConfig[] = [
  {
    name: '首页加载',
    iterations: 50,
    warmupIterations: 5,
    timeout: 60000,
    thresholds: {
      maxDuration: 3000,
      avgDuration: 1500,
      p95Duration: 2500,
      p99Duration: 2800
    }
  },
  {
    name: '工作流页面加载',
    iterations: 50,
    warmupIterations: 5,
    timeout: 60000,
    thresholds: {
      maxDuration: 4000,
      avgDuration: 2000,
      p95Duration: 3500,
      p99Duration: 3800
    }
  },
  {
    name: '合同页面加载',
    iterations: 50,
    warmupIterations: 5,
    timeout: 60000,
    thresholds: {
      maxDuration: 4000,
      avgDuration: 2000,
      p95Duration: 3500,
      p99Duration: 3800
    }
  },
  {
    name: 'BI页面加载',
    iterations: 30,
    warmupIterations: 3,
    timeout: 90000,
    thresholds: {
      maxDuration: 6000,
      avgDuration: 3000,
      p95Duration: 5000,
      p99Duration: 5500
    }
  }
];

/** API 响应时间基准阈值 */
const API_RESPONSE_BENCHMARKS: BenchmarkConfig[] = [
  {
    name: '快速 API (GET)',
    iterations: 100,
    warmupIterations: 10,
    timeout: 30000,
    thresholds: {
      maxDuration: 500,
      avgDuration: 200,
      p95Duration: 400,
      p99Duration: 450
    }
  },
  {
    name: '标准 API (GET)',
    iterations: 100,
    warmupIterations: 10,
    timeout: 30000,
    thresholds: {
      maxDuration: 1000,
      avgDuration: 500,
      p95Duration: 800,
      p99Duration: 900
    }
  },
  {
    name: '复杂 API (POST)',
    iterations: 50,
    warmupIterations: 5,
    timeout: 60000,
    thresholds: {
      maxDuration: 3000,
      avgDuration: 1500,
      p95Duration: 2500,
      p99Duration: 2800
    }
  },
  {
    name: '文件上传',
    iterations: 20,
    warmupIterations: 2,
    timeout: 120000,
    thresholds: {
      maxDuration: 10000,
      avgDuration: 5000,
      p95Duration: 8000,
      p99Duration: 9500
    }
  }
];

/** 组件渲染基准阈值 */
const COMPONENT_RENDER_BENCHMARKS: BenchmarkConfig[] = [
  {
    name: '简单组件渲染',
    iterations: 500,
    warmupIterations: 50,
    timeout: 30000,
    thresholds: {
      maxDuration: 50,
      avgDuration: 10,
      p95Duration: 30,
      p99Duration: 40
    }
  },
  {
    name: '复杂表格渲染 (100行)',
    iterations: 100,
    warmupIterations: 10,
    timeout: 60000,
    thresholds: {
      maxDuration: 500,
      avgDuration: 200,
      p95Duration: 400,
      p99Duration: 450
    }
  },
  {
    name: '图表组件渲染',
    iterations: 50,
    warmupIterations: 5,
    timeout: 60000,
    thresholds: {
      maxDuration: 1000,
      avgDuration: 400,
      p95Duration: 800,
      p99Duration: 900
    }
  },
  {
    name: '表单组件渲染',
    iterations: 100,
    warmupIterations: 10,
    timeout: 30000,
    thresholds: {
      maxDuration: 300,
      avgDuration: 100,
      p95Duration: 200,
      p99Duration: 250
    }
  }
];

/** 数据处理基准阈值 */
const DATA_PROCESSING_BENCHMARKS: BenchmarkConfig[] = [
  {
    name: '数组过滤 (1000条)',
    iterations: 1000,
    warmupIterations: 100,
    timeout: 30000,
    thresholds: {
      maxDuration: 20,
      avgDuration: 5,
      p95Duration: 15,
      p99Duration: 18
    }
  },
  {
    name: '数组映射 (1000条)',
    iterations: 1000,
    warmupIterations: 100,
    timeout: 30000,
    thresholds: {
      maxDuration: 20,
      avgDuration: 5,
      p95Duration: 15,
      p99Duration: 18
    }
  },
  {
    name: 'JSON 序列化',
    iterations: 1000,
    warmupIterations: 100,
    timeout: 30000,
    thresholds: {
      maxDuration: 50,
      avgDuration: 10,
      p95Duration: 30,
      p99Duration: 40
    }
  },
  {
    name: '深拷贝 (1000条)',
    iterations: 500,
    warmupIterations: 50,
    timeout: 60000,
    thresholds: {
      maxDuration: 100,
      avgDuration: 30,
      p95Duration: 70,
      p99Duration: 85
    }
  }
];

// ============= 基准测试执行器 =============

/**
 * 执行基准测试
 */
function runBenchmark<T>(name: string, fn: () => T, config: Partial<BenchmarkConfig> = {}): BenchmarkResult {
  const fullConfig: BenchmarkConfig = { ...DEFAULT_BENCHMARK_CONFIG, ...config, name };
  const durations: number[] = [];
  const warmupDurations: number[] = [];
  const warnings: string[] = [];

  // 预热阶段
  for (let i = 0; i < fullConfig.warmupIterations; i++) {
    const start = performance.now();
    fn();
    warmupDurations.push(performance.now() - start);
  }

  // 正式测试阶段
  for (let i = 0; i < fullConfig.iterations; i++) {
    const start = performance.now();
    fn();
    durations.push(performance.now() - start);
  }

  // 计算统计数据
  const sortedDurations = [...durations].sort((a, b) => a - b);
  const min = sortedDurations[0];
  const max = sortedDurations[sortedDurations.length - 1];
  const sum = durations.reduce((a, b) => a + b, 0);
  const mean = sum / durations.length;
  const median = sortedDurations[Math.floor(sortedDurations.length / 2)];
  const p95 = sortedDurations[Math.floor(sortedDurations.length * 0.95)];
  const p99 = sortedDurations[Math.floor(sortedDurations.length * 0.99)];

  // 计算标准差
  const squaredDiffs = durations.map(d => (d - mean) ** 2);
  const avgSquaredDiff = squaredDiffs.reduce((a, b) => a + b, 0) / squaredDiffs.length;
  const stdDev = Math.sqrt(avgSquaredDiff);

  // 计算每秒操作数
  const ops = 1000 / mean;

  // 检查阈值
  let passed = true;

  if (max > fullConfig.thresholds.maxDuration) {
    warnings.push(`最大执行时间超过阈值: ${max.toFixed(2)}ms > ${fullConfig.thresholds.maxDuration}ms`);
    passed = false;
  }

  if (mean > fullConfig.thresholds.avgDuration) {
    warnings.push(`平均执行时间超过阈值: ${mean.toFixed(2)}ms > ${fullConfig.thresholds.avgDuration}ms`);
    passed = false;
  }

  if (p95 > fullConfig.thresholds.p95Duration) {
    warnings.push(`P95 执行时间超过阈值: ${p95.toFixed(2)}ms > ${fullConfig.thresholds.p95Duration}ms`);
    passed = false;
  }

  if (p99 > fullConfig.thresholds.p99Duration) {
    warnings.push(`P99 执行时间超过阈值: ${p99.toFixed(2)}ms > ${fullConfig.thresholds.p99Duration}ms`);
    passed = false;
  }

  return {
    name: fullConfig.name,
    iterations: fullConfig.iterations,
    durations,
    warmupDurations,
    min,
    max,
    mean,
    median,
    p95,
    p99,
    stdDev,
    ops,
    passed,
    warnings
  };
}

/**
 * 格式化基准测试结果
 */
function formatBenchmarkResult(result: BenchmarkResult): string {
  const lines: string[] = [
    '\n========================================',
    `基准测试: ${result.name}`,
    '========================================',
    `迭代次数: ${result.iterations}`,
    '-'.repeat(40),
    '统计结果:',
    `  最小时间: ${result.min.toFixed(4)}ms`,
    `  最大时间: ${result.max.toFixed(4)}ms`,
    `  平均时间: ${result.mean.toFixed(4)}ms`,
    `  中位时间: ${result.median.toFixed(4)}ms`,
    `  P95 时间: ${result.p95.toFixed(4)}ms`,
    `  P99 时间: ${result.p99.toFixed(4)}ms`,
    `  标准差:   ${result.stdDev.toFixed(4)}ms`,
    `  OPS:      ${result.ops.toFixed(2)} ops/ms`,
    '-'.repeat(40),
    `状态: ${result.passed ? '\u2714 通过' : '\u2718 失败'}`
  ];

  if (result.warnings.length > 0) {
    lines.push('-'.repeat(40));
    lines.push('警告:');
    result.warnings.forEach(w => lines.push(`  \u2714 ${w}`));
  }

  return lines.join('\n');
}

// ============= 测试数据生成器 =============

/**
 * 生成测试数据
 */
function generateTestData(size: number): { id: number; name: string; value: number }[] {
  return Array.from({ length: size }, (_, i) => ({
    id: i,
    name: `item-${i}`,
    value: Math.random() * 100
  }));
}

// ============= 基准测试模块 =============

describe('性能基准测试', () => {
  const allResults: BenchmarkResult[] = [];

  beforeAll(() => {
    console.log('\n========================================');
    console.log('性能基准测试开始');
    console.log('========================================\n');
  });

  afterAll(() => {
    console.log('\n========================================');
    console.log('性能基准测试结果汇总');
    console.log('========================================\n');

    allResults.forEach(result => {
      console.log(formatBenchmarkResult(result));
    });

    const passedCount = allResults.filter(r => r.passed).length;
    const failedCount = allResults.length - passedCount;

    console.log('\n========================================');
    console.log(`汇总: ${passedCount} 通过, ${failedCount} 失败`);
    console.log('========================================\n');
  });

  // 页面加载基准测试
  describe('页面加载基准测试', () => {
    PAGE_LOAD_BENCHMARKS.forEach(config => {
      it(`${config.name} - ${config.iterations} 次迭代`, () => {
        const result = runBenchmark(
          config.name,
          () => {
            // 模拟页面加载
            const _container = document.createElement('div');
            _container.className = 'page-container';
            for (let i = 0; i < 100; i++) {
              const _item = document.createElement('div');
              _item.className = 'list-item';
              _item.textContent = `Item ${i}`;
              _container.appendChild(_item);
            }
            document.body.appendChild(_container);
            document.body.removeChild(_container);
          },
          config
        );

        allResults.push(result);
        console.log(formatBenchmarkResult(result));

        expect(result.passed).toBe(true);
      });
    });
  });

  // API 响应时间基准测试
  describe('API 响应时间基准测试', () => {
    API_RESPONSE_BENCHMARKS.forEach(config => {
      it(`${config.name} - ${config.iterations} 次迭代`, () => {
        const result = runBenchmark(
          config.name,
          () => {
            // 模拟 API 调用
            const _data = generateTestData(100);
            const _filtered = _data.filter(item => item.value > 50);
            const _mapped = _filtered.map(item => ({ ...item, processed: true }));
          },
          config
        );

        allResults.push(result);
        console.log(formatBenchmarkResult(result));

        expect(result.passed).toBe(true);
      });
    });
  });

  // 组件渲染基准测试
  describe('组件渲染基准测试', () => {
    COMPONENT_RENDER_BENCHMARKS.forEach(config => {
      it(`${config.name} - ${config.iterations} 次迭代`, () => {
        const result = runBenchmark(
          config.name,
          () => {
            // 模拟组件渲染
            const _container = document.createElement('div');
            const rows = config.name.includes('100行') ? 100 : 10;
            for (let i = 0; i < rows; i++) {
              const _row = document.createElement('tr');
              for (let j = 0; j < 5; j++) {
                const _cell = document.createElement('td');
                _cell.textContent = `Cell ${i}-${j}`;
                _row.appendChild(_cell);
              }
              _container.appendChild(_row);
            }
            document.body.appendChild(_container);
            document.body.removeChild(_container);
          },
          config
        );

        allResults.push(result);
        console.log(formatBenchmarkResult(result));

        expect(result.passed).toBe(true);
      });
    });
  });

  // 数据处理基准测试
  describe('数据处理基准测试', () => {
    DATA_PROCESSING_BENCHMARKS.forEach(config => {
      it(`${config.name} - ${config.iterations} 次迭代`, () => {
        const testData = generateTestData(1000);

        const result = runBenchmark(
          config.name,
          () => {
            if (config.name.includes('过滤')) {
              return testData.filter(item => item.value > 50);
            } else if (config.name.includes('映射')) {
              return testData.map(item => ({ ...item, doubled: item.value * 2 }));
            } else if (config.name.includes('JSON')) {
              return JSON.stringify(testData);
            } else if (config.name.includes('深拷贝')) {
              return JSON.parse(JSON.stringify(testData));
            }
            return testData;
          },
          config
        );

        allResults.push(result);
        console.log(formatBenchmarkResult(result));

        expect(result.passed).toBe(true);
      });
    });
  });
});

// ============= 自定义基准测试辅助函数 =============

/**
 * 创建自定义基准测试
 */
export function createBenchmark<T>(
  name: string,
  testFn: () => T,
  config: Partial<BenchmarkConfig> = {}
): BenchmarkResult {
  return runBenchmark(name, testFn, { ...DEFAULT_BENCHMARK_CONFIG, ...config });
}

/**
 * 运行多个基准测试
 */
export function runBenchmarks(
  benchmarks: { name: string; fn: () => void; config?: Partial<BenchmarkConfig> }[]
): BenchmarkResult[] {
  return benchmarks.map(b => createBenchmark(b.name, b.fn, b.config));
}

/**
 * 比较两个基准测试结果
 */
export function compareBenchmarkResults(
  baseline: BenchmarkResult,
  current: BenchmarkResult
): {
  improvement: boolean;
  meanDiff: number;
  meanDiffPercent: number;
  p95Diff: number;
  p95DiffPercent: number;
} {
  const meanDiff = baseline.mean - current.mean;
  const meanDiffPercent = (meanDiff / baseline.mean) * 100;
  const p95Diff = baseline.p95 - current.p95;
  const p95DiffPercent = (p95Diff / baseline.p95) * 100;

  return {
    improvement: meanDiff > 0,
    meanDiff,
    meanDiffPercent,
    p95Diff,
    p95DiffPercent
  };
}

/**
 * 格式化基准测试比较结果
 */
export function formatBenchmarkComparison(
  baseline: BenchmarkResult,
  current: BenchmarkResult,
  comparison: ReturnType<typeof compareBenchmarkResults>
): string {
  const lines: string[] = [
    '\n========================================',
    `基准测试比较: ${baseline.name}`,
    '========================================',
    '-'.repeat(40),
    '指标          基准          当前          变化',
    '-'.repeat(40),
    `平均时间      ${baseline.mean.toFixed(4)}ms     ${current.mean.toFixed(4)}ms     ${comparison.meanDiff > 0 ? '\u2191' : '\u2193'} ${Math.abs(comparison.meanDiffPercent).toFixed(2)}%`,
    `P95 时间      ${baseline.p95.toFixed(4)}ms     ${current.p95.toFixed(4)}ms     ${comparison.p95Diff > 0 ? '\u2191' : '\u2193'} ${Math.abs(comparison.p95DiffPercent).toFixed(2)}%`,
    `OPS           ${baseline.ops.toFixed(2)}        ${current.ops.toFixed(2)}        ${comparison.improvement ? '\u2191' : '\u2193'}`,
    '-'.repeat(40),
    `总结: 性能 ${comparison.improvement ? '提升' : '下降'} ${Math.abs(comparison.meanDiffPercent).toFixed(2)}%`,
    '========================================'
  ];

  return lines.join('\n');
}

// ============= 导出配置和类型 =============

export {
  DEFAULT_BENCHMARK_CONFIG,
  PAGE_LOAD_BENCHMARKS,
  API_RESPONSE_BENCHMARKS,
  COMPONENT_RENDER_BENCHMARKS,
  DATA_PROCESSING_BENCHMARKS,
  generateTestData,
  formatBenchmarkResult
};

export type { BenchmarkConfig, BenchmarkResult };
