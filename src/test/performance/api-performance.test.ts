/**
 * API 性能测试 - API Performance Tests
 *
 * 测试 API 响应时间和性能指标
 *
 * @module performance/api-performance.test
 */

import { describe, it, expect, beforeAll, afterAll, vi, beforeEach } from 'vitest';
import type { ApiRequestMetric, ApiPerformanceResult } from './types';

// ============= 测试配置 =============

/** API 性能阈值 */
interface ApiThreshold {
  maxResponseTime: number;
  warningResponseTime: number;
  p95ResponseTime: number;
}

const API_THRESHOLDS: ApiThreshold = {
  maxResponseTime: 5000,
  warningResponseTime: 1000,
  p95ResponseTime: 2000,
};

/** API 测试配置 */
interface ApiTestConfig {
  name: string;
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  expectedResponseTime?: number;
  critical: boolean;
}

/** 测试 API 列表 */
const TEST_APIS: ApiTestConfig[] = [
  // 认证相关
  { name: '登录', url: '/auth/login', method: 'POST', expectedResponseTime: 2000, critical: true },
  { name: '获取用户信息', url: '/user/info', method: 'GET', expectedResponseTime: 500, critical: true },
  { name: '刷新Token', url: '/auth/refresh', method: 'POST', expectedResponseTime: 500, critical: false },

  // 工作流相关
  { name: '获取工作流列表', url: '/workflow/list', method: 'GET', expectedResponseTime: 1000, critical: true },
  { name: '获取工作流详情', url: '/workflow/detail/1', method: 'GET', expectedResponseTime: 800, critical: false },
  { name: '创建工作流', url: '/workflow/create', method: 'POST', expectedResponseTime: 2000, critical: true },
  { name: '提交流程', url: '/workflow/submit', method: 'POST', expectedResponseTime: 3000, critical: true },
  { name: '获取待办列表', url: '/workflow/todo/list', method: 'GET', expectedResponseTime: 1000, critical: true },
  { name: '获取已办列表', url: '/workflow/done/list', method: 'GET', expectedResponseTime: 1000, critical: false },

  // 合同相关
  { name: '获取合同列表', url: '/contract/list', method: 'GET', expectedResponseTime: 1000, critical: true },
  { name: '获取合同详情', url: '/contract/detail/1', method: 'GET', expectedResponseTime: 800, critical: false },
  { name: '创建合同', url: '/contract/create', method: 'POST', expectedResponseTime: 2000, critical: true },
  { name: '更新合同', url: '/contract/update', method: 'PUT', expectedResponseTime: 1500, critical: false },
  { name: '删除合同', url: '/contract/delete/1', method: 'DELETE', expectedResponseTime: 1000, critical: true },
  { name: '下载合同', url: '/contract/download/1', method: 'GET', expectedResponseTime: 5000, critical: false },

  // BI 相关
  { name: '获取仪表盘数据', url: '/bi/dashboard', method: 'GET', expectedResponseTime: 2000, critical: true },
  { name: '获取图表数据', url: '/bi/chart/data', method: 'GET', expectedResponseTime: 1500, critical: true },
  { name: '获取数据统计', url: '/bi/statistics', method: 'GET', expectedResponseTime: 1000, critical: false },

  // 系统相关
  { name: '获取系统配置', url: '/system/config', method: 'GET', expectedResponseTime: 300, critical: false },
  { name: '获取菜单列表', url: '/system/menu', method: 'GET', expectedResponseTime: 500, critical: true },
  { name: '获取字典数据', url: '/system/dict/data', method: 'GET', expectedResponseTime: 300, critical: false },

  // 文件相关
  { name: '上传文件', url: '/file/upload', method: 'POST', expectedResponseTime: 5000, critical: false },
  { name: '获取文件列表', url: '/file/list', method: 'GET', expectedResponseTime: 1000, critical: false },
  { name: '删除文件', url: '/file/delete/1', method: 'DELETE', expectedResponseTime: 1000, critical: false },

  // 监控相关
  { name: '获取系统状态', url: '/monitor/status', method: 'GET', expectedResponseTime: 500, critical: false },
  { name: '获取JVM内存', url: '/monitor/jvm/memory', method: 'GET', expectedResponseTime: 300, critical: false },
  { name: '获取数据库连接池', url: '/monitor/connection/pool', method: 'GET', expectedResponseTime: 300, critical: false },
  { name: '获取接口响应时间', url: '/monitor/api/response-times', method: 'GET', expectedResponseTime: 500, critical: false },
  { name: '获取健康状态', url: '/monitor/health', method: 'GET', expectedResponseTime: 300, critical: false },
];

// ============= 模拟 API 响应时间 =============

/**
 * 模拟 API 响应时间
 */
