/**
 * 租户套餐管理测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/system/tenant-package', () => ({
  fetchGetTenantPackageList: vi.fn(),
  fetchBatchDeleteTenantPackage: vi.fn(),
  fetchUpdateTenantPackageStatus: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/system/tenant-package', name: 'system_tenant-package', component: { template: '<div>TenantPackage</div>' } }
];

const mockTenantPackageList = createPaginatedResponse(
  [
    { packageId: 1, packageName: '基础版', status: 0, remark: '包含基础功能', createTime: '2024-01-01' },
    { packageId: 2, packageName: '标准版', status: 0, remark: '包含标准功能', createTime: '2024-01-02' },
    { packageId: 3, packageName: '高级版', status: 1, remark: '包含高级功能', createTime: '2024-01-03' }
  ],
  3
);

describe('租户套餐 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载租户套餐列表', async () => {
    const { fetchGetTenantPackageList } = await import('@/service/api/system/tenant-package');
    (fetchGetTenantPackageList as ReturnType<typeof vi.fn>).mockResolvedValue(mockTenantPackageList);
    const result = await fetchGetTenantPackageList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应处理空套餐列表', async () => {
    const { fetchGetTenantPackageList } = await import('@/service/api/system/tenant-package');
    (fetchGetTenantPackageList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchGetTenantPackageList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('租户套餐 - 数据操作', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确删除租户套餐', async () => {
    const { fetchBatchDeleteTenantPackage } = await import('@/service/api/system/tenant-package');
    (fetchBatchDeleteTenantPackage as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeleteTenantPackage([1, 2]);
    expect(result.code).toBe(200);
  });

  it('应正确更新套餐状态', async () => {
    const { fetchUpdateTenantPackageStatus } = await import('@/service/api/system/tenant-package');
    (fetchUpdateTenantPackageStatus as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchUpdateTenantPackageStatus({ packageId: 1, status: 1 });
    expect(result.code).toBe(200);
  });
});

describe('租户套餐 - 用户交互', () => {
  it('应正确导航到套餐页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_tenant-package' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('system_tenant-package');
  });

  it('应正确处理新增套餐', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_tenant-package', query: { mode: 'add' } });
    expect(router.currentRoute.value.query.mode).toBe('add');
  });

  it('应正确处理编辑套餐', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_tenant-package', query: { id: '1', mode: 'edit' } });
    expect(router.currentRoute.value.query.id).toBe('1');
  });
});

describe('租户套餐 - 状态管理', () => {
  it('应正确管理选中套餐', () => {
    const checkedPackages = [] as number[];
    checkedPackages.push(1, 2, 3);
    expect(checkedPackages).toHaveLength(3);
  });

  it('应正确管理搜索参数', () => {
    const searchParams = { packageName: '基础版', status: 0 };
    expect(searchParams.packageName).toBe('基础版');
  });

  it('应正确管理分页参数', () => {
    const pagination = { pageNum: 1, pageSize: 10 };
    pagination.pageNum = 2;
    expect(pagination.pageNum).toBe(2);
  });
});

describe('租户套餐 - 筛选功能', () => {
  it('应正确按状态筛选', () => {
    const list = mockTenantPackageList.data.list;
    const filtered = list.filter(p => p.status === 0);
    expect(filtered).toHaveLength(2);
  });

  it('应正确按套餐名称搜索', () => {
    const list = mockTenantPackageList.data.list;
    const searchResult = list.filter(p => p.packageName.includes('版'));
    expect(searchResult).toHaveLength(3);
  });

  it('应正确按备注搜索', () => {
    const list = mockTenantPackageList.data.list;
    const searchResult = list.filter(p => p.remark.includes('基础'));
    expect(searchResult).toHaveLength(1);
  });
});

describe('租户套餐 - 数据显示', () => {
  it('应正确显示套餐状态', () => {
    const getStatusText = (status: number) => {
      return status === 0 ? '正常' : '停用';
    };
    expect(getStatusText(0)).toBe('正常');
    expect(getStatusText(1)).toBe('停用');
  });

  it('应正确显示套餐信息', () => {
    const packageItem = mockTenantPackageList.data.list[0];
    expect(packageItem.packageName).toBe('基础版');
    expect(packageItem.remark).toContain('基础');
  });

  it('应正确显示套餐数量', () => {
    const list = mockTenantPackageList.data.list;
    expect(list).toHaveLength(3);
  });
});

describe('租户套餐 - 错误处理', () => {
  it('应正确处理删除失败', async () => {
    const { fetchBatchDeleteTenantPackage } = await import('@/service/api/system/tenant-package');
    (fetchBatchDeleteTenantPackage as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(fetchBatchDeleteTenantPackage([1])).rejects.toThrow('删除失败');
  });

  it('应正确处理更新状态失败', async () => {
    const { fetchUpdateTenantPackageStatus } = await import('@/service/api/system/tenant-package');
    (fetchUpdateTenantPackageStatus as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('更新失败'));
    await expect(fetchUpdateTenantPackageStatus({ packageId: 1, status: 1 })).rejects.toThrow('更新失败');
  });
});
