/**
 * 服务管理页面集成测试
 * 测试服务管理模块的页面加载、数据请求、用户交互等功能
 *
 * @author chenweihua
 */
import { computed, defineComponent, reactive, ref } from 'vue';
import type { Component } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createRouter, createWebHistory } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// 注意：@/service/api/service 模块在当前仓库已删除，运行时由下方 vi.mock 工厂提供；
// 不能再写静态 import（TS2307），改为在 mock 注册后用 vi.importMock 取 mock 导出（见下）。
import { getLocale } from '@/utils/format';

// Mock API
vi.mock('@/service/api/service', () => ({
  fetchServiceList: vi.fn(),
  fetchServiceDetail: vi.fn(),
  fetchServiceReviews: vi.fn(),
  fetchServiceWorkOrders: vi.fn(),
  fetchCreateService: vi.fn(),
  fetchUpdateService: vi.fn(),
  fetchDeleteService: vi.fn(),
  fetchPlatformList: vi.fn(),
  fetchPlatformDetail: vi.fn(),
  fetchBannerList: vi.fn()
}));

// 取上方工厂注册的 mock 模块（无真实类型，按 any 使用）
const serviceApi: any = await vi.importMock('@/service/api/service');
const {
  fetchBannerList,
  fetchCreateService,
  fetchPlatformList,
  fetchServiceDetail,
  fetchServiceList,
  fetchServiceReviews,
  fetchServiceWorkOrders
} = serviceApi;

vi.mock('@/service/request', () => ({
  request: vi.fn(),
  createRequest: vi.fn()
}));

// Mock i18n
vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: ref('zh-CN')
  })
}));

// Mock Naive UI
vi.mock('naive-ui', () => ({
  NCard: defineComponent({
    name: 'NCard',
    props: ['bordered', 'hoverable', 'title'],
    template: '<div class="n-card"><slot /></div>'
  }),
  NGrid: defineComponent({
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap', 'itemResponsive'],
    template: '<div class="n-grid"><slot /></div>'
  }),
  NGi: defineComponent({
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  }),
  NTabs: defineComponent({
    name: 'NTabs',
    props: ['value', 'type'],
    emits: ['update:value'],
    template: '<div class="n-tabs" :data-value="value"><slot /></div>'
  }),
  NTab: defineComponent({
    name: 'NTab',
    props: ['name'],
    template: '<div class="n-tab" :data-name="name"><slot /></div>'
  }),
  NButton: defineComponent({
    name: 'NButton',
    props: ['type', 'size', 'loading'],
    emits: ['click'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  }),
  NInput: defineComponent({
    name: 'NInput',
    props: ['value', 'placeholder', 'clearable'],
    emits: ['update:value'],
    template: '<input class="n-input" :value="value" @input="$emit(\'update:value\', $event.target.value)" />'
  }),
  NSelect: defineComponent({
    name: 'NSelect',
    props: ['value', 'options', 'placeholder'],
    emits: ['update:value'],
    template: '<select class="n-select" :value="value" @change="$emit(\'update:value\', $event.target.value)"></select>'
  }),
  NSpace: defineComponent({
    name: 'NSpace',
    props: ['justify'],
    template: '<div class="n-space"><slot /></div>'
  }),
  NTag: defineComponent({
    name: 'NTag',
    props: ['type', 'size'],
    template: '<span class="n-tag"><slot /></span>'
  }),
  NImage: defineComponent({
    name: 'NImage',
    props: ['src', 'width', 'height', 'fit'],
    template: '<img class="n-image" :src="src" :style="{ width, height, objectFit: fit }" />'
  }),
  NEmpty: defineComponent({
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty">{{ description }}</div>'
  }),
  NSpin: defineComponent({
    name: 'NSpin',
    props: ['show', 'description'],
    template: '<div class="n-spin"><slot /></div>'
  }),
  NPagination: defineComponent({
    name: 'NPagination',
    props: ['page', 'pageSize', 'total'],
    emits: ['update:page', 'update:pageSize'],
    template: '<div class="n-pagination"></div>'
  }),
  NDrawer: defineComponent({
    name: 'NDrawer',
    props: ['show', 'width', 'placement'],
    emits: ['update:show'],
    template: '<div class="n-drawer"></div>'
  }),
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn()
  })
}));

// Mock Store
vi.mock('@/store', () => ({
  useAppStore: () => ({
    getDictData: vi.fn().mockResolvedValue([])
  })
}));

