/**
 * 在线用户 API 测试
 * @description 测试 modules/monitor/online.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchForceLogout,
  fetchGetOnlineDeviceList,
  fetchGetOnlineUserList,
  fetchKickOutCurrentDevice
} from '@/service/api/monitor/online';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetOnlineUserList - 获取在线用户列表', () => {
  it('should return online user list with pagination', async () => {
    const mockData = {
      rows: [
        {
          tokenId: 'token-1',
          userName: 'admin',
          ipaddr: '127.0.0.1',
          loginTime: '2024-01-01 10:00:00',
          device: 'Chrome'
        },
        {
          tokenId: 'token-2',
          userName: 'user1',
          ipaddr: '192.168.1.1',
          loginTime: '2024-01-01 11:00:00',
          device: 'Firefox'
        }
      ],
      total: 50,
      pageNum: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/monitor/online/list`).reply(200, mockData);

    const result = await fetchGetOnlineUserList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
    expect(result.data.total).toBe(50);
  });

  it('should pass search parameters', async () => {
    mock.onGet(`${BASE_URL}/monitor/online/list`).reply(200, { rows: [], total: 0 });

    await fetchGetOnlineUserList({ userName: 'admin', ipaddr: '127.0.0.1' });
    expect(mock.history.get[0].params.userName).toBe('admin');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/monitor/online/list`).reply(200, { rows: [], total: 0 });

    const result = await fetchGetOnlineUserList();
    expect(result.data.rows).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/monitor/online/list`).reply(500, 'Server error');

    await expect(fetchGetOnlineUserList()).rejects.toThrow();
  });
});

describe('fetchForceLogout - 强制下线用户', () => {
  it('should force logout successfully', async () => {
    mock.onDelete(`${BASE_URL}/monitor/online/token-123`).reply(200, true);

    const result = await fetchForceLogout('token-123');
    expect(result.data).toBe(true);
  });

  it('should pass tokenId in URL', async () => {
    mock.onDelete(`${BASE_URL}/monitor/online/my-token-id`).reply(200, true);

    await fetchForceLogout('my-token-id');
    expect(mock.history.delete[0].url).toContain('my-token-id');
  });

  it('should handle logout error', async () => {
    mock.onDelete(`${BASE_URL}/monitor/online/invalid-token`).reply(404, 'Token not found');

    await expect(fetchForceLogout('invalid-token')).rejects.toThrow();
  });

  it('should use DELETE method', async () => {
    mock.onDelete(`${BASE_URL}/monitor/online/test-token`).reply(200, true);

    await fetchForceLogout('test-token');
    expect(mock.history.delete).toHaveLength(1);
  });
});

describe('fetchKickOutCurrentDevice - 强退当前设备', () => {
  it('should kick out current device successfully', async () => {
    mock.onDelete(`${BASE_URL}/monitor/online/myself/token-456`).reply(200, true);

    const result = await fetchKickOutCurrentDevice('token-456');
    expect(result.data).toBe(true);
  });

  it('should pass tokenId in myself path', async () => {
    mock.onDelete(`${BASE_URL}/monitor/online/myself/device-token`).reply(200, true);

    await fetchKickOutCurrentDevice('device-token');
    expect(mock.history.delete[0].url).toContain('myself/device-token');
  });

  it('should handle kick out error', async () => {
    mock.onDelete(`${BASE_URL}/monitor/online/myself/invalid`).reply(400, 'Kick out failed');

    await expect(fetchKickOutCurrentDevice('invalid')).rejects.toThrow();
  });
});

describe('fetchGetOnlineDeviceList - 获取在线设备列表', () => {
  it('should return online device list', async () => {
    const mockData = {
      rows: [
        {
          tokenId: 'token-1',
          userName: 'admin',
          device: 'Chrome',
          browser: 'Chrome 120',
          os: 'Windows 11',
          loginTime: '2024-01-01 10:00:00'
        },
        {
          tokenId: 'token-2',
          userName: 'admin',
          device: 'Safari',
          browser: 'Safari 17',
          os: 'macOS',
          loginTime: '2024-01-01 09:00:00'
        }
      ],
      total: 2,
      pageNum: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/monitor/online`).reply(200, mockData);

    const result = await fetchGetOnlineDeviceList({ userName: 'admin' });
    expect(result.data.rows).toHaveLength(2);
  });

  it('should pass userName parameter', async () => {
    mock.onGet(`${BASE_URL}/monitor/online`).reply(200, { rows: [], total: 0 });

    await fetchGetOnlineDeviceList({ userName: 'admin' });
    expect(mock.history.get[0].params.userName).toBe('admin');
  });

  it('should handle different search criteria', async () => {
    mock.onGet(`${BASE_URL}/monitor/online`).reply(200, { rows: [], total: 0 });

    await fetchGetOnlineDeviceList({ ipaddr: '192.168.1.*', status: '1' });
    expect(mock.history.get[0].params.ipaddr).toBe('192.168.1.*');
  });
});
