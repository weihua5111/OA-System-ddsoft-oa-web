/**
 * 菜单扩展/API 测试
 * @description 测试 system/menu-extend.ts、menu-badge.ts、menu-verify.ts、menu-type.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import { fetchGetMenuExtendConfig, fetchSaveMenuExtendConfig } from '@/service/api/system/menu-extend';
import {
  fetchBatchGetBadgeCount,
  fetchBatchRefreshBadge,
  fetchClearAllBadgeCache,
  fetchClearBadgeCache,
  fetchGetBadgeConfig,
  fetchRefreshBadge,
  fetchUpdateBadgeConfig
} from '@/service/api/system/menu-badge';
import {
  fetchBatchVerifyStatus,
  fetchClearAllVerifyCache,
  fetchClearVerifyCache,
  fetchGetMenuVerifyConfig,
  fetchGetVerifyStatus,
  fetchPasswordVerify,
  fetchSaveMenuVerifyConfig
} from '@/service/api/system/menu-verify';
import {
  fetchBatchDeleteMenuTypes,
  fetchCopyMenuType,
  fetchCreateMenuType,
  fetchDeleteMenuType,
  fetchGetAllMenuTypes,
  fetchGetDefaultMenuType,
  fetchGetMenuTypeList,
  fetchSetDefaultMenuType,
  fetchUpdateMenuType
} from '@/service/api/system/menu-type';

const BASE_URL = '/api';
let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('菜单扩展配置', () => {
  it('fetchGetMenuExtendConfig - 获取菜单扩展配置', async () => {
    const mockData = { menuId: '1', extends: [] };
    mock.onGet(`${BASE_URL}/system/menu/verify/config/1`).reply(200, mockData);
    const result = await fetchGetMenuExtendConfig('1');
    expect(result.data.menuId).toBe('1');
  });

  it('fetchSaveMenuExtendConfig - 保存菜单扩展配置', async () => {
    mock.onPost(`${BASE_URL}/system/menu/verify/config`).reply(200, true);
    const result = await fetchSaveMenuExtendConfig({ menuId: '1', extends: [] });
    expect(result.data).toBe(true);
  });
});

describe('菜单徽章', () => {
  it('fetchBatchGetBadgeCount - 批量获取徽章数量', async () => {
    const mockData = [
      { menuId: '1', count: 5 },
      { menuId: '2', count: 3 }
    ];
    mock.onPost(`${BASE_URL}/system/menu/badge/count`).reply(200, mockData);
    const result = await fetchBatchGetBadgeCount(['1', '2']);
    expect(result.data).toHaveLength(2);
  });

  it('fetchRefreshBadge - 刷新单个徽章', async () => {
    mock.onPost(`${BASE_URL}/system/menu/badge/refresh/1`).reply(200, { count: 10 });
    const result = await fetchRefreshBadge('1');
    expect(result.data.count).toBe(10);
  });

  it('fetchBatchRefreshBadge - 批量刷新徽章', async () => {
    mock.onPost(`${BASE_URL}/system/menu/badge/refresh-batch`).reply(200, true);
    const result = await fetchBatchRefreshBadge(['1', '2', '3']);
    expect(result.data).toBe(true);
  });

  it('fetchClearBadgeCache - 清除徽章缓存', async () => {
    mock.onDelete(`${BASE_URL}/system/menu/badge/cache/1`).reply(200, true);
    const result = await fetchClearBadgeCache('1');
    expect(result.data).toBe(true);
  });

  it('fetchClearAllBadgeCache - 清除所有徽章缓存', async () => {
    mock.onDelete(`${BASE_URL}/system/menu/badge/cache/batch`).reply(200, true);
    const result = await fetchClearAllBadgeCache();
    expect(result.data).toBe(true);
  });

  it('fetchUpdateBadgeConfig - 更新徽章配置', async () => {
    mock.onPut(`${BASE_URL}/system/menu/badge/config`).reply(200, true);
    const result = await fetchUpdateBadgeConfig({ menuId: '1', enabled: true, maxCount: 99 });
    expect(result.data).toBe(true);
  });

  it('fetchGetBadgeConfig - 获取徽章配置', async () => {
    const mockData = { menuId: '1', enabled: true, maxCount: 99 };
    mock.onGet(`${BASE_URL}/system/menu/badge/config/1`).reply(200, mockData);
    const result = await fetchGetBadgeConfig('1');
    expect(result.data.enabled).toBe(true);
  });
});

describe('菜单校验', () => {
  it('fetchGetVerifyStatus - 获取校验状态', async () => {
    const mockData = { verified: true, expireTime: '2024-12-31' };
    mock.onGet(`${BASE_URL}/system/menu/verify/status/1`).reply(200, mockData);
    const result = await fetchGetVerifyStatus('1');
    expect(result.data.verified).toBe(true);
  });

  it('fetchBatchVerifyStatus - 批量获取校验状态', async () => {
    const mockData = [{ menuId: '1', verified: true }];
    mock.onPost(`${BASE_URL}/system/menu/verify/batch-status`).reply(200, mockData);
    const result = await fetchBatchVerifyStatus(['1', '2']);
    expect(result.data).toHaveLength(1);
  });

  it('fetchPasswordVerify - 密码校验', async () => {
    const mockData = { success: true };
    mock.onPost(`${BASE_URL}/system/menu/verify/password`).reply(200, mockData);
    const result = await fetchPasswordVerify({ menuId: '1', password: 'testpass123' });
    expect(result.data.success).toBe(true);
  });

  it('fetchClearVerifyCache - 清除校验缓存', async () => {
    mock.onDelete(`${BASE_URL}/system/menu/verify/cache/1`).reply(200, true);
    const result = await fetchClearVerifyCache('1');
    expect(result.data).toBe(true);
  });

  it('fetchClearAllVerifyCache - 清除所有校验缓存', async () => {
    mock.onDelete(`${BASE_URL}/system/menu/verify/cache-all`).reply(200, true);
    const result = await fetchClearAllVerifyCache();
    expect(result.data).toBe(true);
  });

  it('fetchGetMenuVerifyConfig - 获取菜单校验配置', async () => {
    const mockData = { menuId: '1', verifyType: 'password', enabled: true };
    mock.onGet(`${BASE_URL}/system/menu/verify/config/1`).reply(200, mockData);
    const result = await fetchGetMenuVerifyConfig('1');
    expect(result.data.verifyType).toBe('password');
  });

  it('fetchSaveMenuVerifyConfig - 保存菜单校验配置', async () => {
    mock.onPost(`${BASE_URL}/system/menu/verify/config`).reply(200, true);
    const result = await fetchSaveMenuVerifyConfig({ menuId: '1', verifyType: 'password', enabled: true });
    expect(result.data).toBe(true);
  });
});

describe('菜单类型', () => {
  it('fetchGetMenuTypeList - 获取菜单类型列表', async () => {
    const mockData = [
      { typeId: '1', typeName: '顶部菜单' },
      { typeId: '2', typeName: '侧边菜单' }
    ];
    mock.onGet(`${BASE_URL}/sys/menu/type/list`).reply(200, mockData);
    const result = await fetchGetMenuTypeList();
    expect(result.data).toHaveLength(2);
  });

  it('fetchGetAllMenuTypes - 获取所有菜单类型', async () => {
    const mockData = [{ typeId: '1', typeName: '顶部菜单' }];
    mock.onGet(`${BASE_URL}/sys/menu/type/all`).reply(200, mockData);
    const result = await fetchGetAllMenuTypes();
    expect(result.data).toHaveLength(1);
  });

  it('fetchGetDefaultMenuType - 获取默认菜单类型', async () => {
    const mockData = { typeId: 'default', typeName: '默认菜单' };
    mock.onGet(`${BASE_URL}/sys/menu/type/default`).reply(200, mockData);
    const result = await fetchGetDefaultMenuType();
    expect(result.data.typeId).toBe('default');
  });

  it('fetchCreateMenuType - 创建菜单类型', async () => {
    mock.onPost(`${BASE_URL}/sys/menu/type`).reply(200, { typeId: 'new-type' });
    const result = await fetchCreateMenuType({ typeName: '新菜单类型' });
    expect(result.data.typeId).toBe('new-type');
  });

  it('fetchUpdateMenuType - 更新菜单类型', async () => {
    mock.onPut(`${BASE_URL}/sys/menu/type`).reply(200, true);
    const result = await fetchUpdateMenuType({ typeId: '1', typeName: '已更新' });
    expect(result.data).toBe(true);
  });

  it('fetchDeleteMenuType - 删除菜单类型', async () => {
    mock.onDelete(`${BASE_URL}/sys/menu/type/1`).reply(200, true);
    const result = await fetchDeleteMenuType('1');
    expect(result.data).toBe(true);
  });

  it('fetchBatchDeleteMenuTypes - 批量删除菜单类型', async () => {
    mock.onDelete(`${BASE_URL}/sys/menu/type/batch`).reply(200, true);
    const result = await fetchBatchDeleteMenuTypes(['1', '2']);
    expect(result.data).toBe(true);
  });

  it('fetchSetDefaultMenuType - 设置默认菜单类型', async () => {
    mock.onPut(`${BASE_URL}/sys/menu/type/default/1`).reply(200, true);
    const result = await fetchSetDefaultMenuType('1');
    expect(result.data).toBe(true);
  });

  it('fetchCopyMenuType - 复制菜单类型', async () => {
    mock.onPost(`${BASE_URL}/sys/menu/type/copy/1`).reply(200, { typeId: 'copy-type' });
    const result = await fetchCopyMenuType('1');
    expect(result.data.typeId).toBe('copy-type');
  });
});
