/**
 * 监控模块 API 测试
 * @description 测试 monitor/index.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchMonitorDashboard,
  fetchSystemStatus,
  fetchJvmMemory,
  fetchConnectionPool,
  fetchApiResponseTimes,
  fetchHealthStatus,
  fetchScheduledTasks,
  fetchRedisInfo,
  fetchCleanupThreads,
  fetchCleanupConnectionPool
} from '@/service/api/monitor';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchMonitorDashboard - 获取监控仪表盘数据', () => {
  it('应返回仪表盘数据', async () => {
    const mockData = {
      systemStatus: { threadCount: 100 },
      jvmMemory: { heapUsed: 512 },
      connectionPool: { activeCount: 10 }
    };
    mock.onGet(`${BASE_URL}/monitor/dashboard`).reply(200, mockData);

    const result = await fetchMonitorDashboard();
    expect(result.data.systemStatus).toBeDefined();
    expect(result.data.jvmMemory).toBeDefined();
  });

  it('应支持项目参数', async () => {
    mock.onGet(`${BASE_URL}/monitor/dashboard`).reply(200, {});

    await fetchMonitorDashboard('flowengine');
    expect(mock.history.get[0].url).toContain('/monitor/dashboard');
  });

  it('应处理 API 错误', async () => {
    mock.onGet(`${BASE_URL}/monitor/dashboard`).reply(500, 'Server error');

    await expect(fetchMonitorDashboard()).rejects.toThrow();
  });
});

describe('fetchSystemStatus - 获取系统状态', () => {
  it('应返回系统状态', async () => {
    const mockData = {
      threadCount: 100,
      maxThreadCount: 200,
      memoryUsed: 1024,
      memoryMax: 2048,
      cpuCount: 8
    };
    mock.onGet(`${BASE_URL}/monitor/status`).reply(200, mockData);

    const result = await fetchSystemStatus();
    expect(result.data.threadCount).toBe(100);
  });

  it('应支持项目参数', async () => {
    mock.onGet(`${BASE_URL}/monitor/status`).reply(200, {});

    await fetchSystemStatus('flowengine');
    expect(mock.history.get[0].url).toContain('/monitor/status');
  });
});

describe('fetchJvmMemory - 获取JVM内存数据', () => {
  it('应返回JVM内存数据', async () => {
    const mockData = {
      heapUsed: 512,
      heapMax: 1024,
      heapUsagePercent: 50,
      nonHeapUsed: 128,
      metaspaceUsed: 64
    };
    mock.onGet(`${BASE_URL}/monitor/jvm/memory`).reply(200, mockData);

    const result = await fetchJvmMemory();
    expect(result.data.heapUsagePercent).toBe(50);
  });

  it('应支持项目参数', async () => {
    mock.onGet(`${BASE_URL}/monitor/jvm/memory`).reply(200, {});

    await fetchJvmMemory('flowengine');
    expect(mock.history.get[0].url).toContain('/monitor/jvm/memory');
  });
});

describe('fetchConnectionPool - 获取数据库连接池数据', () => {
  it('应返回连接池数据', async () => {
    const mockData = {
      type: 'HikariCP',
      activeCount: 10,
      idleCount: 5,
      maxActive: 20,
      minIdle: 2
    };
    mock.onGet(`${BASE_URL}/monitor/connection/pool`).reply(200, mockData);

    const result = await fetchConnectionPool();
    expect(result.data.activeCount).toBe(10);
  });

  it('应支持项目参数', async () => {
    mock.onGet(`${BASE_URL}/monitor/connection/pool`).reply(200, {});

    await fetchConnectionPool('flowengine');
    expect(mock.history.get[0].url).toContain('/monitor/connection/pool');
  });
});

describe('fetchApiResponseTimes - 获取接口响应时间数据', () => {
  it('应返回接口响应时间列表', async () => {
    const mockData = [
      { name: '/api/users', avgTime: 50, maxTime: 200, count: 1000 },
      { name: '/api/orders', avgTime: 80, maxTime: 300, count: 500 }
    ];
    mock.onGet(`${BASE_URL}/monitor/api/response-times`).reply(200, mockData);

    const result = await fetchApiResponseTimes();
    expect(result.data).toHaveLength(2);
    expect(result.data[0].avgTime).toBe(50);
  });

  it('应支持项目参数', async () => {
    mock.onGet(`${BASE_URL}/monitor/api/response-times`).reply(200, []);

    await fetchApiResponseTimes('flowengine');
    expect(mock.history.get[0].url).toContain('/monitor/api/response-times');
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/monitor/api/response-times`).reply(200, []);

    const result = await fetchApiResponseTimes();
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchHealthStatus - 获取系统健康状态', () => {
  it('应返回健康状态', async () => {
    const mockData = {
      status: 'UP',
      score: 95,
      checks: [
        { name: 'database', status: 'UP' },
        { name: 'redis', status: 'UP' }
      ]
    };
    mock.onGet(`${BASE_URL}/monitor/health`).reply(200, mockData);

    const result = await fetchHealthStatus();
    expect(result.data.status).toBe('UP');
    expect(result.data.score).toBe(95);
  });

  it('应支持项目参数', async () => {
    mock.onGet(`${BASE_URL}/monitor/health`).reply(200, {});

    await fetchHealthStatus('flowengine');
    expect(mock.history.get[0].url).toContain('/monitor/health');
  });

  it('应处理降级状态', async () => {
    const mockData = { status: 'DEGRADED', score: 60 };
    mock.onGet(`${BASE_URL}/monitor/health`).reply(200, mockData);

    const result = await fetchHealthStatus();
    expect(result.data.status).toBe('DEGRADED');
  });

  it('应处理故障状态', async () => {
    const mockData = { status: 'DOWN', score: 0 };
    mock.onGet(`${BASE_URL}/monitor/health`).reply(200, mockData);

    const result = await fetchHealthStatus();
    expect(result.data.status).toBe('DOWN');
  });
});

describe('fetchScheduledTasks - 获取定时任务列表', () => {
  it('应返回定时任务列表', async () => {
    const mockData = [
      { name: 'Task1', group: 'default', status: 'RUNNING', nextRunTime: '2024-01-01 12:00:00' },
      { name: 'Task2', group: 'default', status: 'PAUSED', nextRunTime: '2024-01-01 13:00:00' }
    ];
    mock.onGet(`${BASE_URL}/monitor/scheduled/tasks`).reply(200, mockData);

    const result = await fetchScheduledTasks();
    expect(result.data).toHaveLength(2);
  });

  it('应支持项目参数', async () => {
    mock.onGet(`${BASE_URL}/monitor/scheduled/tasks`).reply(200, []);

    await fetchScheduledTasks('flowengine');
    expect(mock.history.get[0].url).toContain('/monitor/scheduled/tasks');
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/monitor/scheduled/tasks`).reply(200, []);

    const result = await fetchScheduledTasks();
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchRedisInfo - 获取Redis缓存信息', () => {
  it('应返回Redis信息', async () => {
    const mockData = {
      version: '7.0.0',
      usedMemory: '10MB',
      connectedClients: 5,
      uptime: 86400
    };
    mock.onGet(`${BASE_URL}/monitor/cache/info`).reply(200, mockData);

    const result = await fetchRedisInfo();
    expect(result.data).toBeDefined();
  });

  it('应处理 API 错误', async () => {
    mock.onGet(`${BASE_URL}/monitor/cache/info`).reply(500, 'Server error');

    await expect(fetchRedisInfo()).rejects.toThrow();
  });
});

describe('fetchCleanupThreads - 清理线程', () => {
  it('应成功清理线程', async () => {
    const mockData = { cleanedCount: 10, cleanedMemory: 100 };
    mock.onPost(`${BASE_URL}/monitor/cleanup`).reply(200, mockData);

    const result = await fetchCleanupThreads();
    expect(result.data.cleanedCount).toBe(10);
  });

  it('应支持项目参数', async () => {
    mock.onPost(`${BASE_URL}/monitor/cleanup`).reply(200, {});

    await fetchCleanupThreads('flowengine');
    expect(mock.history.post[0].url).toContain('/monitor/cleanup');
  });

  it('应处理清理失败', async () => {
    mock.onPost(`${BASE_URL}/monitor/cleanup`).reply(500, 'Cleanup failed');

    await expect(fetchCleanupThreads()).rejects.toThrow();
  });
});

describe('fetchCleanupConnectionPool - 清理数据库连接池', () => {
  it('应成功清理连接池', async () => {
    const mockData = { cleanedConnections: 5 };
    mock.onPost(`${BASE_URL}/monitor/cleanup/connections`).reply(200, mockData);

    const result = await fetchCleanupConnectionPool();
    expect(result.data.cleanedConnections).toBe(5);
  });

  it('应支持项目参数', async () => {
    mock.onPost(`${BASE_URL}/monitor/cleanup/connections`).reply(200, {});

    await fetchCleanupConnectionPool('flowengine');
    expect(mock.history.post[0].url).toContain('/monitor/cleanup/connections');
  });

  it('应处理清理失败', async () => {
    mock.onPost(`${BASE_URL}/monitor/cleanup/connections`).reply(500, 'Cleanup failed');

    await expect(fetchCleanupConnectionPool()).rejects.toThrow();
  });
});
