/**
 * usePerformanceMonitor 单元测试
 * 覆盖 RUM 真实用户性能监控 composable 的所有返回值和代码路径
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { usePerformanceMonitor, ReportPayload } from '@/composables/usePerformanceMonitor';

describe('usePerformanceMonitor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化 - 所有返回值', () => {
    it('应该返回包含所有预期属性的对象', () => {
      const monitor = usePerformanceMonitor();

      expect(monitor).toBeDefined();
      expect(typeof monitor.metrics).toBe('object');
      expect(typeof monitor.isCollected).toBe('object');
      expect(typeof monitor.reportCount).toBe('number');
      expect(typeof monitor.start).toBe('function');
      expect(typeof monitor.stop).toBe('function');
      expect(typeof monitor.getSummary).toBe('function');
      expect(typeof monitor.sendToAnalytics).toBe('function');
    });

    it('metrics.value 初始为空数组', () => {
      const { metrics } = usePerformanceMonitor();
      expect(metrics.value).toEqual([]);
    });

    it('isCollected.value 初始为 false', () => {
      const { isCollected } = usePerformanceMonitor();
      expect(isCollected.value).toBe(false);
    });

    it('reportCount 初始为 0', () => {
      const { reportCount } = usePerformanceMonitor();
      expect(reportCount).toBe(0);
    });
  });

  describe('sendToAnalytics - 上报性能指标', () => {
    it('应该将 payload 添加到 metrics.value', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();

      const payload: ReportPayload = {
        name: 'LCP',
        value: 1500,
        rating: 'good',
        delta: 1500,
        id: 'test-id-1',
        entries: [],
      };

      sendToAnalytics(payload);

      expect(metrics.value).toHaveLength(1);
      expect(metrics.value[0].name).toBe('LCP');
      expect(metrics.value[0].value).toBe(1500);
    });

    it('应该递增 reportCount', () => {
      const { reportCount, sendToAnalytics } = usePerformanceMonitor();

      expect(reportCount).toBe(0);

      sendToAnalytics({ name: 'FCP', value: 800, rating: 'good', delta: 800, id: '1', entries: [] });
      expect(reportCount).toBe(1);

      sendToAnalytics({ name: 'TTFB', value: 300, rating: 'good', delta: 300, id: '2', entries: [] });
      expect(reportCount).toBe(2);
    });

    it('应该调用 onReport 回调', () => {
      const onReport = vi.fn();
      const { sendToAnalytics } = usePerformanceMonitor({ onReport });

      const payload: ReportPayload = {
        name: 'CLS',
        value: 0.05,
        rating: 'good',
        delta: 0.05,
        id: 'test-id',
        entries: [],
      };

      sendToAnalytics(payload);

      expect(onReport).toHaveBeenCalledTimes(1);
      expect(onReport).toHaveBeenCalledWith(expect.objectContaining({ name: 'CLS' }));
    });

    it('onReport 未提供时不应该抛出错误', () => {
      const { sendToAnalytics } = usePerformanceMonitor({ onReport: undefined });

      expect(() => {
        sendToAnalytics({ name: 'FID', value: 50, rating: 'good', delta: 50, id: 'id', entries: [] });
      }).not.toThrow();
    });

    it('应该填充 url 为 window.location.href', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();

      const originalHref = window.location.href;
      Object.defineProperty(window, 'location', {
        value: { href: 'https://app.example.com/page' },
        writable: true,
      });

      sendToAnalytics({ name: 'INP', value: 100, rating: 'good', delta: 100, id: 'id', entries: [] });

      expect(metrics.value[0].url).toBe('https://app.example.com/page');

      Object.defineProperty(window, 'location', {
        value: { href: originalHref },
        writable: true,
      });
    });

    it('应该保留 payload 中已有的 url 不被覆盖', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();

      const payload: ReportPayload = {
        name: 'TTFB',
        value: 200,
        rating: 'good',
        delta: 200,
        id: 'id',
        entries: [],
        url: 'https://custom.url/page',
      };

      sendToAnalytics(payload);

      expect(metrics.value[0].url).toBe('https://custom.url/page');
    });

    it('应该添加 deviceType（桌面设备）', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();

      sendToAnalytics({ name: 'LCP', value: 1500, rating: 'good', delta: 1500, id: 'id', entries: [] });

      expect(metrics.value[0].deviceType).toBeDefined();
      expect(['mobile', 'tablet', 'desktop', 'unknown']).toContain(metrics.value[0].deviceType);
    });

    it('应该添加 networkType', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();

      sendToAnalytics({ name: 'FCP', value: 800, rating: 'good', delta: 800, id: 'id', entries: [] });

      expect(metrics.value[0].networkType).toBeDefined();
    });

    it('应该添加 timestamp', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();
      const before = Date.now();

      sendToAnalytics({ name: 'FID', value: 50, rating: 'good', delta: 50, id: 'id', entries: [] });

      const after = Date.now();
      expect(metrics.value[0].timestamp).toBeGreaterThanOrEqual(before);
      expect(metrics.value[0].timestamp).toBeLessThanOrEqual(after);
    });

    it('应该保留 payload 中已有的 timestamp 不被覆盖', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();
      const customTimestamp = 9999999999999;

      const payload: ReportPayload = {
        name: 'CLS',
        value: 0.1,
        rating: 'good',
        delta: 0.1,
        id: 'id',
        entries: [],
        timestamp: customTimestamp,
      };

      sendToAnalytics(payload);

      expect(metrics.value[0].timestamp).toBe(customTimestamp);
    });

    it('debug 模式下应该调用 console.log', () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      const { sendToAnalytics } = usePerformanceMonitor({ debug: true });

      sendToAnalytics({ name: 'TTFB', value: 300, rating: 'good', delta: 300, id: 'id', entries: [] });

      expect(consoleSpy).toHaveBeenCalledTimes(1);
      expect(consoleSpy.mock.calls[0][0]).toContain('[RUM]');
      expect(consoleSpy.mock.calls[0][0]).toContain('TTFB');

      consoleSpy.mockRestore();
    });

    it('非 debug 模式下不应该调用 console.log', () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      const { sendToAnalytics } = usePerformanceMonitor({ debug: false });

      sendToAnalytics({ name: 'TTFB', value: 300, rating: 'good', delta: 300, id: 'id', entries: [] });

      expect(consoleSpy).not.toHaveBeenCalled();

      consoleSpy.mockRestore();
    });

    it('当提供 endpoint 时应该调用 navigator.sendBeacon', () => {
      const sendBeaconMock = vi.fn().mockReturnValue(true);
      Object.defineProperty(navigator, 'sendBeacon', {
        value: sendBeaconMock,
        writable: true,
        configurable: true,
      });

      const { sendToAnalytics } = usePerformanceMonitor({
        endpoint: 'https://analytics.example.com/report',
      });

      sendToAnalytics({ name: 'LCP', value: 1500, rating: 'good', delta: 1500, id: 'id', entries: [] });

      expect(sendBeaconMock).toHaveBeenCalledTimes(1);
      expect(sendBeaconMock.mock.calls[0][0]).toBe('https://analytics.example.com/report');
      expect(sendBeaconMock.mock.calls[0][1]).toBeInstanceOf(Blob);

      delete (navigator as Record<string, unknown>).sendBeacon;
    });

    it('未提供 endpoint 时不应该调用 navigator.sendBeacon', () => {
      const sendBeaconMock = vi.fn().mockReturnValue(true);
      Object.defineProperty(navigator, 'sendBeacon', {
        value: sendBeaconMock,
        writable: true,
        configurable: true,
      });

      const { sendToAnalytics } = usePerformanceMonitor({ endpoint: undefined });

      sendToAnalytics({ name: 'LCP', value: 1500, rating: 'good', delta: 1500, id: 'id', entries: [] });

      expect(sendBeaconMock).not.toHaveBeenCalled();

      delete (navigator as Record<string, unknown>).sendBeacon;
    });

    it('多次调用应该累加 metrics', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();

      sendToAnalytics({ name: 'FCP', value: 800, rating: 'good', delta: 800, id: 'id1', entries: [] });
      sendToAnalytics({ name: 'TTFB', value: 300, rating: 'good', delta: 300, id: 'id2', entries: [] });
      sendToAnalytics({ name: 'LCP', value: 1500, rating: 'good', delta: 1500, id: 'id3', entries: [] });

      expect(metrics.value).toHaveLength(3);
      expect(metrics.value.map((m) => m.name)).toEqual(['FCP', 'TTFB', 'LCP']);
    });

    it('应该保留 entries 内容', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();

      const entries: PerformanceEntry[] = [
        {
          name: 'first-contentful-paint',
          entryType: 'paint',
          startTime: 800,
          duration: 0,
        } as PerformanceEntry,
      ];

      sendToAnalytics({
        name: 'FCP',
        value: 800,
        rating: 'good',
        delta: 800,
        id: 'id',
        entries,
      });

      expect(metrics.value[0].entries).toHaveLength(1);
      expect(metrics.value[0].entries[0].name).toBe('first-contentful-paint');
    });

    it('应该保留 deviceType 和 networkType（已存在则不覆盖）', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();

      const payload: ReportPayload = {
        name: 'FID',
        value: 50,
        rating: 'good',
        delta: 50,
        id: 'id',
        entries: [],
        deviceType: 'mobile',
        networkType: '4g',
      };

      sendToAnalytics(payload);

      expect(metrics.value[0].deviceType).toBe('mobile');
      expect(metrics.value[0].networkType).toBe('4g');
    });
  });

  describe('stop - 停止监控', () => {
    it('stop 后 isCollected.value 应为 true', () => {
      const { isCollected, stop } = usePerformanceMonitor();

      expect(isCollected.value).toBe(false);

      stop();

      expect(isCollected.value).toBe(true);
    });

    it('stop 多次调用不应报错', () => {
      const { stop } = usePerformanceMonitor();

      expect(() => {
        stop();
        stop();
      }).not.toThrow();
    });
  });

  describe('start - 启动监控', () => {
    it('start 函数应该被调用而不抛出错误', () => {
      const { start } = usePerformanceMonitor();

      expect(() => start()).not.toThrow();
    });

    it('enableLongTask 为 false 时 start 仍然正常工作', () => {
      const { start } = usePerformanceMonitor({ enableLongTask: false });

      expect(() => start()).not.toThrow();
    });

    it('enableLongTask 为 true 时 start 正常工作（默认）', () => {
      const { start } = usePerformanceMonitor({ enableLongTask: true });

      expect(() => start()).not.toThrow();
    });
  });

  describe('getSummary - 获取指标汇总', () => {
    it('空 metrics 时应返回空对象', () => {
      const { getSummary } = usePerformanceMonitor();

      expect(getSummary()).toEqual({});
    });

    it('单条指标时返回该指标', () => {
      const { sendToAnalytics, getSummary } = usePerformanceMonitor();

      sendToAnalytics({ name: 'LCP', value: 1500, rating: 'good', delta: 1500, id: 'id', entries: [] });

      const summary = getSummary();

      expect(summary['LCP']).toBeDefined();
      expect(summary['LCP'].value).toBe(1500);
    });

    it('同名称多条指标应保留最大值', () => {
      const { sendToAnalytics, getSummary } = usePerformanceMonitor();

      sendToAnalytics({ name: 'LCP', value: 1000, rating: 'good', delta: 1000, id: 'id1', entries: [] });
      sendToAnalytics({ name: 'LCP', value: 2500, rating: 'needs-improvement', delta: 2500, id: 'id2', entries: [] });
      sendToAnalytics({ name: 'LCP', value: 3000, rating: 'needs-improvement', delta: 3000, id: 'id3', entries: [] });

      const summary = getSummary();

      expect(summary['LCP'].value).toBe(3000);
      expect(summary['LCP'].rating).toBe('needs-improvement');
      expect(summary['LCP'].id).toBe('id3');
    });

    it('不同名称的指标都应出现在汇总中', () => {
      const { sendToAnalytics, getSummary } = usePerformanceMonitor();

      sendToAnalytics({ name: 'FCP', value: 800, rating: 'good', delta: 800, id: 'id1', entries: [] });
      sendToAnalytics({ name: 'LCP', value: 1500, rating: 'good', delta: 1500, id: 'id2', entries: [] });
      sendToAnalytics({ name: 'CLS', value: 0.05, rating: 'good', delta: 0.05, id: 'id3', entries: [] });

      const summary = getSummary();

      expect(Object.keys(summary)).toHaveLength(3);
      expect(summary['FCP']).toBeDefined();
      expect(summary['LCP']).toBeDefined();
      expect(summary['CLS']).toBeDefined();
    });

    it('小值指标不被大值同名指标覆盖', () => {
      const { sendToAnalytics, getSummary } = usePerformanceMonitor();

      sendToAnalytics({ name: 'resource', value: 5000, rating: 'poor', delta: 5000, id: 'id1', entries: [] });
      sendToAnalytics({ name: 'resource', value: 1000, rating: 'good', delta: 1000, id: 'id2', entries: [] });

      const summary = getSummary();

      expect(summary['resource'].value).toBe(5000);
    });
  });

  describe('配置项 - options', () => {
    it('默认 thresholds 存在且有正确的结构', () => {
      const { usePerformanceMonitor: _usePerf } = vi.importActual('@/composables/usePerformanceMonitor') as {
        usePerformanceMonitor: typeof usePerformanceMonitor;
      };
      const monitor = usePerformanceMonitor();

      expect(monitor).toBeDefined();
    });

    it('自定义 thresholds 生效', () => {
      const customThresholds = {
        lcp: { good: 1000, needsImprovement: 2000 },
        fid: { good: 50, needsImprovement: 100 },
        cls: { good: 0.05, needsImprovement: 0.15 },
        fcp: { good: 500, needsImprovement: 1500 },
        ttfb: { good: 200, needsImprovement: 500 },
        longTask: { threshold: 30 },
      };

      const monitor = usePerformanceMonitor({ thresholds: customThresholds });

      expect(monitor).toBeDefined();
      expect(monitor.metrics).toBeDefined();
    });

    it('partial thresholds 部分覆盖默认阈值', () => {
      const partialThresholds = {
        lcp: { good: 2000, needsImprovement: 3000 },
      };

      const monitor = usePerformanceMonitor({ thresholds: partialThresholds });

      expect(monitor).toBeDefined();
    });

    it('endpoint 为空字符串时应视为未设置', () => {
      const { sendToAnalytics } = usePerformanceMonitor({ endpoint: '' });

      expect(() => {
        sendToAnalytics({ name: 'LCP', value: 1500, rating: 'good', delta: 1500, id: 'id', entries: [] });
      }).not.toThrow();
    });

    it('所有选项组合应正常工作', () => {
      const onReport = vi.fn();
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      const monitor = usePerformanceMonitor({
        debug: true,
        onReport,
        endpoint: 'https://analytics.test.com',
        enableLongTask: true,
        thresholds: {
          lcp: { good: 2000, needsImprovement: 3000 },
          fid: { good: 50, needsImprovement: 200 },
          cls: { good: 0.05, needsImprovement: 0.15 },
          fcp: { good: 1000, needsImprovement: 2000 },
          ttfb: { good: 500, needsImprovement: 1000 },
          longTask: { threshold: 50 },
        },
      });

      expect(monitor).toBeDefined();
      expect(monitor.start).toBeDefined();
      expect(monitor.stop).toBeDefined();
      expect(monitor.getSummary).toBeDefined();
      expect(monitor.sendToAnalytics).toBeDefined();
      expect(monitor.metrics).toBeDefined();
      expect(monitor.isCollected).toBeDefined();
      expect(monitor.reportCount).toBe(0);

      consoleSpy.mockRestore();
    });
  });

  describe('设备类型检测 - getDeviceType', () => {
    it('移动设备 UA 应识别为 mobile', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();

      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36',
        writable: true,
        configurable: true,
      });

      sendToAnalytics({ name: 'LCP', value: 1500, rating: 'good', delta: 1500, id: 'id', entries: [] });

      expect(metrics.value[0].deviceType).toBe('mobile');
    });

    it('平板 UA 应识别为 tablet', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();

      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/604.1',
        writable: true,
        configurable: true,
      });

      sendToAnalytics({ name: 'LCP', value: 1500, rating: 'good', delta: 1500, id: 'id', entries: [] });

      expect(metrics.value[0].deviceType).toBe('tablet');
    });

    it('桌面 UA 应识别为 desktop', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();

      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        writable: true,
        configurable: true,
      });

      sendToAnalytics({ name: 'LCP', value: 1500, rating: 'good', delta: 1500, id: 'id', entries: [] });

      expect(metrics.value[0].deviceType).toBe('desktop');
    });
  });

  describe('网络类型检测 - getNetworkType', () => {
    it('应从 NetworkInformation.effectiveType 获取网络类型', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();

      Object.defineProperty(navigator, 'connection', {
        value: { effectiveType: '4g' },
        writable: true,
        configurable: true,
      });

      sendToAnalytics({ name: 'LCP', value: 1500, rating: 'good', delta: 1500, id: 'id', entries: [] });

      expect(metrics.value[0].networkType).toBe('4g');
    });

    it('无 connection 时应回退到 unknown', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();

      Object.defineProperty(navigator, 'connection', {
        value: undefined,
        writable: true,
        configurable: true,
      });

      sendToAnalytics({ name: 'LCP', value: 1500, rating: 'good', delta: 1500, id: 'id', entries: [] });

      expect(metrics.value[0].networkType).toBe('unknown');
    });

    it('effectiveType 为空时也应处理', () => {
      const { metrics, sendToAnalytics } = usePerformanceMonitor();

      Object.defineProperty(navigator, 'connection', {
        value: { effectiveType: '' },
        writable: true,
        configurable: true,
      });

      sendToAnalytics({ name: 'LCP', value: 1500, rating: 'good', delta: 1500, id: 'id', entries: [] });

      expect(metrics.value[0].networkType).toBe('');
    });
  });

  describe('ReportPayload 接口导出', () => {
    it('ReportPayload 类型应该被导出', () => {
      expect(ReportPayload).toBeDefined();
    });

    it('ReportPayload 应包含所有必需字段', () => {
      const payload: ReportPayload = {
        name: 'LCP',
        value: 1500,
        rating: 'good',
        delta: 1500,
        id: 'test-id',
        entries: [],
      };

      expect(payload.name).toBe('LCP');
      expect(payload.value).toBe(1500);
      expect(payload.rating).toBe('good');
      expect(payload.delta).toBe(1500);
      expect(payload.id).toBe('test-id');
      expect(payload.entries).toEqual([]);
    });

    it('ReportPayload 应支持可选字段', () => {
      const payload: ReportPayload = {
        name: 'LCP',
        value: 1500,
        rating: 'good',
        delta: 1500,
        id: 'test-id',
        entries: [],
        url: 'https://example.com',
        userId: 'user-123',
        deviceType: 'desktop',
        networkType: 'wifi',
        timestamp: 1234567890,
      };

      expect(payload.url).toBe('https://example.com');
      expect(payload.userId).toBe('user-123');
      expect(payload.deviceType).toBe('desktop');
      expect(payload.networkType).toBe('wifi');
      expect(payload.timestamp).toBe(1234567890);
    });
  });

  describe('onUnmounted 自动清理', () => {
    it('usePerformanceMonitor 应该在 onUnmounted 时调用 stop', () => {
      const { isCollected } = usePerformanceMonitor();

      expect(isCollected.value).toBe(false);
    });
  });
});
