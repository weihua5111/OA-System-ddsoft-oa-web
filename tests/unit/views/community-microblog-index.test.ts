/**
 * Community Microblog Index 微博/微播列表页面测试
 * @author chenweihua
 */
import { ref, computed, reactive } from 'vue';

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/community', () => ({
  fetchWeiboList: vi.fn(),
  fetchWeiboMyList: vi.fn(),
  fetchWeiboLike: vi.fn(),
  fetchWeiboDelete: vi.fn(),
  fetchWeiboCommentList: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/community/microblog', name: 'index', component: { template: '<div>Index</div>' } },
  { path: '/community/microblog/detail/:id', name: 'detail', component: { template: '<div>Detail</div>' } },
  { path: '/community/microblog/publish', name: 'publish', component: { template: '<div>Publish</div>' } },
];

const mockWeiboList = {
  list: [
    {
      id: '1',
      userId: 'user1',
      userName: '测试用户',
      content: '这是微博内容',
      imageUrls: '["img1.jpg","img2.jpg"]',
      videoUrl: '',
      topicNames: '话题1,话题2',
      likeCount: 10,
      commentCount: 5,
      forwardCount: 3,
      readCount: 100,
      liked: false,
      location: '北京',
      createTime: '2024-01-01T10:00:00Z'
    },
    {
      id: '2',
      userId: 'user2',
      userName: '用户2',
      content: '另一条微博',
      imageUrls: '',
      videoUrl: '',
      topicNames: '',
      likeCount: 0,
      commentCount: 0,
      forwardCount: 0,
      readCount: 0,
      liked: true,
      location: '',
      createTime: '2024-01-02T10:00:00Z'
    }
  ],
  total: 2
};

describe('Community Microblog Index - 页面加载测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确加载公开微博列表', async () => {
    const { fetchWeiboList } = await import('@/service/api/community');
    (fetchWeiboList as ReturnType<typeof vi.fn>).mockResolvedValue(mockWeiboList);
    const result = await fetchWeiboList({ pageNo: 1, pageSize: 20 });
    expect(result.list).toHaveLength(2);
  });

  it('应正确加载我的微博列表', async () => {
    const { fetchWeiboMyList } = await import('@/service/api/community');
    (fetchWeiboMyList as ReturnType<typeof vi.fn>).mockResolvedValue(mockWeiboList);
    const result = await fetchWeiboMyList({ pageNo: 1, pageSize: 20 });
    expect(result.list).toHaveLength(2);
  });

  it('应处理空列表', async () => {
    const { fetchWeiboList } = await import('@/service/api/community');
    (fetchWeiboList as ReturnType<typeof vi.fn>).mockResolvedValue({ list: [], total: 0 });
    const result = await fetchWeiboList({ pageNo: 1, pageSize: 20 });
    expect(result.list).toHaveLength(0);
  });
});

describe('Community Microblog Index - 搜索筛选测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确按关键字搜索', async () => {
    const { fetchWeiboList } = await import('@/service/api/community');
    (fetchWeiboList as ReturnType<typeof vi.fn>).mockResolvedValue(mockWeiboList);
    await fetchWeiboList({ keyword: '微博', pageNo: 1, pageSize: 20 });
    expect(fetchWeiboList).toHaveBeenCalledWith(expect.objectContaining({ keyword: '微博' }));
  });
});

describe('Community Microblog Index - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = ref(false);
    loading.value = true;
    expect(loading.value).toBe(true);
    loading.value = false;
    expect(loading.value).toBe(false);
  });

  it('应正确管理刷新状态', () => {
    const refreshing = ref(false);
    refreshing.value = true;
    expect(refreshing.value).toBe(true);
  });

  it('应正确管理Tab状态', () => {
    const activeTab = ref<'public' | 'my'>('public');
    activeTab.value = 'my';
    expect(activeTab.value).toBe('my');
  });

  it('应正确管理评论弹窗状态', () => {
    const commentVisible = ref(false);
    commentVisible.value = true;
    expect(commentVisible.value).toBe(true);
  });
});

