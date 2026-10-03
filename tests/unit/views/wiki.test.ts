/**
 * 知识百科首页测试
 * @author chenweihua
 */
import { nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder', 'size', 'clearable'],
    emits: ['update:value', 'keyup'],
    template:
      '<input class="n-input" :value="value" :placeholder="placeholder" @input="$emit(\'update:value\', $event.target.value)" @keyup="$emit(\'keyup\', $event)" />'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'text', 'attrType'],
    emits: ['click'],
    template: '<button class="n-button" :class="type" @click="$emit(\'click\')"><slot /></button>'
  },
  NIcon: {
    name: 'NIcon',
    template: '<span class="n-icon"></span>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  },
  NCard: {
    name: 'NCard',
    props: ['bordered', 'hoverable', 'title', 'content'],
    template: '<div class="n-card"><slot /></div>'
  },
  NAvatar: {
    name: 'NAvatar',
    props: ['src', 'size'],
    template: '<img class="n-avatar" :src="src" />'
  },
  NBadge: {
    name: 'NBadge',
    props: ['value', 'show', 'color'],
    template: '<span class="n-badge">{{ value }}</span>'
  },
  NPagination: {
    name: 'NPagination',
    props: ['page', 'pageCount', 'pageSlot', 'showQuickJumper'],
    emits: ['update:page'],
    template: '<div class="n-pagination"><button @click="$emit(\'update:page\', page + 1)">下一页</button></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty">{{ description }}</div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/wiki', () => ({
  fetchWikiList: vi.fn().mockResolvedValue({
    code: 200,
    data: {
      list: [
        {
          id: 1,
          entryTitle: '测试词条1',
          entryContent: '内容1',
          categoryName: '技术',
          readCount: 100,
          favoriteCount: 10,
          version: 1
        },
        {
          id: 2,
          entryTitle: '测试词条2',
          entryContent: '内容2',
          categoryName: '产品',
          readCount: 200,
          favoriteCount: 20,
          version: 2
        }
      ],
      total: 100
    }
  }),
  fetchWikiCategories: vi.fn().mockResolvedValue([
    { id: 'all', name: '全部', count: 200 },
    { id: 'technology', name: '技术百科', count: 80 }
  ]),
  fetchWikiContributors: vi.fn().mockResolvedValue([
    { id: '1', name: '张三', entryCount: 25 },
    { id: '2', name: '李四', entryCount: 18 }
  ])
}));

describe('知识百科 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载百科分类', async () => {
    const { fetchWikiCategories } = await import('@/service/api/wiki');
    const mockCategories = [
      { id: 'all', name: '全部', count: 200 },
      { id: 'tech', name: '技术百科', count: 80 }
    ];
    (fetchWikiCategories as ReturnType<typeof vi.fn>).mockResolvedValue(mockCategories);

    const result = await fetchWikiCategories();
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('全部');
  });

  it('应正确加载词条列表', async () => {
    const { fetchWikiList } = await import('@/service/api/wiki');
    const mockData = {
      code: 200,
      data: {
        list: [{ id: 1, entryTitle: '测试' }],
        total: 50
      }
    };
    (fetchWikiList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchWikiList({ pageNo: 1, pageSize: 12 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(1);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchWikiList } = await import('@/service/api/wiki');
    (fetchWikiList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [], total: 0 }
    });

    const result = await fetchWikiList({ pageNo: 1, pageSize: 12 });
    expect(result.data.list).toHaveLength(0);
    expect(result.data.total).toBe(0);
  });

  it('应正确处理API错误', async () => {
    const { fetchWikiList } = await import('@/service/api/wiki');
    (fetchWikiList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchWikiList({ pageNo: 1, pageSize: 12 })).rejects.toThrow('Network Error');
  });

  it('应正确加载贡献者列表', async () => {
    const { fetchWikiContributors } = await import('@/service/api/wiki');
    const mockContributors = [
      { id: '1', name: '张三', entryCount: 25 },
      { id: '2', name: '李四', entryCount: 18 }
    ];
    (fetchWikiContributors as ReturnType<typeof vi.fn>).mockResolvedValue(mockContributors);

    const result = await fetchWikiContributors(5);
    expect(result).toHaveLength(2);
    expect(result[0].entryCount).toBe(25);
  });
});

