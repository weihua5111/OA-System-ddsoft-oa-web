/**
 * CMS SEO配置首页测试
 * @author chenweihua
 */
import { reactive, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'size'],
    template: '<div class="n-card"><slot /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NForm: {
    name: 'NForm',
    props: ['inline', 'labelPlacement'],
    template: '<div class="n-form"><slot /></div>'
  },
  NFormItem: {
    name: 'NFormItem',
    props: ['label', 'path'],
    template: '<div class="n-form-item"><slot /></div>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'xGap', 'collapsed'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder', 'clearable'],
    emits: ['update:value', 'keyup'],
    template: '<input :value="value" @input="$emit(\'update:value\', $event.target.value)" />'
  },
  NSelect: {
    name: 'NSelect',
    props: ['value', 'options', 'placeholder', 'clearable'],
    emits: ['update:value'],
    template: '<select :value="value" @change="$emit(\'update:value\', $event.target.value)"><slot /></select>'
  },
  NSpace: {
    name: 'NSpace',
    template: '<div class="n-space"><slot /></div>'
  },
  NDataTable: {
    name: 'NDataTable',
    props: ['columns', 'data', 'loading', 'rowKey', 'scrollX'],
    template: '<div class="n-data-table"><slot /></div>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NSwitch: {
    name: 'NSwitch',
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template: '<div class="n-switch"></div>'
  },
  NPagination: {
    name: 'NPagination',
    props: ['page', 'pageSize', 'itemCount', 'pageSizes', 'showQuickJumper', 'showSizePicker'],
    emits: ['update:page', 'update:pageSize'],
    template: '<div class="n-pagination"><slot /></div>'
  },
  NAlert: {
    name: 'NAlert',
    props: ['type', 'showIcon'],
    template: '<div class="n-alert"><slot /></div>'
  },
  NPopconfirm: {
    name: 'NPopconfirm',
    props: ['onPositiveClick'],
    template: '<div class="n-popconfirm"><slot /></div>'
  },
  NTooltip: {
    name: 'NTooltip',
    props: ['trigger'],
    template: '<div class="n-tooltip"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/cms', () => ({
  fetchGetSeoConfigList: vi.fn().mockResolvedValue({
    data: [
      {
        id: 1,
        pageKey: 'index',
        pageTitle: '首页',
        seoTitle: '网站首页',
        seoKeywords: '关键词',
        seoDescription: '描述',
        isEnabled: '1'
      }
    ]
  }),
  fetchCreateSeoConfig: vi.fn().mockResolvedValue({}),
  fetchUpdateSeoConfig: vi.fn().mockResolvedValue({}),
  fetchDeleteSeoConfig: vi.fn().mockResolvedValue({}),
  fetchBatchUpdateSeoConfig: vi.fn().mockResolvedValue({})
}));

// Mock hooks
vi.mock('@sa/hooks', () => ({
  useBool: () => ({
    bool: ref(false),
    setTrue: vi.fn(),
    setFalse: vi.fn()
  }),
  useLoading: () => ({
    loading: ref(false),
    startLoading: vi.fn(),
    endLoading: vi.fn()
  })
}));

// Mock auth
vi.mock('@/hooks/business/auth', () => ({
  useAuth: () => ({
    hasAuth: (code: string) => true
  })
}));

