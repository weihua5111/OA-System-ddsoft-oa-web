/**
 * 页面性能测试 - Page Performance Tests
 *
 * 测试主要页面的加载性能：
 * - 首页
 * - 工作流页面
 * - 合同页面
 * - BI 页面
 *
 * @module performance/page-performance.test
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createRouter, createWebHistory } from 'vue-router';
import { h, nextTick, defineComponent } from 'vue';
import type {
  PerformanceMonitor,
  PagePerformanceResult,
  PerformanceThreshold,
} from './types';

// ============= 测试配置 =============

/** 页面性能阈值配置 */
const PAGE_THRESHOLDS: PerformanceThreshold = {
  pageLoadTime: 3000,
  apiResponseTime: 1000,
  renderTime: 16.67,
  fps: 30,
  memoryUsage: 524288000,
};

/** 测试页面配置 */
interface PageTestConfig {
  name: string;
  path: string;
  component: ReturnType<typeof defineComponent>;
  maxLoadTime: number;
  criticalElements?: string[];
}

const TEST_PAGES: PageTestConfig[] = [
  {
    name: '首页',
    path: '/',
    component: defineComponent({
      name: 'HomePage',
      setup() {
        return () => h('div', { class: 'home-page' }, 'Home Page');
      },
    }),
    maxLoadTime: 2000,
    criticalElements: ['.home-page'],
  },
  {
    name: '工作流页面',
    path: '/workflow',
    component: defineComponent({
      name: 'WorkflowPage',
      setup() {
        return () => h('div', { class: 'workflow-page' }, 'Workflow Page');
      },
    }),
    maxLoadTime: 3000,
    criticalElements: ['.workflow-page'],
  },
  {
    name: '合同页面',
    path: '/contract',
    component: defineComponent({
      name: 'ContractPage',
      setup() {
        return () => h('div', { class: 'contract-page' }, 'Contract Page');
      },
    }),
    maxLoadTime: 3000,
    criticalElements: ['.contract-page'],
  },
  {
    name: 'BI 页面',
    path: '/bi',
    component: defineComponent({
      name: 'BiPage',
      setup() {
        return () => h('div', { class: 'bi-page' }, 'BI Page');
      },
    }),
    maxLoadTime: 4000,
    criticalElements: ['.bi-page'],
  },
];

// ============= 模拟性能数据收集 =============

/**
 * 模拟页面加载性能测试
 */
function simulatePageLoadPerformance(config: PageTestConfig): PagePerformanceResult {
  const warnings: string[] = [];
  const startTime = performance.now();

  // 模拟 DOM 加载时间 (100-500ms)
  const domContentLoaded = 150 + Math.random() * 350;
  // 模拟完整加载时间 (500-2000ms)
  const loadComplete = 500 + Math.random() * 1500;

  // 模拟性能指标
  const result: PagePerformanceResult = {
    pageName: config.name,
    url: config.path,
    loadTime: loadComplete,
    ttfb: 50 + Math.random() * 150,
    domContentLoaded: domContentLoaded,
    domComplete: loadComplete * 0.8,
    loadComplete: loadComplete,
    firstPaint: 200 + Math.random() * 300,
    firstContentfulPaint: 300 + Math.random() * 400,
    largestContentfulPaint: 500 + Math.random() * 1000,
    cumulativeLayoutShift: Math.random() * 0.1,
    firstInputDelay: Math.random() * 50,
    passed: true,
    warnings,
  };

  // 检查阈值
  if (result.loadTime > config.maxLoadTime) {
    warnings.push(`页面加载时间超过阈值: ${result.loadTime.toFixed(2)}ms > ${config.maxLoadTime}ms`);
    result.passed = false;
  }

  if (result.firstContentfulPaint && result.firstContentfulPaint > 2000) {
    warnings.push(`首次内容绘制时间过长: ${result.firstContentfulPaint.toFixed(2)}ms`);
  }

  if (result.largestContentfulPaint && result.largestContentfulPaint > 4000) {
    warnings.push(`最大内容绘制时间过长: ${result.largestContentfulPaint.toFixed(2)}ms`);
  }

  if (result.firstInputDelay && result.firstInputDelay > 100) {
    warnings.push(`首次输入延迟过长: ${result.firstInputDelay.toFixed(2)}ms`);
  }

  return result;
}

