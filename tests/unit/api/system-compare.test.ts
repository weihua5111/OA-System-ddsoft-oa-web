/**
 * 系统对比 API 测试
 * @description 测试 system-compare.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchAddSystem,
  fetchAlertThresholds,
  fetchBatchAddSystems,
  fetchBatchSystemMetrics,
  fetchClearSelected,
  fetchCompareConfig,
  fetchCompareData,
  fetchCompareHistory,
  fetchExportReport,
  fetchRemoveSystem,
  fetchSaveAlertThresholds,
  fetchSaveCompareConfig,
  fetchSelectedSystems,
  fetchSystemList,
  fetchSystemMetrics
} from '@/service/api/system-compare';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

describe('fetchSystemList - 获取可选系统列表', () => {
  it('应正确返回系统列表', async () => {
    const mockData = [
      { id: 'sys-1', name: 'SRJEEPING系统', type: 'srjeeping', url: 'http://localhost:8080', status: 'online' },
      { id: 'sys-2', name: 'FLOWSVC系统', type: 'flowsvc', url: 'http://localhost:8081', status: 'online' }
    ];
    mock.onGet(`${BASE_URL}/system-compare/systems`).reply(200, mockData);
    const result = await fetchSystemList();
    expect(result.data).toHaveLength(2);
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/system-compare/systems`).reply(200, []);
    const result = await fetchSystemList();
    expect(result.data).toHaveLength(0);
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/system-compare/systems`).reply(500);
    await expect(fetchSystemList()).rejects.toThrow();
  });
});

describe('fetchSelectedSystems - 获取已选系统列表', () => {
  it('应正确返回已选系统', async () => {
    const mockData = [{ id: 'sys-1', name: '已选系统' }];
    mock.onGet(`${BASE_URL}/system-compare/selected`).reply(200, mockData);
    const result = await fetchSelectedSystems();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchAddSystem - 添加系统到对比列表', () => {
  it('应正确添加系统', async () => {
    const mockData = [{ id: 'sys-1', name: '系统A' }];
    mock.onPost(`${BASE_URL}/system-compare/selected`).reply(200, mockData);
    const result = await fetchAddSystem('sys-1');
    expect(result.data).toHaveLength(1);
  });

  it('应发送系统ID', async () => {
    mock.onPost(`${BASE_URL}/system-compare/selected`).reply(200, []);
    await fetchAddSystem('sys-123');
    expect(mock.history.post[0].data.systemId).toBe('sys-123');
  });
});

describe('fetchBatchAddSystems - 批量添加系统', () => {
  it('应正确批量添加系统', async () => {
    const mockData = [{ id: 'sys-1' }, { id: 'sys-2' }];
    mock.onPost(`${BASE_URL}/system-compare/selected/batch`).reply(200, mockData);
    const result = await fetchBatchAddSystems(['sys-1', 'sys-2']);
    expect(result.data).toHaveLength(2);
  });

  it('应发送系统ID列表', async () => {
    mock.onPost(`${BASE_URL}/system-compare/selected/batch`).reply(200, []);
    await fetchBatchAddSystems(['a', 'b', 'c']);
    expect(mock.history.post[0].data.systemIds).toContain('a');
  });
});

describe('fetchRemoveSystem - 从对比列表移除系统', () => {
  it('应正确移除系统', async () => {
    mock.onDelete(`${BASE_URL}/system-compare/selected/sys-1`).reply(200);
    await expect(fetchRemoveSystem('sys-1')).resolves.toBeDefined();
  });

  it('应传递系统ID', async () => {
    mock.onDelete(`${BASE_URL}/system-compare/selected/sys-abc`).reply(200);
    await fetchRemoveSystem('sys-abc');
    expect(mock.history.delete[0].url).toContain('sys-abc');
  });
});

describe('fetchClearSelected - 清空对比列表', () => {
  it('应正确清空', async () => {
    mock.onDelete(`${BASE_URL}/system-compare/selected`).reply(200);
    await expect(fetchClearSelected()).resolves.toBeDefined();
  });
});

describe('fetchSystemMetrics - 获取系统性能数据', () => {
  it('应正确返回性能数据', async () => {
    const mockData = {
      systemId: 'sys-1',
      systemName: 'SRJEEPING',
      cpuUsage: 45.5,
      memoryUsage: 62.3,
      diskUsage: 55.0,
      networkIn: 1024,
      networkOut: 2048,
      responseTime: 120,
      connections: 150,
      jvmHeapUsed: 512,
      jvmHeapMax: 1024,
      dbConnections: 30,
      activeThreads: 10,
      updateTime: '2026-04-01 10:00:00'
    };
    mock.onGet(`${BASE_URL}/system-compare/metrics/sys-1`).reply(200, mockData);
    const result = await fetchSystemMetrics('sys-1');
    expect(result.data.cpuUsage).toBe(45.5);
    expect(result.data.memoryUsage).toBe(62.3);
    expect(result.data.responseTime).toBe(120);
  });

  it('应传递系统ID', async () => {
    mock.onGet(`${BASE_URL}/system-compare/metrics/sys-2`).reply(200, {});
    await fetchSystemMetrics('sys-2');
    expect(mock.history.get[0].url).toContain('sys-2');
  });
});

describe('fetchBatchSystemMetrics - 批量获取系统性能数据', () => {
  it('应正确返回批量性能数据', async () => {
    const mockData = [{ systemId: 'sys-1' }, { systemId: 'sys-2' }];
    mock.onPost(`${BASE_URL}/system-compare/metrics/batch`).reply(200, mockData);
    const result = await fetchBatchSystemMetrics(['sys-1', 'sys-2']);
    expect(result.data).toHaveLength(2);
  });

  it('应发送系统ID列表', async () => {
    mock.onPost(`${BASE_URL}/system-compare/metrics/batch`).reply(200, []);
    await fetchBatchSystemMetrics(['a', 'b']);
    expect(mock.history.post[0].data.systemIds).toContain('a');
  });
});

describe('fetchCompareData - 获取对比数据', () => {
  it('应正确返回对比结果', async () => {
    const mockData = {
      systems: [{ systemId: 'sys-1', cpuUsage: 45 }],
      compareData: [{ metricName: 'cpu', label: 'CPU使用率', value: 45, unit: '%' }],
      radarData: [],
      generateTime: '2026-04-01 10:00:00'
    };
    mock.onPost(`${BASE_URL}/system-compare/compare`).reply(200, mockData);
    const result = await fetchCompareData({ systemIds: ['sys-1'], timeRange: '1h' });
    expect(result.data.compareData).toHaveLength(1);
    expect(result.data.generateTime).toBeDefined();
  });

  it('应发送完整的查询参数', async () => {
    mock.onPost(`${BASE_URL}/system-compare/compare`).reply(200, {});
    await fetchCompareData({ systemIds: ['a', 'b'], timeRange: '24h', startTime: '2026-04-01', endTime: '2026-04-02' });
    expect(mock.history.post[0].data.systemIds).toContain('a');
    expect(mock.history.post[0].data.timeRange).toBe('24h');
  });
});

describe('fetchCompareHistory - 获取历史对比数据', () => {
  it('应正确返回历史数据', async () => {
    const mockData = [{ systems: [], compareData: [], radarData: [], generateTime: '2026-04-01' }];
    mock.onPost(`${BASE_URL}/system-compare/compare/history`).reply(200, mockData);
    const result = await fetchCompareHistory({ systemIds: ['sys-1'], timeRange: '7d' });
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchAlertThresholds - 获取告警阈值配置', () => {
  it('应正确返回阈值配置', async () => {
    const mockData = [
      { metricName: 'cpu', label: 'CPU使用率', warning: 70, danger: 90, unit: '%' },
      { metricName: 'memory', label: '内存使用率', warning: 75, danger: 95, unit: '%' }
    ];
    mock.onGet(`${BASE_URL}/system-compare/thresholds`).reply(200, mockData);
    const result = await fetchAlertThresholds();
    expect(result.data).toHaveLength(2);
    expect(result.data[0].warning).toBe(70);
  });
});

describe('fetchSaveAlertThresholds - 保存告警阈值配置', () => {
  it('应正确保存阈值', async () => {
    mock.onPut(`${BASE_URL}/system-compare/thresholds`).reply(200);
    const thresholds = [{ metricName: 'cpu', warning: 80, danger: 95 }];
    await expect(fetchSaveAlertThresholds(thresholds as any)).resolves.toBeDefined();
  });

  it('应发送阈值数据', async () => {
    mock.onPut(`${BASE_URL}/system-compare/thresholds`).reply(200);
    await fetchSaveAlertThresholds([{ metricName: 'memory', warning: 75, danger: 90, label: '', unit: '%' }] as any);
    expect(mock.history.put[0].data).toBeDefined();
  });
});

describe('fetchExportReport - 导出对比报告', () => {
  it('应正确导出PDF报告', async () => {
    const blobData = new Blob(['PDF content'], { type: 'application/pdf' });
    mock.onPost(`${BASE_URL}/system-compare/export`).reply(200, blobData);
    const result = await fetchExportReport({
      systemIds: ['sys-1'],
      timeRange: '24h',
      format: 'pdf',
      includeCharts: true
    });
    expect(result).toBeDefined();
  });

  it('应发送完整导出参数', async () => {
    const blobData = new Blob([''], { type: 'application/vnd.ms-excel' });
    mock.onPost(`${BASE_URL}/system-compare/export`).reply(200, blobData);
    await fetchExportReport({ systemIds: ['a', 'b'], timeRange: '7d', format: 'excel', includeCharts: false });
    expect(mock.history.post[0].data.format).toBe('excel');
    expect(mock.history.post[0].data.includeCharts).toBe(false);
  });
});

describe('fetchCompareConfig - 获取对比配置', () => {
  it('应正确返回对比配置', async () => {
    const mockData = { maxCompareSystems: 5, defaultTimeRange: '1h', availableTimeRanges: ['1h', '6h', '24h'] };
    mock.onGet(`${BASE_URL}/system-compare/config`).reply(200, mockData);
    const result = await fetchCompareConfig();
    expect(result.data.maxCompareSystems).toBe(5);
    expect(result.data.defaultTimeRange).toBe('1h');
    expect(result.data.availableTimeRanges).toHaveLength(3);
  });
});

describe('fetchSaveCompareConfig - 保存对比配置', () => {
  it('应正确保存配置', async () => {
    mock.onPut(`${BASE_URL}/system-compare/config`).reply(200);
    const config = { maxCompareSystems: 10, defaultTimeRange: '24h' as const };
    await expect(fetchSaveCompareConfig(config)).resolves.toBeDefined();
  });

  it('应发送配置数据', async () => {
    mock.onPut(`${BASE_URL}/system-compare/config`).reply(200);
    await fetchSaveCompareConfig({ maxCompareSystems: 8, defaultTimeRange: '6h' });
    expect(mock.history.put[0].data.maxCompareSystems).toBe(8);
    expect(mock.history.put[0].data.defaultTimeRange).toBe('6h');
  });
});