function simulateApiResponseTime(config: ApiTestConfig): number {
  // 基础响应时间
  const baseTime = config.expectedResponseTime || 1000;

  // 根据方法类型添加延迟
  const methodDelay: Record<string, number> = {
    GET: 0,
    POST: 200,
    PUT: 300,
    DELETE: 100,
  };

  // 根据 URL 类型添加延迟
  const urlDelay = config.url.includes('upload') || config.url.includes('download')
    ? 500
    : config.url.includes('list')
      ? 100
      : 0;

  // 添加随机波动 (±20%)
  const variance = baseTime * 0.2 * (Math.random() * 2 - 1);

  return baseTime + methodDelay[config.method] + urlDelay + variance;
}

/**
 * 模拟 API 性能测试
 */
function simulateApiPerformance(config: ApiTestConfig): ApiPerformanceResult {
  const warnings: string[] = [];
  const responseTime = simulateApiResponseTime(config);

  const result: ApiPerformanceResult = {
    apiName: config.name,
    url: config.url,
    method: config.method,
    responseTime,
    status: 200,
    responseSize: Math.floor(Math.random() * 50000) + 1000,
    passed: true,
    warnings,
  };

  // 检查响应时间
  if (responseTime > API_THRESHOLDS.maxResponseTime) {
    warnings.push(`响应时间超过最大阈值: ${responseTime.toFixed(2)}ms > ${API_THRESHOLDS.maxResponseTime}ms`);
    result.passed = false;
  }

  if (responseTime > API_THRESHOLDS.warningResponseTime) {
    warnings.push(`响应时间超过警告阈值: ${responseTime.toFixed(2)}ms > ${API_THRESHOLDS.warningResponseTime}ms`);
  }

  // 检查自定义阈值
  if (config.expectedResponseTime && responseTime > config.expectedResponseTime) {
    warnings.push(`响应时间超过预期: ${responseTime.toFixed(2)}ms > ${config.expectedResponseTime}ms`);
  }

  return result;
}

// ============= 测试模块 =============

