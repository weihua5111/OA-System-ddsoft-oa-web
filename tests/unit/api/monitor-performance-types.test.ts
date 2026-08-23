/**
 * 性能监控类型 API 测试
 * @description 测试 monitor/performance-types.ts 中的类型定义
 */
import { describe, it, expect } from 'vitest';
import type {
  DruidPoolData,
  HikariPoolData,
  JvmMemoryData,
  JvmThreadData,
  GcData,
  HealthData,
  SlowSqlRecord,
  DruidApiResponse,
  ActuatorMetricResponse,
} from '@/service/api/monitor/performance-types';

describe('DruidPoolData - Druid连接池数据类型', () => {
  it('should create valid druid pool data', () => {
    const data: DruidPoolData = {
     PoolingCount: 10,
     PoolingPeak: 20,
     ActiveCount: 5,
      ActivePeak: 15,
      WaitThreadCount: 0,
      MaxActive: 50,
      InitialSize: 5,
      MinIdle: 5,
      MaxWait: 60000,
    };

    expect(data.PoolingCount).toBe(10);
    expect(data.MaxActive).toBe(50);
  });

  it('should work with partial data', () => {
    const data: DruidPoolData = {
      ActiveCount: 5,
      MaxActive: 50,
    };

    expect(data.PoolingCount).toBeUndefined();
  });
});

describe('HikariPoolData - HikariCP连接池数据类型', () => {
  it('should create valid hikari pool data', () => {
    const data: HikariPoolData = {
      poolName: 'HikariPool-1',
      active: 10,
      idle: 40,
      waiting: 0,
      total: 50,
      max: 50,
      min: 10,
    };

    expect(data.active).toBe(10);
    expect(data.total).toBe(50);
  });

  it('should include connection details', () => {
    const data: HikariPoolData = {
      poolName: 'HikariPool-1',
      active: 5,
      max: 100,
    };

    expect(data.poolName).toBe('HikariPool-1');
  });
});

describe('JvmMemoryData - JVM内存数据类型', () => {
  it('should create valid JVM memory data', () => {
    const data: JvmMemoryData = {
      heapUsed: 256000000,
      heapMax: 1024000000,
      nonHeapUsed: 50000000,
      nonHeapMax: -1,
      memoryPools: [
        { name: 'PS Old Gen', used: 128000000, max: 716177408 },
        { name: 'PS Survivor Space', used: 10000000, max: 100000000 },
      ],
    };

    expect(data.heapUsed).toBe(256000000);
    expect(data.memoryPools).toHaveLength(2);
  });
});

describe('JvmThreadData - JVM线程数据类型', () => {
  it('should create valid JVM thread data', () => {
    const data: JvmThreadData = {
      threadCount: 50,
      peakThreadCount: 100,
      daemonThreadCount: 45,
      totalStartedThreadCount: 200,
      threads: [
        { name: 'main', state: 'RUNNABLE', stackTrace: [] },
        { name: 'GC task', state: 'WAITING', stackTrace: [] },
      ],
    };

    expect(data.threadCount).toBe(50);
    expect(data.peakThreadCount).toBe(100);
  });
});

describe('GcData - GC数据类型', () => {
  it('should create valid GC data', () => {
    const data: GcData = {
      youngGcCount: 100,
      youngGcTime: 5000,
      fullGcCount: 5,
      fullGcTime: 3000,
      minorGcCount: 100,
      majorGcCount: 5,
      minorGcTime: 5000,
      majorGcTime: 3000,
      gcPause: [
        { name: 'GC Pause', count: 105, time: 8000 },
      ],
    };

    expect(data.youngGcCount).toBe(100);
    expect(data.fullGcCount).toBe(5);
  });
});

describe('HealthData - 健康检查数据类型', () => {
  it('should create valid health data', () => {
    const data: HealthData = {
      status: 'UP',
      components: {
        db: { status: 'UP', details: {} },
        diskSpace: { status: 'UP', details: {} },
        redis: { status: 'UP', details: {} },
      },
    };

    expect(data.status).toBe('UP');
    expect(data.components.db.status).toBe('UP');
  });

  it('should handle DOWN status', () => {
    const data: HealthData = {
      status: 'DOWN',
      components: {
        db: { status: 'DOWN', details: { error: 'Connection refused' } },
      },
    };

    expect(data.status).toBe('DOWN');
    expect(data.components.db.status).toBe('DOWN');
  });
});

describe('SlowSqlRecord - 慢SQL记录类型', () => {
  it('should create valid slow SQL record', () => {
    const data: SlowSqlRecord = {
      id: 'sql-1',
      sql: 'SELECT * FROM users WHERE id > 1000',
      executeCount: 50,
      errorCount: 2,
      totalTime: 10000,
      maxTimespan: 500,
      avgTimespan: 200,
      lastTime: '2024-01-01 10:00:00',
      fetchRowCount: 1000,
      updateCount: 0,
      inTransaction: false,
    };

    expect(data.sql).toContain('SELECT');
    expect(data.executeCount).toBe(50);
  });

  it('should include batch info', () => {
    const data: SlowSqlRecord = {
      id: 'sql-2',
      sql: 'BATCH INSERT',
      executeCount: 10,
      updateCount: 1000,
      batchListSize: 100,
      runningCount: 0,
    };

    expect(data.batchListSize).toBe(100);
  });
});

describe('DruidApiResponse - Druid API响应类型', () => {
  it('should create valid response', () => {
    const data: DruidApiResponse = {
      Status: 200,
      Message: 'OK',
      ResultCode: 0,
      Result: {},
    };

    expect(data.Status).toBe(200);
    expect(data.Message).toBe('OK');
  });

  it('should handle error response', () => {
    const data: DruidApiResponse = {
      Status: 500,
      Message: 'Internal Server Error',
    };

    expect(data.Status).toBe(500);
  });
});

describe('ActuatorMetricResponse - Actuator指标响应类型', () => {
  it('should create valid metric response', () => {
    const data: ActuatorMetricResponse = {
      name: 'hikaricp.connections.active',
      measurements: [
        { statistic: 'VALUE', value: 10 },
        { statistic: 'AVG', value: 8.5 },
        { statistic: 'MAX', value: 20 },
        { statistic: 'MIN', value: 2 },
      ],
      availableTags: [
        { tag: 'pool', values: ['pool-1', 'pool-2'] },
        { tag: 'state', values: ['active', 'idle'] },
      ],
    };

    expect(data.name).toBe('hikaricp.connections.active');
    expect(data.measurements).toHaveLength(4);
    expect(data.availableTags).toHaveLength(2);
  });

  it('should work with minimal data', () => {
    const data: ActuatorMetricResponse = {
      name: 'test.metric',
      measurements: [{ statistic: 'VALUE', value: 100 }],
    };

    expect(data.name).toBe('test.metric');
    expect(data.availableTags).toBeUndefined();
  });
});
