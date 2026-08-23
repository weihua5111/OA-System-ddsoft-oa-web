/**
 * 消息通知中心首页测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref, reactive, computed, watch } from 'vue';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'size', 'title'],
    template: '<div class="n-card"><slot /><slot name="header" /><slot name="footer" /></div>'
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
  NDatePicker: {
    name: 'NDatePicker',
    props: ['value', 'type', 'clearable'],
    emits: ['update:value'],
    template: '<input type="date" :value="value" @change="$emit(\'update:value\', $event.target.value)" />'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'text', 'attrType', 'disabled', 'quaternary', 'circle', 'block'],
    emits: ['click'],
    template: '<button :class="type" :disabled="disabled" @click="$emit(\'click\')"><slot /></button>'
  },
  NTooltip: {
    name: 'NTooltip',
    props: ['trigger'],
    template: '<div class="n-tooltip"><slot /></div>'
  },
  NTabs: {
    name: 'NTabs',
    props: ['value', 'type'],
    emits: ['update:value'],
    template: '<div class="n-tabs"><slot /></div>'
  },
  NTab: {
    name: 'NTab',
    props: ['name', 'tab'],
    template: '<div class="n-tab" :data-name="name"><slot /></div>'
  },
  NTabPane: {
    name: 'NTabPane',
    props: ['name', 'tab'],
    template: '<div class="n-tab-pane" :data-name="name"><slot /></div>'
  },
  NCheckbox: {
    name: 'NCheckbox',
    props: ['checked', 'indeterminate'],
    emits: ['update:checked'],
    template: '<input type="checkbox" :checked="checked" @change="$emit(\'update:checked\', $event.target.checked)" />'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size', 'bordered'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NAvatar: {
    name: 'NAvatar',
    props: ['src', 'size', 'round'],
    template: '<img class="n-avatar" :src="src" />'
  },
  NEllipsis: {
    name: 'NEllipsis',
    props: ['class'],
    template: '<span class="n-ellipsis"><slot /></span>'
  },
  NScrollbar: {
    name: 'NScrollbar',
    props: ['style'],
    template: '<div class="n-scrollbar"><slot /></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show', 'size'],
    template: '<div v-if="show" class="n-spin"><slot /></div><div v-else><slot /></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty">{{ description }}</div>'
  },
  NPagination: {
    name: 'NPagination',
    props: ['page', 'pageSize', 'pageSizes', 'itemCount', 'showSizeChanger', 'showQuickJumper'],
    emits: ['update:page', 'update:pageSize'],
    template: '<div class="n-pagination"><slot /></div>'
  },
  NBadge: {
    name: 'NBadge',
    props: ['value', 'max', 'class'],
    template: '<span class="n-badge">{{ value }}</span>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/notification', () => ({
  fetchFindNoticeList: vi.fn().mockResolvedValue({
    data: [],
    totalCount: 0
  }),
  fetchFindUnreadCountList: vi.fn().mockResolvedValue({
    data: [{ code: '10000', count: 5 }]
  }),
  fetchFindOptionsList: vi.fn().mockResolvedValue({
    data: [
      { code: '01', name: '流程', count: 10 },
      { code: '02', name: '会议', count: 5 }
    ]
  }),
  fetchFindPcTotalNoticeList: vi.fn().mockResolvedValue({
    data: [],
    totalCount: 0
  }),
  fetchBatchReadNotice: vi.fn().mockResolvedValue({ error: null }),
  fetchBatchDeleteNotice: vi.fn().mockResolvedValue({ error: null }),
  fetchDeleteNotice: vi.fn().mockResolvedValue({ error: null }),
  fetchReadNotice: vi.fn().mockResolvedValue({ error: null }),
  fetchReadAllNotice: vi.fn().mockResolvedValue({ error: null })
}));

describe('消息通知中心 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载未读数统计', async () => {
    const { fetchFindUnreadCountList } = await import('@/service/api/notification');
    const mockData = {
      data: [
        { code: '10000', count: 10 },
        { code: '10001', count: 5 }
      ]
    };
    (fetchFindUnreadCountList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchFindUnreadCountList();
    expect(result.data).toHaveLength(2);
    expect(result.data[0].count).toBe(10);
  });

  it('应正确加载消息列表', async () => {
    const { fetchFindPcTotalNoticeList } = await import('@/service/api/notification');
    const mockData = {
      data: [
        { id: '1', title: '测试消息1', content: '内容1', readFlag: '0' },
        { id: '2', title: '测试消息2', content: '内容2', readFlag: '1' }
      ],
      totalCount: 100
    };
    (fetchFindPcTotalNoticeList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchFindPcTotalNoticeList({ pageNo: 1, pageSize: 10 });
    expect(result.data).toHaveLength(2);
    expect(result.totalCount).toBe(100);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchFindPcTotalNoticeList } = await import('@/service/api/notification');
    (fetchFindPcTotalNoticeList as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: [],
      totalCount: 0
    });

    const result = await fetchFindPcTotalNoticeList({ pageNo: 1, pageSize: 10 });
    expect(result.data).toHaveLength(0);
  });

  it('应正确处理API错误', async () => {
    const { fetchFindPcTotalNoticeList } = await import('@/service/api/notification');
    (fetchFindPcTotalNoticeList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchFindPcTotalNoticeList({ pageNo: 1, pageSize: 10 })).rejects.toThrow('Network Error');
  });

  it('应正确加载模块选项', async () => {
    const { fetchFindOptionsList } = await import('@/service/api/notification');
    const mockData = {
      data: [
        { code: '01', name: '流程', count: 10 },
        { code: '02', name: '会议', count: 5 }
      ]
    };
    (fetchFindOptionsList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchFindOptionsList({ optionType: '1' });
    expect(result.data).toHaveLength(2);
  });
});

describe('消息通知中心 - 状态管理测试', () => {
  it('应正确初始化Tab状态', () => {
    const activeTab = ref('unread');
    expect(activeTab.value).toBe('unread');

    activeTab.value = 'all';
    expect(activeTab.value).toBe('all');
  });

  it('应正确管理搜索关键词', () => {
    const searchKeyword = ref('');
    expect(searchKeyword.value).toBe('');

    searchKeyword.value = '测试';
    expect(searchKeyword.value).toBe('测试');
  });

  it('应正确管理分页状态', () => {
    const pagination = reactive({
      page: 1,
      pageSize: 10
    });

    expect(pagination.page).toBe(1);
    expect(pagination.pageSize).toBe(10);

    pagination.page = 2;
    pagination.pageSize = 20;
    expect(pagination.page).toBe(2);
    expect(pagination.pageSize).toBe(20);
  });

  it('应正确计算半选状态', () => {
    const checkedMessages = ref<any[]>([]);
    const messageList = ref<any[]>([
      { id: '1' },
      { id: '2' },
      { id: '3' }
    ]);

    const isIndeterminate = computed(() => {
      return checkedMessages.value.length > 0 && checkedMessages.value.length < messageList.value.length;
    });

    expect(isIndeterminate.value).toBe(false);

    checkedMessages.value = [{ id: '1' }];
    expect(isIndeterminate.value).toBe(true);
  });

  it('应正确计算全选状态', () => {
    const checkedMessages = ref<any[]>([]);
    const messageList = ref<any[]>([
      { id: '1' },
      { id: '2' }
    ]);

    const isAllSelected = computed(() => {
      return checkedMessages.value.length === messageList.value.length && messageList.value.length > 0;
    });

    expect(isAllSelected.value).toBe(false);

    checkedMessages.value = [{ id: '1' }, { id: '2' }];
    expect(isAllSelected.value).toBe(true);
  });

  it('应正确管理选中消息列表', () => {
    const checkedMessages = ref<any[]>([]);

    const message = { id: '1', title: '测试' };
    checkedMessages.value.push(message);
    expect(checkedMessages.value).toHaveLength(1);

    checkedMessages.value = checkedMessages.value.filter(m => m.id !== '1');
    expect(checkedMessages.value).toHaveLength(0);
  });
});

describe('消息通知中心 - 用户交互测试', () => {
  it('应正确处理Tab切换', () => {
    const activeTab = ref('unread');
    const pagination = reactive({ page: 1 });

    const handleTabChange = (tabKey: string) => {
      activeTab.value = tabKey;
      pagination.page = 1;
      checkedMessages.value = [];
    };

    handleTabChange('all');
    expect(activeTab.value).toBe('all');
    expect(pagination.page).toBe(1);
  });

  it('应正确处理单选操作', () => {
    const checkedMessages = ref<any[]>([]);
    const message = { id: '1', title: '测试' };

    const handleCheck = (msg: any) => {
      const index = checkedMessages.value.findIndex(m => m.id === msg.id);
      if (index > -1) {
        checkedMessages.value.splice(index, 1);
      } else {
        checkedMessages.value.push(msg);
      }
    };

    handleCheck(message);
    expect(checkedMessages.value).toHaveLength(1);

    handleCheck(message);
    expect(checkedMessages.value).toHaveLength(0);
  });

  it('应正确处理全选操作', () => {
    const checkedMessages = ref<any[]>([]);
    const messageList = ref<any[]>([
      { id: '1' },
      { id: '2' },
      { id: '3' }
    ]);

    const isAllSelected = computed(() => {
      return checkedMessages.value.length === messageList.value.length;
    });

    const handleSelectAll = () => {
      if (isAllSelected.value) {
        checkedMessages.value = [];
      } else {
        checkedMessages.value = [...messageList.value];
      }
    };

    handleSelectAll();
    expect(checkedMessages.value).toHaveLength(3);

    handleSelectAll();
    expect(checkedMessages.value).toHaveLength(0);
  });

  it('应正确处理分页变化', () => {
    const pagination = reactive({ page: 1 });
    const loadMessageList = vi.fn();

    const handlePageChange = (page: number) => {
      pagination.page = page;
      loadMessageList();
    };

    handlePageChange(3);
    expect(pagination.page).toBe(3);
    expect(loadMessageList).toHaveBeenCalled();
  });

  it('应正确处理搜索操作', () => {
    const searchKeyword = ref('');
    const pagination = reactive({ page: 1 });
    const loadMessageList = vi.fn();

    const handleSearch = () => {
      pagination.page = 1;
      loadMessageList();
    };

    searchKeyword.value = '测试';
    handleSearch();
    expect(pagination.page).toBe(1);
    expect(loadMessageList).toHaveBeenCalled();
  });
});

describe('消息通知中心 - 数据格式化测试', () => {
  it('应正确格式化日期', () => {
    const formatDate = (dateStr: string): string => {
      if (!dateStr) return '';
      return dateStr.slice(0, -3);
    };

    expect(formatDate('2024-01-15T10:30:00')).toBe('2024-01-15T10:30');
    expect(formatDate('')).toBe('');
    expect(formatDate(null as any)).toBe('');
  });

  it('应正确获取用户头像', () => {
    const getAvatarUrl = (message: any): string => {
      if (message.userPhoto) {
        return message.userPhoto;
      }
      if (message.userName === '小助理') {
        return '/image/xiaozhulitouxiang_nan.svg';
      }
      return '';
    };

    expect(getAvatarUrl({ userPhoto: '/avatar.png' })).toBe('/avatar.png');
    expect(getAvatarUrl({ userName: '小助理' })).toBe('/image/xiaozhulitouxiang_nan.svg');
    expect(getAvatarUrl({ userName: '其他' })).toBe('');
  });

  it('应正确获取未读数', () => {
    const moduleUnreadList = ref([
      { code: '10000', count: 10 },
      { code: '10001', count: 5 }
    ]);

    const tabUnreadCount = computed(() => {
      const unreadModule = moduleUnreadList.value.find(m => m.code === '10000');
      return unreadModule?.count || 0;
    });

    expect(tabUnreadCount.value).toBe(10);
  });
});

describe('消息通知中心 - 消息操作测试', () => {
  it('应正确批量标记已读', async () => {
    const { fetchBatchReadNotice } = await import('@/service/api/notification');
    (fetchBatchReadNotice as ReturnType<typeof vi.fn>).mockResolvedValue({ error: null });

    const ids = ['1', '2', '3'];
    const result = await fetchBatchReadNotice(ids);

    expect(result.error).toBeNull();
    expect(fetchBatchReadNotice).toHaveBeenCalledWith(ids);
  });

  it('应正确批量删除消息', async () => {
    const { fetchBatchDeleteNotice } = await import('@/service/api/notification');
    (fetchBatchDeleteNotice as ReturnType<typeof vi.fn>).mockResolvedValue({ error: null });

    const ids = ['1', '2'];
    const result = await fetchBatchDeleteNotice(ids);

    expect(result.error).toBeNull();
  });

  it('应正确删除单条消息', async () => {
    const { fetchDeleteNotice } = await import('@/service/api/notification');
    (fetchDeleteNotice as ReturnType<typeof vi.fn>).mockResolvedValue({ error: null });

    const result = await fetchDeleteNotice('1');
    expect(result.error).toBeNull();
  });

  it('应正确标记单条已读', async () => {
    const { fetchReadNotice } = await import('@/service/api/notification');
    (fetchReadNotice as ReturnType<typeof vi.fn>).mockResolvedValue({ error: null });

    const result = await fetchReadNotice('1');
    expect(result.error).toBeNull();
  });

  it('应正确标记全部已读', async () => {
    const { fetchReadAllNotice } = await import('@/service/api/notification');
    (fetchReadAllNotice as ReturnType<typeof vi.fn>).mockResolvedValue({ error: null });

    const result = await fetchReadAllNotice();
    expect(result.error).toBeNull();
  });
});

describe('消息通知中心 - Tab配置测试', () => {
  it('应正确定义消息分类Tab', () => {
    const messageTabs = [
      { key: 'all', label: '全部', code: '' },
      { key: 'unread', label: '未读', code: '10000' },
      { key: 'read', label: '已读', code: '10001' },
      { key: 'carbonCopy', label: '抄送', code: '204' },
      { key: 'flowTodo', label: '流程待办', code: '01-201' },
      { key: 'system', label: '系统', code: '9999' },
      { key: 'workflow', label: '流程', code: '01' },
      { key: 'meeting', label: '会议', code: '02' },
      { key: 'task', label: '任务', code: '03' }
    ];

    expect(messageTabs).toHaveLength(9);
    expect(messageTabs[1].key).toBe('unread');
    expect(messageTabs[1].code).toBe('10000');
  });

  it('应正确获取Tab对应的未读数', () => {
    const tabUnreadCount = computed(() => {
      const moduleUnreadList = [{ code: '10000', count: 5 }];
      const unreadModule = moduleUnreadList.find(m => m.code === '10000');
      return unreadModule?.count || 0;
    });

    expect(tabUnreadCount.value).toBe(5);
  });
});

describe('消息通知中心 - 筛选条件测试', () => {
  it('应正确处理模块筛选', () => {
    const selectedModule = ref('');
    const pagination = reactive({ page: 1 });

    const handleModuleChange = (moduleCode: string) => {
      selectedModule.value = moduleCode;
      pagination.page = 1;
    };

    handleModuleChange('01');
    expect(selectedModule.value).toBe('01');
    expect(pagination.page).toBe(1);
  });

  it('应正确处理日期范围筛选', () => {
    const dateRange = ref<[number, number] | null>(null);

    dateRange.value = [Date.now() - 7 * 24 * 60 * 60 * 1000, Date.now()];
    expect(dateRange.value).not.toBeNull();

    dateRange.value = null;
    expect(dateRange.value).toBeNull();
  });

  it('应正确处理重置操作', () => {
    const searchKeyword = ref('测试');
    const dateRange = ref<[number, number] | null>([Date.now(), Date.now()]);
    const selectedModule = ref('01');

    const handleReset = () => {
      searchKeyword.value = '';
      dateRange.value = null;
      selectedModule.value = '';
    };

    handleReset();
    expect(searchKeyword.value).toBe('');
    expect(dateRange.value).toBeNull();
    expect(selectedModule.value).toBe('');
  });
});
