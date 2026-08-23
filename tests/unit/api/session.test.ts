/**
 * 会话管理 API 测试
 * @description 测试 modules/session.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchSessionList,
  fetchSessionDetail,
  fetchKickoutSession,
  fetchSessionConfig,
  fetchSaveSessionConfig,
} from '@/service/api/session';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchSessionList - 获取会话列表', () => {
  it('should return session list with pagination', async () => {
    const mockData = {
      code: 200,
      msg: 'success',
      total: 10,
      list: [
        {
          sessionId: 'session-1',
          userId: '1',
          userName: 'admin',
          nickName: '管理员',
          deviceType: 'pc',
          deviceName: 'Windows PC',
          browser: 'Chrome',
          os: 'Windows 10',
          ipaddr: '127.0.0.1',
          loginLocation: '本地',
          loginTime: '2024-01-01 10:00:00',
          lastAccessTime: '2024-01-01 12:00:00',
          status: 1,
          isCurrent: true
        }
      ]
    };
    mock.onGet(`${BASE_URL}/auth/session/list`).reply(200, mockData);

    const result = await fetchSessionList({ pageNum: 1, pageSize: 10 });
    expect(result.data.list).toHaveLength(1);
    expect(result.data.total).toBe(10);
  });

  it('should filter by device type and keyword', async () => {
    const mockData = { code: 200, total: 0, list: [] };
    mock.onGet(`${BASE_URL}/auth/session/list`).reply(200, mockData);

    await fetchSessionList({
      deviceType: 'pc',
      keyword: 'admin'
    });
    expect(mock.history.get[0].params.deviceType).toBe('pc');
    expect(mock.history.get[0].params.keyword).toBe('admin');
  });
});

describe('fetchSessionDetail - 获取会话详情', () => {
  it('should return session detail', async () => {
    const mockData = {
      code: 200,
      data: {
        sessionId: 'session-1',
        userId: '1',
        userName: 'admin',
        deviceType: 'pc',
        deviceName: 'Windows PC',
        browser: 'Chrome',
        os: 'Windows 10',
        ipaddr: '127.0.0.1',
        loginLocation: '本地',
        loginTime: '2024-01-01 10:00:00',
        lastAccessTime: '2024-01-01 12:00:00',
        status: 1,
        isCurrent: true,
        remark: '测试会话'
      }
    };
    mock.onGet(`${BASE_URL}/auth/session/detail`).reply(200, mockData);

    const result = await fetchSessionDetail('session-1');
    expect(result.data.sessionId).toBe('session-1');
  });

  it('should pass sessionId parameter', async () => {
    const mockData = { code: 200, data: null };
    mock.onGet(`${BASE_URL}/auth/session/detail`).reply(200, mockData);

    await fetchSessionDetail('session-123');
    expect(mock.history.get[0].params.sessionId).toBe('session-123');
  });
});

describe('fetchKickoutSession - 强制下线', () => {
  it('should kick out session successfully', async () => {
    mock.onPost(`${BASE_URL}/auth/session/kickout`).reply(200, { code: 200, msg: 'success' });

    const result = await fetchKickoutSession('session-1');
    expect(mock.history.post[0].params.sessionId).toBe('session-1');
  });
});

describe('fetchSessionConfig - 获取会话配置', () => {
  it('should return session config', async () => {
    const mockData = {
      code: 200,
      data: {
        timeout: 30,
        maxDevices: 3,
        enableKickout: true,
        enableExpireTip: true,
        expireTipTime: 300
      }
    };
    mock.onGet(`${BASE_URL}/auth/session/config`).reply(200, mockData);

    const result = await fetchSessionConfig();
    expect(result.data.timeout).toBe(30);
    expect(result.data.maxDevices).toBe(3);
    expect(result.data.enableKickout).toBe(true);
  });
});

describe('fetchSaveSessionConfig - 保存会话配置', () => {
  it('should save session config successfully', async () => {
    mock.onPut(`${BASE_URL}/auth/session/config`).reply(200, { code: 200, msg: 'success' });

    const config = {
      timeout: 60,
      maxDevices: 5,
      enableKickout: true,
      enableExpireTip: true,
      expireTipTime: 600
    };
    await fetchSaveSessionConfig(config);
    expect(mock.history.put[0].data).toBeDefined();
  });
});
