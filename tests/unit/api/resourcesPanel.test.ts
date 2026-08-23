/**
 * 资源面板 API 测试
 * @description 测试 resourcesPanel.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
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
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

afterEach(() => {
  mock.restore();
});

describe('fetchGetBackendPage - 获取后台页面', () => {
  it('应正确返回后台页面内容', async () => {
    const mockHtml = '<html><body><h1>Backend Page</h1></body></html>';
    mock.onGet('http://custom-backend.example.com/page1').reply(200, mockHtml);

    const result = await fetchGetBackendPage('http://custom-backend.example.com', '/page1', {});
    expect(result).toBe(mockHtml);
  });

  it('应正确传递URL和baseURL', async () => {
    const mockHtml = '<html></html>';
    mock.onGet('http://custom-backend.example.com/api/page').reply(200, mockHtml);

    await fetchGetBackendPage('http://custom-backend.example.com', '/api/page', {});
    expect(mock.history.get[0].baseURL).toBe('http://custom-backend.example.com');
    expect(mock.history.get[0].url).toBe('/api/page');
  });

  it('应正确传递查询参数', async () => {
    const mockHtml = '<html></html>';
    mock.onGet('http://custom-backend.example.com/page').reply(200, mockHtml);

    await fetchGetBackendPage('http://custom-backend.example.com', '/page', { id: 1, name: 'test' });
    expect(mock.history.get[0].params.id).toBe(1);
    expect(mock.history.get[0].params.name).toBe('test');
  });

  it('应正确处理空参数', async () => {
    const mockHtml = '<html></html>';
    mock.onGet('http://custom-backend.example.com/page').reply(200, mockHtml);

    await fetchGetBackendPage('http://custom-backend.example.com', '/page', {});
    expect(mock.history.get[0].params).toBeDefined();
  });

  it('应处理404错误', async () => {
    mock.onGet('http://custom-backend.example.com/notfound').reply(404);
    await expect(fetchGetBackendPage('http://custom-backend.example.com', '/notfound', {})).rejects.toThrow();
  });

  it('应处理500错误', async () => {
    mock.onGet('http://custom-backend.example.com/page').reply(500);
    await expect(fetchGetBackendPage('http://custom-backend.example.com', '/page', {})).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet('http://custom-backend.example.com/page').timeout();
    await expect(fetchGetBackendPage('http://custom-backend.example.com', '/page', {})).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet('http://custom-backend.example.com/page').networkError();
    await expect(fetchGetBackendPage('http://custom-backend.example.com', '/page', {})).rejects.toThrow();
  });
});

describe('fetchGetResourceList - 获取资源列表', () => {
  it('应正确返回资源列表', async () => {
    const mockData = {
      code: '0000',
      data: [
        { id: 1, name: '资源A', type: 'image' },
        { id: 2, name: '资源B', type: 'video' },
      ],
    };
    mock.onGet(`${BASE_URL}/resource/list`).reply(200, mockData);

    const result = await fetchGetResourceList({ type: 'image' });
    expect(result.data.data).toHaveLength(2);
  });

  it('应正确传递type参数', async () => {
    mock.onGet(`${BASE_URL}/resource/list`).reply(200, { code: '0000', data: [] });

    await fetchGetResourceList({ type: 'video' });
    expect(mock.history.get[0].params.type).toBe('video');
  });

  it('应正确传递category参数', async () => {
    mock.onGet(`${BASE_URL}/resource/list`).reply(200, { code: '0000', data: [] });

    await fetchGetResourceList({ type: 'image', category: 'banner' });
    expect(mock.history.get[0].params.category).toBe('banner');
  });

  it('应正确传递分页参数', async () => {
    mock.onGet(`${BASE_URL}/resource/list`).reply(200, { code: '0000', data: [] });

    await fetchGetResourceList({ type: 'image', pageNo: 2, pageSize: 20 });
    expect(mock.history.get[0].params.pageNo).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('应传递所有可选参数', async () => {
    mock.onGet(`${BASE_URL}/resource/list`).reply(200, { code: '0000', data: [] });

    await fetchGetResourceList({ type: 'doc', category: 'report', pageNo: 1, pageSize: 10 });
    const params = mock.history.get[0].params;
    expect(params.type).toBe('doc');
    expect(params.category).toBe('report');
    expect(params.pageNo).toBe(1);
    expect(params.pageSize).toBe(10);
  });

  it('应处理空资源列表', async () => {
    mock.onGet(`${BASE_URL}/resource/list`).reply(200, { code: '0000', data: [] });

    const result = await fetchGetResourceList({ type: 'none' });
    expect(result.data.data).toHaveLength(0);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/resource/list`).reply(500);
    await expect(fetchGetResourceList({ type: 'image' })).rejects.toThrow();
  });

  it('应处理404错误', async () => {
    mock.onGet(`${BASE_URL}/resource/list`).reply(404);
    await expect(fetchGetResourceList({ type: 'image' })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/resource/list`).timeout();
    await expect(fetchGetResourceList({ type: 'image' })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/resource/list`).networkError();
    await expect(fetchGetResourceList({ type: 'image' })).rejects.toThrow();
  });

  it('应正确处理后端失败响应', async () => {
    mock.onGet(`${BASE_URL}/resource/list`).reply(200, { code: '5000', msg: '获取资源失败' });
    await expect(fetchGetResourceList({ type: 'image' })).rejects.toThrow();
  });
});

describe('fetchGetResourceDetail - 获取资源详情', () => {
  it('应正确返回资源详情', async () => {
    const mockData = {
      code: '0000',
      data: { id: 1, name: '资源详情', url: 'http://example.com/resource.jpg' },
    };
    mock.onGet(`${BASE_URL}/resource/detail`).reply(200, mockData);

    const result = await fetchGetResourceDetail({ id: 1 });
    expect(result.data.data.name).toBe('资源详情');
  });

  it('应正确传递数字类型ID', async () => {
    mock.onGet(`${BASE_URL}/resource/detail`).reply(200, { code: '0000', data: {} });

    await fetchGetResourceDetail({ id: 123 });
    expect(mock.history.get[0].params.id).toBe(123);
  });

  it('应正确传递字符串类型ID', async () => {
    mock.onGet(`${BASE_URL}/resource/detail`).reply(200, { code: '0000', data: {} });

    await fetchGetResourceDetail({ id: 'res-uuid-abc' as unknown as number });
    expect(mock.history.get[0].params.id).toBe('res-uuid-abc');
  });

  it('应处理404资源不存在', async () => {
    mock.onGet(`${BASE_URL}/resource/detail`).reply(404);
    await expect(fetchGetResourceDetail({ id: 9999 })).rejects.toThrow();
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/resource/detail`).reply(500);
    await expect(fetchGetResourceDetail({ id: 1 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/resource/detail`).timeout();
    await expect(fetchGetResourceDetail({ id: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/resource/detail`).networkError();
    await expect(fetchGetResourceDetail({ id: 1 })).rejects.toThrow();
  });

  it('应正确处理后端失败响应', async () => {
    mock.onGet(`${BASE_URL}/resource/detail`).reply(200, { code: '5000', msg: '权限不足' });
    await expect(fetchGetResourceDetail({ id: 1 })).rejects.toThrow();
  });
});