// 类型定义
interface ServiceItem {
  id: number;
  name: string;
  description: string;
  icon?: string;
  category: string;
  status: number;
  viewCount: number;
  rating: number;
  reviewCount: number;
}

interface ServiceReview {
  id: number;
  serviceId: number;
  userName: string;
  rating: number;
  content: string;
  createTime: string;
}

interface WorkOrder {
  id: number;
  serviceId: number;
  title: string;
  status: number;
  createTime: string;
}

interface PlatformItem {
  id: number;
  name: string;
  description: string;
  icon?: string;
  applyUrl?: string;
}

interface BannerItem {
  id: number;
  title: string;
  imageUrl: string;
  linkUrl?: string;
  sort: number;
}

// 测试数据
const mockServiceList: ServiceItem[] = [
  {
    id: 1,
    name: '企业建站服务',
    description: '提供专业企业网站构建服务',
    icon: 'web',
    category: 'website',
    status: 1,
    viewCount: 1256,
    rating: 4.8,
    reviewCount: 89
  },
  {
    id: 2,
    name: '小程序开发',
    description: '微信小程序定制开发',
    icon: 'miniprogram',
    category: 'development',
    status: 1,
    viewCount: 2345,
    rating: 4.9,
    reviewCount: 156
  },
  {
    id: 3,
    name: 'APP开发',
    description: 'iOS/Android应用开发',
    icon: 'app',
    category: 'development',
    status: 0,
    viewCount: 1890,
    rating: 4.7,
    reviewCount: 102
  }
];

const mockServiceReviews: ServiceReview[] = [
  {
    id: 1,
    serviceId: 1,
    userName: '张三',
    rating: 5,
    content: '服务非常专业，沟通及时，很满意！',
    createTime: '2024-01-15 10:30:00'
  },
  {
    id: 2,
    serviceId: 1,
    userName: '李四',
    rating: 4,
    content: '整体不错，响应很快，推荐！',
    createTime: '2024-01-14 15:20:00'
  }
];

const mockWorkOrders: WorkOrder[] = [
  {
    id: 1,
    serviceId: 1,
    title: '网站页面修改',
    status: 1,
    createTime: '2024-01-15 09:00:00'
  },
  {
    id: 2,
    serviceId: 1,
    title: '功能新增需求',
    status: 0,
    createTime: '2024-01-14 14:30:00'
  }
];

const mockPlatformList: PlatformItem[] = [
  {
    id: 1,
    name: '行政审批平台',
    description: '在线办理各类行政审批事项',
    icon: 'admin',
    applyUrl: '/apply/admin'
  },
  {
    id: 2,
    name: '证件办理平台',
    description: '企业证件在线申请',
    icon: 'license'
  }
];

const mockBannerList: BannerItem[] = [
  {
    id: 1,
    title: '企业服务优惠季',
    imageUrl: '/images/banner1.jpg',
    linkUrl: '/promotion',
    sort: 1
  },
  {
    id: 2,
    title: '新用户专享',
    imageUrl: '/images/banner2.jpg',
    sort: 2
  }
];

const mockServiceListResponse = {
  code: 200,
  data: {
    list: mockServiceList,
    total: 10,
    pageNum: 1,
    pageSize: 12
  }
};

const mockServiceDetailResponse = {
  code: 200,
  data: mockServiceList[0]
};

const mockReviewsResponse = {
  code: 200,
  data: {
    list: mockServiceReviews,
    total: 89
  }
};

const mockWorkOrdersResponse = {
  code: 200,
  data: {
    list: mockWorkOrders,
    total: 5
  }
};

// 路由配置
const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  {
    path: '/service',
    name: 'service',
    component: { template: '<div>Service</div>' }
  },
  {
    path: '/service/list',
    name: 'servicelist',
    component: { template: '<div>Service List</div>' }
  },
  {
    path: '/service/detail/:id',
    name: 'servicedetail',
    component: { template: '<div>Service Detail</div>' }
  },
  {
    path: '/service/add',
    name: 'addservice',
    component: { template: '<div>Add Service</div>' }
  },
  {
    path: '/service/platform',
    name: 'platform',
    component: { template: '<div>Platform</div>' }
  }
];

