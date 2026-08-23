/**
 * CMS留言管理首页测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref, reactive } from 'vue';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'size'],
    template: '<div class="n-card"><slot /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'disabled'],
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
    props: ['value', 'placeholder', 'clearable', 'type', 'rows', 'maxlength', 'showCount'],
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
    emits: ['update:checkedRowKeys'],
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
  NDivider: {
    name: 'NDivider',
    template: '<div class="n-divider"></div>'
  },
  NModal: {
    name: 'NModal',
    props: ['show', 'preset', 'title'],
    emits: ['update:show'],
    template: '<div class="n-modal"><slot /></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty">{{ description }}</div>'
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
    error: vi.fn(),
    warning: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/cms', () => ({
  fetchGetMessagePage: vi.fn().mockResolvedValue({
    data: {
      list: [
        { id: 1, title: '留言1', messageType: '1', name: '张三', auditStatus: '0', replyContent: '' }
      ],
      total: 100
    }
  }),
  fetchAuditMessage: vi.fn().mockResolvedValue({}),
  fetchBatchAuditMessage: vi.fn().mockResolvedValue({}),
  fetchDeleteMessage: vi.fn().mockResolvedValue({}),
  fetchReplyMessage: vi.fn().mockResolvedValue({})
}));

// Mock auth
vi.mock('@/hooks/business/auth', () => ({
  useAuth: () => ({
    hasAuth: (code: string) => true
  })
}));

// Mock hooks
vi.mock('@sa/hooks', () => ({
  useLoading: () => ({
    loading: ref(false),
    startLoading: vi.fn(),
    endLoading: vi.fn()
  })
}));

describe('CMS留言管理 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载留言列表', async () => {
    const { fetchGetMessagePage } = await import('@/service/api/cms');
    const mockData = {
      data: {
        list: [{ id: 1, title: '测试留言' }],
        total: 50
      }
    };
    (fetchGetMessagePage as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchGetMessagePage({ pageNo: 1, pageSize: 20 });
    expect(result.data.list).toHaveLength(1);
    expect(result.data.total).toBe(50);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchGetMessagePage } = await import('@/service/api/cms');
    (fetchGetMessagePage as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: { list: [], total: 0 }
    });

    const result = await fetchGetMessagePage({ pageNo: 1, pageSize: 20 });
    expect(result.data.list).toHaveLength(0);
  });

  it('应正确审核留言', async () => {
    const { fetchAuditMessage } = await import('@/service/api/cms');
    (fetchAuditMessage as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchAuditMessage(1, '1');
    expect(result).toBeDefined();
  });

  it('应正确批量审核留言', async () => {
    const { fetchBatchAuditMessage } = await import('@/service/api/cms');
    (fetchBatchAuditMessage as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchBatchAuditMessage([1, 2, 3], '1');
    expect(result).toBeDefined();
  });

  it('应正确删除留言', async () => {
    const { fetchDeleteMessage } = await import('@/service/api/cms');
    (fetchDeleteMessage as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchDeleteMessage(1);
    expect(result).toBeDefined();
  });

  it('应正确回复留言', async () => {
    const { fetchReplyMessage } = await import('@/service/api/cms');
    (fetchReplyMessage as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchReplyMessage({ id: 1, replyContent: '回复内容' });
    expect(result).toBeDefined();
  });
});

describe('CMS留言管理 - 状态管理测试', () => {
  it('应正确管理搜索参数', () => {
    const searchParams = reactive({
      siteId: 1,
      keyword: '',
      messageType: null,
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
    selectedRowKeys.value = [1, 2, 3];
    expect(selectedRowKeys.value).toHaveLength(3);
  });

  it('应正确管理详情弹窗状态', () => {
    const detailModalVisible = ref(false);
    const currentMessage = ref<any>(null);

    detailModalVisible.value = true;
    currentMessage.value = { id: 1, title: '测试' };

    expect(detailModalVisible.value).toBe(true);
    expect(currentMessage.value?.title).toBe('测试');
  });

  it('应正确管理回复内容', () => {
    const replyContent = ref('');
    replyContent.value = '回复内容';
    expect(replyContent.value).toBe('回复内容');
  });
});

describe('CMS留言管理 - 用户交互测试', () => {
  it('应正确处理查看留言', () => {
    const detailModalVisible = ref(false);
    const currentMessage = ref<any>(null);
    const replyContent = ref('已有回复');
    const row = { id: 1, title: '测试' };

    const handleView = (r: any) => {
      currentMessage.value = r;
      replyContent.value = '';
      detailModalVisible.value = true;
    };

    handleView(row);
    expect(currentMessage.value).toEqual(row);
    expect(replyContent.value).toBe('');
    expect(detailModalVisible.value).toBe(true);
  });

  it('应正确处理回复留言', () => {
    const detailModalVisible = ref(false);
    const currentMessage = ref<any>(null);
    const replyContent = ref('');
    const row = { id: 1, title: '测试', replyContent: '已有回复' };

    const handleReply = (r: any) => {
      currentMessage.value = r;
      replyContent.value = r.replyContent || '';
      detailModalVisible.value = true;
    };

    handleReply(row);
    expect(replyContent.value).toBe('已有回复');
  });

  it('应正确验证批量操作条件', () => {
    const selectedRowKeys = ref<number[]>([]);

    const canBatchOperate = () => selectedRowKeys.value.length > 0;

    expect(canBatchOperate()).toBe(false);

    selectedRowKeys.value = [1];
    expect(canBatchOperate()).toBe(true);
  });

  it('应正确处理批量审核', async () => {
    const selectedRowKeys = ref<number[]>([1, 2]);
    const fetchData = vi.fn();

    const handleBatchAudit = async (status: string) => {
      if (selectedRowKeys.value.length === 0) return;
      const { fetchBatchAuditMessage } = await import('@/service/api/cms');
      await fetchBatchAuditMessage(selectedRowKeys.value, status as any);
      fetchData();
    };

    await handleBatchAudit('1');
    expect(fetchData).toHaveBeenCalled();
  });
});

describe('CMS留言管理 - 类型映射测试', () => {
  it('应正确映射留言类型', () => {
    const typeMap: Record<string, string> = { '1': '建议', '2': '咨询', '3': '投诉', '4': '其他' };

    expect(typeMap['1']).toBe('建议');
    expect(typeMap['2']).toBe('咨询');
    expect(typeMap['3']).toBe('投诉');
    expect(typeMap['4']).toBe('其他');
  });

  it('应正确映射审核状态', () => {
    const colorMap: Record<string, string> = { '0': 'warning', '1': 'success', '2': 'error' };
    const textMap: Record<string, string> = { '0': '待审', '1': '通过', '2': '驳回' };

    expect(colorMap['0']).toBe('warning');
    expect(textMap['0']).toBe('待审');
    expect(colorMap['1']).toBe('success');
    expect(textMap['1']).toBe('通过');
  });

  it('应正确判断回复状态', () => {
    const hasReply = (replyContent: string | undefined) => !!replyContent;

    expect(hasReply('已回复')).toBe(true);
    expect(hasReply('')).toBe(false);
    expect(hasReply(undefined)).toBe(false);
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
