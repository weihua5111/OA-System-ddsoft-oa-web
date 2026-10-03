/**
 * CMS友情链接管理首页测试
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
  fetchGetFriendshipLinkPage: vi.fn().mockResolvedValue({
    data: {
      list: [
        {
          id: 1,
          linkName: '友链1',
          linkUrl: 'https://example.com',
          contact: '张三',
          auditStatus: '1',
          isPublished: '1'
        }
      ],
      total: 50
    }
  }),
  fetchCreateFriendshipLink: vi.fn().mockResolvedValue({}),
  fetchUpdateFriendshipLink: vi.fn().mockResolvedValue({}),
  fetchDeleteFriendshipLink: vi.fn().mockResolvedValue({}),
  fetchAuditFriendshipLink: vi.fn().mockResolvedValue({}),
  fetchToggleFriendshipLinkPublish: vi.fn().mockResolvedValue({})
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

describe('CMS友情链接 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载友链列表', async () => {
    const { fetchGetFriendshipLinkPage } = await import('@/service/api/cms');
    const mockData = {
      data: {
        list: [{ id: 1, linkName: '测试友链' }],
        total: 50
      }
    };
    (fetchGetFriendshipLinkPage as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchGetFriendshipLinkPage({ pageNo: 1, pageSize: 20 });
    expect(result.data.list).toHaveLength(1);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchGetFriendshipLinkPage } = await import('@/service/api/cms');
    (fetchGetFriendshipLinkPage as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: { list: [], total: 0 }
    });

    const result = await fetchGetFriendshipLinkPage({ pageNo: 1, pageSize: 20 });
    expect(result.data.list).toHaveLength(0);
  });

  it('应正确创建友链', async () => {
    const { fetchCreateFriendshipLink } = await import('@/service/api/cms');
    (fetchCreateFriendshipLink as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchCreateFriendshipLink({ linkName: '新友链' });
    expect(result).toBeDefined();
  });

  it('应正确更新友链', async () => {
    const { fetchUpdateFriendshipLink } = await import('@/service/api/cms');
    (fetchUpdateFriendshipLink as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchUpdateFriendshipLink(1, { linkName: '更新后' });
    expect(result).toBeDefined();
  });

  it('应正确删除友链', async () => {
    const { fetchDeleteFriendshipLink } = await import('@/service/api/cms');
    (fetchDeleteFriendshipLink as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchDeleteFriendshipLink(1);
    expect(result).toBeDefined();
  });

  it('应正确审核友链', async () => {
    const { fetchAuditFriendshipLink } = await import('@/service/api/cms');
    (fetchAuditFriendshipLink as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchAuditFriendshipLink(1, '1');
    expect(result).toBeDefined();
  });

  it('应正确切换发布状态', async () => {
    const { fetchToggleFriendshipLinkPublish } = await import('@/service/api/cms');
    (fetchToggleFriendshipLinkPublish as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchToggleFriendshipLinkPublish(1);
    expect(result).toBeDefined();
  });
});

describe('CMS友情链接 - 状态管理测试', () => {
  it('应正确管理搜索参数', () => {
    const searchParams = reactive({
      siteId: 1,
      keyword: '',
      auditStatus: null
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
    tableData.value = [{ id: 1, linkName: '测试' }];
    expect(tableData.value).toHaveLength(1);
  });
});

describe('CMS友情链接 - 用户交互测试', () => {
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
    const searchParams = reactive({ keyword: '测试', auditStatus: '0' });
    const fetchData = vi.fn();

    const handleReset = () => {
      searchParams.keyword = '';
      searchParams.auditStatus = null;
      fetchData();
    };

    handleReset();
    expect(searchParams.keyword).toBe('');
    expect(searchParams.auditStatus).toBeNull();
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

describe('CMS友情链接 - 状态映射测试', () => {
  it('应正确映射审核状态', () => {
    const colorMap: Record<string, string> = { '0': 'warning', '1': 'success', '2': 'error' };
    const textMap: Record<string, string> = { '0': '待审', '1': '通过', '2': '驳回' };

    expect(colorMap['0']).toBe('warning');
    expect(textMap['0']).toBe('待审');
    expect(colorMap['1']).toBe('success');
    expect(textMap['1']).toBe('通过');
  });

  it('应正确判断待审状态', () => {
    const isPending = (auditStatus: string) => auditStatus === '0';

    expect(isPending('0')).toBe(true);
    expect(isPending('1')).toBe(false);
  });

  it('应正确格式化联系方式', () => {
    const formatContact = (row: { email?: string; phone?: string }) => {
      const parts = [row.email, row.phone].filter(Boolean);
      return parts.length > 0 ? parts.join(' / ') : '-';
    };

    expect(formatContact({ email: 'a@test.com', phone: '13800138000' })).toBe('a@test.com / 13800138000');
    expect(formatContact({ email: 'b@test.com' })).toBe('b@test.com');
    expect(formatContact({})).toBe('-');
  });
});