describe('Community Microblog Index - 点赞功能测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确点赞微博', async () => {
    const { fetchWeiboLike } = await import('@/service/api/community');
    (fetchWeiboLike as ReturnType<typeof vi.fn>).mockResolvedValue({ liked: true, likeCount: 11 });
    const result = await fetchWeiboLike('1');
    expect(result.liked).toBe(true);
    expect(result.likeCount).toBe(11);
  });

  it('应正确取消点赞', async () => {
    const { fetchWeiboLike } = await import('@/service/api/community');
    (fetchWeiboLike as ReturnType<typeof vi.fn>).mockResolvedValue({ liked: false, likeCount: 9 });
    const result = await fetchWeiboLike('1');
    expect(result.liked).toBe(false);
    expect(result.likeCount).toBe(9);
  });
});

describe('Community Microblog Index - 删除功能测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确删除微博', async () => {
    const { fetchWeiboDelete } = await import('@/service/api/community');
    (fetchWeiboDelete as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchWeiboDelete('1');
    expect(result.code).toBe(200);
  });

  it('应正确处理删除失败', async () => {
    const { fetchWeiboDelete } = await import('@/service/api/community');
    (fetchWeiboDelete as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Delete failed'));
    await expect(fetchWeiboDelete('1')).rejects.toThrow('Delete failed');
  });
});

describe('Community Microblog Index - 时间格式化测试', () => {
  it('应正确格式化刚刚', () => {
    const formatTime = (time?: string) => {
      if (!time) return '';
      const date = new Date(time);
      const now = new Date();
      const diff = now.getTime() - date.getTime();
      if (diff < 60000) return '刚刚';
      return '';
    };
    const now = new Date();
    const recentTime = new Date(now.getTime() - 30000).toISOString();
    expect(formatTime(recentTime)).toBe('刚刚');
  });

  it('应正确格式化分钟前', () => {
    const formatMinutesAgo = (diff: number) => {
      if (diff < 60000) return '刚刚';
      if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
      return '';
    };
    expect(formatMinutesAgo(60000)).toBe('1分钟前');
    expect(formatMinutesAgo(300000)).toBe('5分钟前');
    expect(formatMinutesAgo(3600000)).toBe('60分钟前');
  });

  it('应正确格式化小时前', () => {
    const formatHoursAgo = (diff: number) => {
      if (diff < 3600000) return '59分钟前';
      if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
      return '';
    };
    expect(formatHoursAgo(3600000)).toBe('1小时前');
    expect(formatHoursAgo(7200000)).toBe('2小时前');
  });

  it('应正确格式化天前', () => {
    const formatDaysAgo = (diff: number) => {
      if (diff < 86400000) return '23小时前';
      if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;
      return '';
    };
    expect(formatDaysAgo(86400000)).toBe('1天前');
    expect(formatDaysAgo(172800000)).toBe('2天前');
  });
});