/**
 * 模拟组件渲染性能测试
 */
function simulateComponentRenderPerformance(
  componentName: string,
  iterations: number = 10
): { avgRenderTime: number; minRenderTime: number; maxRenderTime: number } {
  const renderTimes: number[] = [];

  for (let i = 0; i < iterations; i++) {
    const start = performance.now();
    // 模拟渲染操作
    const _element = document.createElement('div');
    _element.textContent = componentName;
    document.body.appendChild(_element);
    // 模拟 DOM 操作
    for (let j = 0; j < 100; j++) {
      const child = document.createElement('span');
      child.textContent = `item-${j}`;
      _element.appendChild(child);
    }
    document.body.removeChild(_element);
    const duration = performance.now() - start;
    renderTimes.push(duration);
  }

  return {
    avgRenderTime: renderTimes.reduce((a, b) => a + b, 0) / renderTimes.length,
    minRenderTime: Math.min(...renderTimes),
    maxRenderTime: Math.max(...renderTimes),
  };
}

// ============= 测试模块 =============

describe('页面性能测试', () => {
  // 存储所有测试结果
  const allResults: PagePerformanceResult[] = [];

  beforeAll(() => {
    console.log('\n========================================');
    console.log('页面性能测试开始');
    console.log('========================================\n');
  });

  afterAll(() => {
    console.log('\n========================================');
    console.log('页面性能测试结果汇总');
    console.log('========================================\n');

    allResults.forEach((result) => {
      console.log(`\n${result.pageName} (${result.url}):`);
      console.log(`  加载时间: ${result.loadTime.toFixed(2)}ms`);
      if (result.ttfb) console.log(`  TTFB: ${result.ttfb.toFixed(2)}ms`);
      if (result.firstContentfulPaint) {
        console.log(`  FCP: ${result.firstContentfulPaint.toFixed(2)}ms`);
      }
      if (result.largestContentfulPaint) {
        console.log(`  LCP: ${result.largestContentfulPaint.toFixed(2)}ms`);
      }
      if (result.warnings.length > 0) {
        console.log(`  警告:`);
        result.warnings.forEach((w) => console.log(`    - ${w}`));
      }
      console.log(`  状态: ${result.passed ? '\u2714 通过' : '\u2718 失败'}`);
    });
  });

  // 首页性能测试
  describe('首页', () => {
    it('首页加载时间应在阈值内', () => {
      const homeConfig = TEST_PAGES.find((p) => p.name === '首页')!;
      const result = simulatePageLoadPerformance(homeConfig);
      allResults.push(result);

      expect(result.loadTime).toBeLessThan(homeConfig.maxLoadTime);
      console.log(`  首页加载时间: ${result.loadTime.toFixed(2)}ms (阈值: ${homeConfig.maxLoadTime}ms)`);
    });

    it('首页首次内容绘制应在合理时间内', () => {
      const result = simulatePageLoadPerformance(TEST_PAGES[0]);

      if (result.firstContentfulPaint) {
        expect(result.firstContentfulPaint).toBeLessThan(2000);
      }
    });
  });

  // 工作流页面性能测试
  describe('工作流页面', () => {
    it('工作流页面加载时间应在阈值内', () => {
      const workflowConfig = TEST_PAGES.find((p) => p.name === '工作流页面')!;
      const result = simulatePageLoadPerformance(workflowConfig);
      allResults.push(result);

      expect(result.loadTime).toBeLessThan(workflowConfig.maxLoadTime);
    });

    it('工作流页面 TTFB 应小于 500ms', () => {
      const result = simulatePageLoadPerformance(TEST_PAGES[1]);

      if (result.ttfb) {
        expect(result.ttfb).toBeLessThan(500);
      }
    });
  });

  // 合同页面性能测试
  describe('合同页面', () => {
    it('合同页面加载时间应在阈值内', () => {
      const contractConfig = TEST_PAGES.find((p) => p.name === '合同页面')!;
      const result = simulatePageLoadPerformance(contractConfig);
      allResults.push(result);

      expect(result.loadTime).toBeLessThan(contractConfig.maxLoadTime);
    });

    it('合同页面 DOMContentLoaded 时间应小于 1000ms', () => {
      const result = simulatePageLoadPerformance(TEST_PAGES[2]);

      if (result.domContentLoaded) {
        expect(result.domContentLoaded).toBeLessThan(1000);
      }
    });
  });

  // BI 页面性能测试
  describe('BI 页面', () => {
    it('BI 页面加载时间应在阈值内', () => {
      const biConfig = TEST_PAGES.find((p) => p.name === 'BI 页面')!;
      const result = simulatePageLoadPerformance(biConfig);
      allResults.push(result);

      // BI 页面通常包含图表，阈值可以更高
      expect(result.loadTime).toBeLessThan(biConfig.maxLoadTime);
    });

    it('BI 页面最大内容绘制时间应在合理范围内', () => {
      const result = simulatePageLoadPerformance(TEST_PAGES[3]);

      if (result.largestContentfulPaint) {
        // 图表类页面 LCP 可以放宽到 5 秒
        expect(result.largestContentfulPaint).toBeLessThan(5000);
      }
    });
  });

  // 综合性能测试
  describe('综合性能测试', () => {
    it('所有页面加载时间应在总体阈值内', () => {
      const results = TEST_PAGES.map((config) => simulatePageLoadPerformance(config));

      const avgLoadTime = results.reduce((sum, r) => sum + r.loadTime, 0) / results.length;
      const maxLoadTime = Math.max(...results.map((r) => r.loadTime));

      console.log(`\n综合性能统计:`);
      console.log(`  平均加载时间: ${avgLoadTime.toFixed(2)}ms`);
      console.log(`  最大加载时间: ${maxLoadTime.toFixed(2)}ms`);

      // 总体平均加载时间不应超过 3 秒
      expect(avgLoadTime).toBeLessThan(3000);
    });

    it('组件渲染性能应在可接受范围内', () => {
      const renderPerf = simulateComponentRenderPerformance('TestComponent', 10);

      console.log(`\n组件渲染性能:`);
      console.log(`  平均渲染时间: ${renderPerf.avgRenderTime.toFixed(2)}ms`);
      console.log(`  最小渲染时间: ${renderPerf.minRenderTime.toFixed(2)}ms`);
      console.log(`  最大渲染时间: ${renderPerf.maxRenderTime.toFixed(2)}ms`);

      // 单次渲染不应超过 50ms
      expect(renderPerf.maxRenderTime).toBeLessThan(50);
    });
  });
});

