/**
 * 工作流适配器 API 测试
 * @description 测试 workflow/adaptor.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  createAdaptor,
  deleteAdaptor,
  fetchAdaptorConfig,
  fetchAdaptorDetail,
  fetchAdaptorList,
  fetchAdaptorLogs,
  testAdaptorConnection,
  updateAdaptor,
  updateAdaptorConfig
} from '@/service/api/workflow/adaptor';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchAdaptorList - 获取适配器列表', () => {
  it('should return adaptor list', async () => {
    const mockData = [
      { id: 'adaptor-1', name: 'HTTP适配器', type: 'http' },
      { id: 'adaptor-2', name: '数据库适配器', type: 'database' }
    ];
    mock.onGet(`${BASE_URL}/flow/adaptor/list`).reply(200, mockData);

    const result = await fetchAdaptorList({ pageNo: 1, pageSize: 10 });
    expect(result.data).toHaveLength(2);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/flow/adaptor/list`).reply(200, []);

    await fetchAdaptorList({ name: 'HTTP', type: 'http' });
    expect(mock.history.get[0].params.name).toBe('HTTP');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/flow/adaptor/list`).reply(200, []);

    const result = await fetchAdaptorList();
    expect(result.data).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/flow/adaptor/list`).reply(500, 'Server error');

    await expect(fetchAdaptorList()).rejects.toThrow();
  });
});

describe('fetchAdaptorDetail - 获取适配器详情', () => {
  it('should return adaptor detail', async () => {
    const mockData = {
      id: 'adaptor-1',
      name: 'HTTP适配器',
      type: 'http',
      config: { url: 'http://api.example.com' }
    };
    mock.onGet(`${BASE_URL}/flow/adaptor/adaptor-1`).reply(200, mockData);

    const result = await fetchAdaptorDetail('adaptor-1');
    expect(result.data.name).toBe('HTTP适配器');
  });

  it('should handle 404 error', async () => {
    mock.onGet(`${BASE_URL}/flow/adaptor/999`).reply(404, 'Not found');

    await expect(fetchAdaptorDetail('999')).rejects.toThrow();
  });
});

describe('createAdaptor - 创建适配器', () => {
  it('should create adaptor successfully', async () => {
    mock.onPost(`${BASE_URL}/flow/adaptor`).reply(200);

    await expect(
      createAdaptor({
        name: '新适配器',
        type: 'http'
      })
    ).resolves.toBeDefined();
  });

  it('should send complete data', async () => {
    mock.onPost(`${BASE_URL}/flow/adaptor`).reply(200);

    await createAdaptor({
      name: '完整适配器',
      type: 'database',
      config: { host: 'localhost', port: 3306 }
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('updateAdaptor - 更新适配器', () => {
  it('should update adaptor successfully', async () => {
    mock.onPut(`${BASE_URL}/flow/adaptor/adaptor-1`).reply(200);

    await expect(updateAdaptor('adaptor-1', { name: '已更新' })).resolves.toBeDefined();
  });
});

describe('deleteAdaptor - 删除适配器', () => {
  it('should delete adaptor successfully', async () => {
    mock.onDelete(`${BASE_URL}/flow/adaptor/adaptor-1`).reply(200);

    await expect(deleteAdaptor('adaptor-1')).resolves.toBeDefined();
  });
});

describe('fetchAdaptorConfig - 获取适配器配置', () => {
  it('should return adaptor config', async () => {
    const mockData = {
      url: 'http://api.example.com',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      timeout: 30000
    };
    mock.onGet(`${BASE_URL}/flow/adaptor/adaptor-1/config`).reply(200, mockData);

    const result = await fetchAdaptorConfig('adaptor-1');
    expect(result.data.url).toBe('http://api.example.com');
  });
});

describe('updateAdaptorConfig - 更新适配器配置', () => {
  it('should update config successfully', async () => {
    mock.onPut(`${BASE_URL}/flow/adaptor/adaptor-1/config`).reply(200);

    await expect(
      updateAdaptorConfig('adaptor-1', {
        url: 'http://new-api.example.com',
        method: 'GET'
      })
    ).resolves.toBeDefined();
  });
});

describe('testAdaptorConnection - 测试适配器连接', () => {
  it('should test connection successfully', async () => {
    const mockData = { success: true, message: '连接成功' };
    mock.onPost(`${BASE_URL}/flow/adaptor/adaptor-1/test`).reply(200, mockData);

    const result = await testAdaptorConnection('adaptor-1');
    expect(result.data.success).toBe(true);
  });

  it('should handle connection failure', async () => {
    const mockData = { success: false, message: '连接失败：超时' };
    mock.onPost(`${BASE_URL}/flow/adaptor/adaptor-1/test`).reply(200, mockData);

    const result = await testAdaptorConnection('adaptor-1');
    expect(result.data.success).toBe(false);
  });
});

describe('fetchAdaptorLogs - 获取适配器日志', () => {
  it('should return adaptor logs', async () => {
    const mockData = [
      { id: 'log-1', level: 'info', message: '请求成功' },
      { id: 'log-2', level: 'error', message: '请求失败' }
    ];
    mock.onGet(`${BASE_URL}/flow/adaptor/adaptor-1/logs`).reply(200, mockData);

    const result = await fetchAdaptorLogs('adaptor-1');
    expect(result.data).toHaveLength(2);
  });

  it('should pass pagination parameters', async () => {
    mock.onGet(`${BASE_URL}/flow/adaptor/adaptor-1/logs`).reply(200, []);

    await fetchAdaptorLogs('adaptor-1', { pageNo: 1, pageSize: 20 });
    expect(mock.history.get[0].params.pageNo).toBe(1);
  });
});