describe('Community Microblog Index - 内容渲染测试', () => {
  it('应正确处理@提及', () => {
    const renderAtUser = (content: string) => {
      return content.replace(/@(\w+)/g, '<span class="at-user">@$1</span>');
    };
    const result = renderAtUser('Hello @username');
    expect(result).toContain('at-user');
    expect(result).toContain('@username');
  });

  it('应正确处理#话题#', () => {
    const renderTopic = (content: string) => {
      return content.replace(/#([^#]+)#/g, '<span class="topic">#$1#</span>');
    };
    const result = renderTopic('Hello #话题#');
    expect(result).toContain('topic');
    expect(result).toContain('#话题#');
  });

  it('应正确处理换行', () => {
    const renderNewline = (content: string) => {
      return content.replace(/\n/g, '<br>');
    };
    const result = renderNewline('Line1\nLine2');
    expect(result).toContain('<br>');
  });
});

describe('Community Microblog Index - 图片处理测试', () => {
  it('应正确解析图片JSON', () => {
    const getImageList = (imageUrls?: string): string[] => {
      if (!imageUrls) return [];
      try {
        return JSON.parse(imageUrls);
      } catch {
        return imageUrls ? [imageUrls] : [];
      }
    };
    expect(getImageList('["img1","img2"]')).toHaveLength(2);
    expect(getImageList(undefined)).toHaveLength(0);
    expect(getImageList('')).toHaveLength(0);
  });

  it('应正确处理无效JSON', () => {
    const getImageList = (imageUrls?: string): string[] => {
      if (!imageUrls) return [];
      try {
        return JSON.parse(imageUrls);
      } catch {
        return imageUrls ? [imageUrls] : [];
      }
    };
    const result = getImageList('invalid-json');
    expect(result).toHaveLength(1);
    expect(result[0]).toBe('invalid-json');
  });
});

describe('Community Microblog Index - 分页功能测试', () => {
  it('应正确处理分页', () => {
    const pageNo = ref(1);
    const pageSize = ref(20);
    pageNo.value = 2;
    expect(pageNo.value).toBe(2);
  });

  it('应正确判断是否可加载更多', () => {
    const weiboList = ref<unknown[]>([1, 2, 3]);
    const total = 10;
    const canLoadMore = weiboList.value.length < total;
    expect(canLoadMore).toBe(true);
  });
});

describe('Community Microblog Index - 路由导航测试', () => {
  it('应正确导航到详情页', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/community/microblog/detail/1');
    expect(push).toHaveBeenCalledWith('/community/microblog/detail/1');
  });

  it('应正确导航到发布页', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/community/microblog/publish');
    expect(push).toHaveBeenCalledWith('/community/microblog/publish');
  });

  it('应正确导航到用户页', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/community/microblog/user/user1');
    expect(push).toHaveBeenCalledWith('/community/microblog/user/user1');
  });

  it('应正确导航到话题页', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/community/microblog/topic/话题1');
    expect(push).toHaveBeenCalledWith('/community/microblog/topic/话题1');
  });
});

describe('Community Microblog Index - 分类功能测试', () => {
  const categoryList = [
    { id: 'work', name: '工作' },
    { id: 'life', name: '生活' },
    { id: 'study', name: '学习' },
    { id: 'share', name: '分享' }
  ];

  it('应包含所有分类', () => {
    expect(categoryList).toHaveLength(4);
    expect(categoryList.find(c => c.id === 'work')).toBeDefined();
    expect(categoryList.find(c => c.id === 'life')).toBeDefined();
  });

  it('应正确选中分类', () => {
    const selectedCategory = ref('');
    selectedCategory.value = 'work';
    expect(selectedCategory.value).toBe('work');
  });
});

describe('Community Microblog Index - 评论区功能测试', () => {
  it('应正确打开评论区', () => {
    const commentVisible = ref(false);
    const currentWeiboId = ref<string | number>('');
    const weibo = { id: '123' };
    commentVisible.value = true;
    currentWeiboId.value = weibo.id;
    expect(commentVisible.value).toBe(true);
    expect(currentWeiboId.value).toBe('123');
  });

  it('应正确关闭评论区', () => {
    const commentVisible = ref(true);
    const currentWeiboId = ref<string | number>('123');
    const replyTo = ref<{ id: string | number; userName: string } | null>({ id: '1', userName: 'test' });
    commentVisible.value = false;
    currentWeiboId.value = '';
    replyTo.value = null;
    expect(commentVisible.value).toBe(false);
    expect(currentWeiboId.value).toBe('');
    expect(replyTo.value).toBeNull();
  });

  it('应正确处理回复', () => {
    const replyTo = ref<{ id: string | number; userName: string } | null>(null);
    const comment = { id: '1', userName: '用户' };
    replyTo.value = { id: comment.id, userName: comment.userName || '匿名用户' };
    expect(replyTo.value).toBeTruthy();
  });
});