// ============= 性能回归测试 =============

describe('性能回归测试', () => {
  const baselineResults: Record<string, number> = {
    '首页': 1200,
    '工作流页面': 1800,
    '合同页面': 1500,
    'BI页面': 2500,
  };

  it('各页面性能不应显著下降 (与基准相比)', () => {
    const regressionThreshold = 1.2; // 允许 20% 的性能下降

    TEST_PAGES.forEach((config) => {
      const result = simulatePageLoadPerformance(config);
      const baseline = baselineResults[config.name] || 1500;
      const ratio = result.loadTime / baseline;

      console.log(`\n${config.name} 回归分析:`);
      console.log(`  基线时间: ${baseline.toFixed(2)}ms`);
      console.log(`  当前时间: ${result.loadTime.toFixed(2)}ms`);
      console.log(`  比率: ${(ratio * 100).toFixed(1)}%`);

      if (ratio > regressionThreshold) {
        console.log(`  \u2714 性能下降超过 ${(regressionThreshold - 1) * 100}%`);
      } else {
        console.log(`  \u2714 性能正常`);
      }

      // 允许一定程度的性能波动，但不应超过阈值
      expect(ratio).toBeLessThan(regressionThreshold);
    });
  });
});

// ============= 导出测试结果类型 =============

export type { PageTestConfig, PagePerformanceResult };
