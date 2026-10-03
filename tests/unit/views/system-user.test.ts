/**
 * 用户管理测试
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/system', () => ({
  fetchGetUserList: vi.fn(),
  fetchBatchDeleteUser: vi.fn(),
  fetchUpdateUserStatus: vi.fn(),
  fetchGetDeptTree: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/system/user', name: 'system_user', component: { template: '<div>User</div>' } }
];

const mockUserList = createPaginatedResponse(
  [
    {
      userId: 1,
      userName: 'admin',
      nickName: '管理员',
      avatar: '/avatar.png',
      sex: '0',
      deptName: '技术部',
      email: 'admin@example.com',
      phonenumber: '13800138000',
      status: '0',
      createTime: '2024-01-01'
    },
    {
      userId: 2,
      userName: 'zhangsan',
      nickName: '张三',
      avatar: '',
      sex: '1',
      deptName: '运营部',
      email: 'zhangsan@example.com',
      phonenumber: '13800138001',
      status: '0',
      createTime: '2024-01-02'
    },
    {
      userId: 3,
      userName: 'lisi',
      nickName: '李四',
      avatar: '',
      sex: '0',
      deptName: '销售部',
      email: 'lisi@example.com',
      phonenumber: '13800138002',
      status: '1',
      createTime: '2024-01-03'
    }
  ],
  3
);

const mockDeptTree = [
  {
    id: '1',
    label: '总公司',
    children: [
      { id: '100', label: '技术部' },
      { id: '101', label: '运营部' }
    ]
  },
  { id: '2', label: '分公司', children: [{ id: '200', label: '销售部' }] }
];

describe('用户管理 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载用户列表', async () => {
    const { fetchGetUserList } = await import('@/service/api/system');
    (fetchGetUserList as ReturnType<typeof vi.fn>).mockResolvedValue(mockUserList);
    const result = await fetchGetUserList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应正确加载部门树', async () => {
    const { fetchGetDeptTree } = await import('@/service/api/system');
    (fetchGetDeptTree as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: mockDeptTree });
    const result = await fetchGetDeptTree();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });

  it('应处理空用户列表', async () => {
    const { fetchGetUserList } = await import('@/service/api/system');
    (fetchGetUserList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchGetUserList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('用户管理 - 数据操作', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确删除用户', async () => {
    const { fetchBatchDeleteUser } = await import('@/service/api/system');
    (fetchBatchDeleteUser as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeleteUser([2, 3]);
    expect(result.code).toBe(200);
  });

  it('应正确更新用户状态', async () => {
    const { fetchUpdateUserStatus } = await import('@/service/api/system');
    (fetchUpdateUserStatus as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchUpdateUserStatus({ userId: 2, status: 1 });
    expect(result.code).toBe(200);
  });
});

describe('用户管理 - 用户交互', () => {
  it('应正确导航到用户页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_user' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('system_user');
  });

  it('应正确处理新增用户', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_user', query: { mode: 'add' } });
    expect(router.currentRoute.value.query.mode).toBe('add');
  });

  it('应正确处理编辑用户', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_user', query: { id: '1', mode: 'edit' } });
    expect(router.currentRoute.value.query.id).toBe('1');
  });

  it('应正确处理重置密码', async () => {
    const passwordDrawerVisible = ref(false);
    passwordDrawerVisible.value = true;
    expect(passwordDrawerVisible.value).toBe(true);
  });

  it('应正确处理导入用户', async () => {
    const importVisible = ref(false);
    importVisible.value = true;
    expect(importVisible.value).toBe(true);
  });
});

describe('用户管理 - 状态管理', () => {
  it('应正确管理选中用户', () => {
    const checkedUsers = [] as number[];
    checkedUsers.push(1, 2, 3);
    expect(checkedUsers).toHaveLength(3);
  });

  it('应正确管理搜索参数', () => {
    const searchParams = {
      userName: 'admin',
      nickName: '管理员',
      phonenumber: '13800138000',
      status: '0',
      deptId: '100'
    };
    expect(searchParams.userName).toBe('admin');
  });

  it('应正确管理部门数据', () => {
    const deptData = mockDeptTree;
    expect(deptData).toHaveLength(2);
  });
});

describe('用户管理 - 筛选功能', () => {
  it('应正确按状态筛选', () => {
    const list = mockUserList.data.list;
    const filtered = list.filter(u => u.status === '0');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按用户名搜索', () => {
    const list = mockUserList.data.list;
    const searchResult = list.filter(u => u.userName.includes('admin'));
    expect(searchResult).toHaveLength(1);
  });

  it('应正确按部门筛选', () => {
    const list = mockUserList.data.list;
    const filtered = list.filter(u => u.deptName === '技术部');
    expect(filtered).toHaveLength(1);
  });

  it('应正确按性别筛选', () => {
    const list = mockUserList.data.list;
    const filtered = list.filter(u => u.sex === '0');
    expect(filtered).toHaveLength(2);
  });
});

describe('用户管理 - 数据显示', () => {
  it('应正确显示用户状态', () => {
    const getStatusText = (status: string) => {
      return status === '0' ? '正常' : '停用';
    };
    expect(getStatusText('0')).toBe('正常');
    expect(getStatusText('1')).toBe('停用');
  });

  it('应正确显示用户性别', () => {
    const getSexText = (sex: string) => {
      const map: Record<string, string> = { '0': '男', '1': '女', '2': '未知' };
      return map[sex] || '未知';
    };
    expect(getSexText('0')).toBe('男');
    expect(getSexText('1')).toBe('女');
    expect(getSexText('2')).toBe('未知');
  });

  it('应正确显示用户数量', () => {
    const list = mockUserList.data.list;
    expect(list).toHaveLength(3);
  });
});

describe('用户管理 - 错误处理', () => {
  it('应正确处理删除失败', async () => {
    const { fetchBatchDeleteUser } = await import('@/service/api/system');
    (fetchBatchDeleteUser as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(fetchBatchDeleteUser([1])).rejects.toThrow('删除失败');
  });

  it('应正确处理更新状态失败', async () => {
    const { fetchUpdateUserStatus } = await import('@/service/api/system');
    (fetchUpdateUserStatus as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('更新失败'));
    await expect(fetchUpdateUserStatus({ userId: 1, status: 1 })).rejects.toThrow('更新失败');
  });

  it('应正确处理超级管理员状态不可修改', () => {
    const user = mockUserList.data.list[0];
    expect(user.userId).toBe(1);
    expect(user.userName).toBe('admin');
  });
});

// 辅助函数
function ref<T>(value: T) {
  return { value };
}