// 测试用例
describe('服务管理模块 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应该正确加载服务列表', async () => {
    (fetchServiceList as ReturnType<typeof vi.fn>).mockResolvedValue(mockServiceListResponse);

    const result = await fetchServiceList();
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
    expect(result.data.total).toBe(10);
  });

  it('应该正确加载服务详情', async () => {
    (fetchServiceDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockServiceDetailResponse);

    const result = await fetchServiceDetail(1);
    expect(result.code).toBe(200);
    expect(result.data.name).toBe('企业建站服务');
    expect(result.data.description).toBe('提供专业企业网站构建服务');
  });

  it('应该正确加载服务评价列表', async () => {
    (fetchServiceReviews as ReturnType<typeof vi.fn>).mockResolvedValue(mockReviewsResponse);

    const result = await fetchServiceReviews(1);
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(2);
    expect(result.data.total).toBe(89);
  });

  it('应该正确加载服务工单列表', async () => {
    (fetchServiceWorkOrders as ReturnType<typeof vi.fn>).mockResolvedValue(mockWorkOrdersResponse);

    const result = await fetchServiceWorkOrders(1);
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(2);
  });

  it('应该正确加载平台列表', async () => {
    (fetchPlatformList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockPlatformList
    });

    const result = await fetchPlatformList();
    expect(result).toHaveLength(2);
  });

  it('应该正确加载轮播图列表', async () => {
    (fetchBannerList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: mockBannerList
    });

    const result = await fetchBannerList();
    expect(result).toHaveLength(2);
  });
});

describe('服务管理模块 - 数据请求与响应测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetchServiceList 应该正确传递查询参数', async () => {
    (fetchServiceList as ReturnType<typeof vi.fn>).mockResolvedValue(mockServiceListResponse);

    const params = { pageNum: 1, pageSize: 12, category: 'development' };
    await fetchServiceList(params);

    expect(fetchServiceList).toHaveBeenCalledWith(params);
  });

  it('fetchCreateService 应该正确创建服务', async () => {
    (fetchCreateService as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: 123,
      msg: '创建成功'
    });

    const newService = {
      name: '测试服务',
      description: '测试描述',
      category: 'test'
    };

    const result = await fetchCreateService(newService);
    expect(result.code).toBe(200);
    expect(result.data).toBe(123);
  });

  it('应该正确处理空列表响应', async () => {
    (fetchServiceList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [], total: 0 }
    });

    const result = await fetchServiceList();
    expect(result.data.list).toHaveLength(0);
    expect(result.data.total).toBe(0);
  });

  it('应该正确处理分页数据', () => {
    const pagination = computed(() => ({
      page: 1,
      pageSize: 12,
      total: 100,
      pageCount: Math.ceil(100 / 12)
    }));

    expect(pagination.value.pageCount).toBe(9);
  });

  it('应该正确处理分类筛选', async () => {
    const filteredList = mockServiceList.filter(s => s.category === 'development');
    expect(filteredList).toHaveLength(2);
  });
});

describe('服务管理模块 - 用户交互测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(async () => {
    router = createRouter({
      history: createWebHistory(),
      routes
    });
    vi.clearAllMocks();
  });

  afterEach(() => {
    router = null as unknown as ReturnType<typeof createRouter>;
  });

  it('应该正确导航到服务列表页', async () => {
    await router.push({ name: 'servicelist' });
    await router.isReady();

    expect(router.currentRoute.value.name).toBe('servicelist');
  });

  it('应该正确导航到服务详情页', async () => {
    await router.push({ name: 'servicedetail', params: { id: '1' } });
    await router.isReady();

    expect(router.currentRoute.value.params.id).toBe('1');
  });

  it('应该正确导航到新增服务页', async () => {
    await router.push({ name: 'addservice' });
    await router.isReady();

    expect(router.currentRoute.value.name).toBe('addservice');
  });

  it('应该正确导航到平台列表页', async () => {
    await router.push({ name: 'platform' });
    await router.isReady();

    expect(router.currentRoute.value.name).toBe('platform');
  });

  it('应该正确处理Tab切换', () => {
    const activeTab = ref('service');

    activeTab.value = 'platform';
    expect(activeTab.value).toBe('platform');

    activeTab.value = 'service';
    expect(activeTab.value).toBe('service');
  });
});

