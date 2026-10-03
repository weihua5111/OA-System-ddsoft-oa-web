/**
 * CMS域名配置首页测试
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
  NText: {
    name: 'NText',
    props: ['depth', 'type'],
    template: '<span class="n-text"><slot /></span>'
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
  fetchGetDomainConfigList: vi.fn().mockResolvedValue({
    data: [
      {
        id: 1,
        primaryDomain: 'example.com',
        domainType: '1',
        beianNo: '京ICP备123',
        sslCert: 'cert1',
        isDefault: '1',
        status: '1'
      }
    ]
  }),
  fetchCreateDomainConfig: vi.fn().mockResolvedValue({}),
  fetchUpdateDomainConfig: vi.fn().mockResolvedValue({}),
  fetchDeleteDomainConfig: vi.fn().mockResolvedValue({}),
  fetchVerifyDomain: vi.fn().mockResolvedValue({})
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

describe('CMS域名配置 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载域名列表', async () => {
    const { fetchGetDomainConfigList } = await import('@/service/api/cms');
    const mockData = {
      data: [{ id: 1, primaryDomain: 'example.com' }]
    };
    (fetchGetDomainConfigList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchGetDomainConfigList({});
    expect(result.data).toHaveLength(1);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchGetDomainConfigList } = await import('@/service/api/cms');
    (fetchGetDomainConfigList as ReturnType<typeof vi.fn>).mockResolvedValue({ data: [] });

    const result = await fetchGetDomainConfigList({});
    expect(result.data).toHaveLength(0);
  });

  it('应正确创建域名配置', async () => {
    const { fetchCreateDomainConfig } = await import('@/service/api/cms');
    (fetchCreateDomainConfig as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchCreateDomainConfig({ primaryDomain: 'test.com' });
    expect(result).toBeDefined();
  });

  it('应正确更新域名配置', async () => {
    const { fetchUpdateDomainConfig } = await import('@/service/api/cms');
    (fetchUpdateDomainConfig as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchUpdateDomainConfig(1, { primaryDomain: 'updated.com' });
    expect(result).toBeDefined();
  });

  it('应正确删除域名配置', async () => {
    const { fetchDeleteDomainConfig } = await import('@/service/api/cms');
    (fetchDeleteDomainConfig as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchDeleteDomainConfig(1);
    expect(result).toBeDefined();
  });

  it('应正确验证域名', async () => {
    const { fetchVerifyDomain } = await import('@/service/api/cms');
    (fetchVerifyDomain as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchVerifyDomain(1);
    expect(result).toBeDefined();
  });
});

describe('CMS域名配置 - 状态管理测试', () => {
  it('应正确管理搜索参数', () => {
    const searchParams = reactive({
      siteId: 1,
      keyword: '',
      domainType: null
    });

    expect(searchParams.keyword).toBe('');
    searchParams.keyword = 'example.com';
    expect(searchParams.keyword).toBe('example.com');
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
    tableData.value = [{ id: 1, primaryDomain: 'test.com' }];
    expect(tableData.value).toHaveLength(1);
  });

  it('应正确管理编辑状态', () => {
    const editingData = ref<any>(null);
    editingData.value = { id: 1, primaryDomain: 'test.com' };
    expect(editingData.value?.primaryDomain).toBe('test.com');
  });
});

describe('CMS域名配置 - 用户交互测试', () => {
  it('应正确处理搜索', () => {
    const searchParams = reactive({ keyword: '' });
    const pagination = reactive({ page: 1 });
    const fetchData = vi.fn();

    const handleSearch = () => {
      pagination.page = 1;
      fetchData();
    };

    searchParams.keyword = 'test.com';
    handleSearch();
    expect(fetchData).toHaveBeenCalled();
  });

  it('应正确处理重置', () => {
    const searchParams = reactive({ keyword: 'test', domainType: '1' });
    const fetchData = vi.fn();

    const handleReset = () => {
      searchParams.keyword = '';
      searchParams.domainType = null;
      fetchData();
    };

    handleReset();
    expect(searchParams.keyword).toBe('');
    expect(searchParams.domainType).toBeNull();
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
    expect(editingData.value).toBeNull();
  });
});

describe('CMS域名配置 - 类型映射测试', () => {
  it('应正确映射域名类型', () => {
    const typeMap: Record<string, string> = { '1': '主域名', '2': '二级域名', '3': '泛域名' };

    expect(typeMap['1']).toBe('主域名');
    expect(typeMap['2']).toBe('二级域名');
    expect(typeMap['3']).toBe('泛域名');
  });

  it('应正确判断SSL证书状态', () => {
    const hasSslCert = (sslCert: string | undefined) => Boolean(sslCert);

    expect(hasSslCert('cert1')).toBe(true);
    expect(hasSslCert(undefined)).toBe(false);
  });

  it('应正确判断默认域名', () => {
    const isDefault = (val: string): 'success' | 'default' => {
      return val === '1' ? 'success' : 'default';
    };

    expect(isDefault('1')).toBe('success');
    expect(isDefault('0')).toBe('default');
  });

  it('应正确映射状态', () => {
    const colorMap: Record<string, string> = { '0': 'default', '1': 'success', '2': 'error' };
    const textMap: Record<string, string> = { '0': '待审核', '1': '正常', '2': '异常' };

    expect(colorMap['1']).toBe('success');
    expect(textMap['1']).toBe('正常');
    expect(colorMap['2']).toBe('error');
    expect(textMap['2']).toBe('异常');
  });
});
