/**
 * 系统设计模块 API 测试
 * @description 测试 system-design/index.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetSystemDesignList,
  fetchGetSystemDesignDetail,
  fetchCreateSystemDesign,
  fetchUpdateSystemDesign,
  fetchDeleteSystemDesign,
  fetchBatchDeleteSystemDesign,
  fetchGetContextMenuList,
  fetchGetContextMenuDetail,
  fetchCreateContextMenu,
  fetchUpdateContextMenu,
  fetchDeleteContextMenu,
  fetchBatchDeleteContextMenu,
  fetchGetPageDesignList,
  fetchSavePageDesign,
  fetchPreviewPageDesign,
} from '@/service/api/system-design';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetSystemDesignList - 获取系统设计列表', () => {
  it('should return system design list', async () => {
    const mockData = { rows: [{ id: 1, name: '设计A' }], total: 1, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/system-design/list`).reply(200, mockData);

    const result = await fetchGetSystemDesignList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(1);
  });

  it('should pass query params', async () => {
    mock.onGet(`${BASE_URL}/system-design/list`).reply(200, { rows: [], total: 0, pageNum: 1, pageSize: 10 });

    await fetchGetSystemDesignList({ name: '测试', type: 1 });
    expect(mock.history.get[0].params.name).toBe('测试');
  });
});

describe('fetchGetSystemDesignDetail - 获取系统设计详情', () => {
  it('should return design detail', async () => {
    const mockData = { id: 1, name: '设计详情', code: 'code-1' };
    mock.onGet(`${BASE_URL}/system-design/1`).reply(200, mockData);

    const result = await fetchGetSystemDesignDetail(1);
    expect(result.data.name).toBe('设计详情');
  });

  it('should handle 404', async () => {
    mock.onGet(`${BASE_URL}/system-design/999`).reply(404, 'Not found');

    await expect(fetchGetSystemDesignDetail(999)).rejects.toThrow();
  });
});

describe('fetchCreateSystemDesign - 创建系统设计', () => {
  it('should create successfully', async () => {
    const mockData = { id: 10, name: '新设计' };
    mock.onPost(`${BASE_URL}/system-design`).reply(200, mockData);

    const result = await fetchCreateSystemDesign({ name: '新设计', code: 'new-code' });
    expect(result.data.id).toBe(10);
  });
});

describe('fetchUpdateSystemDesign - 更新系统设计', () => {
  it('should update successfully', async () => {
    mock.onPut(`${BASE_URL}/system-design/1`).reply(200);

    await expect(fetchUpdateSystemDesign(1, { name: '更新设计' })).resolves.toBeDefined();
  });
});

describe('fetchDeleteSystemDesign - 删除系统设计', () => {
  it('should delete successfully', async () => {
    mock.onDelete(`${BASE_URL}/system-design/1`).reply(200);

    await expect(fetchDeleteSystemDesign(1)).resolves.toBeDefined();
  });
});

describe('fetchBatchDeleteSystemDesign - 批量删除系统设计', () => {
  it('should batch delete successfully', async () => {
    mock.onDelete(`${BASE_URL}/system-design/batch`).reply(200);

    await expect(fetchBatchDeleteSystemDesign([1, 2, 3])).resolves.toBeDefined();
  });
});

describe('fetchGetContextMenuList - 获取右键菜单列表', () => {
  it('should return context menu list', async () => {
    const mockData = { rows: [{ id: 1, name: '菜单A', items: [] }], total: 1, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/system-design/context-menu/list`).reply(200, mockData);

    const result = await fetchGetContextMenuList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(1);
  });
});

describe('fetchGetContextMenuDetail - 获取右键菜单详情', () => {
  it('should return menu detail', async () => {
    const mockData = { id: 1, name: '菜单详情', items: [{ name: '项1' }] };
    mock.onGet(`${BASE_URL}/system-design/context-menu/1`).reply(200, mockData);

    const result = await fetchGetContextMenuDetail(1);
    expect(result.data.items).toHaveLength(1);
  });
});

describe('fetchCreateContextMenu - 创建右键菜单', () => {
  it('should create successfully', async () => {
    const mockData = { id: 20, name: '新菜单' };
    mock.onPost(`${BASE_URL}/system-design/context-menu`).reply(200, mockData);

    const result = await fetchCreateContextMenu({ name: '新菜单', code: 'new-menu', items: [] });
    expect(result.data.id).toBe(20);
  });
});

describe('fetchUpdateContextMenu - 更新右键菜单', () => {
  it('should update successfully', async () => {
    mock.onPut(`${BASE_URL}/system-design/context-menu/1`).reply(200);

    await expect(fetchUpdateContextMenu(1, { name: '更新菜单' })).resolves.toBeDefined();
  });
});

describe('fetchDeleteContextMenu - 删除右键菜单', () => {
  it('should delete successfully', async () => {
    mock.onDelete(`${BASE_URL}/system-design/context-menu/1`).reply(200);

    await expect(fetchDeleteContextMenu(1)).resolves.toBeDefined();
  });
});

describe('fetchBatchDeleteContextMenu - 批量删除右键菜单', () => {
  it('should batch delete successfully', async () => {
    mock.onDelete(`${BASE_URL}/system-design/context-menu/batch`).reply(200);

    await expect(fetchBatchDeleteContextMenu([1, 2])).resolves.toBeDefined();
  });
});

describe('fetchGetPageDesignList - 获取页面设计列表', () => {
  it('should return page design list', async () => {
    const mockData = { rows: [{ id: 1, name: '页面A' }], total: 1, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/system-design/page/list`).reply(200, mockData);

    const result = await fetchGetPageDesignList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(1);
  });
});

describe('fetchSavePageDesign - 保存页面设计', () => {
  it('should save successfully', async () => {
    const mockData = { id: 5, name: '页面设计' };
    mock.onPost(`${BASE_URL}/system-design/page`).reply(200, mockData);

    const result = await fetchSavePageDesign({ name: '页面设计', code: 'page-1', layout: 'single', components: [] });
    expect(result.data.id).toBe(5);
  });
});

describe('fetchPreviewPageDesign - 预览页面设计', () => {
  it('should return preview content', async () => {
    const mockData = '<html>preview content</html>';
    mock.onGet(`${BASE_URL}/system-design/page/preview/1`).reply(200, mockData);

    const result = await fetchPreviewPageDesign(1);
    expect(result.data).toContain('preview');
  });
});
