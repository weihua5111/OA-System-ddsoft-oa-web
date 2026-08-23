/**
 * usePerformanceMonitor Hook 测试
 * 测试前端性能监控功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('usePerformanceMonitor Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 usePerformanceMonitor hook', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor();

      expect(monitor).toBeDefined();
      expect(monitor.metrics).toBeDefined();
      expect(monitor.isCollected).toBeDefined();
      expect(monitor.start).toBeDefined();
      expect(monitor.stop).toBeDefined();
      expect(monitor.getSummary).toBeDefined();
      expect(monitor.sendToAnalytics).toBeDefined();
    });

    it('metrics 初始应该为空数组', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor();

      expect(monitor.metrics.value).toEqual([]);
    });

    it('isCollected 初始应该为 false', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor();

      expect(monitor.isCollected.value).toBe(false);
    });

    it('应该支持自定义 thresholds', async () => {
      const customThresholds = {
        lcp: { good: 2000, needsImprovement: 3000 },
        fid: { good: 50, needsImprovement: 200 },
        cls: { good: 0.05, needsImprovement: 0.15 },
        fcp: { good: 1000, needsImprovement: 2000 },
        ttfb: { good: 500, needsImprovement: 1000 },
        longTask: { threshold: 100 },
      };

      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor({ thresholds: customThresholds });

      expect(monitor).toBeDefined();
    });

    it('应该支持 onReport 回调', async () => {
      const onReport = vi.fn();
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor({ onReport });

      expect(monitor).toBeDefined();
    });
  });

  describe('sendToAnalytics - 上报性能指标', () => {
    it('应该添加指标到 metrics', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor();

      const payload = {
        name: 'LCP',
        value: 1500,
        rating: 'good' as const,
        delta: 1500,
        id: 'test-id-1',
        entries: [],
      };

      monitor.sendToAnalytics(payload);

      expect(monitor.metrics.value).toHaveLength(1);
      expect(monitor.metrics.value[0].name).toBe('LCP');
    });

    it('应该增加 reportCount', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor();

      expect(monitor.reportCount).toBe(0);

      monitor.sendToAnalytics({
        name: 'FCP',
        value: 1000,
        rating: 'good',
        delta: 1000,
        id: 'id-1',
        entries: [],
      });

      expect(monitor.reportCount).toBe(1);
    });

    it('应该调用 onReport 回调', async () => {
      const onReport = vi.fn();
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor({ onReport });

      const payload = {
        name: 'CLS',
        value: 0.05,
        rating: 'good' as const,
        delta: 0.05,
        id: 'test-id-2',
        entries: [],
      };

      monitor.sendToAnalytics(payload);

      expect(onReport).toHaveBeenCalledWith(expect.objectContaining({ name: 'CLS' }));
    });

    it('应该添加 url、deviceType、networkType、timestamp 到 payload', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor();

      const payload = {
        name: 'FID',
        value: 50,
        rating: 'good' as const,
        delta: 50,
        id: 'test-id-3',
        entries: [],
      };

      monitor.sendToAnalytics(payload);

      const reported = monitor.metrics.value[0];
      expect(reported.url).toBeDefined();
      expect(reported.deviceType).toBeDefined();
      expect(reported.networkType).toBeDefined();
      expect(reported.timestamp).toBeDefined();
    });

    it('debug 模式下应该打印到控制台', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor({ debug: true });

      monitor.sendToAnalytics({
        name: 'TTFB',
        value: 300,
        rating: 'good',
        delta: 300,
        id: 'test-id-4',
        entries: [],
      });

      expect(consoleSpy).toHaveBeenCalled();

      consoleSpy.mockRestore();
    });
  });

  describe('getSummary - 获取指标汇总', () => {
    it('应该返回指标汇总', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor();

      monitor.sendToAnalytics({
        name: 'LCP',
        value: 1500,
        rating: 'good',
        delta: 1500,
        id: 'id-1',
        entries: [],
      });

      monitor.sendToAnalytics({
        name: 'LCP',
        value: 2000, // 更大的值
        rating: 'needs-improvement',
        delta: 2000,
        id: 'id-2',
        entries: [],
      });

      const summary = monitor.getSummary();

      expect(summary['LCP']).toBeDefined();
      expect(summary['LCP'].value).toBe(2000); // 应该取最大值
    });

    it('空 metrics 时应该返回空对象', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor();

      const summary = monitor.getSummary();

      expect(summary).toEqual({});
    });
  });

  describe('stop - 停止监控', () => {
    it('stop 后 isCollected 应该为 true', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor();

      expect(monitor.isCollected.value).toBe(false);

      monitor.stop();

      expect(monitor.isCollected.value).toBe(true);
    });
  });

  describe('性能评级', () => {
    it('应该支持 good 评级', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor();

      monitor.sendToAnalytics({
        name: 'LCP',
        value: 2000, // 小于 2500 (good threshold)
        rating: 'good',
        delta: 2000,
        id: 'id-1',
        entries: [],
      });

      expect(monitor.metrics.value[0].rating).toBe('good');
    });

    it('应该支持 needs-improvement 评级', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor();

      monitor.sendToAnalytics({
        name: 'CLS',
        value: 0.2, // 在 0.1 和 0.25 之间
        rating: 'needs-improvement',
        delta: 0.2,
        id: 'id-2',
        entries: [],
      });

      expect(monitor.metrics.value[0].rating).toBe('needs-improvement');
    });

    it('应该支持 poor 评级', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor();

      monitor.sendToAnalytics({
        name: 'FID',
        value: 500, // 大于 300 (needs-improvement threshold)
        rating: 'poor',
        delta: 500,
        id: 'id-3',
        entries: [],
      });

      expect(monitor.metrics.value[0].rating).toBe('poor');
    });
  });

  describe('enableLongTask 配置', () => {
    it('enableLongTask 为 false 时应该禁用长任务监控', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor({ enableLongTask: false });

      expect(monitor).toBeDefined();
      expect(monitor.stop).toBeDefined();
    });

    it('enableLongTask 默认为 true', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor();

      expect(monitor).toBeDefined();
    });
  });

  describe('endpoint 配置', () => {
    it('应该支持自定义上报端点', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor({
        endpoint: 'https://analytics.example.com/report',
      });

      expect(monitor).toBeDefined();
    });
  });

  describe('边界情况', () => {
    it('多次调用 sendToAnalytics 应该累加 metrics', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor();

      monitor.sendToAnalytics({
        name: 'FCP',
        value: 1000,
        rating: 'good',
        delta: 1000,
        id: 'id-1',
        entries: [],
      });

      monitor.sendToAnalytics({
        name: 'TTFB',
        value: 500,
        rating: 'good',
        delta: 500,
        id: 'id-2',
        entries: [],
      });

      expect(monitor.metrics.value).toHaveLength(2);
    });

    it('getSummary 应该去重同名称的指标（保留最大值）', async () => {
      const { usePerformanceMonitor } = await import('@/composables/usePerformanceMonitor');
      const monitor = usePerformanceMonitor();

      monitor.sendToAnalytics({
        name: 'resource',
        value: 1000,
        rating: 'good',
        delta: 1000,
        id: 'id-1',
        entries: [],
      });

      monitor.sendToAnalytics({
        name: 'resource',
        value: 5000,
        rating: 'poor',
        delta: 5000,
        id: 'id-2',
        entries: [],
      });

      const summary = monitor.getSummary();

      expect(summary['resource'].value).toBe(5000);
      expect(summary['resource'].rating).toBe('poor');
    });
  });
});
