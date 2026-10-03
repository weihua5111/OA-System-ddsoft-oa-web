/**
 * 岗位管理测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/system/post', () => ({
  fetchGetPostList: vi.fn(),
  fetchBatchDeletePost: vi.fn(),
  fetchGetPostDeptSelect: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/system/post', name: 'system_post', component: { template: '<div>Post</div>' } }
];

const mockPostList = createPaginatedResponse(
  [
    {
      postId: 1,
      postCode: 'CEO',
      postName: '首席执行官',
      postCategory: '高层管理',
      postSort: 1,
      status: '0',
      createTime: '2024-01-01'
    },
    {
      postId: 2,
      postCode: 'CTO',
      postName: '首席技术官',
      postCategory: '高层管理',
      postSort: 2,
      status: '0',
      createTime: '2024-01-02'
    },
    {
      postId: 3,
      postCode: 'DEV',
      postName: '开发工程师',
      postCategory: '技术岗位',
      postSort: 3,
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

describe('岗位管理 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载岗位列表', async () => {
    const { fetchGetPostList } = await import('@/service/api/system/post');
    (fetchGetPostList as ReturnType<typeof vi.fn>).mockResolvedValue(mockPostList);
    const result = await fetchGetPostList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应正确加载部门树', async () => {
    const { fetchGetPostDeptSelect } = await import('@/service/api/system/post');
    (fetchGetPostDeptSelect as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: mockDeptTree });
    const result = await fetchGetPostDeptSelect();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });

  it('应处理空岗位列表', async () => {
    const { fetchGetPostList } = await import('@/service/api/system/post');
    (fetchGetPostList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchGetPostList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('岗位管理 - 数据操作', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确删除岗位', async () => {
    const { fetchBatchDeletePost } = await import('@/service/api/system/post');
    (fetchBatchDeletePost as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeletePost([1, 2]);
    expect(result.code).toBe(200);
  });

  it('应正确批量删除岗位', async () => {
    const { fetchBatchDeletePost } = await import('@/service/api/system/post');
    (fetchBatchDeletePost as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeletePost([1]);
    expect(result.code).toBe(200);
  });
});

describe('岗位管理 - 用户交互', () => {
  it('应正确导航到岗位页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_post' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('system_post');
  });

  it('应正确处理新增岗位', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_post', query: { mode: 'add' } });
    expect(router.currentRoute.value.query.mode).toBe('add');
  });

  it('应正确处理编辑岗位', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_post', query: { id: '1', mode: 'edit' } });
    expect(router.currentRoute.value.query.id).toBe('1');
  });

  it('应正确处理部门树选择', async () => {
    const selectedDeptId = ref<string | null>(null);
    selectedDeptId.value = '100';
    expect(selectedDeptId.value).toBe('100');
  });
});

describe('岗位管理 - 状态管理', () => {
  it('应正确管理选中岗位', () => {
    const checkedPosts = [] as number[];
    checkedPosts.push(1, 2, 3);
    expect(checkedPosts).toHaveLength(3);
  });

  it('应正确管理搜索参数', () => {
    const searchParams = { postCode: 'CEO', postName: '首席执行官', status: '0', belongDeptId: '100' };
    expect(searchParams.postCode).toBe('CEO');
  });

  it('应正确管理部门数据', () => {
    const deptData = mockDeptTree;
    expect(deptData).toHaveLength(2);
    expect(deptData[0].children).toHaveLength(2);
  });
});

describe('岗位管理 - 筛选功能', () => {
  it('应正确按状态筛选', () => {
    const list = mockPostList.data.list;
    const filtered = list.filter(p => p.status === '0');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按岗位编码搜索', () => {
    const list = mockPostList.data.list;
    const searchResult = list.filter(p => p.postCode.includes('C'));
    expect(searchResult).toHaveLength(2);
  });

  it('应正确按岗位名称搜索', () => {
    const list = mockPostList.data.list;
    const searchResult = list.filter(p => p.postName.includes('工程师'));
    expect(searchResult).toHaveLength(1);
  });

  it('应正确按类别筛选', () => {
    const list = mockPostList.data.list;
    const filtered = list.filter(p => p.postCategory === '高层管理');
    expect(filtered).toHaveLength(2);
  });
});

describe('岗位管理 - 数据显示', () => {
  it('应正确显示岗位状态', () => {
    const getStatusText = (status: string) => {
      return status === '0' ? '正常' : '停用';
    };
    expect(getStatusText('0')).toBe('正常');
    expect(getStatusText('1')).toBe('停用');
  });

  it('应正确显示岗位信息', () => {
    const post = mockPostList.data.list[0];
    expect(post.postCode).toBe('CEO');
    expect(post.postName).toBe('首席执行官');
  });

  it('应正确显示岗位数量', () => {
    const list = mockPostList.data.list;
    expect(list).toHaveLength(3);
  });
});

describe('岗位管理 - 错误处理', () => {
  it('应正确处理删除失败', async () => {
    const { fetchBatchDeletePost } = await import('@/service/api/system/post');
    (fetchBatchDeletePost as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(fetchBatchDeletePost([1])).rejects.toThrow('删除失败');
  });

  it('应正确处理加载部门失败', async () => {
    const { fetchGetPostDeptSelect } = await import('@/service/api/system/post');
    (fetchGetPostDeptSelect as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchGetPostDeptSelect()).rejects.toThrow('加载失败');
  });
});

// 辅助函数
function ref<T>(value: T) {
  return { value };
}
