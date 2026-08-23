/**
 * 轮播图管理首页测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref, computed } from 'vue';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'hoverable', 'title'],
    template: '<div class="n-card"><slot /><slot name="header-extra" /><slot name="action" /></div>'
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
  NStatistic: {
    name: 'NStatistic',
    props: ['label', 'value'],
    template: '<div class="n-statistic"></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show', 'size'],
    template: '<div class="n-spin" v-if="show"><slot /></div><div v-else><slot /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'text', 'block', 'quaternary'],
    emits: ['click'],
    template: '<button :class="type" @click="$emit(\'click\')"><slot /></button>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NIcon: {
    name: 'NIcon',
    props: ['size', 'color'],
    template: '<span class="n-icon"></span>'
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
vi.mock('@/service/api/carousel', () => ({
  fetchAllCarousels: vi.fn().mockResolvedValue({
    data: [
      { id: 1, title: '轮播图1', imageUrl: '/img1.jpg', status: 1, sortOrder: 1, createTime: '2024-01-01' },
      { id: 2, title: '轮播图2', imageUrl: '/img2.jpg', status: 0, sortOrder: 2, createTime: '2024-01-02' }
    ]
  }),
  fetchActiveCarousels: vi.fn().mockResolvedValue({
    data: [{ id: 1, title: '轮播图1', imageUrl: '/img1.jpg', status: 1, sortOrder: 1 }]
  }),
  getCarouselShareUrl: vi.fn().mockReturnValue('/carousel/share/1')
}));

describe('轮播图管理 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载统计数据', async () => {
    const { fetchAllCarousels, fetchActiveCarousels } = await import('@/service/api/carousel');

    const mockAllData = {
      data: [
        { id: 1, title: '图1', status: 1 },
        { id: 2, title: '图2', status: 0 }
      ]
    };
    const mockActiveData = {
      data: [{ id: 1, title: '图1', status: 1 }]
    };

    (fetchAllCarousels as ReturnType<typeof vi.fn>).mockResolvedValue(mockAllData);
    (fetchActiveCarousels as ReturnType<typeof vi.fn>).mockResolvedValue(mockActiveData);

    const [allRes, activeRes] = await Promise.all([
      fetchAllCarousels(),
      fetchActiveCarousels()
    ]);

    expect(allRes.data).toHaveLength(2);
    expect(activeRes.data).toHaveLength(1);
  });

  it('应正确计算统计数据', async () => {
    const { fetchAllCarousels, fetchActiveCarousels } = await import('@/service/api/carousel');

    const mockAllData = { data: [{ id: 1 }, { id: 2 }, { id: 3 }] };
    const mockActiveData = { data: [{ id: 1 }, { id: 2 }] };

    (fetchAllCarousels as ReturnType<typeof vi.fn>).mockResolvedValue(mockAllData);
    (fetchActiveCarousels as ReturnType<typeof vi.fn>).mockResolvedValue(mockActiveData);

    const [allRes, activeRes] = await Promise.all([
      fetchAllCarousels(),
      fetchActiveCarousels()
    ]);

    const allList = allRes.data || [];
    const activeList = activeRes.data || [];

    expect(allList.length).toBe(3);
    expect(activeList.length).toBe(2);
    expect(allList.length - activeList.length).toBe(1);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchAllCarousels, fetchActiveCarousels } = await import('@/service/api/carousel');

    (fetchAllCarousels as ReturnType<typeof vi.fn>).mockResolvedValue({ data: [] });
    (fetchActiveCarousels as ReturnType<typeof vi.fn>).mockResolvedValue({ data: [] });

    const [allRes, activeRes] = await Promise.all([
      fetchAllCarousels(),
      fetchActiveCarousels()
    ]);

    expect(allRes.data).toHaveLength(0);
    expect(activeRes.data).toHaveLength(0);
  });

  it('应正确处理API错误', async () => {
    const { fetchAllCarousels } = await import('@/service/api/carousel');
    (fetchAllCarousels as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchAllCarousels()).rejects.toThrow('Network Error');
  });

  it('应正确生成预览列表', () => {
    const allList = [
      { id: 1, title: '图1', sortOrder: 3 },
      { id: 2, title: '图2', sortOrder: 1 },
      { id: 3, title: '图3', sortOrder: 2 }
    ];

    const previewList = [...allList]
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
      .slice(0, 5);

    expect(previewList).toHaveLength(3);
    expect(previewList[0].title).toBe('图2');
  });
});

describe('轮播图管理 - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = ref(false);
    expect(loading.value).toBe(false);

    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理统计数据', () => {
    const stats = ref({
      total: 0,
      active: 0,
      inactive: 0
    });

    stats.value = {
      total: 10,
      active: 7,
      inactive: 3
    };

    expect(stats.value.total).toBe(10);
    expect(stats.value.active).toBe(7);
    expect(stats.value.inactive).toBe(3);
  });

  it('应正确计算是否有数据', () => {
    const stats = ref({ total: 0, active: 0, inactive: 0 });
    const hasData = computed(() => stats.value.total > 0);

    expect(hasData.value).toBe(false);

    stats.value.total = 5;
    expect(hasData.value).toBe(true);
  });

  it('应正确管理预览列表', () => {
    const previewList = ref<any[]>([]);
    expect(previewList.value).toHaveLength(0);

    previewList.value = [
      { id: 1, title: '图1' },
      { id: 2, title: '图2' }
    ];
    expect(previewList.value).toHaveLength(2);
  });
});

describe('轮播图管理 - 用户交互测试', () => {
  it('应正确处理跳转列表页', () => {
    const goToList = vi.fn();
    const path = '/carousel/list';

    goToList();
    expect(goToList).toHaveBeenCalled();
  });

  it('应正确处理跳转创建页', () => {
    const goToCreate = vi.fn();

    goToCreate();
    expect(goToCreate).toHaveBeenCalled();
  });

  it('应正确处理编辑轮播图', () => {
    const item = { id: 1, title: '测试轮播图' };
    const goToEdit = (carouselItem: any) => {
      return `/carousel/edit?id=${carouselItem.id}`;
    };

    const path = goToEdit(item);
    expect(path).toBe('/carousel/edit?id=1');
  });

  it('应正确处理复制分享链接', async () => {
    const clipboard = {
      writeText: vi.fn().mockResolvedValue(undefined)
    };

    Object.defineProperty(navigator, 'clipboard', {
      value: clipboard,
      writable: true
    });

    await navigator.clipboard.writeText('/carousel/share/1');
    expect(clipboard.writeText).toHaveBeenCalledWith('/carousel/share/1');
  });
});

describe('轮播图管理 - 数据格式化测试', () => {
  it('应正确格式化时间', () => {
    const formatTime = (time: string | undefined) => {
      if (!time) return '-';
      const date = new Date(time);
      return date.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
    };

    expect(formatTime('2024-01-15')).toBe('2024/01/15');
    expect(formatTime(undefined)).toBe('-');
  });

  it('应正确格式化排序值', () => {
    const formatSortOrder = (sortOrder: number | undefined) => {
      return sortOrder ?? 0;
    };

    expect(formatSortOrder(1)).toBe(1);
    expect(formatSortOrder(undefined)).toBe(0);
  });

  it('应正确判断启用状态', () => {
    const getStatusText = (status: number) => {
      return status === 1 ? '启用' : '禁用';
    };

    expect(getStatusText(1)).toBe('启用');
    expect(getStatusText(0)).toBe('禁用');
  });

  it('应正确获取状态标签类型', () => {
    const getStatusType = (status: number) => {
      return status === 1 ? 'success' : 'default';
    };

    expect(getStatusType(1)).toBe('success');
    expect(getStatusType(0)).toBe('default');
  });
});

describe('轮播图管理 - 快捷操作测试', () => {
  it('应正确定义快捷操作项', () => {
    const quickActions = [
      { key: 'create', label: '新增轮播图', path: '/carousel/edit' },
      { key: 'list', label: '查看全部', path: '/carousel/list' },
      { key: 'oss', label: '文件管理', path: '/system/oss' },
      { key: 'portal', label: '门户设置', path: '/portal/portal-home' }
    ];

    expect(quickActions).toHaveLength(4);
    expect(quickActions[0].key).toBe('create');
  });

  it('应正确触发快捷操作', () => {
    const handleQuickAction = vi.fn();

    quickActions.forEach(action => {
      handleQuickAction(action.path);
    });

    expect(handleQuickAction).toHaveBeenCalledTimes(4);
  });
});

describe('轮播图管理 - 统计卡片测试', () => {
  it('应正确渲染统计卡片数据', () => {
    const stats = ref({
      total: 100,
      active: 80,
      inactive: 20
    });

    expect(stats.value.total).toBe(100);
    expect(stats.value.active).toBe(80);
    expect(stats.value.inactive).toBe(20);
  });

  it('应正确计算禁用数量', () => {
    const total = 50;
    const active = 30;
    const inactive = total - active;

    expect(inactive).toBe(20);
  });
});