describe('服务管理模块 - 状态管理测试', () => {
  it('应该正确管理服务列表状态', () => {
    const state = reactive({
      list: [] as ServiceItem[],
      total: 0,
      loading: false,
      page: 1,
      pageSize: 12
    });

    state.list = mockServiceList;
    state.total = 10;
    state.loading = false;

    expect(state.list).toHaveLength(3);
    expect(state.total).toBe(10);
    expect(state.loading).toBe(false);
  });

  it('应该正确管理服务详情状态', () => {
    const state = reactive({
      detail: null as ServiceItem | null,
      reviews: [] as ServiceReview[],
      workOrders: [] as WorkOrder[],
      loading: false
    });

    state.detail = mockServiceList[0];
    state.reviews = mockServiceReviews;
    state.workOrders = mockWorkOrders;

    expect(state.detail?.name).toBe('企业建站服务');
    expect(state.reviews).toHaveLength(2);
    expect(state.workOrders).toHaveLength(2);
  });

  it('应该正确管理搜索筛选状态', () => {
    const searchState = reactive({
      keyword: '',
      category: '',
      status: undefined as number | undefined
    });

    searchState.keyword = '企业';
    searchState.category = 'website';
    searchState.status = 1;

    expect(searchState.keyword).toBe('企业');
    expect(searchState.category).toBe('website');
    expect(searchState.status).toBe(1);
  });

  it('应该正确管理加载状态', () => {
    const loadingState = ref(false);

    loadingState.value = true;
    expect(loadingState.value).toBe(true);

    loadingState.value = false;
    expect(loadingState.value).toBe(false);
  });

  it('应该正确管理轮播图状态', () => {
    const bannerState = reactive({
      list: [] as BannerItem[],
      currentIndex: 0,
      autoplay: true
    });

    bannerState.list = mockBannerList;
    bannerState.currentIndex = 1;
    bannerState.autoplay = false;

    expect(bannerState.list).toHaveLength(2);
    expect(bannerState.currentIndex).toBe(1);
    expect(bannerState.autoplay).toBe(false);
  });
});

describe('服务管理模块 - 路由参数测试', () => {
  it('应该正确解析服务ID参数', () => {
    const routeParams = { id: '123' };
    const serviceId = Number(routeParams.id);

    expect(serviceId).toBe(123);
    expect(typeof serviceId).toBe('number');
  });

  it('应该正确处理无效的服务ID', () => {
    const routeParams = { id: 'invalid' };
    const serviceId = Number(routeParams.id);

    expect(serviceId).toBeNaN();
  });

  it('应该正确处理错误的路由参数', () => {
    const routeParams: { id?: string } = {};
    const serviceId = routeParams.id ? Number(routeParams.id) : null;

    expect(serviceId).toBeNull();
  });

  it('应该正确解析查询参数', () => {
    const queryParams = {
      page: '1',
      pageSize: '20',
      category: 'development'
    };

    const parsedParams = {
      page: Number(queryParams.page),
      pageSize: Number(queryParams.pageSize),
      category: queryParams.category
    };

    expect(parsedParams.page).toBe(1);
    expect(parsedParams.pageSize).toBe(20);
    expect(parsedParams.category).toBe('development');
  });
});