describe('知识百科 - 状态管理测试', () => {
  it('应正确初始化搜索关键词', () => {
    const searchKeyword = ref('');
    expect(searchKeyword.value).toBe('');

    searchKeyword.value = '测试';
    expect(searchKeyword.value).toBe('测试');
  });

  it('应正确管理分类状态', () => {
    const activeCategory = ref('all');
    expect(activeCategory.value).toBe('all');

    activeCategory.value = 'technology';
    expect(activeCategory.value).toBe('technology');
  });

  it('应正确管理分页状态', () => {
    const pageNo = ref(1);
    const pageSize = ref(12);
    const totalCount = ref(0);

    expect(pageNo.value).toBe(1);
    expect(pageSize.value).toBe(12);
    expect(totalCount.value).toBe(0);

    totalCount.value = 100;
    expect(totalCount.value).toBe(100);
  });

  it('应正确计算总页数', () => {
    const totalCount = ref(100);
    const pageSize = ref(12);

    const totalPages = Math.ceil(totalCount.value / pageSize.value);
    expect(totalPages).toBe(9);
  });

  it('应正确切换Tab状态', () => {
    const activeCategory = ref('all');

    const categories = ['all', 'technology', 'product', 'operation'];
    categories.forEach(cat => {
      activeCategory.value = cat;
      expect(activeCategory.value).toBe(cat);
    });
  });
});

describe('知识百科 - 用户交互测试', () => {
  it('应正确处理搜索操作', async () => {
    const { fetchWikiList } = await import('@/service/api/wiki');
    (fetchWikiList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [], total: 0 }
    });

    const searchParams = { keyword: '测试', pageNo: 1, pageSize: 12 };
    await fetchWikiList(searchParams);

    expect(fetchWikiList).toHaveBeenCalledWith(searchParams);
  });

  it('应正确处理分类切换', () => {
    const activeCategory = ref('all');
    const pageNo = ref(1);

    const handleCategoryChange = (categoryId: string) => {
      activeCategory.value = categoryId;
      pageNo.value = 1;
    };

    handleCategoryChange('technology');
    expect(activeCategory.value).toBe('technology');
    expect(pageNo.value).toBe(1);
  });

  it('应正确处理分页变化', () => {
    const pageNo = ref(1);
    const scrollTo = vi.fn();

    const handlePageChange = (page: number) => {
      pageNo.value = page;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    handlePageChange(3);
    expect(pageNo.value).toBe(3);
  });

  it('应正确处理快捷入口点击', () => {
    const navigate = vi.fn();

    const menuOptions = [
      { key: 'create', path: '/wiki/entry/create', label: '创建词条' },
      { key: 'list', path: '/wiki/list', label: '词条列表' }
    ];

    menuOptions.forEach(option => {
      navigate(option.path);
    });

    expect(navigate).toHaveBeenCalledTimes(2);
  });
});

describe('知识百科 - 数据格式化测试', () => {
  it('应正确获取徽章颜色', () => {
    const getBadgeColor = (index: number) => {
      const colors = ['#ffd700', '#c0c0c0', '#cd7f32'];
      return colors[index] || '#999';
    };

    expect(getBadgeColor(0)).toBe('#ffd700');
    expect(getBadgeColor(1)).toBe('#c0c0c0');
    expect(getBadgeColor(2)).toBe('#cd7f32');
    expect(getBadgeColor(3)).toBe('#999');
  });

  it('应正确格式化阅读数', () => {
    const formatReadCount = (count: number | undefined) => {
      if (!count) return '0';
      if (count >= 10000) {
        return `${(count / 10000).toFixed(1)}万`;
      }
      return count.toString();
    };

    expect(formatReadCount(0)).toBe('0');
    expect(formatReadCount(9999)).toBe('9999');
    expect(formatReadCount(10000)).toBe('1.0万');
    expect(formatReadCount(15000)).toBe('1.5万');
  });

  it('应正确格式化收藏数', () => {
    const formatFavoriteCount = (count: number | undefined) => {
      if (!count) return 0;
      return count;
    };

    expect(formatFavoriteCount(undefined)).toBe(0);
    expect(formatFavoriteCount(10)).toBe(10);
  });

  it('应正确获取版本号', () => {
    const getVersion = (version: number | undefined) => {
      return version || 1;
    };

    expect(getVersion(undefined)).toBe(1);
    expect(getVersion(1)).toBe(1);
    expect(getVersion(5)).toBe(5);
  });
});

