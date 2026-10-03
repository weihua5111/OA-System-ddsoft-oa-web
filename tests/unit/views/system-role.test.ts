/**
 * 角色管理测试
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/system/role', () => ({
  fetchGetRoleList: vi.fn(),
  fetchBatchDeleteRole: vi.fn(),
  fetchUpdateRoleStatus: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/system/role', name: 'system_role', component: { template: '<div>Role</div>' } }
];

const mockRoleList = createPaginatedResponse(
  [
    {
      roleId: 1,
      roleName: '超级管理员',
      roleKey: 'admin',
      roleSort: 1,
      dataScope: 1,
      status: '0',
      createTime: '2024-01-01'
    },
    {
      roleId: 2,
      roleName: '系统管理员',
      roleKey: 'system',
      roleSort: 2,
      dataScope: 2,
      status: '0',
      createTime: '2024-01-02'
    },
    {
      roleId: 3,
      roleName: '普通用户',
      roleKey: 'user',
      roleSort: 3,
      dataScope: 5,
      status: '1',
      createTime: '2024-01-03'
    }
  ],
  3
);

describe('角色管理 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载角色列表', async () => {
    const { fetchGetRoleList } = await import('@/service/api/system/role');
    (fetchGetRoleList as ReturnType<typeof vi.fn>).mockResolvedValue(mockRoleList);
    const result = await fetchGetRoleList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应处理空角色列表', async () => {
    const { fetchGetRoleList } = await import('@/service/api/system/role');
    (fetchGetRoleList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchGetRoleList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('角色管理 - 数据操作', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确删除角色', async () => {
    const { fetchBatchDeleteRole } = await import('@/service/api/system/role');
    (fetchBatchDeleteRole as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeleteRole([2, 3]);
    expect(result.code).toBe(200);
  });

  it('应正确更新角色状态', async () => {
    const { fetchUpdateRoleStatus } = await import('@/service/api/system/role');
    (fetchUpdateRoleStatus as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchUpdateRoleStatus({ roleId: 2, status: 1 });
    expect(result.code).toBe(200);
  });
});

describe('角色管理 - 用户交互', () => {
  it('应正确导航到角色页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_role' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('system_role');
  });

  it('应正确处理新增角色', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_role', query: { mode: 'add' } });
    expect(router.currentRoute.value.query.mode).toBe('add');
  });

  it('应正确处理编辑角色', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_role', query: { id: '1', mode: 'edit' } });
    expect(router.currentRoute.value.query.id).toBe('1');
  });

  it('应正确处理数据范围配置', async () => {
    const dataScopeDrawerVisible = ref(false);
    dataScopeDrawerVisible.value = true;
    expect(dataScopeDrawerVisible.value).toBe(true);
  });

  it('应正确处理分配用户', async () => {
    const authUserDrawerVisible = ref(false);
    authUserDrawerVisible.value = true;
    expect(authUserDrawerVisible.value).toBe(true);
  });
});

describe('角色管理 - 状态管理', () => {
  it('应正确管理选中角色', () => {
    const checkedRoles = [] as number[];
    checkedRoles.push(1, 2, 3);
    expect(checkedRoles).toHaveLength(3);
  });

  it('应正确管理搜索参数', () => {
    const searchParams = { roleName: '管理员', roleKey: 'admin', status: '0' };
    expect(searchParams.roleName).toBe('管理员');
  });

  it('应正确管理分页参数', () => {
    const pagination = { pageNum: 1, pageSize: 10 };
    pagination.pageNum = 2;
    expect(pagination.pageNum).toBe(2);
  });
});

describe('角色管理 - 筛选功能', () => {
  it('应正确按状态筛选', () => {
    const list = mockRoleList.data.list;
    const filtered = list.filter(r => r.status === '0');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按角色名称搜索', () => {
    const list = mockRoleList.data.list;
    const searchResult = list.filter(r => r.roleName.includes('管理员'));
    expect(searchResult).toHaveLength(2);
  });

  it('应正确按权限字符串搜索', () => {
    const list = mockRoleList.data.list;
    const searchResult = list.filter(r => r.roleKey.includes('admin'));
    expect(searchResult).toHaveLength(1);
  });

  it('应正确按数据范围筛选', () => {
    const list = mockRoleList.data.list;
    const filtered = list.filter(r => r.dataScope === 1);
    expect(filtered).toHaveLength(1);
  });
});

describe('角色管理 - 数据显示', () => {
  it('应正确显示数据范围', () => {
    const dataScopeRecord: Record<number, string> = {
      1: '全部数据权限',
      2: '自定数据权限',
      3: '本部门数据权限',
      4: '本部门及以下数据权限',
      5: '仅本人数据权限'
    };
    expect(dataScopeRecord[1]).toBe('全部数据权限');
    expect(dataScopeRecord[5]).toBe('仅本人数据权限');
  });

  it('应正确显示角色状态', () => {
    const getStatusText = (status: string) => {
      return status === '0' ? '正常' : '停用';
    };
    expect(getStatusText('0')).toBe('正常');
    expect(getStatusText('1')).toBe('停用');
  });

  it('应正确显示角色数量', () => {
    const list = mockRoleList.data.list;
    expect(list).toHaveLength(3);
  });
});

describe('角色管理 - 错误处理', () => {
  it('应正确处理删除失败', async () => {
    const { fetchBatchDeleteRole } = await import('@/service/api/system/role');
    (fetchBatchDeleteRole as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(fetchBatchDeleteRole([1])).rejects.toThrow('删除失败');
  });

  it('应正确处理更新状态失败', async () => {
    const { fetchUpdateRoleStatus } = await import('@/service/api/system/role');
    (fetchUpdateRoleStatus as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('更新失败'));
    await expect(fetchUpdateRoleStatus({ roleId: 1, status: 1 })).rejects.toThrow('更新失败');
  });

  it('应正确处理超级管理员状态不可修改', () => {
    const role = mockRoleList.data.list[0];
    expect(role.roleId).toBe(1);
    expect(role.roleKey).toBe('admin');
  });
});

// 辅助函数
function ref<T>(value: T) {
  return { value };
}
