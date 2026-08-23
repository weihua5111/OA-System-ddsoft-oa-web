/**
 * 缓存监控 API 测试
 * @description 测试 modules/monitor/cache.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import { fetchGetMonitorCacheInfo } from '@/service/api/monitor/cache';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetMonitorCacheInfo - 获取缓存监控信息', () => {
  it('should return cache info successfully', async () => {
    const mockData = {
      hits: 1000,
      misses: 100,
      hitRate: 0.91,
      size: 500,
      keys: 10000,
      memory: '100MB',
      pools: [
        { id: 'local', name: '本地缓存', size: 100 },
        { id: 'redis', name: 'Redis缓存', size: 9900 }
      ]
    };
    mock.onGet(`${BASE_URL}/monitor/cache`).reply(200, mockData);

    const result = await fetchGetMonitorCacheInfo();
    expect(result.data.hits).toBe(1000);
    expect(result.data.hitRate).toBe(0.91);
    expect(result.data.pools).toHaveLength(2);
  });

  it('should handle empty cache info', async () => {
    const mockData = {
      hits: 0,
      misses: 0,
      hitRate: 0,
      size: 0,
      keys: 0,
      memory: '0MB',
      pools: []
    };
    mock.onGet(`${BASE_URL}/monitor/cache`).reply(200, mockData);

    const result = await fetchGetMonitorCacheInfo();
    expect(result.data.keys).toBe(0);
    expect(result.data.pools).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/monitor/cache`).reply(500, 'Server error');

    await expect(fetchGetMonitorCacheInfo()).rejects.toThrow();
  });

  it('should return correct cache structure', async () => {
    const mockData = {
      hits: 500,
      misses: 50,
      hitRate: 0.91,
      size: 250,
      keys: 5000,
      memory: '50MB',
      pools: [
        { id: 'local', name: '本地缓存', size: 500, avgTtl: 300 }
      ]
    };
    mock.onGet(`${BASE_URL}/monitor/cache`).reply(200, mockData);

    const result = await fetchGetMonitorCacheInfo();
    expect(result.data).toHaveProperty('hits');
    expect(result.data).toHaveProperty('misses');
    expect(result.data).toHaveProperty('hitRate');
    expect(result.data).toHaveProperty('pools');
  });
});
