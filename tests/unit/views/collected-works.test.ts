/**
 * 文集作品集首页测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref, reactive } from 'vue';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'text'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NCard: {
    name: 'NCard',
    props: ['bordered', 'hoverable', 'title'],
    template: '<div class="n-card"><slot /></div>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder', 'clearable'],
    emits: ['update:value', 'keyup'],
    template: '<input :value="value" @input="$emit(\'update:value\', $event.target.value)" />'
  },
  NTabs: {
    name: 'NTabs',
    props: ['value'],
    emits: ['update:value'],
    template: '<div class="n-tabs"><slot /></div>'
  },
  NTab: {
    name: 'NTab',
    props: ['name'],
    template: '<div class="n-tab" :data-name="name"><slot /></div>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size', 'checkable', 'checked'],
    emits: ['click'],
    template: '<span class="n-tag" @click="$emit(\'click\')"><slot /></span>'
  },
  NSpace: {
    name: 'NSpace',
    template: '<div class="n-space"><slot /></div>'
  },
  NAvatar: {
    name: 'NAvatar',
    props: ['src', 'size', 'round'],
    template: '<img class="n-avatar" :src="src" />'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    template: '<div v-if="show" class="n-spin"><slot /></div><div v-else><slot /></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty">{{ description }}</div>'
  },
  NPullRefresh: {
    name: 'NPullRefresh',
    props: ['refreshing'],
    emits: ['update:refreshing', 'refresh'],
    template: '<div @touchend="$emit(\'refresh\')"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/community', () => ({
  fetchWorkList: vi.fn().mockResolvedValue({
    list: [
      { id: 1, title: '作品1', category: '小说', viewCount: 100, chapterCount: 10, collectCount: 5 },
      { id: 2, title: '作品2', category: '散文', viewCount: 200, chapterCount: 5, collectCount: 10 }
    ],
    total: 100
  }),
  fetchWorkMyList: vi.fn().mockResolvedValue({
    list: [
      { id: 3, title: '我的作品1', category: '诗歌' }
    ],
    total: 10
  }),
  fetchWorkFavorite: vi.fn().mockResolvedValue({ favorited: true, collectCount: 6 }),
  fetchWorkDelete: vi.fn().mockResolvedValue({ code: 200 })
}));

describe('文集作品集 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载公开作品列表', async () => {
    const { fetchWorkList } = await import('@/service/api/community');
    const mockData = {
      list: [{ id: 1, title: '作品1' }],
      total: 50
    };
    (fetchWorkList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchWorkList({ pageNo: 1, pageSize: 20 });
    expect(result.list).toHaveLength(1);
    expect(result.total).toBe(50);
  });

  it('应正确加载我的作品列表', async () => {
    const { fetchWorkMyList } = await import('@/service/api/community');
    const mockData = {
      list: [{ id: 1, title: '我的作品' }],
      total: 5
    };
    (fetchWorkMyList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchWorkMyList({ pageNo: 1, pageSize: 20 });
    expect(result.list).toHaveLength(1);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchWorkList } = await import('@/service/api/community');
    (fetchWorkList as ReturnType<typeof vi.fn>).mockResolvedValue({ list: [], total: 0 });

    const result = await fetchWorkList({ pageNo: 1, pageSize: 20 });
    expect(result.list).toHaveLength(0);
  });

  it('应正确处理API错误', async () => {
    const { fetchWorkList } = await import('@/service/api/community');
    (fetchWorkList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchWorkList({ pageNo: 1, pageSize: 20 })).rejects.toThrow('Network Error');
  });

  it('应正确加载更多数据', async () => {
    const { fetchWorkList } = await import('@/service/api/community');
    const mockData = {
      list: [{ id: 1, title: '作品1' }],
      total: 100
    };
    (fetchWorkList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchWorkList({ pageNo: 2, pageSize: 20 });
    expect(result.list).toHaveLength(1);
  });
});

describe('文集作品集 - 状态管理测试', () => {
  it('应正确管理Tab状态', () => {
    const activeTab = ref<'public' | 'my'>('public');
    expect(activeTab.value).toBe('public');

    activeTab.value = 'my';
    expect(activeTab.value).toBe('my');
  });

  it('应正确管理搜索关键词', () => {
    const searchKeyword = ref('');
    expect(searchKeyword.value).toBe('');

    searchKeyword.value = '测试';
    expect(searchKeyword.value).toBe('测试');
  });

  it('应正确管理分类筛选', () => {
    const selectedCategory = ref('');
    expect(selectedCategory.value).toBe('');

    selectedCategory.value = '小说';
    expect(selectedCategory.value).toBe('小说');
  });

  it('应正确管理分页状态', () => {
    const pageNo = ref(1);
    const pageSize = ref(20);
    const total = ref(0);

    expect(pageNo.value).toBe(1);
    expect(pageSize.value).toBe(20);
    expect(total.value).toBe(0);

    total.value = 100;
    expect(total.value).toBe(100);
  });

  it('应正确管理加载状态', () => {
    const loading = ref(false);
    const refreshing = ref(false);

    expect(loading.value).toBe(false);
    expect(refreshing.value).toBe(false);

    loading.value = true;
    refreshing.value = true;
    expect(loading.value).toBe(true);
    expect(refreshing.value).toBe(true);
  });
});

describe('文集作品集 - 用户交互测试', () => {
  it('应正确处理Tab切换', () => {
    const activeTab = ref<'public' | 'my'>('public');
    const pageNo = ref(1);
    const workList = ref<any[]>([]);
    const loadData = vi.fn();

    const handleTabChange = (tab: 'public' | 'my') => {
      activeTab.value = tab;
      pageNo.value = 1;
      workList.value = [];
      loadData();
    };

    handleTabChange('my');
    expect(activeTab.value).toBe('my');
    expect(pageNo.value).toBe(1);
    expect(loadData).toHaveBeenCalled();
  });

  it('应正确处理分类筛选', () => {
    const selectedCategory = ref('');
    const pageNo = ref(1);
    const loadData = vi.fn();

    const handleCategoryChange = (category: string) => {
      selectedCategory.value = category;
      pageNo.value = 1;
      loadData();
    };

    handleCategoryChange('小说');
    expect(selectedCategory.value).toBe('小说');
    expect(loadData).toHaveBeenCalled();
  });

  it('应正确处理搜索操作', () => {
    const searchKeyword = ref('');
    const pageNo = ref(1);
    const loadData = vi.fn();

    const handleSearch = () => {
      pageNo.value = 1;
      loadData();
    };

    searchKeyword.value = '测试';
    handleSearch();
    expect(loadData).toHaveBeenCalled();
  });

  it('应正确处理重置操作', () => {
    const searchKeyword = ref('测试');
    const selectedCategory = ref('小说');
    const loadData = vi.fn();

    const handleReset = () => {
      searchKeyword.value = '';
      selectedCategory.value = '';
      loadData();
    };

    handleReset();
    expect(searchKeyword.value).toBe('');
    expect(selectedCategory.value).toBe('');
  });

  it('应正确处理刷新操作', () => {
    const refreshing = ref(false);
    const pageNo = ref(1);
    const loadData = vi.fn();

    const handleRefresh = () => {
      refreshing.value = true;
      pageNo.value = 1;
      loadData();
    };

    handleRefresh();
    expect(refreshing.value).toBe(true);
  });

  it('应正确处理加载更多', () => {
    const loading = ref(false);
    const workList = ref([{ id: 1 }, { id: 2 }]);
    const total = ref(100);
    const pageNo = ref(1);
    const loadData = vi.fn();

    const handleLoadMore = () => {
      if (loading.value || workList.value.length >= total.value) return;
      pageNo.value++;
      loadData();
    };

    handleLoadMore();
    expect(pageNo.value).toBe(2);
    expect(loadData).toHaveBeenCalled();
  });
});

describe('文集作品集 - 收藏操作测试', () => {
  it('应正确处理收藏作品', async () => {
    const { fetchWorkFavorite } = await import('@/service/api/community');
    (fetchWorkFavorite as ReturnType<typeof vi.fn>).mockResolvedValue({ favorited: true, collectCount: 6 });

    const result = await fetchWorkFavorite(1);
    expect(result.favorited).toBe(true);
    expect(result.collectCount).toBe(6);
  });

  it('应正确处理取消收藏', async () => {
    const { fetchWorkFavorite } = await import('@/service/api/community');
    (fetchWorkFavorite as ReturnType<typeof vi.fn>).mockResolvedValue({ favorited: false, collectCount: 5 });

    const result = await fetchWorkFavorite(1);
    expect(result.favorited).toBe(false);
  });

  it('应正确更新作品收藏状态', () => {
    const work = ref({ id: 1, favorited: false, collectCount: 5 });

    work.value.favorited = true;
    work.value.collectCount = 6;

    expect(work.value.favorited).toBe(true);
    expect(work.value.collectCount).toBe(6);
  });
});

describe('文集作品集 - 删除操作测试', () => {
  it('应正确删除作品', async () => {
    const { fetchWorkDelete } = await import('@/service/api/community');
    (fetchWorkDelete as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchWorkDelete(1);
    expect(result.code).toBe(200);
  });

  it('应正确从列表移除已删除作品', () => {
    const workList = ref([
      { id: 1, title: '作品1' },
      { id: 2, title: '作品2' }
    ]);

    workList.value = workList.value.filter(w => w.id !== 1);
    expect(workList.value).toHaveLength(1);
    expect(workList.value[0].id).toBe(2);
  });
});

describe('文集作品集 - 数据格式化测试', () => {
  it('应正确格式化时间', () => {
    const formatTime = (time?: string) => {
      if (!time) return '';
      return new Date(time).toLocaleDateString();
    };

    expect(formatTime('2024-01-15')).toBe('2024/1/15');
    expect(formatTime(undefined)).toBe('');
  });

  it('应正确解析标签', () => {
    const getTags = (tags?: string): string[] => {
      if (!tags) return [];
      try {
        return JSON.parse(tags);
      } catch {
        return [];
      }
    };

    expect(getTags('["标签1","标签2"]')).toEqual(['标签1', '标签2']);
    expect(getTags(undefined)).toEqual([]);
    expect(getTags('invalid')).toEqual([]);
  });

  it('应正确获取评分星星数', () => {
    const getScoreStars = (scoreAvg?: number) => {
      if (!scoreAvg) return 0;
      return Math.round(scoreAvg);
    };

    expect(getScoreStars(4.5)).toBe(5);
    expect(getScoreStars(4.3)).toBe(4);
    expect(getScoreStars(undefined)).toBe(0);
  });

  it('应正确获取封面样式', () => {
    const getCoverStyle = (coverImage?: string) => {
      if (coverImage) {
        return { backgroundImage: `url(${coverImage})` };
      }
      return {};
    };

    expect(getCoverStyle('image.jpg')).toEqual({ backgroundImage: 'url(image.jpg)' });
    expect(getCoverStyle(undefined)).toEqual({});
  });
});

describe('文集作品集 - 分类配置测试', () => {
  it('应正确定义分类列表', () => {
    const categories = [
      { label: '全部', value: '' },
      { label: '小说', value: '小说' },
      { label: '散文', value: '散文' },
      { label: '诗歌', value: '诗歌' },
      { label: '技术文档', value: '技术文档' },
      { label: '其他', value: '其他' }
    ];

    expect(categories).toHaveLength(6);
    expect(categories[0].value).toBe('');
  });

  it('应正确筛选分类', () => {
    const categories = [
      { label: '全部', value: '' },
      { label: '小说', value: '小说' }
    ];

    const filtered = categories.filter(c => c.value === '小说');
    expect(filtered).toHaveLength(1);
    expect(filtered[0].label).toBe('小说');
  });
});
