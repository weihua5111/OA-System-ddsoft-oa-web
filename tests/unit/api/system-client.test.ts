/**
 * 客户端管理 API 测试
 * @description 测试 modules/system/client.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetClientList,
  fetchCreateClient,
  fetchUpdateClient,
  fetchBatchDeleteClient,
  fetchUpdateClientStatus,
} from '@/service/api/system/client';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetClientList - 获取客户端列表', () => {
  it('should return client list', async () => {
    const mockData = {
      rows: [{ id: 1, clientId: 'client-001', clientName: '客户端1' }],
      total: 10,
    };
    mock.onGet(`${BASE_URL}/system/client/list`).reply(200, mockData);

    const result = await fetchGetClientList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(1);
  });

  it('should pass search params', async () => {
    mock.onGet(`${BASE_URL}/system/client/list`).reply(200, { rows: [], total: 0 });

    await fetchGetClientList({ clientName: '测试' });
    expect(mock.history.get[0].params.clientName).toBe('测试');
  });
});

describe('fetchCreateClient - 新增客户端', () => {
  it('should create client successfully', async () => {
    mock.onPost(`${BASE_URL}/system/client`).reply(200, true);

    const data = { clientId: 'new-client', clientName: '新客户端' };
    const result = await fetchCreateClient(data);
    expect(result.data).toBe(true);
  });

  it('should send correct data', async () => {
    mock.onPost(`${BASE_URL}/system/client`).reply(200, true);

    const data = { clientId: 'client-001', clientName: '测试客户端' };
    await fetchCreateClient(data);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchUpdateClient - 修改客户端', () => {
  it('should update client successfully', async () => {
    mock.onPut(`${BASE_URL}/system/client`).reply(200, true);

    const data = { id: 1, clientId: 'client-001', clientName: '已更新' };
    const result = await fetchUpdateClient(data);
    expect(result.data).toBe(true);
  });
});

describe('fetchBatchDeleteClient - 批量删除客户端', () => {
  it('should delete clients successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/client/1,2,3`).reply(200, true);

    const result = await fetchBatchDeleteClient([1, 2, 3]);
    expect(result.data).toBe(true);
  });

  it('should handle single id', async () => {
    mock.onDelete(`${BASE_URL}/system/client/1`).reply(200, true);

    const result = await fetchBatchDeleteClient([1]);
    expect(result.data).toBe(true);
  });
});

describe('fetchUpdateClientStatus - 修改客户端状态', () => {
  it('should update client status successfully', async () => {
    mock.onPut(`${BASE_URL}/system/client/changeStatus`).reply(200, true);

    const data = { id: 1, status: '0' };
    const result = await fetchUpdateClientStatus(data);
    expect(result.data).toBe(true);
  });
});
