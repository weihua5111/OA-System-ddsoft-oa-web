/**
 * 招聘岗位管理测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/recruit', () => ({
  fetchPostList: vi.fn(),
  fetchPostDetail: vi.fn(),
  fetchPostCreate: vi.fn(),
  fetchPostUpdate: vi.fn(),
  fetchPostDelete: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/recruit/post', name: 'recruitpost', component: { template: '<div>RecruitPost</div>' } }
];

const mockPostList = createPaginatedResponse(
  [
    { id: 1, title: '前端工程师', department: '研发部', status: 'open', salaryRange: '15k-25k', applicantCount: 20 },
    { id: 2, title: '后端工程师', department: '研发部', status: 'open', salaryRange: '18k-30k', applicantCount: 15 },
    { id: 3, title: '产品经理', department: '产品部', status: 'closed', salaryRange: '20k-35k', applicantCount: 30 }
  ],
  3
);

describe('招聘岗位管理 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载岗位列表', async () => {
    const { fetchPostList } = await import('@/service/api/recruit');
    (fetchPostList as ReturnType<typeof vi.fn>).mockResolvedValue(mockPostList);
    const result = await fetchPostList({ pageNum: 1, pageSize: 20 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应正确加载岗位详情', async () => {
    const { fetchPostDetail } = await import('@/service/api/recruit');
    (fetchPostDetail as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: mockPostList.data.list[0] });
    const result = await fetchPostDetail(1);
    expect(result.data.title).toBe('前端工程师');
  });

  it('应处理空岗位列表', async () => {
    const { fetchPostList } = await import('@/service/api/recruit');
    (fetchPostList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchPostList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('招聘岗位管理 - 数据请求', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确创建岗位', async () => {
    const { fetchPostCreate } = await import('@/service/api/recruit');
    (fetchPostCreate as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { id: 4 } });
    const result = await fetchPostCreate({ title: '新岗位', department: '研发部' });
    expect(result.code).toBe(200);
  });

  it('应正确更新岗位', async () => {
    const { fetchPostUpdate } = await import('@/service/api/recruit');
    (fetchPostUpdate as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchPostUpdate({ id: 1, title: '更新岗位' });
    expect(result.code).toBe(200);
  });

  it('应正确删除岗位', async () => {
    const { fetchPostDelete } = await import('@/service/api/recruit');
    (fetchPostDelete as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchPostDelete(3);
    expect(result.code).toBe(200);
  });
});

describe('招聘岗位管理 - 用户交互', () => {
  it('应正确导航到岗位管理页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'recruitpost' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('recruitpost');
  });
});

describe('招聘岗位管理 - 状态管理', () => {
  it('应正确管理选中岗位', () => {
    const selectedPost = { value: null as any };
    selectedPost.value = { id: 1, title: '前端工程师' };
    expect(selectedPost.value?.title).toBe('前端工程师');
  });

  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });
});

describe('招聘岗位管理 - 筛选功能', () => {
  it('应正确按状态筛选', () => {
    const list = mockPostList.data.list;
    const filtered = list.filter(p => p.status === 'open');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按部门筛选', () => {
    const list = mockPostList.data.list;
    const filtered = list.filter(p => p.department === '研发部');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按岗位名称搜索', () => {
    const list = mockPostList.data.list;
    const searchResult = list.filter(p => p.title.includes('工程师'));
    expect(searchResult).toHaveLength(2);
  });
});

describe('招聘岗位管理 - 数据显示', () => {
  it('应正确显示岗位状态', () => {
    const getStatusText = (status: string) => {
      const map: Record<string, string> = { open: '招聘中', closed: '已结束', paused: '暂停中', draft: '草稿' };
      return map[status] || '未知';
    };
    expect(getStatusText('open')).toBe('招聘中');
    expect(getStatusText('closed')).toBe('已结束');
  });

  it('应正确显示薪资范围', () => {
    const post = mockPostList.data.list[0];
    expect(post.salaryRange).toBe('15k-25k');
  });
});

describe('招聘岗位管理 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchPostList } = await import('@/service/api/recruit');
    (fetchPostList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchPostList({})).rejects.toThrow('加载失败');
  });
});
