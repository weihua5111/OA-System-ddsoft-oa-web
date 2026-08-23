/**
 * 右键菜单 API 测试
 * @description 测试 system/context-menu.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetContextMenuList,
  fetchGetContextMenuDetail,
  fetchCreateContextMenu,
  fetchUpdateContextMenu,
  fetchDeleteContextMenu,
  fetchBatchDeleteContextMenu,
  fetchGetContextMenuItems,
  fetchCreateContextMenuItem,
  fetchUpdateContextMenuItem,
  fetchDeleteContextMenuItem,
  fetchUpdateContextMenuItemOrder,
} from '@/service/api/system/context-menu';

const BASE_URL = '/api';
let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('右键菜单 CRUD', () => {
  it('fetchGetContextMenuList - 获取菜单列表', async () => {
    const mockData = [{ id: '1', name: '右键菜单', icon: 'icon-1' }];
    mock.onGet(`${BASE_URL}/system/menu/context-menu/list`).reply(200, mockData);
    const result = await fetchGetContextMenuList();
    expect(result.data).toHaveLength(1);
  });

  it('fetchGetContextMenuDetail - 获取菜单详情', async () => {
    const mockData = { id: '1', name: '右键菜单', items: [] };
    mock.onGet(`${BASE_URL}/system/menu/context-menu/1`).reply(200, mockData);
    const result = await fetchGetContextMenuDetail('1');
    expect(result.data.name).toBe('右键菜单');
  });

  it('fetchCreateContextMenu - 创建菜单', async () => {
    mock.onPost(`${BASE_URL}/system/menu/context-menu`).reply(200, { id: 'new-id' });
    const result = await fetchCreateContextMenu({ name: '新菜单', type: 'custom' });
    expect(result.data.id).toBe('new-id');
  });

  it('fetchUpdateContextMenu - 更新菜单', async () => {
    mock.onPut(`${BASE_URL}/system/menu/context-menu/1`).reply(200, true);
    const result = await fetchUpdateContextMenu({ id: '1', name: '已更新' });
    expect(result.data).toBe(true);
  });

  it('fetchDeleteContextMenu - 删除菜单', async () => {
    mock.onDelete(`${BASE_URL}/system/menu/context-menu/1`).reply(200, true);
    const result = await fetchDeleteContextMenu('1');
    expect(result.data).toBe(true);
  });

  it('fetchBatchDeleteContextMenu - 批量删除菜单', async () => {
    mock.onDelete(`${BASE_URL}/system/menu/context-menu/batch/1,2,3`).reply(200, true);
    const result = await fetchBatchDeleteContextMenu(['1', '2', '3']);
    expect(result.data).toBe(true);
  });
});

describe('菜单项管理', () => {
  it('fetchGetContextMenuItems - 获取菜单项列表', async () => {
    const mockData = [{ id: 'item-1', name: '菜单项1', icon: 'edit' }];
    mock.onGet(`${BASE_URL}/system/menu/context-menu/1/items`).reply(200, mockData);
    const result = await fetchGetContextMenuItems('1');
    expect(result.data).toHaveLength(1);
  });

  it('fetchCreateContextMenuItem - 创建菜单项', async () => {
    mock.onPost(`${BASE_URL}/system/menu/context-menu/1/items`).reply(200, { id: 'item-new' });
    const result = await fetchCreateContextMenuItem('1', { name: '新菜单项', action: 'edit' });
    expect(result.data.id).toBe('item-new');
  });

  it('fetchUpdateContextMenuItem - 更新菜单项', async () => {
    mock.onPut(`${BASE_URL}/system/menu/context-menu/items/item-1`).reply(200, true);
    const result = await fetchUpdateContextMenuItem('item-1', { name: '已更新' });
    expect(result.data).toBe(true);
  });

  it('fetchDeleteContextMenuItem - 删除菜单项', async () => {
    mock.onDelete(`${BASE_URL}/system/menu/context-menu/items/item-1`).reply(200, true);
    const result = await fetchDeleteContextMenuItem('item-1');
    expect(result.data).toBe(true);
  });

  it('fetchUpdateContextMenuItemOrder - 更新菜单项顺序', async () => {
    mock.onPut(`${BASE_URL}/system/menu/context-menu/1/items/order`).reply(200, true);
    const result = await fetchUpdateContextMenuItemOrder('1', ['item-3', 'item-1', 'item-2']);
    expect(result.data).toBe(true);
  });
});