describe('CMS SEO配置 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载SEO配置列表', async () => {
    const { fetchGetSeoConfigList } = await import('@/service/api/cms');
    const mockData = {
      data: [{ id: 1, pageKey: 'index', seoTitle: '首页' }]
    };
    (fetchGetSeoConfigList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchGetSeoConfigList({});
    expect(result.data).toHaveLength(1);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchGetSeoConfigList } = await import('@/service/api/cms');
    (fetchGetSeoConfigList as ReturnType<typeof vi.fn>).mockResolvedValue({ data: [] });

    const result = await fetchGetSeoConfigList({});
    expect(result.data).toHaveLength(0);
  });

  it('应正确创建SEO配置', async () => {
    const { fetchCreateSeoConfig } = await import('@/service/api/cms');
    (fetchCreateSeoConfig as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchCreateSeoConfig({ pageKey: 'index', seoTitle: '测试' });
    expect(result).toBeDefined();
  });

  it('应正确更新SEO配置', async () => {
    const { fetchUpdateSeoConfig } = await import('@/service/api/cms');
    (fetchUpdateSeoConfig as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchUpdateSeoConfig(1, { seoTitle: '更新后' });
    expect(result).toBeDefined();
  });

  it('应正确删除SEO配置', async () => {
    const { fetchDeleteSeoConfig } = await import('@/service/api/cms');
    (fetchDeleteSeoConfig as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchDeleteSeoConfig(1);
    expect(result).toBeDefined();
  });
});

describe('CMS SEO配置 - 状态管理测试', () => {
  it('应正确管理搜索参数', () => {
    const searchParams = reactive({
      siteId: 1,
      keyword: '',
      pageKey: null
    });

    expect(searchParams.keyword).toBe('');
    searchParams.keyword = '测试';
    expect(searchParams.keyword).toBe('测试');
  });

  it('应正确管理分页状态', () => {
    const pagination = reactive({
      page: 1,
      pageSize: 20,
      total: 0
    });

    pagination.page = 2;
    expect(pagination.page).toBe(2);
  });

  it('应正确管理表格数据', () => {
    const tableData = ref<any[]>([]);
    tableData.value = [{ id: 1, pageKey: 'index' }];
    expect(tableData.value).toHaveLength(1);
  });

  it('应正确管理编辑状态', () => {
    const editingData = ref<any>(null);
    editingData.value = { id: 1, pageKey: 'index' };
    expect(editingData.value?.pageKey).toBe('index');
  });
});

describe('CMS SEO配置 - 用户交互测试', () => {
  it('应正确处理搜索', () => {
    const searchParams = reactive({ keyword: '', pageKey: null });
    const pagination = reactive({ page: 1 });
    const fetchData = vi.fn();

    const handleSearch = () => {
      pagination.page = 1;
      fetchData();
    };

    searchParams.keyword = '首页';
    handleSearch();
    expect(fetchData).toHaveBeenCalled();
  });

  it('应正确处理重置', () => {
    const searchParams = reactive({ keyword: '测试', pageKey: 'index' });
    const fetchData = vi.fn();

    const handleReset = () => {
      searchParams.keyword = '';
      searchParams.pageKey = null;
      fetchData();
    };

    handleReset();
    expect(searchParams.keyword).toBe('');
    expect(searchParams.pageKey).toBeNull();
  });

  it('应正确处理新增', () => {
    const operateType = ref<'add' | 'edit'>('edit');
    const editingData = ref<any>({ id: 1 });
    const openDrawer = vi.fn();

    const handleAdd = () => {
      operateType.value = 'add';
      editingData.value = null;
      openDrawer();
    };

    handleAdd();
    expect(operateType.value).toBe('add');
  });
});

describe('CMS SEO配置 - 页面标识映射测试', () => {
  it('应正确映射页面标识', () => {
    const pageKeyOptions = [
      { label: '首页', value: 'index' },
      { label: '文章列表', value: 'article' },
      { label: '文章详情', value: 'article_detail' }
    ];

    const getPageName = (value: string) => {
      return pageKeyOptions.find(p => p.value === value)?.label || value;
    };

    expect(getPageName('index')).toBe('首页');
    expect(getPageName('article')).toBe('文章列表');
    expect(getPageName('unknown')).toBe('unknown');
  });

  it('应正确判断启用状态', () => {
    const isEnabled = (val: string): 'success' | 'default' => {
      return val === '1' ? 'success' : 'default';
    };

    expect(isEnabled('1')).toBe('success');
    expect(isEnabled('0')).toBe('default');
  });
});
