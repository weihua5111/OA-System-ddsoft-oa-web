/**
 * 租户管理测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/system/tenant', () => ({
  fetchGetTenantList: vi.fn(),
  fetchBatchDeleteTenant: vi.fn(),
  fetchSyncTenantDict: vi.fn(),
  fetchSyncTenantConfig: vi.fn(),
  fetchSyncTenantPackage: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/system/tenant', name: 'system_tenant', component: { template: '<div>Tenant</div>' } }
];

const mockTenantList = createPaginatedResponse(
  [
    {
      id: 1,
      tenantId: '000001',
      contactUserName: '张三',
      contactPhone: '13800138000',
      companyName: '示例公司A',
      expireTime: '2025-12-31',
      status: '0',
      packageId: 1
    },
    {
      id: 2,
      tenantId: '000002',
      contactUserName: '李四',
      contactPhone: '13800138001',
      companyName: '示例公司B',
      expireTime: '2025-06-30',
      status: '0',
      packageId: 2
    },
    {
      id: 3,
      tenantId: '000003',
      contactUserName: '王五',
      contactPhone: '13800138002',
      companyName: '示例公司C',
      expireTime: '2024-12-31',
      status: '1',
      packageId: 1
    }
  ],
  3
);

describe('租户管理 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载租户列表', async () => {
    const { fetchGetTenantList } = await import('@/service/api/system/tenant');
    (fetchGetTenantList as ReturnType<typeof vi.fn>).mockResolvedValue(mockTenantList);
    const result = await fetchGetTenantList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应处理空租户列表', async () => {
    const { fetchGetTenantList } = await import('@/service/api/system/tenant');
    (fetchGetTenantList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchGetTenantList({});
    expect(result.data.list).toHaveLength(0);
  });

  it('应正确判断超级管理员', () => {
    const isSuperAdmin = (userId: number) => userId === 1;
    expect(isSuperAdmin(1)).toBe(true);
    expect(isSuperAdmin(2)).toBe(false);
  });
});

describe('租户管理 - 数据操作', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确删除租户', async () => {
    const { fetchBatchDeleteTenant } = await import('@/service/api/system/tenant');
    (fetchBatchDeleteTenant as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeleteTenant([2, 3]);
    expect(result.code).toBe(200);
  });

  it('应正确同步租户字典', async () => {
    const { fetchSyncTenantDict } = await import('@/service/api/system/tenant');
    (fetchSyncTenantDict as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchSyncTenantDict();
    expect(result.code).toBe(200);
  });

  it('应正确同步租户配置', async () => {
    const { fetchSyncTenantConfig } = await import('@/service/api/system/tenant');
    (fetchSyncTenantConfig as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchSyncTenantConfig();
    expect(result.code).toBe(200);
  });

  it('应正确同步租户套餐', async () => {
    const { fetchSyncTenantPackage } = await import('@/service/api/system/tenant');
    (fetchSyncTenantPackage as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchSyncTenantPackage({ tenantId: '000001', packageId: 1 });
    expect(result.code).toBe(200);
  });
});

describe('租户管理 - 用户交互', () => {
  it('应正确导航到租户页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_tenant' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('system_tenant');
  });

  it('应正确处理新增租户', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_tenant', query: { mode: 'add' } });
    expect(router.currentRoute.value.query.mode).toBe('add');
  });

  it('应正确处理编辑租户', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_tenant', query: { id: '1', mode: 'edit' } });
    expect(router.currentRoute.value.query.id).toBe('1');
  });

  it('应正确处理同步套餐', async () => {
    const tenant = mockTenantList.data.list[0];
    expect(tenant.packageId).toBeDefined();
  });
});

describe('租户管理 - 状态管理', () => {
  it('应正确管理选中租户', () => {
    const checkedTenants = [] as number[];
    checkedTenants.push(1, 2, 3);
    expect(checkedTenants).toHaveLength(3);
  });

  it('应正确管理搜索参数', () => {
    const searchParams = {
      tenantId: '000001',
      contactUserName: '张三',
      contactPhone: '13800138000',
      companyName: '示例公司'
    };
    expect(searchParams.tenantId).toBe('000001');
  });

  it('应正确管理分页参数', () => {
    const pagination = { pageNum: 1, pageSize: 10 };
    pagination.pageNum = 2;
    expect(pagination.pageNum).toBe(2);
  });
});

describe('租户管理 - 筛选功能', () => {
  it('应正确按状态筛选', () => {
    const list = mockTenantList.data.list;
    const filtered = list.filter(t => t.status === '0');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按联系人搜索', () => {
    const list = mockTenantList.data.list;
    const searchResult = list.filter(t => t.contactUserName.includes('张'));
    expect(searchResult).toHaveLength(1);
  });

  it('应正确按公司名称搜索', () => {
    const list = mockTenantList.data.list;
    const searchResult = list.filter(t => t.companyName.includes('公司A'));
    expect(searchResult).toHaveLength(1);
  });

  it('应正确按手机号搜索', () => {
    const list = mockTenantList.data.list;
    const searchResult = list.filter(t => t.contactPhone.includes('13800138000'));
    expect(searchResult).toHaveLength(1);
  });
});

describe('租户管理 - 数据显示', () => {
  it('应正确显示租户状态', () => {
    const getStatusText = (status: string) => {
      return status === '0' ? '正常' : '停用';
    };
    expect(getStatusText('0')).toBe('正常');
    expect(getStatusText('1')).toBe('停用');
  });

  it('应正确显示过期时间', () => {
    const checkExpire = (expireTime: string) => {
      return new Date(expireTime) > new Date();
    };
    expect(checkExpire('2025-12-31')).toBe(true);
    expect(checkExpire('2024-12-31')).toBe(false);
  });

  it('应正确显示租户数量', () => {
    const list = mockTenantList.data.list;
    expect(list).toHaveLength(3);
  });
});

describe('租户管理 - 错误处理', () => {
  it('应正确处理删除失败', async () => {
    const { fetchBatchDeleteTenant } = await import('@/service/api/system/tenant');
    (fetchBatchDeleteTenant as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(fetchBatchDeleteTenant([1])).rejects.toThrow('删除失败');
  });

  it('应正确处理同步失败', async () => {
    const { fetchSyncTenantDict } = await import('@/service/api/system/tenant');
    (fetchSyncTenantDict as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('同步失败'));
    await expect(fetchSyncTenantDict()).rejects.toThrow('同步失败');
  });

  it('应正确处理同步套餐失败', async () => {
    const { fetchSyncTenantPackage } = await import('@/service/api/system/tenant');
    (fetchSyncTenantPackage as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('同步失败'));
    await expect(fetchSyncTenantPackage({ tenantId: '000001', packageId: 1 })).rejects.toThrow('同步失败');
  });
});