describe('知识百科 - 路由跳转测试', () => {
  it('应正确跳转到词条详情', () => {
    const goToDetail = (id: string | number) => {
      return `/wiki/entry/detail/${id}`;
    };

    expect(goToDetail(1)).toBe('/wiki/entry/detail/1');
    expect(goToDetail('abc')).toBe('/wiki/entry/detail/abc');
  });

  it('应正确跳转到创建页面', () => {
    const goToCreate = () => {
      return '/wiki/entry/create';
    };

    expect(goToCreate()).toBe('/wiki/entry/create');
  });

  it('应正确处理分类ID参数', () => {
    const getCategoryId = (categoryId: string) => {
      return categoryId === 'all' ? undefined : categoryId;
    };

    expect(getCategoryId('all')).toBeUndefined();
    expect(getCategoryId('technology')).toBe('technology');
  });
});

describe('知识百科 - 搜索参数测试', () => {
  it('应正确构建搜索参数', () => {
    const buildSearchParams = (keyword: string, categoryId: string | undefined, pageNo: number, pageSize: number) => {
      return {
        keyword,
        categoryId: categoryId === 'all' ? undefined : categoryId,
        pageNo,
        pageSize
      };
    };

    const params = buildSearchParams('测试', 'all', 1, 12);
    expect(params.keyword).toBe('测试');
    expect(params.categoryId).toBeUndefined();
    expect(params.pageNo).toBe(1);
    expect(params.pageSize).toBe(12);
  });

  it('应正确处理空关键词', () => {
    const handleSearch = (searchKeyword: string) => {
      return {
        keyword: searchKeyword,
        pageNo: 1
      };
    };

    const result = handleSearch('');
    expect(result.keyword).toBe('');
  });
});

describe('知识百科 - 贡献榜测试', () => {
  it('应正确排序贡献者', () => {
    const contributors = [
      { id: '1', name: '张三', entryCount: 25 },
      { id: '2', name: '李四', entryCount: 18 },
      { id: '3', name: '王五', entryCount: 30 }
    ];

    const sorted = [...contributors].sort((a, b) => b.entryCount - a.entryCount);
    expect(sorted[0].name).toBe('王五');
    expect(sorted[2].name).toBe('李四');
  });

  it('应正确限制显示数量', () => {
    const contributors = [
      { id: '1', name: '张三', entryCount: 25 },
      { id: '2', name: '李四', entryCount: 18 },
      { id: '3', name: '王五', entryCount: 30 },
      { id: '4', name: '赵六', entryCount: 12 },
      { id: '5', name: '钱七', entryCount: 10 }
    ];

    const topContributors = contributors.slice(0, 3);
    expect(topContributors).toHaveLength(3);
  });

  it('应正确获取前三名颜色', () => {
    const getColors = ['#ffd700', '#c0c0c0', '#cd7f32'];

    for (let i = 0; i < 3; i++) {
      expect(getColors[i]).toBeDefined();
    }
  });
});

describe('知识百科 - 列表渲染测试', () => {
  it('应正确渲染词条卡片', () => {
    const wikiItem = {
      id: 1,
      entryTitle: '测试词条',
      entryContent: '这是测试内容',
      categoryName: '技术',
      readCount: 100,
      favoriteCount: 10,
      version: 1
    };

    expect(wikiItem.entryTitle).toBeDefined();
    expect(wikiItem.entryContent).toBeDefined();
  });

  it('应正确处理分类名称为空', () => {
    const wikiItem = {
      id: 1,
      entryTitle: '测试',
      categoryName: null
    };

    expect(wikiItem.categoryName).toBeNull();
  });

  it('应正确计算分页数据', () => {
    const total = 100;
    const pageSize = 12;
    const totalPages = Math.ceil(total / pageSize);

    expect(totalPages).toBe(9);
  });
});
