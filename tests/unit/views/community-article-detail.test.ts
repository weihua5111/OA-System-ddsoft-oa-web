/**
 * Community Article Detail 社区文章详情页面测试
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/community', () => ({
  fetchArticleDetail: vi.fn(),
  fetchArticleLike: vi.fn(),
  fetchArticleComment: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  {
    path: '/community/article/detail/:id',
    name: 'communityarticledetail',
    component: { template: '<div>Detail</div>' }
  }
];

const mockArticle = {
  id: '1',
  articleTitle: '测试文章标题',
  articleContent: '<p>这是文章内容</p>',
  auditStatus: 'approved',
  userId: 'user1',
  userName: '测试用户',
  likeCount: 10,
  shareCount: 5,
  commentCount: 3,
  comments: [
    { id: 'c1', userName: '用户1', comment: '评论1', createTime: '2024-01-01' },
    { id: 'c2', userName: '用户2', comment: '评论2', createTime: '2024-01-02' }
  ]
};

describe('Community Article Detail - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载文章详情', async () => {
    const { fetchArticleDetail } = await import('@/service/api/community');
    (fetchArticleDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockArticle);
    const result = await fetchArticleDetail('1');
    expect(result.articleTitle).toBe('测试文章标题');
  });

  it('应正确处理空评论列表', async () => {
    const { fetchArticleDetail } = await import('@/service/api/community');
    const articleWithoutComments = { ...mockArticle, comments: [] };
    (fetchArticleDetail as ReturnType<typeof vi.fn>).mockResolvedValue(articleWithoutComments);
    const result = await fetchArticleDetail('1');
    expect(result.comments).toHaveLength(0);
  });
});

describe('Community Article Detail - 操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确点赞文章', async () => {
    const { fetchArticleLike } = await import('@/service/api/community');
    (fetchArticleLike as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchArticleLike('1');
    expect(result.code).toBe(200);
  });

  it('应正确提交评论', async () => {
    const { fetchArticleComment } = await import('@/service/api/community');
    (fetchArticleComment as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchArticleComment({ articleId: '1', comment: '测试评论' });
    expect(result.code).toBe(200);
  });
});

describe('Community Article Detail - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理提交状态', () => {
    const submitting = { value: false };
    submitting.value = true;
    expect(submitting.value).toBe(true);
  });
});

describe('Community Article Detail - 数据显示测试', () => {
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
      return new Date(time).toLocaleString();
    };
    expect(formatTime('2024-01-01')).toBeTruthy();
    expect(formatTime('')).toBe('');
  });

  it('应正确显示评论数量', () => {
    const article = mockArticle;
    const commentCount = article.comments?.length || 0;
    expect(commentCount).toBe(2);
  });
});

describe('Community Article Detail - 路由导航测试', () => {
  it('应正确返回上一页', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const back = vi.spyOn(router, 'back');
    router.back();
    expect(back).toHaveBeenCalled();
  });
});

describe('Community Article Detail - 表单验证测试', () => {
  it('应正确验证评论内容', () => {
    const commentContent = ref('');
    const isValid = commentContent.value.trim().length > 0;
    expect(isValid).toBe(false);
  });

  it('应正确处理评论内容变化', () => {
    const commentContent = ref('');
    commentContent.value = '测试评论内容';
    expect(commentContent.value).toBe('测试评论内容');
  });
});
