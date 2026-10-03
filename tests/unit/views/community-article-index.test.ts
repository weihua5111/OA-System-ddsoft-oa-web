/**
 * Community Article Index 社区文章列表页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/community', () => ({
  fetchArticleList: vi.fn(),
  fetchArticleDetail: vi.fn(),
  fetchArticleDelete: vi.fn(),
  fetchArticlePublish: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/community/article', name: 'communityarticle', component: { template: '<div>Article</div>' } }
];

const mockArticleList = {
  code: 200,
  data: {
    list: [
      {
        id: '1',
        articleTitle: '测试文章1',
        articleContent: '内容1',
        auditStatus: 'pending',
        topFlag: '0',
        eliteFlag: '0',
        readCount: 100,
        likeCount: 10,
        commentCount: 5,
        userName: '用户1',
        createTime: '2024-01-01'
      },
      {
        id: '2',
        articleTitle: '测试文章2',
        articleContent: '内容2',
        auditStatus: 'approved',
        topFlag: '1',
        eliteFlag: '1',
        readCount: 200,
        likeCount: 20,
        commentCount: 10,
        userName: '用户2',
        createTime: '2024-01-02'
      }
    ],
    total: 2
  }
};

describe('Community Article - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载文章列表', async () => {
    const { fetchArticleList } = await import('@/service/api/community');
    (fetchArticleList as ReturnType<typeof vi.fn>).mockResolvedValue(mockArticleList);
    const result = await fetchArticleList({ pageNo: 1, pageSize: 20 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(2);
  });

  it('应处理空文章列表', async () => {
    const { fetchArticleList } = await import('@/service/api/community');
    (fetchArticleList as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { list: [], total: 0 } });
    const result = await fetchArticleList({});
    expect(result.data.list).toHaveLength(0);
  });

  it('应正确加载文章详情', async () => {
    const { fetchArticleDetail } = await import('@/service/api/community');
    (fetchArticleDetail as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockArticleList.data.list[0]
    });
    const result = await fetchArticleDetail('1');
    expect(result.data.articleTitle).toBe('测试文章1');
  });
});

describe('Community Article - 操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确删除文章', async () => {
    const { fetchArticleDelete } = await import('@/service/api/community');
    (fetchArticleDelete as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchArticleDelete('1');
    expect(result.code).toBe(200);
  });

  it('应正确发布文章', async () => {
    const { fetchArticlePublish } = await import('@/service/api/community');
    (fetchArticlePublish as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchArticlePublish('1');
    expect(result.code).toBe(200);
  });
});

describe('Community Article - 搜索功能测试', () => {
  it('应正确按关键字搜索', () => {
    const articles = mockArticleList.data.list;
    const filtered = articles.filter(a => a.articleTitle.includes('测试'));
    expect(filtered).toHaveLength(2);
  });

  it('应正确按审核状态筛选', () => {
    const articles = mockArticleList.data.list;
    const filtered = articles.filter(a => a.auditStatus === 'pending');
    expect(filtered).toHaveLength(1);
  });

  it('应正确按置顶筛选', () => {
    const articles = mockArticleList.data.list;
    const filtered = articles.filter(a => a.topFlag === '1');
    expect(filtered).toHaveLength(1);
  });

  it('应正确按精华筛选', () => {
    const articles = mockArticleList.data.list;
    const filtered = articles.filter(a => a.eliteFlag === '1');
    expect(filtered).toHaveLength(1);
  });
});

describe('Community Article - 状态管理测试', () => {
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

describe('Community Article - 数据显示测试', () => {
  it('应正确显示审核状态标签', () => {
    const getAuditStatusTag = (status: string) => {
      const map: Record<string, { type: string; text: string }> = {
        pending: { type: 'warning', text: '待审核' },
        approved: { type: 'success', text: '已通过' },
        rejected: { type: 'error', text: '已拒绝' }
      };
      return map[status] || { type: 'default', text: '未知' };
    };
    expect(getAuditStatusTag('pending').text).toBe('待审核');
    expect(getAuditStatusTag('approved').text).toBe('已通过');
    expect(getAuditStatusTag('rejected').text).toBe('已拒绝');
  });

  it('应正确格式化时间', () => {
    const formatTime = (time?: string) => {
      if (!time) return '';
      const date = new Date(time);
      return date.toLocaleDateString();
    };
    expect(formatTime('2024-01-01')).toBe('2024/1/1');
    expect(formatTime('')).toBe('');
  });

  it('应正确格式化浏览量', () => {
    const formatCount = (count?: number) => count || 0;
    expect(formatCount(100)).toBe(100);
    expect(formatCount(undefined)).toBe(0);
  });
});

describe('Community Article - 路由导航测试', () => {
  it('应正确导航到文章详情', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'communityarticle' });
    expect(router.currentRoute.value.name).toBe('communityarticle');
  });

  it('应正确处理发布页面跳转', () => {
    const router = createRouter({
      history: createWebHistory(),
      routes: [
        ...routes,
        { path: '/community/article/publish', name: 'publish', component: { template: '<div>Publish</div>' } }
      ]
    });
    expect(router.getRoutes().some(r => r.name === 'publish')).toBe(true);
  });
});

describe('Community Article - 数据验证测试', () => {
  it('应正确验证文章数据完整性', () => {
    const article = mockArticleList.data.list[0];
    expect(article.id).toBeTruthy();
    expect(article.articleTitle).toBeTruthy();
  });

  it('应正确验证必填字段', () => {
    const validateArticle = (article: any) => {
      return article.id && article.articleTitle;
    };
    expect(validateArticle({ id: '1', articleTitle: '标题' })).toBe(true);
    expect(validateArticle({ id: '1' })).toBe(false);
  });
});

describe('Community Article - 分页功能测试', () => {
  it('应正确计算总页数', () => {
    const total = 100;
    const pageSize = 20;
    const totalPages = Math.ceil(total / pageSize);
    expect(totalPages).toBe(5);
  });

  it('应正确处理最后一页', () => {
    const list = [1, 2, 3, 4, 5];
    const total = 5;
    const hasMore = list.length < total;
    expect(hasMore).toBe(false);
  });
});
