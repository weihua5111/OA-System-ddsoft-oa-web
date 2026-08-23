/**
 * 菜单管理 API 测试
 * @description 测试 service/api/menu.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetMenuTypeList,
  fetchGetMenuByType,
  type MenuTypeParams
} from '@/service/api/menu';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetMenuTypeList - 获取菜单类型列表', () => {
  it('should return menu type list successfully', async () => {
    const mockData = {
      code: 200,
      data: [
        { id: '1', name: '导航菜单', parentId: 0, children: [] },
        { id: '2', name: '系统管理', parentId: 0, children: [] }
      ]
    };
    mock.onGet(`${BASE_URL}/menu/type/list`).reply(200, mockData);

    const result = await fetchGetMenuTypeList();

    expect(result.data).toHaveLength(2);
    expect(result.data[0].name).toBe('导航菜单');
    expect(result.data[1].name).toBe('系统管理');
  });

  it('should return empty list when no data', async () => {
    const mockData = { code: 200, data: [] };
    mock.onGet(`${BASE_URL}/menu/type/list`).reply(200, mockData);

    const result = await fetchGetMenuTypeList();

    expect(result.data).toHaveLength(0);
  });

  it('should pass query params correctly', async () => {
    const mockData = { code: 200, data: [] };
    mock.onGet(`${BASE_URL}/menu/type/list`).reply(200, mockData);

    await fetchGetMenuTypeList({ type: 1 });

    expect(mock.history.get[0].params.type).toBe(1);
  });

  it('should handle menu with children', async () => {
    const mockData = {
      code: 200,
      data: [
        {
          id: '1',
          name: '系统管理',
          parentId: 0,
          children: [
            { id: '1-1', name: '用户管理', parentId: 1, children: [] }
          ]
        }
      ]
    };
    mock.onGet(`${BASE_URL}/menu/type/list`).reply(200, mockData);

    const result = await fetchGetMenuTypeList();

    expect(result.data[0].children).toHaveLength(1);
    expect(result.data[0].children![0].name).toBe('用户管理');
  });

  it('should handle network error', async () => {
    mock.onGet(`${BASE_URL}/menu/type/list`).networkError();

    const result = await fetchGetMenuTypeList();

    expect(result.data).toBeNull();
    expect(result.error).toBeDefined();
  });

  it('should handle server timeout', async () => {
    mock.onGet(`${BASE_URL}/menu/type/list`).timeout();

    const result = await fetchGetMenuTypeList();

    expect(result.data).toBeNull();
    expect(result.error).toBeDefined();
  });

  it('should handle 500 server error', async () => {
    mock.onGet(`${BASE_URL}/menu/type/list`).reply(500, 'Internal server error');

    const result = await fetchGetMenuTypeList();

    expect(result.data).toBeNull();
    expect(result.error).toBeDefined();
  });

  it('should handle backend failure response', async () => {
    const mockData = { code: 500, msg: '菜单类型查询失败' };
    mock.onGet(`${BASE_URL}/menu/type/list`).reply(200, mockData);

    const result = await fetchGetMenuTypeList();

    expect(result.data).toBeNull();
    expect(result.error).toBeDefined();
  });
});

describe('fetchGetMenuByType - 根据类型获取菜单列表', () => {
  it('should return menu list by type successfully', async () => {
    const mockData = {
      code: 200,
      data: [
        { id: '1', name: '菜单A', parentId: 0, children: [] },
        { id: '2', name: '菜单B', parentId: 0, children: [] }
      ]
    };
    mock.onGet(`${BASE_URL}/menu/by-type`).reply(200, mockData);

    const result = await fetchGetMenuByType({ type: 1 });

    expect(result.data).toHaveLength(2);
    expect(result.data[0].name).toBe('菜单A');
    expect(result.data[1].name).toBe('菜单B');
  });

  it('should pass type and parentId params correctly', async () => {
    const mockData = { code: 200, data: [] };
    mock.onGet(`${BASE_URL}/menu/by-type`).reply(200, mockData);

    const params: MenuTypeParams = { type: 2, parentId: 1 };
    await fetchGetMenuByType(params);

    expect(mock.history.get[0].params.type).toBe(2);
    expect(mock.history.get[0].params.parentId).toBe(1);
  });

  it('should return empty list for unknown type', async () => {
    const mockData = { code: 200, data: [] };
    mock.onGet(`${BASE_URL}/menu/by-type`).reply(200, mockData);

    const result = await fetchGetMenuByType({ type: 999 });

    expect(result.data).toHaveLength(0);
  });

  it('should handle tree-structured menu data', async () => {
    const mockData = {
      code: 200,
      data: [
        {
          id: '1',
          name: '根菜单',
          parentId: 0,
          children: [
            {
              id: '1-1',
              name: '子菜单',
              parentId: 1,
              children: [
                { id: '1-1-1', name: '孙菜单', parentId: 2 }
              ]
            }
          ]
        }
      ]
    };
    mock.onGet(`${BASE_URL}/menu/by-type`).reply(200, mockData);

    const result = await fetchGetMenuByType({ type: 1 });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].children).toHaveLength(1);
    expect(result.data[0].children![0].children).toHaveLength(1);
    expect(result.data[0].children![0].children![0].name).toBe('孙菜单');
  });

  it('should handle network error', async () => {
    mock.onGet(`${BASE_URL}/menu/by-type`).networkError();

    const result = await fetchGetMenuByType({ type: 1 });

    expect(result.data).toBeNull();
    expect(result.error).toBeDefined();
  });

  it('should handle timeout error', async () => {
    mock.onGet(`${BASE_URL}/menu/by-type`).timeout();

    const result = await fetchGetMenuByType({ type: 1 });

    expect(result.data).toBeNull();
    expect(result.error).toBeDefined();
  });

  it('should handle 404 not found', async () => {
    mock.onGet(`${BASE_URL}/menu/by-type`).reply(404, 'Not found');

    const result = await fetchGetMenuByType({ type: 1 });

    expect(result.data).toBeNull();
    expect(result.error).toBeDefined();
  });

  it('should handle backend failure with error code', async () => {
    const mockData = { code: 403, msg: '无权限访问菜单数据' };
    mock.onGet(`${BASE_URL}/menu/by-type`).reply(200, mockData);

    const result = await fetchGetMenuByType({ type: 1 });

    expect(result.data).toBeNull();
    expect(result.error).toBeDefined();
  });

  it('should work without any params', async () => {
    const mockData = {
      code: 200,
      data: [{ id: '1', name: '全量菜单', parentId: 0, children: [] }]
    };
    mock.onGet(`${BASE_URL}/menu/by-type`).reply(200, mockData);

    const result = await fetchGetMenuByType({});

    expect(result.data).toHaveLength(1);
  });

  it('should handle only parentId param', async () => {
    const mockData = {
      code: 200,
      data: [{ id: '1', name: '子菜单', parentId: 0, children: [] }]
    };
    mock.onGet(`${BASE_URL}/menu/by-type`).reply(200, mockData);

    await fetchGetMenuByType({ parentId: 0 });

    expect(mock.history.get[0].params.parentId).toBe(0);
  });
});
