/**
 * 租户套餐 API 测试
 * @description 测试 modules/system/tenant-package.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetTenantPackageList,
  fetchGetTenantPackageDetail,
  fetchCreateTenantPackage,
  fetchUpdateTenantPackage,
  fetchBatchDeleteTenantPackage,
} from '@/service/api/system/tenant-package';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetTenantPackageList - 获取租户套餐列表', () => {
  it('should return tenant package list', async () => {
    const mockData = {
      rows: [{ id: 1, packageName: '基础版', packageType: 'basic' }],
      total: 10,
    };
    mock.onGet(`${BASE_URL}/system/tenant/package/list`).reply(200, mockData);

    const result = await fetchGetTenantPackageList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(1);
  });

  it('should pass search params', async () => {
    mock.onGet(`${BASE_URL}/system/tenant/package/list`).reply(200, { rows: [], total: 0 });

    await fetchGetTenantPackageList({ packageName: '高级版' });
    expect(mock.history.get[0].params.packageName).toBe('高级版');
  });
});

describe('fetchGetTenantPackageDetail - 获取租户套餐详情', () => {
  it('should return tenant package detail', async () => {
    const mockData = {
      id: 1,
      packageName: '企业版',
      packageType: 'enterprise',
      status: '0',
    };
    mock.onGet(`${BASE_URL}/system/tenant/package/detail`).reply(200, mockData);

    const result = await fetchGetTenantPackageDetail(1);
    expect(result.data.packageName).toBe('企业版');
  });

  it('should handle string id', async () => {
    const mockData = { id: 'pkg-001', packageName: '测试套餐' };
    mock.onGet(`${BASE_URL}/system/tenant/package/detail`).reply(200, mockData);

    const result = await fetchGetTenantPackageDetail('pkg-001');
    expect(result.data.packageName).toBe('测试套餐');
  });
});

describe('fetchCreateTenantPackage - 新增租户套餐', () => {
  it('should create tenant package successfully', async () => {
    mock.onPost(`${BASE_URL}/system/tenant/package`).reply(200, true);

    const data = { packageName: '新套餐', packageType: 'basic', menuIds: [1, 2, 3] };
    const result = await fetchCreateTenantPackage(data);
    expect(result.data).toBe(true);
  });

  it('should send correct data', async () => {
    mock.onPost(`${BASE_URL}/system/tenant/package`).reply(200, true);

    const data = { packageName: '测试套餐', status: '0' };
    await fetchCreateTenantPackage(data);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchUpdateTenantPackage - 修改租户套餐', () => {
  it('should update tenant package successfully', async () => {
    mock.onPut(`${BASE_URL}/system/tenant/package`).reply(200, true);

    const data = { id: 1, packageName: '已更新' };
    const result = await fetchUpdateTenantPackage(data);
    expect(result.data).toBe(true);
  });
});

describe('fetchBatchDeleteTenantPackage - 批量删除租户套餐', () => {
  it('should delete tenant packages successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/tenant/package/1,2,3`).reply(200, true);

    const result = await fetchBatchDeleteTenantPackage([1, 2, 3]);
    expect(result.data).toBe(true);
  });

  it('should handle single id', async () => {
    mock.onDelete(`${BASE_URL}/system/tenant/package/1`).reply(200, true);

    const result = await fetchBatchDeleteTenantPackage([1]);
    expect(result.data).toBe(true);
  });
});
