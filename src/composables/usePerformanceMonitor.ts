/**
 * usePerformanceMonitor - RUM 真实用户性能监控
 *
 * 基于前端性能优化规范 v2.0.0 (1.3 节)
 * 监控 LCP、FID/INP、CLS、FCP、TTFB 以及长任务
 *
 * @see D:\20250122\oa\flowengine-reborn\.cursor\rules\08-前端性能优化规范.md
 */
import { onMounted, onUnmounted, ref } from 'vue';

/** 性能指标评级 */
type PerformanceRating = 'good' | 'needs-improvement' | 'poor';

/** 性能指标评级阈值配置 */
interface PerformanceThresholds {
  /** LCP 阈值(ms) */
  lcp: { good: number; needsImprovement: number };
  /** FID/INP 阈值(ms) */
  fid: { good: number; needsImprovement: number };
  /** CLS 阈值 */
  cls: { good: number; needsImprovement: number };
  /** FCP 阈值(ms) */
  fcp: { good: number; needsImprovement: number };
  /** TTFB 阈值(ms) */
  ttfb: { good: number; needsImprovement: number };
  /** 长任务阈值(ms) */
  longTask: { threshold: number };
}

/** 默认评级阈值（基于 Google Core Web Vitals） */
const DEFAULT_THRESHOLDS: PerformanceThresholds = {
  lcp: { good: 2500, needsImprovement: 4000 },
  fid: { good: 100, needsImprovement: 300 },
  cls: { good: 0.1, needsImprovement: 0.25 },
  fcp: { good: 1800, needsImprovement: 3000 },
  ttfb: { good: 800, needsImprovement: 1500 },
  longTask: { threshold: 50 }
};

/** 性能上报载荷 */
export interface ReportPayload {
  /** 指标名称 */
  name: string;
  /** 指标值 */
  value: number;
  /** 评级 */
  rating: PerformanceRating;
  /** 增量值（首次加载后变化量） */
  delta: number;
  /** 指标唯一标识 */
  id: string;
  /** PerformanceEntry 列表 */
  entries: PerformanceEntry[];
  /** 当前页面 URL */
  url?: string;
  /** 用户 ID */
  userId?: string;
  /** 设备类型 */
  deviceType?: string;
  /** 网络类型 */
  networkType?: string;
  /** 上报时间戳 */
  timestamp?: number;
}

/** PerformanceEntry 通用类型 */
interface PerformanceEntryData {
  name: string;
  entryType: string;
  startTime: number;
  duration: number;
  [key: string]: unknown;
}

/**
 * LCP 条目（当前 TS DOM lib 未内置 PerformanceLargestContentfulPaint，
 * 这里仅声明本文件实际读取的字段）
 */
type LargestContentfulPaintEntry = PerformanceEntry & {
  startTime: number;
  renderTime?: number;
  loadTime?: number;
  size?: number;
  element?: Element;
};

/** CLS layout-shift 条目（当前 TS DOM lib 未内置 PerformanceLayoutShift） */
type LayoutShiftEntry = PerformanceEntry & {
  hadRecentInput: boolean;
  value: number;
};

/** usePerformanceMonitor 配置项 */
export interface UsePerformanceMonitorOptions {
  /** 指标评级阈值 */
  thresholds?: Partial<PerformanceThresholds>;
  /** 上报端点（可选，默认为 console.log 模拟） */
  endpoint?: string;
  /** 是否启用长任务监控 */
  enableLongTask?: boolean;
  /** 是否在控制台打印指标 */
  debug?: boolean;
  /** 指标收集完成回调 */
  onReport?: (payload: ReportPayload) => void;
}

/** 设备信息 */
interface DeviceInfo {
  deviceType: 'mobile' | 'tablet' | 'desktop' | 'unknown';
  networkType: string;
}

/** 获取设备类型 */
function getDeviceType(): DeviceInfo['deviceType'] {
  const ua = navigator.userAgent;
  if (/tablet|ipad/i.test(ua)) return 'tablet';
  if (/mobile|android/i.test(ua)) return 'mobile';
  return 'desktop';
}

/** 获取网络类型 */
function getNetworkType(): string {
  const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  return connection?.effectiveType ?? 'unknown';
}

interface NetworkInformation {
  effectiveType?: string;
}

/** 获取性能评级 */
function getRating(
  name: keyof PerformanceThresholds,
  value: number,
  thresholds: PerformanceThresholds
): PerformanceRating {
  const config = thresholds[name];
  // longTask 阈值结构为 { threshold }，其余指标为 { good, needsImprovement }
  if (!config || !('good' in config)) {
    return value > thresholds.longTask.threshold ? 'poor' : 'good';
  }

  const { good, needsImprovement } = config;
  if (value <= good) return 'good';
  if (value <= needsImprovement) return 'needs-improvement';
  return 'poor';
}

