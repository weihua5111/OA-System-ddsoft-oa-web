/**
 * 菜单管理 API 测试
 * @description 测试 system/menu-admin.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetMenuTypeList,
  fetchGetMenuVList,
  fetchAddMenuType,
  fetchDeleteMenuType,
  fetchGetMenuByMenuType,
  fetchGetAllMenus,
  fetchGetMenu,
  fetchSaveMenuNode,
  fetchDeleteMenu,
  fetchCopyMenuType,
  fetchUpdateSort,
  fetchGetMenuTypeConfigs,
  fetchSaveMenuTypeConfigs,
  fetchGetVerifyType,
  fetchVerifyPassword,
  fetchGetVerifyStatus,
  fetchBatchGetVerifyStatus,
  fetchClearVerifyCache,
  fetchClearAllVerifyCache,
  fetchGetMenuExtendConfig,
  fetchSaveMenuExtendConfig,
  fetchGetMenuStyleConfig,
  fetchSaveMenuStyleConfig,
  fetchGetMenuList,
  fetchExportMenuConfig,
  fetchImportMenuConfig,
  VerifyType,
} from '@/service/api/system/menu-admin';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

describe('fetchGetMenuTypeList - 获取菜单类型列表', () => {
  it('should return menu type list', async () => {
    const mockData = [
      { id: '1', name: '类型A', sortOrder: 1 },
      { id: '2', name: '类型B', sortOrder: 2 },
    ];
    mock.onPost(`${BASE_URL}/sys/menu/getMenuType`).reply(200, mockData);

    const result = await fetchGetMenuTypeList();
    expect(result.data).toHaveLength(2);
  });

  it('should pass id parameter', async () => {
    mock.onPost(`${BASE_URL}/sys/menu/getMenuType`).reply(200, []);

    await fetchGetMenuTypeList({ id: 'type-1' });
    expect(mock.history.post[0].data).toContain('type-1');
  });
});

describe('fetchGetMenuVList - 获取菜单类型列表V2', () => {
  it('should return paginated menu list', async () => {
    const mockData = {
      records: [{ id: '1', name: '菜单1' }],
      total: 1,
    };
    mock.onPost(`${BASE_URL}/sys/menu/v2/getMenuType`).reply(200, mockData);

    const result = await fetchGetMenuVList({ pageNo: 1, pageSize: 10 });
    expect(result.data.records).toHaveLength(1);
  });
});

describe('fetchAddMenuType - 新增菜单类型', () => {
  it('should add menu type successfully', async () => {
    mock.onPost(`${BASE_URL}/sys/menu/addMenuType`).reply(200, 'new-type-id');

    const result = await fetchAddMenuType({ name: '新类型', sortOrder: 1 });
    expect(result.data).toBe('new-type-id');
  });

  it('should send complete menu type data', async () => {
    mock.onPost(`${BASE_URL}/sys/menu/addMenuType`).reply(200, 'id');

    await fetchAddMenuType({
      name: '完整类型',
      sortOrder: 5,
      color: '#ff0000',
      fontSize: '14px',
    });
    expect(mock.history.post[0].data).toContain('完整类型');
  });
});

describe('fetchDeleteMenuType - 删除菜单类型', () => {
  it('should delete menu type successfully', async () => {
    mock.onPost(`${BASE_URL}/sys/menu/delMenuType`).reply(200, true);

    const result = await fetchDeleteMenuType('type-1', 'password123');
    expect(result.data).toBe(true);
  });

  it('should handle delete without password', async () => {
    mock.onPost(`${BASE_URL}/sys/menu/delMenuType`).reply(200, true);

    await fetchDeleteMenuType('type-2');
    expect(mock.history.post[0].data).toContain('"password":null');
  });
});

describe('fetchGetMenuByMenuType - 根据菜单类型获取菜单', () => {
  it('should return menu list by type', async () => {
    const mockData = [
      { id: '1', name: '菜单A', level: 1 },
      { id: '2', name: '菜单B', level: 2 },
    ];
    mock.onGet(`${BASE_URL}/menu/getMenuByMenuType`).reply(200, mockData);

    const result = await fetchGetMenuByMenuType('type-a');
    expect(result.data).toHaveLength(2);
  });

  it('should pass additional params', async () => {
    mock.onGet(`${BASE_URL}/menu/getMenuByMenuType`).reply(200, []);

    await fetchGetMenuByMenuType('type-b', { parentId: 100, isShow: 1 });
    expect(mock.history.get[0].params.menuType).toBe('type-b');
  });
});

describe('fetchGetAllMenus - 获取所有菜单', () => {
  it('should return all menus', async () => {
    const mockData = [
      { id: '1', name: '菜单1', children: [] },
      { id: '2', name: '菜单2', children: [{ id: '3', name: '子菜单' }] },
    ];
    mock.onGet(`${BASE_URL}/sys/menu/getAllMenus`).reply(200, mockData);

    const result = await fetchGetAllMenus();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchGetMenu - 获取菜单详情', () => {
  it('should return menu detail', async () => {
    const mockData = { id: '1', name: '菜单详情', url: '/home' };
    mock.onGet(`${BASE_URL}/menu/getMenu`).reply(200, mockData);

    const result = await fetchGetMenu('1');
    expect(result.data.name).toBe('菜单详情');
  });
});

describe('fetchSaveMenuNode - 保存菜单节点', () => {
  it('should save menu node successfully', async () => {
    mock.onPost(`${BASE_URL}/menu/save`).reply(200, true);

    const result = await fetchSaveMenuNode({ name: '新菜单', url: '/new' });
    expect(result.data).toBe(true);
  });
});

describe('fetchDeleteMenu - 删除菜单', () => {
  it('should delete menu successfully', async () => {
    mock.onPost(`${BASE_URL}/sys/menu/delMenu`).reply(200, true);

    const result = await fetchDeleteMenu('menu-1');
    expect(result.data).toBe(true);
  });
});

describe('fetchCopyMenuType - 复制菜单类型', () => {
  it('should copy menu type successfully', async () => {
    mock.onGet(`${BASE_URL}/sys/menu/copyAddMenuType`).reply(200, true);

    const result = await fetchCopyMenuType('type-1', '新类型名称');
    expect(result.data).toBe(true);
  });
});

describe('fetchUpdateSort - 更新菜单排序', () => {
  it('should update sort successfully', async () => {
    mock.onPost(`${BASE_URL}/menu/updateSort`).reply(200, true);

    const result = await fetchUpdateSort('menu-1', 5);
    expect(result.data).toBe(true);
  });
});

describe('fetchGetMenuTypeConfigs - 获取菜单类型配置', () => {
  it('should return all configs', async () => {
    const mockData = [{ key: 'config1' }, { key: 'config2' }];
    mock.onGet(`${BASE_URL}/sys/menuTypeConfig/getAllConfigs`).reply(200, mockData);

    const result = await fetchGetMenuTypeConfigs();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchSaveMenuTypeConfigs - 保存菜单类型配置', () => {
  it('should save configs successfully', async () => {
    mock.onPost(`${BASE_URL}/sys/menuTypeConfig/saveConfigs`).reply(200, true);

    const result = await fetchSaveMenuTypeConfigs([{ key: 'value' }]);
    expect(result.data).toBe(true);
  });
});

describe('fetchGetVerifyType - 获取验证类型', () => {
  it('should return verify type', async () => {
    mock.onGet(`${BASE_URL}/sys/menu/verify/type`).reply(200, { verifyType: VerifyType.PASSWORD });

    const result = await fetchGetVerifyType({ menuId: 'menu-1' });
    expect(result.data.verifyType).toBe(VerifyType.PASSWORD);
  });
});

describe('fetchVerifyPassword - 密码验证', () => {
  it('should verify password successfully', async () => {
    const mockData = { menuId: '1', verified: true, needVerify: false };
    mock.onPost(`${BASE_URL}/sys/menu/verify/password`).reply(200, mockData);

    const result = await fetchVerifyPassword({ menuId: '1', password: 'correct' });
    expect(result.data.verified).toBe(true);
  });
});

describe('fetchGetVerifyStatus - 获取验证状态', () => {
  it('should return verify status', async () => {
    const mockData = { menuId: '1', verified: true, verifyType: VerifyType.NONE };
    mock.onGet(`${BASE_URL}/sys/menu/verify/status/1`).reply(200, mockData);

    const result = await fetchGetVerifyStatus('1');
    expect(result.data.menuId).toBe('1');
  });
});

describe('fetchBatchGetVerifyStatus - 批量获取验证状态', () => {
  it('should return batch status', async () => {
    const mockData = { '1': true, '2': false, '3': true };
    mock.onPost(`${BASE_URL}/sys/menu/verify/batch-status`).reply(200, mockData);

    const result = await fetchBatchGetVerifyStatus(['1', '2', '3']);
    expect(Object.keys(result.data)).toHaveLength(3);
  });
});

describe('fetchClearVerifyCache - 清除验证缓存', () => {
  it('should clear cache successfully', async () => {
    mock.onDelete(`${BASE_URL}/sys/menu/verify/cache/1`).reply(200, true);

    const result = await fetchClearVerifyCache('1');
    expect(result.data).toBe(true);
  });
});

describe('fetchClearAllVerifyCache - 清除所有验证缓存', () => {
  it('should clear all cache successfully', async () => {
    mock.onDelete(`${BASE_URL}/sys/menu/verify/cache-all`).reply(200, true);

    const result = await fetchClearAllVerifyCache();
    expect(result.data).toBe(true);
  });
});

describe('fetchGetMenuExtendConfig - 获取菜单扩展配置', () => {
  it('should return extend config', async () => {
    const mockData = { menuId: '1', verifyType: VerifyType.PASSWORD };
    mock.onGet(`${BASE_URL}/sys/menu/verify/config/1`).reply(200, mockData);

    const result = await fetchGetMenuExtendConfig('1');
    expect(result.data.menuId).toBe('1');
  });
});

describe('fetchSaveMenuExtendConfig - 保存菜单扩展配置', () => {
  it('should save extend config successfully', async () => {
    mock.onPost(`${BASE_URL}/sys/menu/verify/config`).reply(200, true);

    const result = await fetchSaveMenuExtendConfig({
      menuId: '1',
      verifyType: VerifyType.USER,
    });
    expect(result.data).toBe(true);
  });
});

describe('fetchGetMenuStyleConfig - 获取菜单样式配置', () => {
  it('should return style config', async () => {
    const mockData = { selectedColor: '#ff0000', fontSize: '16px' };
    mock.onGet(`${BASE_URL}/sys/menu/style/config/1`).reply(200, mockData);

    const result = await fetchGetMenuStyleConfig('1');
    expect(result.data.selectedColor).toBe('#ff0000');
  });
});

describe('fetchSaveMenuStyleConfig - 保存菜单样式配置', () => {
  it('should save style config successfully', async () => {
    mock.onPost(`${BASE_URL}/sys/menu/style/config`).reply(200, true);

    const result = await fetchSaveMenuStyleConfig({ selectedColor: '#00ff00' });
    expect(result.data).toBe(true);
  });
});

describe('fetchGetMenuList - 获取菜单列表', () => {
  it('should return paginated menu list', async () => {
    const mockData = {
      total: 10,
      records: [{ id: '1', name: '菜单1' }],
    };
    mock.onGet(`${BASE_URL}/sys/menu/list`).reply(200, mockData);

    const result = await fetchGetMenuList({ pageNo: 1, pageSize: 10 });
    expect(result.data.total).toBe(10);
  });
});

describe('fetchExportMenuConfig - 导出菜单配置', () => {
  it('should return blob data', async () => {
    const blobData = new Blob(['menu config data'], { type: 'application/json' });
    mock.onPost(`${BASE_URL}/sys/menu/export`).reply(200, blobData);

    const result = await fetchExportMenuConfig('type-1');
    expect(result.data).toBeInstanceOf(Blob);
  });
});
