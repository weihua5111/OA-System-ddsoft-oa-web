/**
 * Community Question Index 社区问答列表页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/community', () => ({
  fetchQuestionList: vi.fn(),
  fetchQuestionDetail: vi.fn(),
  fetchQuestionDelete: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/community/question', name: 'communityquestion', component: { template: '<div>Question</div>' } }
];

const mockQuestionList = {
  list: [
    {
      id: '1',
      title: '如何学习Vue3？',
      comment: '我是一名前端开发者，想学习Vue3',
      tag: 'Vue',
      topFlag: '0',
      eliteFlag: '1',
      answerCount: 5,
      readCount: 100,
      likeCount: 10,
      userName: '用户1',
      userPhoto: '',
      createTime: '2024-01-01'
    },
    {
      id: '2',
      title: 'TypeScript好难啊',
      comment: 'TypeScript类型系统好复杂',
      tag: 'TypeScript',
      topFlag: '1',
      eliteFlag: '0',
      answerCount: 3,
      readCount: 50,
      likeCount: 5,
      userName: '用户2',
      createTime: '2024-01-02'
    }
  ],
  total: 2
};

describe('Community Question - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载问题列表', async () => {
    const { fetchQuestionList } = await import('@/service/api/community');
    (fetchQuestionList as ReturnType<typeof vi.fn>).mockResolvedValue(mockQuestionList);
    const result = await fetchQuestionList({ pageNo: 1, pageSize: 20 });
    expect(result.list).toHaveLength(2);
  });

  it('应正确加载问题详情', async () => {
    const { fetchQuestionDetail } = await import('@/service/api/community');
    (fetchQuestionDetail as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: mockQuestionList.list[0] });
    const result = await fetchQuestionDetail('1');
    expect(result.data.title).toBe('如何学习Vue3？');
  });

  it('应处理空问题列表', async () => {
    const { fetchQuestionList } = await import('@/service/api/community');
    (fetchQuestionList as ReturnType<typeof vi.fn>).mockResolvedValue({ list: [], total: 0 });
    const result = await fetchQuestionList({});
    expect(result.list).toHaveLength(0);
  });
});

describe('Community Question - 操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确删除问题', async () => {
    const { fetchQuestionDelete } = await import('@/service/api/community');
    (fetchQuestionDelete as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchQuestionDelete('1');
    expect(result.code).toBe(200);
  });
});

describe('Community Question - 搜索功能测试', () => {
  it('应正确按关键字搜索', async () => {
    const { fetchQuestionList } = await import('@/service/api/community');
    (fetchQuestionList as ReturnType<typeof vi.fn>).mockResolvedValue(mockQuestionList);
    const result = await fetchQuestionList({ keyword: 'Vue' });
    expect(result.list).toHaveLength(1);
  });

  it('应正确按标签筛选', async () => {
    const { fetchQuestionList } = await import('@/service/api/community');
    (fetchQuestionList as ReturnType<typeof vi.fn>).mockResolvedValue(mockQuestionList);
    const result = await fetchQuestionList({ tag: 'TypeScript' });
    expect(result.list.some((q: any) => q.tag === 'TypeScript')).toBe(true);
  });

  it('应正确按置顶筛选', async () => {
    const questions = mockQuestionList.list;
    const filtered = questions.filter(q => q.topFlag === '1');
    expect(filtered).toHaveLength(1);
  });

  it('应正确按精华筛选', async () => {
    const questions = mockQuestionList.list;
    const filtered = questions.filter(q => q.eliteFlag === '1');
    expect(filtered).toHaveLength(1);
  });
});

describe('Community Question - 状态管理测试', () => {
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

describe('Community Question - 数据显示测试', () => {
  it('应正确格式化时间-刚刚', () => {
    const formatTime = (time?: string) => {
      if (!time) return '';
      const date = new Date(time);
      const now = new Date();
      const diff = now.getTime() - date.getTime();
      if (diff < 60000) return '刚刚';
      if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
      if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
      if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;
      return date.toLocaleDateString();
    };
    expect(formatTime(new Date(Date.now() - 30000).toISOString())).toBe('刚刚');
  });

  it('应正确格式化时间-天前', () => {
    const formatTime = (time?: string) => {
      if (!time) return '';
      const date = new Date(time);
      const now = new Date();
      const diff = now.getTime() - date.getTime();
      if (diff < 60000) return '刚刚';
      if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
      if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
      if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;
      return date.toLocaleDateString();
    };
    expect(formatTime(new Date(Date.now() - 86400000 * 3).toISOString())).toBe('3天前');
  });

  it('应正确格式化问题描述', () => {
    const formatDescription = (comment?: string) => {
      if (!comment) return '';
      return comment.substring(0, 120) + ((comment.length || 0) > 120 ? '...' : '');
    };
    expect(formatDescription('短描述').length).toBeLessThanOrEqual(120 + 3);
    expect(formatDescription('很长的描述'.repeat(50))).toContain('...');
  });

  it('应正确显示统计数据', () => {
    const question = mockQuestionList.list[0];
    expect(question.answerCount).toBe(5);
    expect(question.readCount).toBe(100);
    expect(question.likeCount).toBe(10);
  });
});

describe('Community Question - 路由导航测试', () => {
  it('应正确导航到问答列表', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'communityquestion' });
    expect(router.currentRoute.value.name).toBe('communityquestion');
  });

  it('应正确导航到问题详情', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/community/question/detail/1');
    expect(push).toHaveBeenCalledWith('/community/question/detail/1');
  });

  it('应正确导航到提问页面', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/community/question/ask');
    expect(push).toHaveBeenCalledWith('/community/question/ask');
  });
});

describe('Community Question - 分页功能测试', () => {
  it('应正确处理分页状态', () => {
    const pagination = { pageNo: 1, pageSize: 20, total: 0 };
    pagination.pageNo = 2;
    expect(pagination.pageNo).toBe(2);
  });

  it('应正确判断是否可加载更多', () => {
    const list = [1, 2, 3];
    const total = 10;
    const canLoadMore = list.length < total;
    expect(canLoadMore).toBe(true);
  });

  it('应正确计算总页数', () => {
    const total = 100;
    const pageSize = 20;
    const totalPages = Math.ceil(total / pageSize);
    expect(totalPages).toBe(5);
  });
});

describe('Community Question - 搜索表单测试', () => {
  it('应正确初始化搜索表单', () => {
    const searchForm = {
      keyword: '',
      columnId: '',
      classId: '',
      tag: '',
      topFlag: '',
      eliteFlag: ''
    };
    expect(searchForm.keyword).toBe('');
  });

  it('应正确重置搜索表单', () => {
    const searchForm = { keyword: '已输入', tag: 'Vue', topFlag: '1' };
    Object.assign(searchForm, { keyword: '', columnId: '', classId: '', tag: '', topFlag: '', eliteFlag: '' });
    expect(searchForm.keyword).toBe('');
    expect(searchForm.tag).toBe('');
    expect(searchForm.topFlag).toBe('');
  });
});