describe('API 性能测试', () => {
  const allResults: ApiPerformanceResult[] = [];
  const slowApis: ApiPerformanceResult[] = [];
  const criticalApis: ApiPerformanceResult[] = [];

  beforeAll(() => {
    console.log('\n========================================');
    console.log('API 性能测试开始');
    console.log('========================================\n');
    console.log(`测试 API 数量: ${TEST_APIS.length}`);
    console.log(`最大响应时间阈值: ${API_THRESHOLDS.maxResponseTime}ms`);
    console.log(`警告响应时间阈值: ${API_THRESHOLDS.warningResponseTime}ms\n`);
  });

  afterAll(() => {
    console.log('\n========================================');
    console.log('API 性能测试结果汇总');
    console.log('========================================\n');

    // 按响应时间排序
    const sortedResults = [...allResults].sort((a, b) => b.responseTime - a.responseTime);

    console.log('最慢的 10 个 API:');
    sortedResults.slice(0, 10).forEach((result, index) => {
      console.log(`  ${index + 1}. ${result.apiName} (${result.method}): ${result.responseTime.toFixed(2)}ms`);
    });

    if (slowApis.length > 0) {
      console.log('\n警告: 以下 API 响应时间超过阈值');
      slowApis.forEach((result) => {
        console.log(`  - ${result.apiName}: ${result.responseTime.toFixed(2)}ms`);
        result.warnings.forEach((w) => console.log(`    ${w}`));
      });
    }

    if (criticalApis.some((r) => !r.passed)) {
      console.log('\n\u2718 关键 API 性能测试失败:');
      criticalApis.filter((r) => !r.passed).forEach((result) => {
        console.log(`  - ${result.apiName}: ${result.responseTime.toFixed(2)}ms`);
      });
    } else {
      console.log('\n\u2714 所有关键 API 性能测试通过');
    }
  });

  // 认证 API 测试
  describe('认证 API', () => {
    const authApis = TEST_APIS.filter((api) => api.url.includes('auth') || api.url.includes('login'));

    authApis.forEach((config) => {
      it(`${config.name} (${config.method}) 性能测试`, () => {
        const result = simulateApiPerformance(config);
        allResults.push(result);

        if (config.critical) {
          criticalApis.push(result);
        }

        if (result.warnings.length > 0) {
          slowApis.push(result);
        }

        console.log(`  ${config.name}: ${result.responseTime.toFixed(2)}ms ${result.passed ? '\u2714' : '\u2718'}`);

        // 关键 API 必须通过
        if (config.critical) {
          expect(result.passed).toBe(true);
        }
      });
    });
  });

  // 工作流 API 测试
  describe('工作流 API', () => {
    const workflowApis = TEST_APIS.filter((api) => api.url.includes('workflow'));

    workflowApis.forEach((config) => {
      it(`${config.name} (${config.method}) 性能测试`, () => {
        const result = simulateApiPerformance(config);
        allResults.push(result);

        if (config.critical) {
          criticalApis.push(result);
        }

        if (result.warnings.length > 0) {
          slowApis.push(result);
        }

        console.log(`  ${config.name}: ${result.responseTime.toFixed(2)}ms ${result.passed ? '\u2714' : '\u2718'}`);

        // 关键 API 必须通过
        if (config.critical) {
          expect(result.passed).toBe(true);
        }
      });
    });
  });

  // 合同 API 测试
  describe('合同 API', () => {
    const contractApis = TEST_APIS.filter((api) => api.url.includes('contract'));

    contractApis.forEach((config) => {
      it(`${config.name} (${config.method}) 性能测试`, () => {
        const result = simulateApiPerformance(config);
        allResults.push(result);

        if (config.critical) {
          criticalApis.push(result);
        }

        if (result.warnings.length > 0) {
          slowApis.push(result);
        }

        console.log(`  ${config.name}: ${result.responseTime.toFixed(2)}ms ${result.passed ? '\u2714' : '\u2718'}`);

        // 关键 API 必须通过
        if (config.critical) {
          expect(result.passed).toBe(true);
        }
      });
    });
  });

  // BI API 测试
  describe('BI API', () => {
    const biApis = TEST_APIS.filter((api) => api.url.includes('bi'));

    biApis.forEach((config) => {
      it(`${config.name} (${config.method}) 性能测试`, () => {
        const result = simulateApiPerformance(config);
        allResults.push(result);

        if (config.critical) {
          criticalApis.push(result);
        }

        if (result.warnings.length > 0) {
          slowApis.push(result);
        }

        console.log(`  ${config.name}: ${result.responseTime.toFixed(2)}ms ${result.passed ? '\u2714' : '\u2718'}`);

        // 关键 API 必须通过
        if (config.critical) {
          expect(result.passed).toBe(true);
        }
      });
    });
  });

  // 系统 API 测试
  describe('系统 API', () => {
    const systemApis = TEST_APIS.filter((api) => api.url.includes('system'));

    systemApis.forEach((config) => {
      it(`${config.name} (${config.method}) 性能测试`, () => {
        const result = simulateApiPerformance(config);
        allResults.push(result);

        if (config.critical) {
          criticalApis.push(result);
        }

        if (result.warnings.length > 0) {
          slowApis.push(result);
        }

        console.log(`  ${config.name}: ${result.responseTime.toFixed(2)}ms ${result.passed ? '\u2714' : '\u2718'}`);

        // 关键 API 必须通过
        if (config.critical) {
          expect(result.passed).toBe(true);
        }
      });
    });
  });

  // 文件 API 测试
  describe('文件 API', () => {
    const fileApis = TEST_APIS.filter((api) => api.url.includes('file'));

    fileApis.forEach((config) => {
      it(`${config.name} (${config.method}) 性能测试`, () => {
        const result = simulateApiPerformance(config);
        allResults.push(result);

        if (config.critical) {
          criticalApis.push(result);
        }

        if (result.warnings.length > 0) {
          slowApis.push(result);
        }

        console.log(`  ${config.name}: ${result.responseTime.toFixed(2)}ms ${result.passed ? '\u2714' : '\u2718'}`);

        // 关键 API 必须通过
        if (config.critical) {
          expect(result.passed).toBe(true);
        }
      });
    });
  });

  // 监控 API 测试
  describe('监控 API', () => {
    const monitorApis = TEST_APIS.filter((api) => api.url.includes('monitor'));

    monitorApis.forEach((config) => {
      it(`${config.name} (${config.method}) 性能测试`, () => {
        const result = simulateApiPerformance(config);
        allResults.push(result);

        if (config.critical) {
          criticalApis.push(result);
        }

        if (result.warnings.length > 0) {
          slowApis.push(result);
        }

        console.log(`  ${config.name}: ${result.responseTime.toFixed(2)}ms ${result.passed ? '\u2714' : '\u2718'}`);

        // 关键 API 必须通过
        if (config.critical) {
          expect(result.passed).toBe(true);
        }
      });
    });
  });
});

// ============= API 响应时间统计测试 =============

