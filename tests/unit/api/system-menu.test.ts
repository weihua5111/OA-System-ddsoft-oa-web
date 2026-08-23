/**
 * 菜单管理 API 测试
 * @description 测试 system/menu.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetMenuList,
  fetchCreateMenu,
  fetchUpdateMenu,
  fetchDeleteMenu,
  fetchGetMenuTreeSelect,
  fetchGetRoleMenuTreeSelect,
  fetchGetTenantPackageMenuTreeSelect,
  fetchCascadeDeleteMenu,
  fetchCopyMenu,
} from '@/service/api/system/menu';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetMenuList - 获取菜单列表', () => {
  it('should return menu list', async () => {
    const mockData = [
      { menuId: 1, menuName: '系统管理', parentId: 0 },
      { menuId: 2, menuName: '用户管理', parentId: 1 },
    ];
    mock.onGet(`${BASE_URL}/system/menu/list`).reply(200, mockData);

    const result = await fetchGetMenuList();
    expect(result.data).toHaveLength(2);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/system/menu/list`).reply(200, []);

    await fetchGetMenuList({ menuName: '用户' });
    expect(mock.history.get[0].params.menuName).toBe('用户');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/system/menu/list`).reply(200, []);

    const result = await fetchGetMenuList();
    expect(result.data).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/system/menu/list`).reply(500, 'Server error');

    await expect(fetchGetMenuList()).rejects.toThrow();
  });
});

describe('fetchCreateMenu - 新增菜单', () => {
  it('should create menu successfully', async () => {
    mock.onPost(`${BASE_URL}/system/menu`).reply(200, true);

    await expect(fetchCreateMenu({
      menuName: '新菜单',
      parentId: 1,
      orderNum: 1,
      path: '/new',
    })).resolves.toBeDefined();
  });

  it('should send complete menu data', async () => {
    mock.onPost(`${BASE_URL}/system/menu`).reply(200, true);

    await fetchCreateMenu({
      menuName: '完整菜单',
      parentId: 0,
      orderNum: 1,
      path: '/complete',
      component: 'system/complete/index',
      menuType: 'C',
      visible: '0',
      status: '0',
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchUpdateMenu - 修改菜单', () => {
  it('should update menu successfully', async () => {
    mock.onPut(`${BASE_URL}/system/menu`).reply(200, true);

    await expect(fetchUpdateMenu({ menuId: 1, menuName: '已更新' })).resolves.toBeDefined();
  });

  it('should handle update error', async () => {
    mock.onPut(`${BASE_URL}/system/menu`).reply(400, 'Validation failed');

    await expect(fetchUpdateMenu({ menuId: 1, menuName: '' })).rejects.toThrow();
  });
});

describe('fetchDeleteMenu - 删除菜单', () => {
  it('should delete menu successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/menu/1`).reply(200, true);

    await expect(fetchDeleteMenu(1)).resolves.toBeDefined();
  });
});

describe('fetchGetMenuTreeSelect - 获取菜单树', () => {
  it('should return menu tree', async () => {
    const mockData = [
      { menuId: 1, menuName: '系统管理', children: [] },
      { menuId: 2, menuName: '用户管理', children: [{ menuId: 3, menuName: '用户列表' }] },
    ];
    mock.onGet(`${BASE_URL}/system/menu/treeselect`).reply(200, mockData);

    const result = await fetchGetMenuTreeSelect();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchGetRoleMenuTreeSelect - 获取角色菜单权限', () => {
  it('should return role menu tree select', async () => {
    const mockData = {
      checkedKeys: [1, 2, 3],
      menus: [
        { menuId: 1, menuName: '系统管理', children: [{ menuId: 2, menuName: '用户管理' }] },
      ],
    };
    mock.onGet(`${BASE_URL}/system/menu/roleMenuTreeselect/1`).reply(200, mockData);

    const result = await fetchGetRoleMenuTreeSelect(1);
    expect(result.data.checkedKeys).toHaveLength(3);
  });

  it('should pass roleId parameter', async () => {
    mock.onGet(`${BASE_URL}/system/menu/roleMenuTreeselect/123`).reply(200, { checkedKeys: [], menus: [] });

    await fetchGetRoleMenuTreeSelect(123);
    expect(mock.history.get[0].url).toContain('123');
  });
});

describe('fetchGetTenantPackageMenuTreeSelect - 获取租户套餐关联菜单', () => {
  it('should return tenant package menu tree', async () => {
    const mockData = {
      menus: [
        { menuId: 1, menuName: '全部菜单', children: [] },
      ],
    };
    mock.onGet(`${BASE_URL}/system/menu/tenantPackageMenuTreeselect/pkg-1`).reply(200, mockData);

    const result = await fetchGetTenantPackageMenuTreeSelect('pkg-1');
    expect(result.data.menus).toBeDefined();
  });
});

describe('fetchCascadeDeleteMenu - 级联删除菜单', () => {
  it('should cascade delete successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/menu/cascade/1,2,3`).reply(200, true);

    await expect(fetchCascadeDeleteMenu([1, 2, 3])).resolves.toBeDefined();
  });

  it('should send comma-separated ids', async () => {
    mock.onDelete(`${BASE_URL}/system/menu/cascade/1,2`).reply(200, true);

    await fetchCascadeDeleteMenu(['1', '2']);
    expect(mock.history.delete[0].url).toContain('1,2');
  });
});

describe('fetchCopyMenu - 复制菜单', () => {
  it('should copy menu successfully', async () => {
    const mockData = { menuId: 10, menuName: '复制菜单' };
    mock.onPost(`${BASE_URL}/system/menu/copy/1`).reply(200, mockData);

    const result = await fetchCopyMenu(1, { newName: '复制菜单' });
    expect(result.data.menuId).toBe(10);
  });

  it('should pass new name parameter', async () => {
    mock.onPost(`${BASE_URL}/system/menu/copy/1`).reply(200, {});

    await fetchCopyMenu(1, { newName: '新名称' });
    expect(mock.history.post[0].data).toContain('新名称');
  });

  it('should work without new name', async () => {
    mock.onPost(`${BASE_URL}/system/menu/copy/1`).reply(200, {});

    await fetchCopyMenu(1);
    expect(mock.history.post[0].data).toBeDefined();
  });
});
