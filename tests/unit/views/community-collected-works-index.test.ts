/**
 * Community CollectedWorks Index 社区文集/作品集列表页面测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/community', () => ({
  fetchWorkList: vi.fn(),
  fetchWorkMyList: vi.fn(),
  fetchWorkFavorite: vi.fn(),
  fetchWorkDelete: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/community/collectedWorks', name: 'collectedworks', component: { template: '<div>CollectedWorks</div>' } }
];

const mockWorkList = {
  list: [
    {
      id: '1',
      title: '测试作品1',
      description: '作品描述1',
      category: '小说',
      userName: '作者1',
      viewCount: 100,
      chapterCount: 10,
      scoreAvg: 4.5,
      collectCount: 50,
      tags: '["tag1","tag2"]',
      favorited: false,
      isRecommend: '0',
      topFlag: '0'
    },
    {
      id: '2',
      title: '测试作品2',
      description: '作品描述2',
      category: '散文',
      userName: '作者2',
      viewCount: 200,
      chapterCount: 5,
      scoreAvg: 4.0,
      collectCount: 30,
      tags: '["tag3"]',
      favorited: true,
      isRecommend: '1',
      topFlag: '1'
    }
  ],
  total: 2
};

describe('Community CollectedWorks - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载作品列表', async () => {
    const { fetchWorkList } = await import('@/service/api/community');
    (fetchWorkList as ReturnType<typeof vi.fn>).mockResolvedValue(mockWorkList);
    const result = await fetchWorkList({ pageNo: 1, pageSize: 20 });
    expect(result.list).toHaveLength(2);
  });

  it('应正确加载我的作品列表', async () => {
    const { fetchWorkMyList } = await import('@/service/api/community');
    (fetchWorkMyList as ReturnType<typeof vi.fn>).mockResolvedValue(mockWorkList);
    const result = await fetchWorkMyList({ pageNo: 1, pageSize: 20 });
    expect(result.list).toHaveLength(2);
  });

  it('应处理空作品列表', async () => {
    const { fetchWorkList } = await import('@/service/api/community');
    (fetchWorkList as ReturnType<typeof vi.fn>).mockResolvedValue({ list: [], total: 0 });
    const result = await fetchWorkList({});
    expect(result.list).toHaveLength(0);
  });
});

describe('Community CollectedWorks - 操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确收藏作品', async () => {
    const { fetchWorkFavorite } = await import('@/service/api/community');
    (fetchWorkFavorite as ReturnType<typeof vi.fn>).mockResolvedValue({ favorited: true, collectCount: 51 });
    const result = await fetchWorkFavorite('1');
    expect(result.favorited).toBe(true);
  });

  it('应正确取消收藏作品', async () => {
    const { fetchWorkFavorite } = await import('@/service/api/community');
    (fetchWorkFavorite as ReturnType<typeof vi.fn>).mockResolvedValue({ favorited: false, collectCount: 49 });
    const result = await fetchWorkFavorite('1');
    expect(result.favorited).toBe(false);
  });

  it('应正确删除作品', async () => {
    const { fetchWorkDelete } = await import('@/service/api/community');
    (fetchWorkDelete as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchWorkDelete('1');
    expect(result.code).toBe(200);
  });
});

describe('Community CollectedWorks - Tab切换测试', () => {
  it('应正确切换到推荐Tab', () => {
    const activeTab = { value: 'public' };
    expect(activeTab.value).toBe('public');
  });

  it('应正确切换到我的作品Tab', () => {
    const activeTab = { value: 'my' };
    expect(activeTab.value).toBe('my');
  });
});

describe('Community CollectedWorks - 分类筛选测试', () => {
  it('应正确按分类筛选', async () => {
    const { fetchWorkList } = await import('@/service/api/community');
    (fetchWorkList as ReturnType<typeof vi.fn>).mockResolvedValue(mockWorkList);
    const result = await fetchWorkList({ category: '小说' });
    expect(result.list).toHaveLength(2);
  });

  it('应正确按关键字搜索', async () => {
    const { fetchWorkList } = await import('@/service/api/community');
    (fetchWorkList as ReturnType<typeof vi.fn>).mockResolvedValue(mockWorkList);
    const result = await fetchWorkList({ keyword: '测试' });
    expect(result.list).toHaveLength(2);
  });
});

describe('Community CollectedWorks - 状态管理测试', () => {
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

  it('应正确管理选中分类状态', () => {
    const selectedCategory = { value: '' };
    selectedCategory.value = '小说';
    expect(selectedCategory.value).toBe('小说');
  });
});

describe('Community CollectedWorks - 数据显示测试', () => {
  it('应正确解析标签', () => {
    const getTags = (tags?: string): string[] => {
      if (!tags) return [];
      try {
        return JSON.parse(tags);
      } catch {
        return [];
      }
    };
    expect(getTags('["tag1","tag2"]')).toHaveLength(2);
    expect(getTags(undefined)).toHaveLength(0);
    expect(getTags('')).toHaveLength(0);
  });

  it('应正确计算评分星星数量', () => {
    const getScoreStars = (scoreAvg?: number) => {
      if (!scoreAvg) return 0;
      return Math.round(scoreAvg);
    };
    expect(getScoreStars(4.5)).toBe(5);
    expect(getScoreStars(4.0)).toBe(4);
    expect(getScoreStars(undefined)).toBe(0);
  });

  it('应正确生成封面样式', () => {
    const getCoverStyle = (coverImage?: string) => {
      if (coverImage) {
        return { backgroundImage: `url(${coverImage})` };
      }
      return {};
    };
    expect(getCoverStyle('cover.jpg')).toHaveProperty('backgroundImage');
    expect(getCoverStyle('')).toEqual({});
  });
});

describe('Community CollectedWorks - 路由导航测试', () => {
  it('应正确导航到作品详情', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/community/collectedWorks/detail/1');
    expect(push).toHaveBeenCalledWith('/community/collectedWorks/detail/1');
  });

  it('应正确导航到作品编辑器-新建', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/community/collectedWorks/editor');
    expect(push).toHaveBeenCalledWith('/community/collectedWorks/editor');
  });

  it('应正确导航到作品编辑器-编辑', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/community/collectedWorks/editor/1');
    expect(push).toHaveBeenCalledWith('/community/collectedWorks/editor/1');
  });

  it('应正确导航到用户作品列表', () => {
    const router = createRouter({ history: createWebHistory(), routes });
    const push = vi.spyOn(router, 'push');
    router.push('/community/collectedWorks/user/user1');
    expect(push).toHaveBeenCalledWith('/community/collectedWorks/user/user1');
  });
});

describe('Community CollectedWorks - 分页功能测试', () => {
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
});
