/**
 * 租户管理 API 测试
 * @description 测试 modules/system/tenant.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetTenantList,
  fetchGetTenantDetail,
  fetchCreateTenant,
  fetchUpdateTenant,
  fetchBatchDeleteTenant,
  fetchChangeTenantStatus,
} from '@/service/api/system/tenant';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetTenantList - 获取租户列表', () => {
  it('should return tenant list', async () => {
    const mockData = {
      rows: [{ id: 1, tenantName: '租户1', tenantId: '000000' }],
      total: 10,
    };
    mock.onGet(`${BASE_URL}/system/tenant/list`).reply(200, mockData);

    const result = await fetchGetTenantList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(1);
  });

  it('should pass search params', async () => {
    mock.onGet(`${BASE_URL}/system/tenant/list`).reply(200, { rows: [], total: 0 });

    await fetchGetTenantList({ tenantName: '测试租户' });
    expect(mock.history.get[0].params.tenantName).toBe('测试租户');
  });
});

describe('fetchGetTenantDetail - 获取租户详情', () => {
  it('should return tenant detail', async () => {
    const mockData = {
      id: 1,
      tenantId: '000001',
      tenantName: '租户详情',
      status: '0',
    };
    mock.onGet(`${BASE_URL}/system/tenant/detail`).reply(200, mockData);

    const result = await fetchGetTenantDetail(1);
    expect(result.data.tenantName).toBe('租户详情');
  });

  it('should handle string id', async () => {
    const mockData = { id: 'tenant-001', tenantName: '测试' };
    mock.onGet(`${BASE_URL}/system/tenant/detail`).reply(200, mockData);

    const result = await fetchGetTenantDetail('tenant-001');
    expect(result.data.tenantName).toBe('测试');
  });
});

describe('fetchCreateTenant - 新增租户', () => {
  it('should create tenant successfully', async () => {
    mock.onPost(`${BASE_URL}/system/tenant`).reply(200, true);

    const data = { tenantName: '新租户', tenantId: '000002' };
    const result = await fetchCreateTenant(data);
    expect(result.data).toBe(true);
  });

  it('should include encryption headers', async () => {
    mock.onPost(`${BASE_URL}/system/tenant`).reply(200, true);

    const data = { tenantName: '加密租户' };
    await fetchCreateTenant(data);
    expect(mock.history.post[0].headers.isEncrypt).toBe(true);
    expect(mock.history.post[0].headers.repeatSubmit).toBe(false);
  });
});

describe('fetchUpdateTenant - 修改租户', () => {
  it('should update tenant successfully', async () => {
    mock.onPut(`${BASE_URL}/system/tenant`).reply(200, true);

    const data = { id: 1, tenantName: '已更新' };
    const result = await fetchUpdateTenant(data);
    expect(result.data).toBe(true);
  });
});

describe('fetchBatchDeleteTenant - 批量删除租户', () => {
  it('should delete tenants successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/tenant/1,2,3`).reply(200, true);

    const result = await fetchBatchDeleteTenant([1, 2, 3]);
    expect(result.data).toBe(true);
  });

  it('should handle single id', async () => {
    mock.onDelete(`${BASE_URL}/system/tenant/1`).reply(200, true);

    const result = await fetchBatchDeleteTenant([1]);
    expect(result.data).toBe(true);
  });
});

describe('fetchChangeTenantStatus - 修改租户状态', () => {
  it('should change tenant status successfully', async () => {
    mock.onPut(`${BASE_URL}/system/tenant/changeStatus`).reply(200, true);

    const data = { id: 1, status: '1' };
    const result = await fetchChangeTenantStatus(data);
    expect(result.data).toBe(true);
  });
});
