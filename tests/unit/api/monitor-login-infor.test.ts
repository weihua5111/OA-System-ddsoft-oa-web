/**
 * 登录日志 API 测试
 * @description 测试 modules/monitor/login-infor.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetLoginInforList,
  fetchBatchDeleteLoginInfor,
  fetchUnlockLoginInfor,
  fetchCleanLoginInfor,
} from '@/service/api/monitor/login-infor';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetLoginInforList - 获取登录日志列表', () => {
  it('should return login infor list with pagination', async () => {
    const mockData = {
      rows: [
        { infoId: 1, userName: 'admin', ipaddr: '127.0.0.1', loginTime: '2024-01-01 10:00:00', msg: '登录成功' },
        { infoId: 2, userName: 'user1', ipaddr: '192.168.1.1', loginTime: '2024-01-01 11:00:00', msg: '登录成功' }
      ],
      total: 100,
      pageNum: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/monitor/logininfor/list`).reply(200, mockData);

    const result = await fetchGetLoginInforList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
    expect(result.data.total).toBe(100);
  });

  it('should pass search parameters', async () => {
    mock.onGet(`${BASE_URL}/monitor/logininfor/list`).reply(200, { rows: [], total: 0 });

    await fetchGetLoginInforList({ userName: 'admin', ipaddr: '127.0.0.1', status: '0' });
    expect(mock.history.get[0].params.userName).toBe('admin');
    expect(mock.history.get[0].params.ipaddr).toBe('127.0.0.1');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/monitor/logininfor/list`).reply(200, { rows: [], total: 0 });

    const result = await fetchGetLoginInforList();
    expect(result.data.rows).toHaveLength(0);
    expect(result.data.total).toBe(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/monitor/logininfor/list`).reply(500, 'Server error');

    await expect(fetchGetLoginInforList()).rejects.toThrow();
  });
});

describe('fetchBatchDeleteLoginInfor - 批量删除登录日志', () => {
  it('should delete login infor successfully', async () => {
    mock.onDelete(`${BASE_URL}/monitor/logininfor/1,2,3`).reply(200, true);

    await expect(fetchBatchDeleteLoginInfor([1, 2, 3])).resolves.toBeDefined();
  });

  it('should send comma-separated ids', async () => {
    mock.onDelete(`${BASE_URL}/monitor/logininfor/1,2`).reply(200, true);

    await fetchBatchDeleteLoginInfor([1, 2]);
    expect(mock.history.delete[0].url).toContain('1,2');
  });

  it('should handle delete error', async () => {
    mock.onDelete(`${BASE_URL}/monitor/logininfor/999`).reply(400, 'Delete failed');

    await expect(fetchBatchDeleteLoginInfor([999])).rejects.toThrow();
  });

  it('should handle single id deletion', async () => {
    mock.onDelete(`${BASE_URL}/monitor/logininfor/1`).reply(200, true);

    await expect(fetchBatchDeleteLoginInfor([1])).resolves.toBeDefined();
  });
});

describe('fetchUnlockLoginInfor - 解锁登录日志', () => {
  it('should unlock login infor successfully', async () => {
    mock.onGet(`${BASE_URL}/monitor/logininfor/unlock/admin`).reply(200, true);

    const result = await fetchUnlockLoginInfor('admin');
    expect(result.data).toBe(true);
  });

  it('should pass username parameter', async () => {
    mock.onGet(`${BASE_URL}/monitor/logininfor/unlock/testuser`).reply(200, true);

    await fetchUnlockLoginInfor('testuser');
    expect(mock.history.get[0].url).toContain('testuser');
  });

  it('should handle unlock error', async () => {
    mock.onGet(`${BASE_URL}/monitor/logininfor/unlock/nonexist`).reply(404, 'User not found');

    await expect(fetchUnlockLoginInfor('nonexist')).rejects.toThrow();
  });
});

describe('fetchCleanLoginInfor - 清空登录日志', () => {
  it('should clean login infor successfully', async () => {
    mock.onDelete(`${BASE_URL}/monitor/logininfor/clean`).reply(200, true);

    await expect(fetchCleanLoginInfor()).resolves.toBeDefined();
  });

  it('should use DELETE method', async () => {
    mock.onDelete(`${BASE_URL}/monitor/logininfor/clean`).reply(200, true);

    await fetchCleanLoginInfor();
    expect(mock.history.delete).toHaveLength(1);
  });

  it('should handle clean error', async () => {
    mock.onDelete(`${BASE_URL}/monitor/logininfor/clean`).reply(500, 'Clean failed');

    await expect(fetchCleanLoginInfor()).rejects.toThrow();
  });
});