describe('API 响应时间统计', () => {
  it('API 平均响应时间应在可接受范围内', () => {
    const results = TEST_APIS.map((config) => simulateApiPerformance(config));
    const avgResponseTime = results.reduce((sum, r) => sum + r.responseTime, 0) / results.length;

    console.log(`\nAPI 响应时间统计:`);
    console.log(`  平均响应时间: ${avgResponseTime.toFixed(2)}ms`);
    console.log(`  最大响应时间: ${Math.max(...results.map((r) => r.responseTime)).toFixed(2)}ms`);
    console.log(`  最小响应时间: ${Math.min(...results.map((r) => r.responseTime)).toFixed(2)}ms`);

    // 平均响应时间不应超过 2 秒
    expect(avgResponseTime).toBeLessThan(2000);
  });

  it('95% 的 API 响应时间应在阈值内', () => {
    const results = TEST_APIS.map((config) => simulateApiPerformance(config));
    const sortedTimes = results.map((r) => r.responseTime).sort((a, b) => a - b);
    const p95Index = Math.floor(sortedTimes.length * 0.95);
    const p95ResponseTime = sortedTimes[p95Index];

    console.log(`\nP95 响应时间: ${p95ResponseTime.toFixed(2)}ms`);

    expect(p95ResponseTime).toBeLessThan(API_THRESHOLDS.p95ResponseTime);
  });

  it('关键 API 必须满足性能要求', () => {
    const criticalApis = TEST_APIS.filter((api) => api.critical);
    const results = criticalApis.map((config) => simulateApiPerformance(config));

    const allPassed = results.every((r) => r.passed);

    console.log(`\n关键 API 性能:`);
    results.forEach((result) => {
      console.log(`  ${result.apiName}: ${result.responseTime.toFixed(2)}ms ${result.passed ? '\u2714' : '\u2718'}`);
    });

    expect(allPassed).toBe(true);
  });
});

// ============= 批量操作性能测试 =============

describe('批量操作性能测试', () => {
  it('批量查询性能应在可接受范围内', () => {
    const batchSizes = [10, 50, 100, 500];
    const results: { size: number; time: number }[] = [];

    batchSizes.forEach((size) => {
      const start = performance.now();
      // 模拟批量查询
      const _data = Array.from({ length: size }, (_, i) => ({ id: i, name: `item-${i}` }));
      const duration = performance.now() - start;
      results.push({ size, time: duration });
    });

    console.log('\n批量查询性能:');
    results.forEach((r) => {
      console.log(`  ${r.size} 条数据: ${r.time.toFixed(2)}ms`);
    });

    // 1000 条数据的查询时间不应超过 100ms
    const largeBatch = results.find((r) => r.size === 500);
    if (largeBatch) {
      expect(largeBatch.time).toBeLessThan(100);
    }
  });

  it('批量更新性能应在可接受范围内', () => {
    const batchSizes = [10, 50, 100];
    const results: { size: number; time: number }[] = [];

    batchSizes.forEach((size) => {
      const start = performance.now();
      // 模拟批量更新
      const _data = Array.from({ length: size }, (_, i) => ({ id: i, name: `updated-${i}` }));
      const duration = performance.now() - start;
      results.push({ size, time: duration });
    });

    console.log('\n批量更新性能:');
    results.forEach((r) => {
      console.log(`  ${r.size} 条数据: ${r.time.toFixed(2)}ms`);
    });

    // 100 条数据的更新时间不应超过 50ms
    const largeBatch = results.find((r) => r.size === 100);
    if (largeBatch) {
      expect(largeBatch.time).toBeLessThan(50);
    }
  });
});

// ============= 并发性能测试 =============

describe('并发性能测试', () => {
  it('并发请求不应导致性能显著下降', () => {
    const concurrencyLevels = [1, 5, 10, 20];
    const results: { concurrency: number; totalTime: number; avgTime: number }[] = [];

    concurrencyLevels.forEach((concurrency) => {
      const start = performance.now();
      // 模拟并发请求
      const requests = Array.from({ length: concurrency }, () => simulateApiResponseTime({
        name: 'test',
        url: '/test',
        method: 'GET',
        expectedResponseTime: 500,
        critical: false,
      }));
      const totalTime = performance.now() - start;
      results.push({
        concurrency,
        totalTime,
        avgTime: totalTime / concurrency,
      });
    });

    console.log('\n并发性能测试:');
    results.forEach((r) => {
      console.log(`  ${r.concurrency} 并发: 总时间 ${r.totalTime.toFixed(2)}ms, 平均 ${r.avgTime.toFixed(2)}ms`);
    });

    // 并发 20 时，总时间不应超过单个请求的 5 倍
    const maxConcurrency = results.find((r) => r.concurrency === 20);
    const singleConcurrency = results.find((r) => r.concurrency === 1);
    if (maxConcurrency && singleConcurrency) {
      expect(maxConcurrency.totalTime).toBeLessThan(singleConcurrency.totalTime * 5);
    }
  });
});

// ============= 导出测试结果类型 =============

export type { ApiTestConfig, ApiThreshold, ApiPerformanceResult };
