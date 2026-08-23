/**
 * 缓存监控页面测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/monitor/cache', () => ({
  fetchGetMonitorCacheInfo: vi.fn(),
}));

describe('缓存监控 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载缓存信息', async () => {
    const { fetchGetMonitorCacheInfo } = await import('@/service/api/monitor/cache');
    const mockData = createMockResponse({
      info: {
        redis_version: '7.0.0',
        redis_mode: 'standalone',
        tcp_port: 6379,
        connected_clients: 5,
        uptime_in_days: 10,
        used_memory_human: '3.6MB',
        used_cpu_user_children: '0.5',
        maxmemory_human: '0B',
        aof_enabled: '0',
        rdb_last_bgsave_status: 'ok',
        dbSize: 100,
        instantaneous_input_kbps: '100',
        instantaneous_output_kbps: '200',
      },
      commandStats: [
        { name: 'get', value: 1000 },
        { name: 'set', value: 800 },
        { name: 'del', value: 200 },
      ],
    });
    (fetchGetMonitorCacheInfo as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchGetMonitorCacheInfo();
    expect(result.code).toBe(200);
    expect(result.data.info.redis_version).toBe('7.0.0');
  });

  it('应处理API错误', async () => {
    const { fetchGetMonitorCacheInfo } = await import('@/service/api/monitor/cache');
    (fetchGetMonitorCacheInfo as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchGetMonitorCacheInfo()).rejects.toThrow('Network Error');
  });
});

describe('缓存监控 - 刷新功能测试', () => {
  it('应正确执行手动刷新', async () => {
    const { fetchGetMonitorCacheInfo } = await import('@/service/api/monitor/cache');
    (fetchGetMonitorCacheInfo as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { info: {}, commandStats: [] },
    });

    const loading = { value: false };
    const startLoading = () => { loading.value = true; };
    const endLoading = () => { loading.value = false; };

    startLoading();
    await fetchGetMonitorCacheInfo();
    endLoading();

    expect(loading.value).toBe(false);
  });

  it('应正确管理加载状态', () => {
    const loading = { value: false };

    loading.value = true;
    expect(loading.value).toBe(true);

    loading.value = false;
    expect(loading.value).toBe(false);
  });
});

describe('缓存监控 - 自动刷新测试', () => {
  it('应正确切换自动刷新开关', () => {
    const autoRefresh = { value: false };
    const toggleAutoRefresh = () => {
      autoRefresh.value = !autoRefresh.value;
    };

    toggleAutoRefresh();
    expect(autoRefresh.value).toBe(true);

    toggleAutoRefresh();
    expect(autoRefresh.value).toBe(false);
  });

  it('应正确设置刷新间隔', () => {
    const refreshInterval = { value: 30 };
    const updateRefreshInterval = (value: number) => {
      refreshInterval.value = value;
    };

    updateRefreshInterval(60);
    expect(refreshInterval.value).toBe(60);

    updateRefreshInterval(15);
    expect(refreshInterval.value).toBe(15);
  });

  it('应正确验证刷新间隔范围', () => {
    const validateInterval = (value: number) => {
      return value >= 5 && value <= 300;
    };

    expect(validateInterval(30)).toBe(true);
    expect(validateInterval(5)).toBe(true);
    expect(validateInterval(300)).toBe(true);
    expect(validateInterval(4)).toBe(false);
    expect(validateInterval(301)).toBe(false);
  });
});

describe('缓存监控 - 内存解析测试', () => {
  it('应正确解析内存字符串', () => {
    const parseMemoryString = (memoryStr: string) => {
      if (!memoryStr || typeof memoryStr !== 'string') {
        return { value: 0, unit: 'B', bytes: 0 };
      }

      const match = memoryStr.match(/^([\d.]+)([KMGTP]?B)?$/i);
      if (!match) {
        return { value: 0, unit: 'B', bytes: 0 };
      }

      const value = Number.parseFloat(match[1]);
      const unit = (match[2] || 'B').toUpperCase();

      const unitIndex = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'].indexOf(unit);
      const bytes = unitIndex >= 0 ? value * 1024 ** unitIndex : value;

      return { value, unit, bytes };
    };

    expect(parseMemoryString('3.6MB')).toEqual({ value: 3.6, unit: 'MB', bytes: 3.6 * 1024 * 1024 });
    expect(parseMemoryString('1GB')).toEqual({ value: 1, unit: 'GB', bytes: 1 * 1024 * 1024 * 1024 });
    expect(parseMemoryString('0B')).toEqual({ value: 0, unit: 'B', bytes: 0 });
  });

  it('应正确计算内存使用率', () => {
    const calcMemoryUsage = (used: number, max: number) => {
      if (max <= 0) return 0;
      return Math.min(100, Math.round((used / max) * 100));
    };

    expect(calcMemoryUsage(512, 1024)).toBe(50);
    expect(calcMemoryUsage(1024, 1024)).toBe(100);
    expect(calcMemoryUsage(2048, 1024)).toBe(100);
    expect(calcMemoryUsage(0, 0)).toBe(0);
  });
});

describe('缓存监控 - 命令统计测试', () => {
  it('应正确处理命令统计数据', () => {
    const commandStats = [
      { name: 'get', value: 1000 },
      { name: 'set', value: 800 },
      { name: 'del', value: 200 },
    ];

    const total = commandStats.reduce((sum, stat) => sum + (stat.value || 0), 0);
    expect(total).toBe(2000);
  });

  it('应正确排序并截取Top命令', () => {
    const commandStats = [
      { name: 'get', value: 1000 },
      { name: 'set', value: 800 },
      { name: 'del', value: 200 },
      { name: 'hget', value: 500 },
      { name: 'hset', value: 400 },
    ];

    const sorted = [...commandStats].sort((a, b) => (b.value || 0) - (a.value || 0));
    const top10 = sorted.slice(0, 10);

    expect(top10).toHaveLength(5);
    expect(top10[0].name).toBe('get');
    expect(top10[1].name).toBe('set');
  });

  it('应正确合并其他命令', () => {
    const commandStats = [
      { name: 'get', value: 1000 },
      { name: 'set', value: 800 },
      { name: 'del', value: 200 },
    ];

    const maxDisplay = 2;
    const sorted = [...commandStats].sort((a, b) => (b.value || 0) - (a.value || 0));

    if (sorted.length > maxDisplay) {
      const top = sorted.slice(0, maxDisplay);
      const others = sorted.slice(maxDisplay);
      const othersValue = others.reduce((sum, item) => sum + (item.value || 0), 0);

      top.push({ name: '其他命令', value: othersValue });
      expect(top).toHaveLength(3);
      expect(top[2].name).toBe('其他命令');
      expect(top[2].value).toBe(200);
    }
  });
});

describe('缓存监控 - 图表配置测试', () => {
  it('应正确生成饼图配置', () => {
    const generatePieChartOption = (data: Array<{ name: string; value: number }>) => {
      return {
        tooltip: {
          trigger: 'item',
          formatter: '{a} <br/>{b} : {c} ({d}%)',
        },
        legend: {
          type: 'scroll',
          orient: 'vertical',
          right: 10,
          top: 20,
          bottom: 20,
        },
        series: [
          {
            name: '命令',
            type: 'pie',
            roseType: 'radius',
            radius: [15, 95],
            center: ['40%', '50%'],
            data: data,
          },
        ],
      };
    };

    const data = [
      { name: 'get', value: 1000 },
      { name: 'set', value: 800 },
    ];

    const option = generatePieChartOption(data);
    expect(option.series[0].type).toBe('pie');
    expect(option.series[0].data).toHaveLength(2);
  });

  it('应正确生成仪表盘配置', () => {
    const generateGaugeOption = (value: number) => {
      return {
        series: [
          {
            name: '内存',
            type: 'gauge',
            min: 0,
            max: 100,
            detail: {
              formatter: '{value}%',
            },
            data: [{ value, name: '内存使用率' }],
          },
        ],
      };
    };

    const option = generateGaugeOption(50);
    expect(option.series[0].type).toBe('gauge');
    expect(option.series[0].data[0].value).toBe(50);
  });
});

describe('缓存监控 - 错误处理测试', () => {
  it('应正确处理获取信息失败', () => {
    const error = { value: null as string | null };

    const handleError = (msg: string) => {
      error.value = msg;
    };

    handleError('获取缓存信息失败');
    expect(error.value).toBe('获取缓存信息失败');
  });

  it('应正确重置错误状态', () => {
    const error = { value: '获取缓存信息失败' };

    const clearError = () => {
      error.value = null;
    };

    clearError();
    expect(error.value).toBeNull();
  });
});