/** 生成唯一 ID */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/** 获取 PerformanceEntry 数据 */
function getEntryData(entries: PerformanceEntry[]): PerformanceEntryData[] {
  // 断言时剔除与显式字段同名的键，避免 TS2783（spread 覆盖显式属性）；
  // 运行时对象字面量顺序与原先完全一致（spread 仍在最后）。
  return entries.map(entry => ({
    name: entry.name,
    entryType: entry.entryType,
    startTime: entry.startTime,
    duration: entry.duration,
    ...(entry as unknown as Omit<
      PerformanceEntry & Record<string, unknown>,
      'name' | 'entryType' | 'startTime' | 'duration'
    >)
  }));
}

/**
 * usePerformanceMonitor - RUM 真实用户性能监控 composable
 *
 * @example
 * ```typescript
 * const { metrics, stop } = usePerformanceMonitor({
 *   debug: true,
 *   onReport: (payload) => {
 *     console.log('Performance metric:', payload);
 *   }
 * });
 *
 * onUnmounted(() => stop());
 * ```
 */
export function usePerformanceMonitor(options: UsePerformanceMonitorOptions = {}) {
  const { endpoint, enableLongTask = true, debug = false, onReport } = options;
  // 与原解构默认值等价：未传 thresholds 时使用默认配置；传入时按原样使用（不做深合并，保持运行时语义）。
  const thresholds = (options.thresholds ?? DEFAULT_THRESHOLDS) as PerformanceThresholds;

  /** 已收集的指标 */
  const metrics = ref<ReportPayload[]>([]);

  /** 指标是否已收集完成 */
  const isCollected = ref(false);

  /** PerformanceObserver 实例列表（用于清理） */
  const observers: PerformanceObserver[] = [];

  /** 上报计数 */
  let reportCount = 0;

  /**
   * 上报性能指标
   */
  function sendToAnalytics(payload: ReportPayload): void {
    const enrichedPayload: ReportPayload = {
      ...payload,
      url: payload.url ?? window.location.href,
      deviceType: payload.deviceType ?? getDeviceType(),
      networkType: payload.networkType ?? getNetworkType(),
      timestamp: payload.timestamp ?? Date.now()
    };

    metrics.value.push(enrichedPayload);
    reportCount++;

    onReport?.(enrichedPayload);

    if (endpoint && typeof navigator !== 'undefined') {
      const blob = new Blob([JSON.stringify(enrichedPayload)], { type: 'application/json' });
      navigator.sendBeacon?.(endpoint, blob);
    }
  }

  /**
   * 观察 PerformanceEntry
   */
  function observePerformanceEntry(type: string, callback: (entries: PerformanceEntry[]) => void): void {
    if (typeof PerformanceObserver === 'undefined') {
      console.warn('[RUM] PerformanceObserver not supported');
      return;
    }

    const observer = new PerformanceObserver(list => {
      callback(list.getEntries());
    });

    try {
      observer.observe({ type: type as PerformanceObserverInit['type'], buffered: true });
      observers.push(observer);
    } catch {
      console.warn(`[RUM] Failed to observe ${type}`);
    }
  }

  /**
   * 监控 FCP (First Contentful Paint)
   */
  function monitorFCP(): void {
    observePerformanceEntry('paint', entries => {
      const fcpEntry = entries.find(e => e.name === 'first-contentful-paint');
      if (fcpEntry) {
        const rating = getRating('fcp', fcpEntry.startTime, thresholds);
        sendToAnalytics({
          name: 'FCP',
          value: fcpEntry.startTime,
          rating,
          delta: fcpEntry.startTime,
          id: generateId(),
          entries: [fcpEntry]
        });
      }
    });
  }

  /**
   * 监控 TTFB (Time to First Byte)
   */
  function monitorTTFB(): void {
    observePerformanceEntry('navigation', entries => {
      const navEntry = entries[0] as PerformanceNavigationTiming;
      if (navEntry) {
        const ttfb = navEntry.responseStart - navEntry.requestStart;
        const rating = getRating('ttfb', ttfb, thresholds);
        sendToAnalytics({
          name: 'TTFB',
          value: ttfb,
          rating,
          delta: ttfb,
          id: generateId(),
          entries: [navEntry]
        });
      }
    });
  }

  /**
   * 监控 LCP (Largest Contentful Paint)
   */
  function monitorLCP(): void {
    observePerformanceEntry('largest-contentful-paint', entries => {
      const lastEntry = entries[entries.length - 1] as LargestContentfulPaintEntry;
      if (lastEntry) {
        const rating = getRating('lcp', lastEntry.startTime, thresholds);
        sendToAnalytics({
          name: 'LCP',
          value: lastEntry.startTime,
          rating,
          delta: lastEntry.startTime,
          id: generateId(),
          entries: [lastEntry]
        });
      }
    });
  }

  /**
   * 监控 CLS (Cumulative Layout Shift)
   */
  function monitorCLS(): void {
    let cumulativeLayoutShift = 0;
    let lastEntry: PerformanceEntry | null = null;

    observePerformanceEntry('layout-shift', entries => {
      entries.forEach(entry => {
        const layoutShift = entry as LayoutShiftEntry;
        if (!layoutShift.hadRecentInput) {
          cumulativeLayoutShift += layoutShift.value;
          lastEntry = entry;
        }
      });

      if (lastEntry) {
        const rating = getRating('cls', cumulativeLayoutShift, thresholds);
        sendToAnalytics({
          name: 'CLS',
          value: Math.round(cumulativeLayoutShift * 1000) / 1000,
          rating,
          delta: Math.round(cumulativeLayoutShift * 1000) / 1000,
          id: generateId(),
          entries
        });
      }
    });
  }

  /**
   * 监控 FID (First Input Delay)
   */
  function monitorFID(): void {
    observePerformanceEntry('first-input', entries => {
      const firstInputEntry = entries[0] as PerformanceEventTiming;
      if (firstInputEntry) {
        const fid = firstInputEntry.processingStart - firstInputEntry.startTime;
        const rating = getRating('fid', fid, thresholds);
        sendToAnalytics({
          name: 'FID',
          value: fid,
          rating,
          delta: fid,
          id: generateId(),
          entries: [firstInputEntry]
        });
      }
    });
  }

  /**
   * 监控 INP (Interaction to Next Paint) - 现代浏览器支持
   */
  function monitorINP(): void {
    if (typeof PerformanceEventTiming === 'undefined') return;

    let maxINP = 0;

    observePerformanceEntry('event', entries => {
      entries.forEach(entry => {
        const eventEntry = entry as PerformanceEventTiming;
        if (eventEntry.entryType === 'event') {
          const inp = eventEntry.processingStart + eventEntry.duration - eventEntry.startTime;
          if (inp > maxINP) {
            maxINP = inp;
          }
        }
      });
    });

    // INP 需要在页面空闲时上报最终值
    if ('requestIdleCallback' in window) {
      requestIdleCallback(() => {
        if (maxINP > 0) {
          const rating = getRating('fid', maxINP, thresholds);
          sendToAnalytics({
            name: 'INP',
            value: maxINP,
            rating,
            delta: maxINP,
            id: generateId(),
            entries: []
          });
        }
      });
    }
  }

  /**
   * 监控长任务 (Long Task > 50ms)
   */
  function monitorLongTask(): void {
    if (typeof PerformanceObserver === 'undefined') return;

    const longTaskObserver = new PerformanceObserver(list => {
      list.getEntries().forEach(entry => {
        if (entry.duration > thresholds.longTask.threshold) {
          if (debug) {
            console.warn(`[RUM] Long Task detected: ${entry.duration.toFixed(2)}ms`, entry);
          }
          sendToAnalytics({
            name: 'long-task',
            value: entry.duration,
            rating: entry.duration > thresholds.longTask.threshold * 2 ? 'poor' : 'needs-improvement',
            delta: entry.duration,
            id: generateId(),
            entries: [entry]
          });
        }
      });
    });

    try {
      longTaskObserver.observe({ type: 'longtask', buffered: true });
      observers.push(longTaskObserver);
    } catch {
      console.warn('[RUM] Long Task observer not supported');
    }
  }

  /**
   * 监控资源加载性能
   */
  function monitorResourceTiming(): void {
    observePerformanceEntry('resource', entries => {
      entries.forEach(entry => {
        const resourceEntry = entry as PerformanceResourceTiming;
        const duration = resourceEntry.responseEnd - resourceEntry.startTime;
        const size = resourceEntry.transferSize ?? 0;

        sendToAnalytics({
          name: 'resource',
          value: duration,
          rating: duration > 3000 ? 'poor' : duration > 1500 ? 'needs-improvement' : 'good',
          delta: duration,
          id: generateId(),
          entries: [resourceEntry]
        });

        // 大资源文件单独上报
        if (size > 500 * 1024) {
          sendToAnalytics({
            name: 'large-resource',
            value: size,
            rating: 'needs-improvement',
            delta: size,
            id: generateId(),
            entries: [resourceEntry]
          });
        }
      });
    });
  }

  /**
   * 启动所有监控
   */
  function start(): void {
    monitorFCP();
    monitorTTFB();
    monitorLCP();
    monitorCLS();
    monitorFID();
    monitorINP();

    if (enableLongTask) {
      monitorLongTask();
    }
  }

  /**
   * 停止所有监控并清理资源
   */
  function stop(): void {
    observers.forEach(observer => {
      observer.disconnect();
    });
    observers.length = 0;
    isCollected.value = true;
  }

  /**
   * 获取当前汇总指标
   */
  function getSummary(): Record<string, ReportPayload> {
    const summary: Record<string, ReportPayload> = {};
    metrics.value.forEach(metric => {
      if (!summary[metric.name] || metric.value > summary[metric.name].value) {
        summary[metric.name] = metric;
      }
    });
    return summary;
  }

  /** 初始化自动启动监控 */
  onMounted(() => {
    start();
  });

  /** 组件卸载时清理 */
  onUnmounted(() => {
    stop();
  });

  return {
    /** 已收集的指标列表 */
    metrics,
    /** 指标是否已收集完成 */
    isCollected,
    /** 上报计数 */
    reportCount,
    /** 启动监控 */
    start,
    /** 停止监控并清理资源 */
    stop,
    /** 获取指标汇总 */
    getSummary,
    /** 手动上报指标 */
    sendToAnalytics
  };
}
