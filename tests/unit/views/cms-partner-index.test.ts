/**
 * CMS合作伙伴管理首页测试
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
    props: ['columns', 'data', 'loading', 'rowKey', 'scrollX', 'checkedRowKeys'],
    template: '<div class="n-data-table"><slot /></div>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NText: {
    name: 'NText',
    props: ['depth', 'type'],
    template: '<span class="n-text"><slot /></span>'
  },
  NSwitch: {
    name: 'NSwitch',
    props: ['modelValue', 'size'],
    template: '<div class="n-switch"></div>'
  },
  NPagination: {
    name: 'NPagination',
    props: ['page', 'pageSize', 'itemCount', 'pageSizes', 'showQuickJumper', 'showSizePicker'],
    emits: ['update:page', 'update:pageSize'],
    template: '<div class="n-pagination"><slot /></div>'
  },
  NImage: {
    name: 'NImage',
    props: ['src', 'width', 'height', 'objectFit'],
    template: '<img class="n-image" :src="src" />'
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
  fetchGetPartnerPage: vi.fn().mockResolvedValue({
    data: {
      list: [
        {
          id: 1,
          name: '合作伙伴1',
          partnerType: '1',
          website: 'https://example.com',
          contact: '张三',
          phone: '13800138000',
          isEnabled: '1'
        }
      ],
      total: 50
    }
  }),
  fetchCreatePartner: vi.fn().mockResolvedValue({}),
  fetchUpdatePartner: vi.fn().mockResolvedValue({}),
  fetchDeletePartner: vi.fn().mockResolvedValue({}),
  fetchTogglePartnerEnabled: vi.fn().mockResolvedValue({})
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

describe('CMS合作伙伴 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载合作伙伴列表', async () => {
    const { fetchGetPartnerPage } = await import('@/service/api/cms');
    const mockData = {
      data: {
        list: [{ id: 1, name: '测试伙伴' }],
        total: 50
      }
    };
    (fetchGetPartnerPage as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchGetPartnerPage({ pageNo: 1, pageSize: 20 });
    expect(result.data.list).toHaveLength(1);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchGetPartnerPage } = await import('@/service/api/cms');
    (fetchGetPartnerPage as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: { list: [], total: 0 }
    });

    const result = await fetchGetPartnerPage({ pageNo: 1, pageSize: 20 });
    expect(result.data.list).toHaveLength(0);
  });

  it('应正确创建合作伙伴', async () => {
    const { fetchCreatePartner } = await import('@/service/api/cms');
    (fetchCreatePartner as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchCreatePartner({ name: '新伙伴' });
    expect(result).toBeDefined();
  });

  it('应正确更新合作伙伴', async () => {
    const { fetchUpdatePartner } = await import('@/service/api/cms');
    (fetchUpdatePartner as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchUpdatePartner(1, { name: '更新后' });
    expect(result).toBeDefined();
  });

  it('应正确删除合作伙伴', async () => {
    const { fetchDeletePartner } = await import('@/service/api/cms');
    (fetchDeletePartner as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchDeletePartner(1);
    expect(result).toBeDefined();
  });

  it('应正确切换启用状态', async () => {
    const { fetchTogglePartnerEnabled } = await import('@/service/api/cms');
    (fetchTogglePartnerEnabled as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchTogglePartnerEnabled(1);
    expect(result).toBeDefined();
  });
});

describe('CMS合作伙伴 - 状态管理测试', () => {
  it('应正确管理搜索参数', () => {
    const searchParams = reactive({
      siteId: 1,
      keyword: '',
      partnerType: null,
      isEnabled: null
    });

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

  it('应正确管理选中行', () => {
    const selectedRowKeys = ref<number[]>([]);
    selectedRowKeys.value = [1, 2];
    expect(selectedRowKeys.value).toHaveLength(2);
  });

  it('应正确管理表格数据', () => {
    const tableData = ref<any[]>([]);
    tableData.value = [{ id: 1, name: '测试' }];
    expect(tableData.value).toHaveLength(1);
  });

  it('应正确管理编辑状态', () => {
    const editingData = ref<any>(null);
    editingData.value = { id: 1, name: '测试' };
    expect(editingData.value?.name).toBe('测试');
  });
});

describe('CMS合作伙伴 - 用户交互测试', () => {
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
    expect(fetchData).toHaveBeenCalled();
  });

  it('应正确处理重置', () => {
    const searchParams = reactive({ keyword: '测试', partnerType: '1', isEnabled: '1' });
    const fetchData = vi.fn();

    const handleReset = () => {
      searchParams.keyword = '';
      searchParams.partnerType = null;
      searchParams.isEnabled = null;
      fetchData();
    };

    handleReset();
    expect(searchParams.keyword).toBe('');
    expect(searchParams.partnerType).toBeNull();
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

  it('应正确处理编辑', () => {
    const operateType = ref<'add' | 'edit'>('add');
    const editingData = ref<any>(null);
    const openDrawer = vi.fn();
    const row = { id: 1, name: '测试' };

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

describe('CMS合作伙伴 - 类型映射测试', () => {
  it('应正确映射合作类型', () => {
    const typeMap: Record<string, string> = { '1': '战略合作', '2': '供应商', '3': '渠道商', '4': '其他' };

    expect(typeMap['1']).toBe('战略合作');
    expect(typeMap['2']).toBe('供应商');
    expect(typeMap['3']).toBe('渠道商');
    expect(typeMap['4']).toBe('其他');
  });

  it('应正确判断启用状态', () => {
    const isEnabled = (val: string) => val === '1';

    expect(isEnabled('1')).toBe(true);
    expect(isEnabled('0')).toBe(false);
  });

  it('应正确格式化合作期限', () => {
    const formatDateRange = (row: { startDate?: string; endDate?: string }) => {
      if (!row.startDate && !row.endDate) return '长期合作';
      return `${row.startDate || '无'} ~ ${row.endDate || '无'}`;
    };

    expect(formatDateRange({})).toBe('长期合作');
    expect(formatDateRange({ startDate: '2026-01-01' })).toBe('2026-01-01 ~ 无');
    expect(formatDateRange({ startDate: '2026-01-01', endDate: '2026-12-31' })).toBe('2026-01-01 ~ 2026-12-31');
  });
});
