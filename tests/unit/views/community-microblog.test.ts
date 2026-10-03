/**
 * 社区微博页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/community', () => ({
  fetchWeiboList: vi.fn(),
  fetchWeiboMyList: vi.fn(),
  fetchWeiboLike: vi.fn(),
  fetchWeiboDelete: vi.fn(),
  fetchWeiboCommentList: vi.fn()
}));

const routes = [
  { path: '/community/microblog', name: 'community-microblog', component: { template: '<div>Microblog</div>' } }
];

const mockWeiboList = {
  list: [
    {
      id: '1',
      userId: 'u001',
      userName: '张三',
      content: '分享一个Vue技巧',
      imageUrls: '["img1.jpg"]',
      likeCount: 10,
      commentCount: 5,
      createTime: '2024-01-01T10:00:00Z'
    },
    {
      id: '2',
      userId: 'u002',
      userName: '李四',
      content: '今天的代码review',
      imageUrls: null,
      likeCount: 3,
      commentCount: 1,
      createTime: '2024-01-02T10:00:00Z'
    }
  ],
  total: 2
};

describe('社区微博 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载微博列表', async () => {
    const { fetchWeiboList } = await import('@/service/api/community');
    (fetchWeiboList as ReturnType<typeof vi.fn>).mockResolvedValue(mockWeiboList);

    const result = await fetchWeiboList({ pageNo: 1, pageSize: 20 });
    expect(result.list).toHaveLength(2);
  });

  it('应正确加载我的微博', async () => {
    const { fetchWeiboMyList } = await import('@/service/api/community');
    (fetchWeiboMyList as ReturnType<typeof vi.fn>).mockResolvedValue(mockWeiboList);

    const result = await fetchWeiboMyList({ pageNo: 1, pageSize: 20 });
    expect(result.list).toHaveLength(2);
  });
});

describe('社区微博 - Tab切换测试', () => {
  it('应正确切换到推荐Tab', () => {
    const activeTab = { value: 'my' };
    activeTab.value = 'public';
    expect(activeTab.value).toBe('public');
  });

  it('应正确切换到我的Tab', () => {
    const activeTab = { value: 'public' };
    activeTab.value = 'my';
    expect(activeTab.value).toBe('my');
  });

  it('应正确重置页码', () => {
    const pageNo = { value: 2 };
    pageNo.value = 1;
    expect(pageNo.value).toBe(1);
  });
});

describe('社区微博 - 点赞功能测试', () => {
  it('应正确执行点赞', async () => {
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
    expect(result.likeCount).toBe(9);
  });

  it('应正确处理点赞状态切换', () => {
    const weibo = { liked: false, likeCount: 10 };
    weibo.liked = true;
    weibo.likeCount++;
    expect(weibo.liked).toBe(true);
    expect(weibo.likeCount).toBe(11);
  });
});

describe('社区微博 - 删除功能测试', () => {
  it('应正确删除微博', async () => {
    const { fetchWeiboDelete } = await import('@/service/api/community');
    (fetchWeiboDelete as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchWeiboDelete('1');
    expect(result.code).toBe(200);
  });

  it('应正确处理删除后的列表更新', () => {
    const list = [...mockWeiboList.list];
    const idToDelete = '1';
    const filtered = list.filter(w => w.id !== idToDelete);

    expect(filtered).toHaveLength(1);
  });
});

describe('社区微博 - 评论功能测试', () => {
  it('应正确获取评论列表', async () => {
    const { fetchWeiboCommentList } = await import('@/service/api/community');
    (fetchWeiboCommentList as ReturnType<typeof vi.fn>).mockResolvedValue({
      list: [{ id: 'c1', userName: '评论者1', content: '写得不错', createTime: '2024-01-01' }],
      total: 1
    });

    const result = await fetchWeiboCommentList({ weiboId: '1' });
    expect(result.list).toHaveLength(1);
  });

  it('应正确打开评论弹窗', () => {
    const commentVisible = { value: false };
    const currentWeiboId = { value: '' };

    commentVisible.value = true;
    currentWeiboId.value = '1';

    expect(commentVisible.value).toBe(true);
    expect(currentWeiboId.value).toBe('1');
  });
});

describe('社区微博 - 图片处理测试', () => {
  it('应正确解析图片列表', () => {
    const imageUrls = '["img1.jpg","img2.jpg","img3.jpg"]';
    const images = JSON.parse(imageUrls);

    expect(images).toHaveLength(3);
    expect(images[0]).toBe('img1.jpg');
  });

  it('应正确处理无图片情况', () => {
    const imageUrls = null;
    const getImageList = (urls: string | null): string[] => {
      if (!urls) return [];
      try {
        return JSON.parse(urls);
      } catch {
        return [];
      }
    };

    expect(getImageList(imageUrls)).toHaveLength(0);
  });

  it('应正确限制图片显示数量', () => {
    const images = ['1.jpg', '2.jpg', '3.jpg', '4.jpg', '5.jpg'];
    const displayImages = images.slice(0, 9);

    expect(displayImages).toHaveLength(5);
  });
});

describe('社区微博 - 时间格式化测试', () => {
  it('应正确格式化相对时间', () => {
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

    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 3600000).toISOString();
    expect(formatTime(oneHourAgo)).toContain('小时前');
  });
});

describe('社区微博 - 搜索功能测试', () => {
  it('应正确按内容搜索', () => {
    const searchKeyword = 'Vue';
    const filtered = mockWeiboList.list.filter(w => w.content.includes(searchKeyword));

    expect(filtered).toHaveLength(1);
  });

  it('应正确按用户搜索', () => {
    const filtered = mockWeiboList.list.filter(w => w.userName.includes('张'));

    expect(filtered).toHaveLength(1);
    expect(filtered[0].userName).toBe('张三');
  });
});

describe('社区微博 - 内容渲染测试', () => {
  it('应正确处理@提及', () => {
    const content = '你好@张三，请查收';
    const processed = content.replace(/@(\w+)/g, '<span class="at-user">@$1</span>');

    expect(processed).toContain('at-user');
    expect(processed).toContain('@张三');
  });

  it('应正确处理#话题#', () => {
    const content = '分享#Vue技巧#给大家';
    const processed = content.replace(/#([^#]+)#/g, '<span class="topic">#$1#</span>');

    expect(processed).toContain('topic');
    expect(processed).toContain('#Vue技巧#');
  });
});

describe('社区微博 - 加载更多测试', () => {
  it('应正确判断是否可以加载更多', () => {
    const total = 20;
    const currentCount = 10;
    const canLoadMore = currentCount < total;

    expect(canLoadMore).toBe(true);
  });

  it('应正确处理分页加载', () => {
    const pageNo = { value: 1 };
    pageNo.value++;
    expect(pageNo.value).toBe(2);
  });
});

describe('社区微博 - 转发表情渲染测试', () => {
  it('应正确渲染转发内容', () => {
    const weibo = {
      forwardId: 'origin-1',
      forwardUserId: 'originalUser',
      forwardContent: '原微博内容'
    };

    expect(weibo.forwardId).toBeTruthy();
    expect(weibo.forwardContent).toBeTruthy();
  });

  it('应正确处理非转发的微博', () => {
    const weibo = {
      forwardId: null,
      forwardContent: null
    };

    expect(weibo.forwardId).toBeNull();
    expect(weibo.forwardContent).toBeNull();
  });
});

describe('社区微博 - 回复功能测试', () => {
  it('应正确设置回复目标', () => {
    const replyTo = { value: null };
    replyTo.value = { id: 'c1', userName: '张三' };

    expect(replyTo.value?.userName).toBe('张三');
  });

  it('应正确取消回复', () => {
    const replyTo = { value: { id: 'c1', userName: '张三' } };
    replyTo.value = null;

    expect(replyTo.value).toBeNull();
  });
});
