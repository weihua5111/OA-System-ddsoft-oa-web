/**
 * 资源面板 API 测试
 * @description 测试 resourcesPanel.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetBackendPage,
  fetchGetResourceList,
  fetchGetResourceDetail,
} from '@/service/api/resourcesPanel';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetBackendPage - 获取后台页面', () => {
  it('should return backend page content', async () => {
    const mockData = '<html><body>Backend Page</body></html>';
    mock.onGet('/custom-backend/page').reply(200, mockData);

    const result = await fetchGetBackendPage(undefined, '/custom-backend/page', {});
    expect(result.data).toBe(mockData);
  });

  it('should pass parameters correctly', async () => {
    mock.onGet('/custom-backend/page').reply(200, 'content');

    const params = { id: 1, type: 'dashboard' };
    await fetchGetBackendPage(undefined, '/custom-backend/page', params);
    expect(mock.history.get[0].params).toEqual(params);
  });

  it('should support custom baseURL', async () => {
    mock.onGet('http://custom-server/api/page').reply(200, 'custom');

    const result = await fetchGetBackendPage('http://custom-server', '/api/page', {});
    expect(result.data).toBe('custom');
  });

  it('should handle error gracefully', async () => {
    mock.onGet('/custom-backend/page').reply(500, 'Server error');

    await expect(fetchGetBackendPage(undefined, '/custom-backend/page', {})).rejects.toThrow();
  });
});

describe('fetchGetResourceList - 获取资源列表', () => {
  it('should return resource list', async () => {
    const mockData = {
      code: 200,
      data: [
        { id: '1', name: '资源1', type: 'image' },
        { id: '2', name: '资源2', type: 'video' },
      ],
    };
    mock.onGet(`${BASE_URL}/resource/list`).reply(200, mockData);

    const result = await fetchGetResourceList({ type: 'all', pageNo: 1, pageSize: 10 });
    expect(result.data.data).toHaveLength(2);
  });

  it('should filter by type parameter', async () => {
    const mockData = { code: 200, data: [{ id: '1', type: 'image' }] };
    mock.onGet(`${BASE_URL}/resource/list`).reply(200, mockData);

    await fetchGetResourceList({ type: 'image' });
    expect(mock.history.get[0].params.type).toBe('image');
  });

  it('should filter by category', async () => {
    const mockData = { code: 200, data: [] };
    mock.onGet(`${BASE_URL}/resource/list`).reply(200, mockData);

    await fetchGetResourceList({ type: 'all', category: 'documents' });
    expect(mock.history.get[0].params.category).toBe('documents');
  });

  it('should handle empty list', async () => {
    const mockData = { code: 200, data: [] };
    mock.onGet(`${BASE_URL}/resource/list`).reply(200, mockData);

    const result = await fetchGetResourceList({ type: 'all' });
    expect(result.data.data).toHaveLength(0);
  });

  it('should pass pagination parameters', async () => {
    const mockData = { code: 200, data: [] };
    mock.onGet(`${BASE_URL}/resource/list`).reply(200, mockData);

    await fetchGetResourceList({ type: 'all', pageNo: 2, pageSize: 20 });
    expect(mock.history.get[0].params.pageNo).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/resource/list`).reply(500, 'Server error');

    await expect(fetchGetResourceList({ type: 'all' })).rejects.toThrow();
  });
});

describe('fetchGetResourceDetail - 获取资源详情', () => {
  it('should return resource detail', async () => {
    const mockData = {
      code: 200,
      data: {
        id: '1',
        name: '资源1',
        type: 'image',
        url: '/uploads/image1.jpg',
        size: 1024,
        createTime: '2024-01-01',
      },
    };
    mock.onGet(`${BASE_URL}/resource/detail`).reply(200, mockData);

    const result = await fetchGetResourceDetail({ id: '1' });
    expect(result.data.data.id).toBe('1');
    expect(result.data.data.name).toBe('资源1');
  });

  it('should pass id parameter correctly', async () => {
    const mockData = { code: 200, data: { id: 123 } };
    mock.onGet(`${BASE_URL}/resource/detail`).reply(200, mockData);

    await fetchGetResourceDetail({ id: 123 });
    expect(mock.history.get[0].params.id).toBe(123);
  });

  it('should handle string id', async () => {
    const mockData = { code: 200, data: { id: 'resource-abc' } };
    mock.onGet(`${BASE_URL}/resource/detail`).reply(200, mockData);

    const result = await fetchGetResourceDetail({ id: 'resource-abc' });
    expect(result.data.data.id).toBe('resource-abc');
  });

  it('should handle not found error', async () => {
    mock.onGet(`${BASE_URL}/resource/detail`).reply(404, { code: 404, message: 'Resource not found' });

    await expect(fetchGetResourceDetail({ id: 'non-existent' })).rejects.toThrow();
  });
});
