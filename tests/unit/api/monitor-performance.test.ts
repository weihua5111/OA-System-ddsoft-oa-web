/**
 * 性能监控 API 测试
 * @author chenweihua
 */

import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  fetchGetDruidPool,
  fetchGetHikariPool,
  fetchGetJvmMemory,
  fetchGetJvmThread
} from '@/service/api/monitor/performance';

const mock = new MockAdapter(axios);

describe('monitor/performance API', () => {
  beforeEach(() => {
    mock.reset();
  });

  describe('fetchGetJvmMemory', () => {
    it('应正确获取JVM内存数据', async () => {
      const data = { code: 200, data: { heapUsed: 1024, heapMax: 2048, nonHeapUsed: 256 }, msg: 'success' };
      mock.onGet(/\/monitor\/performance\/jvm\/memory/).reply(200, data);
      const res = await fetchGetJvmMemory();
      expect(res.data.heapUsed).toBe(1024);
    });

    it('应正确传递查询参数', async () => {
      mock.onGet(/\/monitor\/performance\/jvm\/memory/).reply(200, { code: 200, data: {}, msg: 'success' });
      await fetchGetJvmMemory({ type: 'heap' });
      expect(mock.history.get.length).toBeGreaterThan(0);
    });

    it('应处理空数据', async () => {
      mock.onGet(/\/monitor\/performance\/jvm\/memory/).reply(200, { code: 200, data: null, msg: 'success' });
      const res = await fetchGetJvmMemory();
      expect(res.data).toBeNull();
    });

    it('应处理网络错误', async () => {
      mock.onGet(/\/monitor\/performance\/jvm\/memory/).networkError();
      await expect(fetchGetJvmMemory()).rejects.toThrow();
    });

    it('应处理超时', async () => {
      mock.onGet(/\/monitor\/performance\/jvm\/memory/).timeout();
      await expect(fetchGetJvmMemory()).rejects.toThrow();
    });

    it('应处理服务器错误', async () => {
      mock.onGet(/\/monitor\/performance\/jvm\/memory/).reply(500, { code: 500, msg: 'Server Error' });
      await expect(fetchGetJvmMemory()).rejects.toThrow();
    });

    it('应正确解析堆内存数据', async () => {
      const data = { code: 200, data: { heapUsed: 512, heapCommitted: 1024, heapMax: 4096 }, msg: 'success' };
      mock.onGet(/\/monitor\/performance\/jvm\/memory/).reply(200, data);
      const res = await fetchGetJvmMemory();
      expect(res.data.heapUsed).toBeLessThan(res.data.heapMax);
    });

    it('应正确解析非堆内存数据', async () => {
      const data = { code: 200, data: { nonHeapUsed: 128, nonHeapCommitted: 256, nonHeapMax: -1 }, msg: 'success' };
      mock.onGet(/\/monitor\/performance\/jvm\/memory/).reply(200, data);
      const res = await fetchGetJvmMemory();
      expect(res.data.nonHeapUsed).toBe(128);
    });

    it('应正确解析内存池数据', async () => {
      const data = { code: 200, data: { memoryPools: { 'PS Old Gen': {}, 'PS Eden Space': {} } }, msg: 'success' };
      mock.onGet(/\/monitor\/performance\/jvm\/memory/).reply(200, data);
      const res = await fetchGetJvmMemory();
      expect(res.data.memoryPools).toBeDefined();
    });

    it('应正确处理使用率计算', async () => {
      const data = { code: 200, data: { heapUsed: 1843, heapMax: 2048, usageRate: 0.9 }, msg: 'success' };
      mock.onGet(/\/monitor\/performance\/jvm\/memory/).reply(200, data);
      const res = await fetchGetJvmMemory();
      expect(res.data.usageRate).toBeCloseTo(0.9);
    });

    it('应正确处理GC信息', async () => {
      const data = { code: 200, data: { gcCount: 10, gcTime: 500, youngGcCount: 8, oldGcCount: 2 }, msg: 'success' };
      mock.onGet(/\/monitor\/performance\/jvm\/memory/).reply(200, data);
      const res = await fetchGetJvmMemory();
      expect(res.data.gcCount).toBe(10);
    });

    it('应正确处理所有堆内存区域', async () => {
      const data = { code: 200, data: { edenSpace: {}, survivorSpace: {}, oldGen: {}, metaspace: {} }, msg: 'success' };
      mock.onGet(/\/monitor\/performance\/jvm\/memory/).reply(200, data);
      const res = await fetchGetJvmMemory();
      expect(res.data.edenSpace).toBeDefined();
    });

    it('应正确处理直接缓冲区', async () => {
      const data = { code: 200, data: { directMemoryUsed: 64, directMemoryMax: 1024 }, msg: 'success' };
      mock.onGet(/\/monitor\/performance\/jvm\/memory/).reply(200, data);
      const res = await fetchGetJvmMemory();
      expect(res.data.directMemoryUsed).toBe(64);
    });

    it('应正确处理代码缓存', async () => {
      const data = { code: 200, data: { codeCacheUsed: 32, codeCacheMax: 240 }, msg: 'success' };
      mock.onGet(/\/monitor\/performance\/jvm\/memory/).reply(200, data);
      const res = await fetchGetJvmMemory();
      expect(res.data.codeCacheUsed).toBe(32);
    });

    it('应正确处理压缩类空间', async () => {
      const data = { code: 200, data: { compressedClassSpaceUsed: 16, compressedClassSpaceMax: 1024 }, msg: 'success' };
      mock.onGet(/\/monitor\/performance\/jvm\/memory/).reply(200, data);
      const res = await fetchGetJvmMemory();
      expect(res.data.compressedClassSpaceUsed).toBe(16);
    });
  });

  describe('fetchGetJvmThread', () => {
    it('应正确获取JVM线程数据', async () => {
      const data = {
        code: 200,
        data: { threadCount: 50, peakThreadCount: 100, daemonThreadCount: 40 },
        msg: 'success'
      };
      mock.onGet(/\/monitor\/performance\/jvm\/thread/).reply(200, data);
      const res = await fetchGetJvmThread();
      expect(res.data.threadCount).toBe(50);
    });

    it('应处理空数据', async () => {
      mock.onGet(/\/monitor\/performance\/jvm\/thread/).reply(200, { code: 200, data: null, msg: 'success' });
      const res = await fetchGetJvmThread();
      expect(res.data).toBeNull();
    });

    it('应处理网络错误', async () => {
      mock.onGet(/\/monitor\/performance\/jvm\/thread/).networkError();
      await expect(fetchGetJvmThread()).rejects.toThrow();
    });

    it('应处理超时', async () => {
      mock.onGet(/\/monitor\/performance\/jvm\/thread/).timeout();
      await expect(fetchGetJvmThread()).rejects.toThrow();
    });

    it('应正确解析线程状态分布', async () => {
      const data = { code: 200, data: { runnable: 30, blocked: 0, waiting: 15, timedWaiting: 5 } };
      mock.onGet(/\/monitor\/performance\/jvm\/thread/).reply(200, data);
      const res = await fetchGetJvmThread();
      expect(res.data.runnable + res.data.blocked + res.data.waiting + res.data.timedWaiting).toBe(
        res.data.threadCount
      );
    });

    it('应正确处理线程总数', async () => {
      const data = { code: 200, data: { threadCount: 100, peakThreadCount: 150, totalStartedThreadCount: 500 } };
      mock.onGet(/\/monitor\/performance\/jvm\/thread/).reply(200, data);
      const res = await fetchGetJvmThread();
      expect(res.data.peakThreadCount).toBeGreaterThanOrEqual(res.data.threadCount);
    });

    it('应正确处理守护线程数', async () => {
      const data = { code: 200, data: { threadCount: 80, daemonThreadCount: 75 } };
      mock.onGet(/\/monitor\/performance\/jvm\/thread/).reply(200, data);
      const res = await fetchGetJvmThread();
      expect(res.data.daemonThreadCount).toBeLessThanOrEqual(res.data.threadCount);
    });
  });

  describe('fetchGetDruidPool', () => {
    it('应正确获取Druid连接池数据', async () => {
      const data = { code: 200, data: { activeCount: 5, poolingCount: 10, maxPoolSize: 20 }, msg: 'success' };
      mock.onGet(/\/monitor\/performance\/druid/).reply(200, data);
      const res = await fetchGetDruidPool();
      expect(res.data.activeCount).toBe(5);
    });

    it('应处理空数据', async () => {
      mock.onGet(/\/monitor\/performance\/druid/).reply(200, { code: 200, data: null, msg: 'success' });
      const res = await fetchGetDruidPool();
      expect(res.data).toBeNull();
    });

    it('应处理网络错误', async () => {
      mock.onGet(/\/monitor\/performance\/druid/).networkError();
      await expect(fetchGetDruidPool()).rejects.toThrow();
    });

    it('应正确解析连接池活跃数', async () => {
      const data = { code: 200, data: { activeCount: 15, poolingCount: 5, maxPoolSize: 50, minPoolSize: 5 } };
      mock.onGet(/\/monitor\/performance\/druid/).reply(200, data);
      const res = await fetchGetDruidPool();
      expect(res.data.activeCount).toBeLessThanOrEqual(res.data.maxPoolSize);
    });

    it('应正确解析等待队列数', async () => {
      const data = { code: 200, data: { waitThreadCount: 3, activeCount: 10, poolingCount: 5 } };
      mock.onGet(/\/monitor\/performance\/druid/).reply(200, data);
      const res = await fetchGetDruidPool();
      expect(res.data.waitThreadCount).toBe(3);
    });

    it('应正确解析连接创建销毁统计', async () => {
      const data = { code: 200, data: { createCount: 100, destroyCount: 90, connectCount: 500 } };
      mock.onGet(/\/monitor\/performance\/druid/).reply(200, data);
      const res = await fetchGetDruidPool();
      expect(res.data.createCount).toBe(100);
    });

    it('应正确处理连接池错误', async () => {
      const data = { code: 200, data: { errorCount: 5, activeCount: 10, poolingCount: 5 } };
      mock.onGet(/\/monitor\/performance\/druid/).reply(200, data);
      const res = await fetchGetDruidPool();
      expect(res.data.errorCount).toBe(5);
    });
  });

  describe('fetchGetHikariPool', () => {
    it('应正确获取HikariCP连接池数据', async () => {
      const data = {
        code: 200,
        data: { activeConnections: 3, idleConnections: 7, totalConnections: 10 },
        msg: 'success'
      };
      mock.onGet(/\/monitor\/performance\/hikari/).reply(200, data);
      const res = await fetchGetHikariPool();
      expect(res.data.activeConnections).toBe(3);
    });

    it('应处理空数据', async () => {
      mock.onGet(/\/monitor\/performance\/hikari/).reply(200, { code: 200, data: null, msg: 'success' });
      const res = await fetchGetHikariPool();
      expect(res.data).toBeNull();
    });

    it('应处理网络错误', async () => {
      mock.onGet(/\/monitor\/performance\/hikari/).networkError();
      await expect(fetchGetHikariPool()).rejects.toThrow();
    });

    it('应正确解析活跃连接数', async () => {
      const data = {
        code: 200,
        data: { activeConnections: 8, idleConnections: 2, totalConnections: 10, maxConnections: 10 }
      };
      mock.onGet(/\/monitor\/performance\/hikari/).reply(200, data);
      const res = await fetchGetHikariPool();
      expect(res.data.activeConnections).toBeLessThanOrEqual(res.data.maxConnections);
    });

    it('应正确解析等待连接数', async () => {
      const data = { code: 200, data: { threadsAwaitingConnection: 0, activeConnections: 5 } };
      mock.onGet(/\/monitor\/performance\/hikari/).reply(200, data);
      const res = await fetchGetHikariPool();
      expect(res.data.threadsAwaitingConnection).toBe(0);
    });

    it('应正确解析连接超时', async () => {
      const data = { code: 200, data: { connectionTimeout: 30000, activeConnections: 3 } };
      mock.onGet(/\/monitor\/performance\/hikari/).reply(200, data);
      const res = await fetchGetHikariPool();
      expect(res.data.connectionTimeout).toBe(30000);
    });

    it('应正确解析连接创建时间', async () => {
      const data = { code: 200, data: { creationTime: 100, activeConnections: 2 } };
      mock.onGet(/\/monitor\/performance\/hikari/).reply(200, data);
      const res = await fetchGetHikariPool();
      expect(res.data.creationTime).toBe(100);
    });
  });
});
