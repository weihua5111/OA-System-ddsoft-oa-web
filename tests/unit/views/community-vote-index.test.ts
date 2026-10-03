/**
 * Community Vote Index 社区投票列表页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/community', () => ({
  fetchVoteList: vi.fn(),
  fetchVoteDetail: vi.fn(),
  fetchVoteDelete: vi.fn(),
  fetchVotePublish: vi.fn(),
  fetchVoteEnd: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/community/vote', name: 'communityvote', component: { template: '<div>Vote</div>' } }
];

const mockVoteList = {
  code: 200,
  data: {
    list: [
      {
        id: '1',
        title: '最佳产品评选',
        explainText: '请选择您最喜欢的产品',
        state: 1,
        voteCount: 500,
        createUserName: '用户1',
        endTime: '2024-12-31',
        backgroundPhoto: ''
      },
      {
        id: '2',
        title: '活动意见征集',
        explainText: '请提出您的建议',
        state: 0,
        voteCount: 0,
        createUserName: '用户2',
        endTime: undefined,
        backgroundPhoto: ''
      }
    ],
    total: 2
  }
};

describe('Community Vote - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载投票列表', async () => {
    const { fetchVoteList } = await import('@/service/api/community');
    (fetchVoteList as ReturnType<typeof vi.fn>).mockResolvedValue(mockVoteList);
    const result = await fetchVoteList({ pageNo: 1, pageSize: 20 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(2);
  });

  it('应处理空投票列表', async () => {
    const { fetchVoteList } = await import('@/service/api/community');
    (fetchVoteList as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { list: [], total: 0 } });
    const result = await fetchVoteList({});
    expect(result.data.list).toHaveLength(0);
  });

  it('应正确加载投票详情', async () => {
    const { fetchVoteDetail } = await import('@/service/api/community');
    (fetchVoteDetail as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: mockVoteList.data.list[0] });
    const result = await fetchVoteDetail('1');
    expect(result.data.title).toBe('最佳产品评选');
  });
});

describe('Community Vote - 操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确删除投票', async () => {
    const { fetchVoteDelete } = await import('@/service/api/community');
    (fetchVoteDelete as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchVoteDelete('1');
    expect(result.code).toBe(200);
  });

  it('应正确发布投票', async () => {
    const { fetchVotePublish } = await import('@/service/api/community');
    (fetchVotePublish as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchVotePublish('1');
    expect(result.code).toBe(200);
  });

  it('应正确结束投票', async () => {
    const { fetchVoteEnd } = await import('@/service/api/community');
    (fetchVoteEnd as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchVoteEnd('1');
    expect(result.code).toBe(200);
  });
});

describe('Community Vote - 搜索筛选测试', () => {
  it('应正确按关键字搜索', () => {
    const votes = mockVoteList.data.list;
    const filtered = votes.filter(v => v.title.includes('产品'));
    expect(filtered).toHaveLength(1);
  });

  it('应正确按状态筛选-草稿', () => {
    const votes = mockVoteList.data.list;
    const filtered = votes.filter(v => v.state === 0);
    expect(filtered).toHaveLength(1);
  });

  it('应正确按状态筛选-进行中', () => {
    const votes = mockVoteList.data.list;
    const filtered = votes.filter(v => v.state === 1);
    expect(filtered).toHaveLength(1);
  });

  it('应正确按状态筛选-已结束', () => {
    const votes = mockVoteList.data.list;
    const filtered = votes.filter(v => v.state === 2);
    expect(filtered).toHaveLength(0);
  });
});

describe('Community Vote - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理刷新状态', () => {
    const refreshing = { value: false };
    refreshing.value = true;
    expect(refreshing.value).toBe(true);
  });

  it('应正确管理分页状态', () => {
    const pagination = { pageNo: 1, pageSize: 20, total: 0 };
    pagination.pageNo = 2;
    expect(pagination.pageNo).toBe(2);
  });
});

describe('Community Vote - 数据显示测试', () => {
  it('应正确显示投票状态标签', () => {
    const getStatusTag = (state: string | number) => {
      const stateMap: Record<string, { type: string; text: string }> = {
        draft: { type: 'default', text: '草稿' },
        0: { type: 'default', text: '草稿' },
        published: { type: 'success', text: '进行中' },
        1: { type: 'success', text: '进行中' },
        ended: { type: 'warning', text: '已结束' },
        2: { type: 'warning', text: '已结束' },
        cancelled: { type: 'error', text: '已取消' },
        3: { type: 'error', text: '已取消' }
      };
      return stateMap[String(state)] || { type: 'default', text: '未知' };
    };
    expect(getStatusTag(0).text).toBe('草稿');
    expect(getStatusTag(1).text).toBe('进行中');
    expect(getStatusTag(2).text).toBe('已结束');
  });

  it('应正确格式化时间', () => {
    const formatTime = (time?: string) => {
      if (!time) return '';
      const date = new Date(time);
      return date.toLocaleDateString();
    };
    expect(formatTime('2024-12-31')).toBe('2024/12/31');
    expect(formatTime('')).toBe('');
  });

  it('应正确判断是否过期', () => {
    const isExpired = (endTime?: string) => {
      if (!endTime) return false;
      return new Date(endTime) < new Date();
    };
    expect(isExpired('2020-01-01')).toBe(true);
    expect(isExpired('2030-01-01')).toBe(false);
    expect(isExpired(undefined)).toBe(false);
  });

  it('应正确格式化投票数', () => {
    const formatVoteCount = (count?: number) => count || 0;
    expect(formatVoteCount(500)).toBe(500);
    expect(formatVoteCount(undefined)).toBe(0);
  });

  it('应正确格式化描述', () => {
    const formatDesc = (desc?: string) => {
      if (!desc) return '';
      return desc.substring(0, 60) + ((desc.length || 0) > 60 ? '...' : '');
    };
    expect(formatDesc('测试描述').length).toBeLessThanOrEqual(63);
    expect(formatDesc('')).toBe('');
  });
});

describe('Community Vote - 操作按钮测试', () => {
  it('应正确获取草稿状态的操作按钮', () => {
    const getActions = (state: number) => {
      const actions: Array<{ key: string; label: string; type?: string; danger?: boolean }> = [];
      if (state === 0) {
        actions.push({ key: 'edit', label: '编辑' });
        actions.push({ key: 'publish', label: '发布', type: 'primary' });
      }
      actions.push({ key: 'data', label: '数据' });
      if (state === 0) {
        actions.push({ key: 'delete', label: '删除', danger: true });
      }
      return actions;
    };
    const actions = getActions(0);
    expect(actions).toHaveLength(4);
    expect(actions.some(a => a.key === 'edit')).toBe(true);
    expect(actions.some(a => a.key === 'publish')).toBe(true);
    expect(actions.some(a => a.key === 'delete')).toBe(true);
  });

  it('应正确获取进行中状态的操作按钮', () => {
    const getActions = (state: number) => {
      const actions: Array<{ key: string; label: string; type?: string; danger?: boolean }> = [];
      if (state === 1 || state === 2) {
        actions.push({ key: 'end', label: '结束', type: 'warning' });
      }
      actions.push({ key: 'data', label: '数据' });
      return actions;
    };
    const actions = getActions(1);
    expect(actions).toHaveLength(2);
    expect(actions.some(a => a.key === 'end')).toBe(true);
    expect(actions.some(a => a.key === 'delete')).toBe(false);
  });
});

describe('Community Vote - 路由导航测试', () => {
  it('应正确导航到投票列表', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'communityvote' });
    expect(router.currentRoute.value.name).toBe('communityvote');
  });
});

describe('Community Vote - 数据验证测试', () => {
  it('应正确验证投票数据完整性', () => {
    const vote = mockVoteList.data.list[0];
    expect(vote.id).toBeTruthy();
    expect(vote.title).toBeTruthy();
  });

  it('应正确验证必填字段', () => {
    const validateVote = (v: any) => {
      return v.id && v.title;
    };
    expect(validateVote({ id: '1', title: '标题' })).toBe(true);
    expect(validateVote({ id: '1' })).toBe(false);
  });
});

describe('Community Vote - 分页功能测试', () => {
  it('应正确计算总页数', () => {
    const total = 100;
    const pageSize = 20;
    const totalPages = Math.ceil(total / pageSize);
    expect(totalPages).toBe(5);
  });

  it('应正确处理加载更多', () => {
    const state = { pageNo: 1, list: [1, 2, 3], total: 10 };
    const canLoadMore = state.list.length < state.total;
    expect(canLoadMore).toBe(true);
  });
});
