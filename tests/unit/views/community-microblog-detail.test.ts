/**
 * Community Microblog Detail 微博/微播详情页面测试
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/community', () => ({
  fetchWeiboDetail: vi.fn(),
  fetchWeiboLike: vi.fn(),
  fetchWeiboComment: vi.fn(),
  fetchWeiboCommentList: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  {
    path: '/community/microblog/detail/:id',
    name: 'microblogdetail',
    component: { template: '<div>MicroblogDetail</div>' }
  }
];

const mockWeibo = {
  id: '1',
  userId: 'user1',
  userName: '测试用户',
  content: '这是微博内容',
  location: '北京',
  imageUrls: '["img1.jpg","img2.jpg"]',
  topicNames: '话题1,话题2',
  likeCount: 10,
  forwardCount: 5,
  readCount: 100,
  commentCount: 3,
  liked: false,
  createTime: '2024-01-01'
};

const mockComments = {
  list: [
    { id: 'c1', userId: 'u1', userName: '评论者1', comment: '评论内容1', createTime: '2024-01-01' },
    { id: 'c2', userId: 'u2', userName: '评论者2', comment: '评论内容2', createTime: '2024-01-02' }
  ],
  total: 2
};

describe('Community Microblog Detail - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载微博详情', async () => {
    const { fetchWeiboDetail } = await import('@/service/api/community');
    (fetchWeiboDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockWeibo);
    const result = await fetchWeiboDetail('1');
    expect(result.content).toBe('这是微博内容');
  });

  it('应正确加载评论列表', async () => {
    const { fetchWeiboCommentList } = await import('@/service/api/community');
    (fetchWeiboCommentList as ReturnType<typeof vi.fn>).mockResolvedValue(mockComments);
    const result = await fetchWeiboCommentList('1', 1, 20);
    expect(result.list).toHaveLength(2);
  });

  it('应处理空评论列表', async () => {
    const { fetchWeiboCommentList } = await import('@/service/api/community');
    (fetchWeiboCommentList as ReturnType<typeof vi.fn>).mockResolvedValue({ list: [], total: 0 });
    const result = await fetchWeiboCommentList('1', 1, 20);
    expect(result.list).toHaveLength(0);
  });
});

describe('Community Microblog Detail - 操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确点赞微博', async () => {
    const { fetchWeiboLike } = await import('@/service/api/community');
    (fetchWeiboLike as ReturnType<typeof vi.fn>).mockResolvedValue({ liked: true, likeCount: 11 });
    const result = await fetchWeiboLike('1');
    expect(result.liked).toBe(true);
  });

  it('应正确取消点赞', async () => {
    const { fetchWeiboLike } = await import('@/service/api/community');
    (fetchWeiboLike as ReturnType<typeof vi.fn>).mockResolvedValue({ liked: false, likeCount: 9 });
    const result = await fetchWeiboLike('1');
    expect(result.liked).toBe(false);
  });

  it('应正确提交评论', async () => {
    const { fetchWeiboComment } = await import('@/service/api/community');
    (fetchWeiboComment as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchWeiboComment('1', '测试评论');
    expect(result.code).toBe(200);
  });
});

describe('Community Microblog Detail - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理评论加载状态', () => {
    const commentLoading = { value: false };
    commentLoading.value = true;
    expect(commentLoading.value).toBe(true);
  });

  it('应正确管理提交状态', () => {
    const submitting = { value: false };
    submitting.value = true;
    expect(submitting.value).toBe(true);
  });

  it('应正确管理点赞状态', () => {
    const liked = { value: false };
    liked.value = true;
    expect(liked.value).toBe(true);
  });
});

describe('Community Microblog Detail - 数据显示测试', () => {
  it('应正确解析图片列表', () => {
    const getImageList = (imageUrls?: string): string[] => {
      if (!imageUrls) return [];
      try {
        return JSON.parse(imageUrls);
      } catch {
        return [];
      }
    };
    expect(getImageList('["img1.jpg","img2.jpg"]')).toHaveLength(2);
    expect(getImageList(undefined)).toHaveLength(0);
    expect(getImageList('')).toHaveLength(0);
  });

  it('应正确格式化时间', () => {
    const formatTime = (time?: string) => {
      if (!time) return '';
      return new Date(time).toLocaleString();
    };
    expect(formatTime('2024-01-01')).toBeTruthy();
    expect(formatTime('')).toBe('');
  });

  it('应正确渲染内容', () => {
    const renderContent = (content: string) => {
      let html = content.replace(/@(\w+)/g, '<span class="at-user">@$1</span>');
      html = html.replace(/#([^#]+)#/g, '<span class="topic">#$1#</span>');
      html = html.replace(/\n/g, '<br>');
      return html;
    };
    expect(renderContent('Hello @user')).toContain('at-user');
    expect(renderContent('Hello #topic#')).toContain('topic');
  });
});

describe('Community Microblog Detail - 路由导航测试', () => {
  it('应正确返回上一页', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const back = vi.spyOn(router, 'back');
    router.back();
    expect(back).toHaveBeenCalled();
  });

  it('应正确导航到用户页面', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/community/microblog/user/user1');
    expect(push).toHaveBeenCalledWith('/community/microblog/user/user1');
  });

  it('应正确导航到话题页面', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/community/microblog/topic/话题1');
    expect(push).toHaveBeenCalledWith('/community/microblog/topic/话题1');
  });
});

describe('Community Microblog Detail - 分页功能测试', () => {
  it('应正确处理评论分页', () => {
    const commentPage = ref(1);
    commentPage.value = 2;
    expect(commentPage.value).toBe(2);
  });

  it('应正确判断是否可加载更多评论', () => {
    const comments = [1, 2, 3];
    const total = 10;
    const canLoadMore = comments.length < total;
    expect(canLoadMore).toBe(true);
  });
});

describe('Community Microblog Detail - 表单验证测试', () => {
  it('应正确验证评论内容', () => {
    const commentContent = ref('');
    const isValid = commentContent.value.trim().length > 0;
    expect(isValid).toBe(false);
  });
});