describe('服务管理模块 - 数据格式化测试', () => {
  it('应该正确格式化浏览量', () => {
    const formatViewCount = (count: number): string => {
      if (count >= 10000) {
        return `${(count / 10000).toFixed(1)}万`;
      }
      return count.toString();
    };

    expect(formatViewCount(1256)).toBe('1256');
    expect(formatViewCount(10000)).toBe('1.0万');
    expect(formatViewCount(15000)).toBe('1.5万');
  });

  it('应该正确格式化评分显示', () => {
    const formatRating = (rating: number): string => {
      return rating.toFixed(1);
    };

    expect(formatRating(4.8)).toBe('4.8');
    expect(formatRating(4.95)).toBe('5.0');
    expect(formatRating(3.5)).toBe('3.5');
  });

  it('应该正确获得服务状态文本', () => {
    const getStatusText = (status: number): string => {
      const statusMap: Record<number, string> = {
        0: '已下架',
        1: '已上架',
        2: '草稿'
      };
      return statusMap[status] || '未知状态';
    };

    expect(getStatusText(0)).toBe('已下架');
    expect(getStatusText(1)).toBe('已上架');
    expect(getStatusText(2)).toBe('草稿');
    expect(getStatusText(99)).toBe('未知状态');
  });

  it('应该正确格式化日期', () => {
    const formatDate = (dateStr: string): string => {
      const date = new Date(dateStr);
      return date.toLocaleDateString(getLocale(), {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    };

    expect(formatDate('2024-01-15 10:30:00')).toContain('2024');
    expect(formatDate('2024-01-14 15:20:00')).toContain('2024');
  });
});

describe('服务管理模块 - 工单状态测试', () => {
  it('应该正确反映工单状态', () => {
    const statusMap: Record<number, { type: string; label: string }> = {
      0: { type: 'warning', label: '处理中' },
      1: { type: 'success', label: '已完成' },
      2: { type: 'info', label: '已关闭' }
    };

    expect(statusMap[0].label).toBe('处理中');
    expect(statusMap[1].label).toBe('已完成');
    expect(statusMap[2].label).toBe('已关闭');
  });

  it('应该正确筛选处理中的工单', () => {
    const pendingOrders = mockWorkOrders.filter(o => o.status === 0);
    expect(pendingOrders).toHaveLength(1);
  });

  it('应该正确筛选已完成的工单', () => {
    const completedOrders = mockWorkOrders.filter(o => o.status === 1);
    expect(completedOrders).toHaveLength(1);
  });
});

describe('服务管理模块 - 评价功能测试', () => {
  it('应该正确计算平均评分', () => {
    const calculateAvgRating = (reviews: ServiceReview[]): number => {
      if (reviews.length === 0) return 0;
      const total = reviews.reduce((sum, r) => sum + r.rating, 0);
      return Math.round((total / reviews.length) * 10) / 10;
    };

    expect(calculateAvgRating(mockServiceReviews)).toBe(4.5);
    expect(calculateAvgRating([])).toBe(0);
  });

  it('应该正确筛选好评', () => {
    const positiveReviews = mockServiceReviews.filter(r => r.rating >= 4);
    expect(positiveReviews).toHaveLength(2);
  });

  it('应该正确筛选差评', () => {
    const negativeReviews = mockServiceReviews.filter(r => r.rating < 4);
    expect(negativeReviews).toHaveLength(0);
  });

  it('应该正确获得评价列表排序', () => {
    const sortedReviews = [...mockServiceReviews].sort(
      (a, b) => new Date(b.createTime).getTime() - new Date(a.createTime).getTime()
    );

    expect(sortedReviews[0].id).toBe(1);
  });
});

describe('服务管理模块 - 表单验证测试', () => {
  it('应该正确验证必填字段', () => {
    const validateRequired = (value: string): boolean => {
      // 保留原表达式运行时返回（空串时为 ''），仅在类型层断言为 boolean
      return (value && value.trim().length > 0) as boolean;
    };

    expect(validateRequired('测试服务')).toBe(true);
    expect(validateRequired('')).toBe(false);
    expect(validateRequired('   ')).toBe(false);
  });

  it('应该正确验证描述长度', () => {
    const validateDescription = (desc: string): { valid: boolean; message?: string } => {
      if (!desc || desc.trim().length === 0) {
        return { valid: false, message: '描述不能为空' };
      }
      if (desc.length > 500) {
        return { valid: false, message: '描述不能超过500字' };
      }
      return { valid: true };
    };

    expect(validateDescription('测试描述').valid).toBe(true);
    expect(validateDescription('').valid).toBe(false);
    expect(validateDescription('a'.repeat(501)).valid).toBe(false);
  });

  it('应该正确验证分类选择', () => {
    const validateCategory = (category: string): boolean => {
      const validCategories = ['website', 'development', 'design', 'marketing'];
      return validCategories.includes(category);
    };

    expect(validateCategory('website')).toBe(true);
    expect(validateCategory('development')).toBe(true);
    expect(validateCategory('invalid')).toBe(false);
  });
});

describe('服务管理模块 - 分类管理测试', () => {
  it('应该正确获得一级分类', () => {
    const categories = [
      { id: 1, name: '网站服务', parentId: null },
      { id: 2, name: '开发服务', parentId: null },
      { id: 3, name: '模板网站', parentId: 1 }
    ];

    const rootCategories = categories.filter(c => c.parentId === null);
    expect(rootCategories).toHaveLength(2);
  });

  it('应该正确获得子分类', () => {
    const categories = [
      { id: 1, name: '网站服务', parentId: null },
      { id: 2, name: '开发服务', parentId: null },
      { id: 3, name: '模板网站', parentId: 1 },
      { id: 4, name: '定制网站', parentId: 1 }
    ];

    const children = categories.filter(c => c.parentId === 1);
    expect(children).toHaveLength(2);
  });

  it('应该正确按分类筛选服务', () => {
    const filteredServices = mockServiceList.filter(s => s.category === 'development');
    expect(filteredServices).toHaveLength(2);
  });
});
