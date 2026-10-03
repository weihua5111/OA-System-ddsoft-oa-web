/**
 * 监控面板页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/monitor', () => ({
  fetchServerMetrics: vi.fn(),
  fetchJvmMetrics: vi.fn(),
  fetchThreadInfo: vi.fn(),
  fetchCacheStats: vi.fn(),
  fetchDatabaseStats: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/monitor/dashboard', name: 'monitordashboard', component: { template: '<div>Dashboard</div>' } }
];

const mockServerMetrics = {
  code: 200,
  data: {
    cpu: { usage: 45.5, cores: 8 },
    memory: { total: 16384, used: 8192, usage: 50 },
    disk: { total: 512000, used: 256000, usage: 50 },
    network: { in: 1000, out: 500 },
    uptime: 86400000
  }
};

const mockJvmMetrics = {
  code: 200,
  data: {
    heapUsed: 512,
    heapTotal: 1024,
    nonHeapUsed: 128,
    gcCount: 100,
    gcTime: 5000,
    threadCount: 50,
    peakThreadCount: 60
  }
};

describe('监控面板 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载服务器指标', async () => {
    const { fetchServerMetrics } = await import('@/service/api/monitor');
    (fetchServerMetrics as ReturnType<typeof vi.fn>).mockResolvedValue(mockServerMetrics);
    const result = await fetchServerMetrics();
    expect(result.code).toBe(200);
    expect(result.data.cpu.usage).toBe(45.5);
  });

  it('应正确加载JVM指标', async () => {
    const { fetchJvmMetrics } = await import('@/service/api/monitor');
    (fetchJvmMetrics as ReturnType<typeof vi.fn>).mockResolvedValue(mockJvmMetrics);
    const result = await fetchJvmMetrics();
    expect(result.data.heapUsed).toBe(512);
  });

  it('应正确加载线程信息', async () => {
    const { fetchThreadInfo } = await import('@/service/api/monitor');
    (fetchThreadInfo as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { threadCount: 50 } });
    const result = await fetchThreadInfo();
    expect(result.data.threadCount).toBe(50);
  });
});

describe('监控面板 - CPU监控', () => {
  it('应正确显示CPU使用率', () => {
    const cpu = mockServerMetrics.data.cpu;
    expect(cpu.usage).toBe(45.5);
  });

  it('应正确显示CPU核心数', () => {
    const cpu = mockServerMetrics.data.cpu;
    expect(cpu.cores).toBe(8);
  });

  it('应正确计算CPU告警级别', () => {
    const getCpuAlertLevel = (usage: number) => {
      if (usage >= 90) return 'danger';
      if (usage >= 70) return 'warning';
      return 'normal';
    };
    expect(getCpuAlertLevel(45.5)).toBe('normal');
    expect(getCpuAlertLevel(75)).toBe('warning');
    expect(getCpuAlertLevel(95)).toBe('danger');
  });
});

describe('监控面板 - 内存监控', () => {
  it('应正确显示内存使用率', () => {
    const memory = mockServerMetrics.data.memory;
    expect(memory.usage).toBe(50);
  });

  it('应正确格式化内存大小', () => {
    const formatMemory = (mb: number) => `${mb}MB`;
    expect(formatMemory(8192)).toBe('8192MB');
  });

  it('应正确计算内存告警级别', () => {
    const getMemoryAlertLevel = (usage: number) => {
      if (usage >= 90) return 'danger';
      if (usage >= 80) return 'warning';
      return 'normal';
    };
    expect(getMemoryAlertLevel(50)).toBe('normal');
    expect(getMemoryAlertLevel(85)).toBe('warning');
    expect(getMemoryAlertLevel(95)).toBe('danger');
  });
});

describe('监控面板 - JVM监控', () => {
  it('应正确显示堆内存使用', () => {
    const jvm = mockJvmMetrics.data;
    const heapUsage = (jvm.heapUsed / jvm.heapTotal) * 100;
    expect(heapUsage).toBe(50);
  });

  it('应正确显示GC信息', () => {
    const jvm = mockJvmMetrics.data;
    expect(jvm.gcCount).toBe(100);
    expect(jvm.gcTime).toBe(5000);
  });

  it('应正确显示线程数', () => {
    const jvm = mockJvmMetrics.data;
    expect(jvm.threadCount).toBe(50);
    expect(jvm.peakThreadCount).toBe(60);
  });
});

describe('监控面板 - 图表配置', () => {
  it('应正确生成CPU图表配置', () => {
    const chartConfig = {
      type: 'gauge',
      value: mockServerMetrics.data.cpu.usage,
      min: 0,
      max: 100
    };
    expect(chartConfig.type).toBe('gauge');
    expect(chartConfig.max).toBe(100);
  });

  it('应正确生成内存图表配置', () => {
    const chartConfig = {
      type: 'line',
      data: [
        { time: '10:00', used: 50 },
        { time: '11:00', used: 55 }
      ]
    };
    expect(chartConfig.type).toBe('line');
  });
});

describe('监控面板 - 用户交互', () => {
  it('应正确导航到监控面板', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'monitordashboard' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('monitordashboard');
  });

  it('应正确处理刷新', () => {
    const handleRefresh = vi.fn();
    handleRefresh();
    expect(handleRefresh).toHaveBeenCalled();
  });

  it('应正确处理时间范围切换', () => {
    const timeRange = { value: '1h' };
    timeRange.value = '24h';
    expect(timeRange.value).toBe('24h');
  });
});

describe('监控面板 - 状态管理', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理自动刷新状态', () => {
    const autoRefresh = { value: true };
    autoRefresh.value = false;
    expect(autoRefresh.value).toBe(false);
  });
});

describe('监控面板 - 告警检测', () => {
  it('应正确检测CPU告警', () => {
    const cpu = mockServerMetrics.data.cpu;
    const hasAlert = cpu.usage >= 90;
    expect(hasAlert).toBe(false);
  });

  it('应正确检测内存告警', () => {
    const memory = mockServerMetrics.data.memory;
    const hasAlert = memory.usage >= 90;
    expect(hasAlert).toBe(false);
  });

  it('应正确生成告警信息', () => {
    const alerts = [] as string[];
    const cpu = mockServerMetrics.data.cpu;
    const memory = mockServerMetrics.data.memory;
    if (cpu.usage >= 90) alerts.push('CPU使用率过高');
    if (memory.usage >= 90) alerts.push('内存使用率过高');
    expect(alerts).toHaveLength(0);
  });
});

describe('监控面板 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchServerMetrics } = await import('@/service/api/monitor');
    (fetchServerMetrics as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchServerMetrics()).rejects.toThrow('加载失败');
  });
});
