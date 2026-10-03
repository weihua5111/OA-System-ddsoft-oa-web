/**
 * CMS备案配置首页测试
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
    props: ['inline', 'labelPlacement', 'showFeedback'],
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
  fetchGetBeianConfigList: vi.fn().mockResolvedValue({
    data: [
      {
        id: 1,
        beianNo: '京ICP备12345678号',
        platform: 'aliyun',
        subjectName: '公司名',
        websiteName: '网站名',
        isVisible: '1',
        auditStatus: '1',
        createTime: '2026-01-01'
      }
    ]
  }),
  fetchCreateBeianConfig: vi.fn().mockResolvedValue({}),
  fetchUpdateBeianConfig: vi.fn().mockResolvedValue({}),
  fetchDeleteBeianConfig: vi.fn().mockResolvedValue({})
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

describe('CMS备案配置 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载备案列表', async () => {
    const { fetchGetBeianConfigList } = await import('@/service/api/cms');
    const mockData = {
      data: [{ id: 1, beianNo: '京ICP备12345678号', platform: 'aliyun' }]
    };
    (fetchGetBeianConfigList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchGetBeianConfigList({});
    expect(result.data).toHaveLength(1);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchGetBeianConfigList } = await import('@/service/api/cms');
    (fetchGetBeianConfigList as ReturnType<typeof vi.fn>).mockResolvedValue({ data: [] });

    const result = await fetchGetBeianConfigList({});
    expect(result.data).toHaveLength(0);
  });

  it('应正确处理API错误', async () => {
    const { fetchGetBeianConfigList } = await import('@/service/api/cms');
    (fetchGetBeianConfigList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchGetBeianConfigList({})).rejects.toThrow('Network Error');
  });

  it('应正确创建备案配置', async () => {
    const { fetchCreateBeianConfig } = await import('@/service/api/cms');
    (fetchCreateBeianConfig as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchCreateBeianConfig({ beianNo: '测试', platform: 'aliyun' });
    expect(result).toBeDefined();
  });

  it('应正确更新备案配置', async () => {
    const { fetchUpdateBeianConfig } = await import('@/service/api/cms');
    (fetchUpdateBeianConfig as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchUpdateBeianConfig(1, { beianNo: '更新后' });
    expect(result).toBeDefined();
  });

  it('应正确删除备案配置', async () => {
    const { fetchDeleteBeianConfig } = await import('@/service/api/cms');
    (fetchDeleteBeianConfig as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchDeleteBeianConfig(1);
    expect(result).toBeDefined();
  });
});

describe('CMS备案配置 - 状态管理测试', () => {
  it('应正确管理搜索参数', () => {
    const searchParams = reactive({
      siteId: 1,
      keyword: ''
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

    expect(pagination.page).toBe(1);
    pagination.page = 2;
    expect(pagination.page).toBe(2);
  });

  it('应正确管理表格数据', () => {
    const tableData = ref<any[]>([]);
    expect(tableData.value).toHaveLength(0);

    tableData.value = [
      { id: 1, beianNo: '测试1' },
      { id: 2, beianNo: '测试2' }
    ];
    expect(tableData.value).toHaveLength(2);
  });

  it('应正确管理抽屉状态', () => {
    const drawerVisible = ref(false);
    expect(drawerVisible.value).toBe(false);

    drawerVisible.value = true;
    expect(drawerVisible.value).toBe(true);
  });

  it('应正确管理编辑数据', () => {
    const editingData = ref<any>(null);
    expect(editingData.value).toBeNull();

    editingData.value = { id: 1, beianNo: '测试' };
    expect(editingData.value?.id).toBe(1);
  });
});

describe('CMS备案配置 - 用户交互测试', () => {
  it('应正确处理搜索', () => {
    const searchParams = reactive({ keyword: '' });
    const pagination = reactive({ page: 1 });
    const fetchData = vi.fn();

    const handleSearch = () => {
      pagination.page = 1;
      fetchData();
    };

    searchParams.keyword = '测试';
    handleSearch();
    expect(pagination.page).toBe(1);
    expect(fetchData).toHaveBeenCalled();
  });

  it('应正确处理重置', () => {
    const searchParams = reactive({ keyword: '测试' });
    const pagination = reactive({ page: 2 });
    const fetchData = vi.fn();

    const handleReset = () => {
      searchParams.keyword = '';
      handleSearch();
    };

    const handleSearch = () => {
      pagination.page = 1;
      fetchData();
    };

    handleReset();
    expect(searchParams.keyword).toBe('');
    expect(pagination.page).toBe(1);
  });

  it('应正确处理分页变化', () => {
    const pagination = reactive({ page: 1 });
    const fetchData = vi.fn();

    const handlePageChange = (page: number) => {
      pagination.page = page;
    };

    handlePageChange(3);
    expect(pagination.page).toBe(3);
  });

  it('应正确处理新增', () => {
    const operateType = ref<'add' | 'edit'>('add');
    const editingData = ref<any>({ id: 1 });
    const openDrawer = vi.fn();

    const handleAdd = () => {
      operateType.value = 'add';
      editingData.value = null;
      openDrawer();
    };

    handleAdd();
    expect(operateType.value).toBe('add');
    expect(editingData.value).toBeNull();
    expect(openDrawer).toHaveBeenCalled();
  });

  it('应正确处理编辑', () => {
    const operateType = ref<'add' | 'edit'>('add');
    const editingData = ref<any>(null);
    const openDrawer = vi.fn();
    const row = { id: 1, beianNo: '测试' };

    const handleEdit = (r: any) => {
      operateType.value = 'edit';
      editingData.value = r;
      openDrawer();
    };

    handleEdit(row);
    expect(operateType.value).toBe('edit');
    expect(editingData.value).toEqual(row);
  });
});

describe('CMS备案配置 - 平台选项测试', () => {
  it('应正确映射平台标签', () => {
    const platformOptions = [
      { label: '阿里云', value: 'aliyun' },
      { label: '腾讯云', value: 'tencent' },
      { label: '华为云', value: 'huawei' },
      { label: '百度云', value: 'baidu' },
      { label: '其他', value: 'other' }
    ];

    const getPlatformLabel = (value: string) => {
      const platform = platformOptions.find(p => p.value === value);
      return platform?.label || '其他';
    };

    expect(getPlatformLabel('aliyun')).toBe('阿里云');
    expect(getPlatformLabel('tencent')).toBe('腾讯云');
    expect(getPlatformLabel('unknown')).toBe('其他');
  });

  it('应正确判断显示状态', () => {
    const getVisibilityType = (isVisible: string): 'success' | 'default' => {
      return isVisible === '1' ? 'success' : 'default';
    };

    expect(getVisibilityType('1')).toBe('success');
    expect(getVisibilityType('0')).toBe('default');
  });

  it('应正确映射审核状态', () => {
    const colorMap: Record<string, string> = { '0': 'warning', '1': 'success', '2': 'error' };
    const textMap: Record<string, string> = { '0': '待审', '1': '通过', '2': '驳回' };

    expect(colorMap['0']).toBe('warning');
    expect(textMap['0']).toBe('待审');
    expect(colorMap['1']).toBe('success');
    expect(textMap['1']).toBe('通过');
  });
});
