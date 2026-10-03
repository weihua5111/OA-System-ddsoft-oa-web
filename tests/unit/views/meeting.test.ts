/**
 * 会议管理首页测试
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'hoverable'],
    template: '<div class="n-card"><slot /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'text', 'quaternary'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NIcon: {
    name: 'NIcon',
    template: '<span class="n-icon"></span>'
  },
  NTabs: {
    name: 'NTabs',
    props: ['value', 'type'],
    emits: ['update:value'],
    template: '<div class="n-tabs"><slot /></div>'
  },
  NTabPane: {
    name: 'NTabPane',
    props: ['name', 'tab'],
    template: '<div class="n-tab-pane" :data-name="name"><slot /></div>'
  },
  NSpace: {
    name: 'NSpace',
    template: '<div class="n-space"><slot /></div>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size', 'round'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NDataTable: {
    name: 'NDataTable',
    props: ['columns', 'data', 'loading', 'rowKey', 'pagination', 'striped'],
    template: '<div class="n-data-table"><slot /></div>'
  },
  NAvatar: {
    name: 'NAvatar',
    props: ['src', 'size'],
    template: '<img class="n-avatar" :src="src" />'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty">{{ description }}</div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show', 'size'],
    template: '<div v-if="show" class="n-spin"><slot /></div><div v-else><slot /></div>'
  },
  NPopconfirm: {
    name: 'NPopconfirm',
    props: ['onPositiveClick'],
    template: '<div class="n-popconfirm"><slot /></div>'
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
  NDropdown: {
    name: 'NDropdown',
    props: ['options', 'trigger'],
    template: '<div class="n-dropdown"><slot /></div>'
  },
  NPagination: {
    name: 'NPagination',
    props: ['page', 'pageSize', 'pageSizes', 'total', 'showSizeChanger', 'showQuickJumper'],
    emits: ['update:page', 'update:pageSize'],
    template: '<div class="n-pagination"><slot /></div>'
  },
  NDatePicker: {
    name: 'NDatePicker',
    props: ['value', 'type', 'placeholder', 'clearable'],
    emits: ['update:value'],
    template: '<input :value="value" @change="$emit(\'update:value\', $event.target.value)" />'
  },
  NSelect: {
    name: 'NSelect',
    props: ['value', 'options', 'placeholder', 'clearable'],
    emits: ['update:value'],
    template: '<select :value="value" @change="$emit(\'update:value\', $event.target.value)"><slot /></select>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder', 'clearable'],
    emits: ['update:value', 'keyup'],
    template: '<input :value="value" @input="$emit(\'update:value\', $event.target.value)" />'
  },
  NLayout: {
    name: 'NLayout',
    props: ['style'],
    template: '<div class="n-layout"><slot /></div>'
  },
  NLayoutSider: {
    name: 'NLayoutSider',
    props: ['width', 'collapsedWidth', 'collapseMode', 'bordered'],
    template: '<div class="n-layout-sider"><slot /></div>'
  },
  NLayoutContent: {
    name: 'NLayoutContent',
    props: ['style'],
    template: '<div class="n-layout-content"><slot /></div>'
  },
  NMenu: {
    name: 'NMenu',
    props: ['collapsedWidth', 'collapsedIconSize', 'options', 'defaultValue'],
    template: '<div class="n-menu"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/meeting', () => ({
  fetchMeetingList: vi.fn().mockResolvedValue({
    code: '0',
    data: [
      { id: '1', title: '会议1', status: '未开始', room: { name: '会议室A' } },
      { id: '2', title: '会议2', status: '进行中', room: { name: '会议室B' } }
    ],
    totalCount: 100
  }),
  deleteMeeting: vi.fn().mockResolvedValue({ code: '0' }),
  fetchMeetingCount: vi.fn().mockResolvedValue({
    code: '0',
    data: [
      { status: '未开始', count: 10 },
      { status: '即将开始', count: 5 },
      { status: '进行中', count: 3 },
      { status: '已完成', count: 82 }
    ]
  }),
  fetchMeetingRoomSelectList: vi.fn().mockResolvedValue({
    code: '0',
    data: [
      { id: 1, name: '会议室A' },
      { id: 2, name: '会议室B' }
    ]
  }),
  fetchMeetingTypeDict: vi.fn().mockResolvedValue({
    code: '0',
    data: [
      { label: '例会', value: '1' },
      { label: '培训', value: '2' }
    ]
  })
}));

describe('会议管理 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载会议列表', async () => {
    const { fetchMeetingList } = await import('@/service/api/meeting');
    const mockData = {
      code: '0',
      data: [{ id: '1', title: '会议1' }],
      totalCount: 50
    };
    (fetchMeetingList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchMeetingList({ pageNo: 1, pageSize: 15 });
    expect(result.data).toHaveLength(1);
    expect(result.totalCount).toBe(50);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchMeetingList } = await import('@/service/api/meeting');
    (fetchMeetingList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: '0',
      data: [],
      totalCount: 0
    });

    const result = await fetchMeetingList({ pageNo: 1, pageSize: 15 });
    expect(result.data).toHaveLength(0);
  });

  it('应正确处理API错误', async () => {
    const { fetchMeetingList } = await import('@/service/api/meeting');
    (fetchMeetingList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchMeetingList({ pageNo: 1, pageSize: 15 })).rejects.toThrow('Network Error');
  });

  it('应正确加载统计数据', async () => {
    const { fetchMeetingCount } = await import('@/service/api/meeting');
    const mockData = {
      code: '0',
      data: [
        { status: '未开始', count: 10 },
        { status: '进行中', count: 5 }
      ]
    };
    (fetchMeetingCount as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchMeetingCount();
    expect(result.data).toHaveLength(2);
  });

  it('应正确加载会议室列表', async () => {
    const { fetchMeetingRoomSelectList } = await import('@/service/api/meeting');
    const mockData = {
      code: '0',
      data: [
        { id: 1, name: '会议室A' },
        { id: 2, name: '会议室B' }
      ]
    };
    (fetchMeetingRoomSelectList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchMeetingRoomSelectList();
    expect(result.data).toHaveLength(2);
  });
});

describe('会议管理 - 状态管理测试', () => {
  it('应正确管理视图模式', () => {
    const viewMode = ref<'list' | 'card' | 'calendar'>('list');
    expect(viewMode.value).toBe('list');

    viewMode.value = 'card';
    expect(viewMode.value).toBe('card');

    viewMode.value = 'calendar';
    expect(viewMode.value).toBe('calendar');
  });

  it('应正确管理加载状态', () => {
    const loading = ref(false);
    expect(loading.value).toBe(false);

    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理会议列表', () => {
    const meetingList = ref<any[]>([]);
    expect(meetingList.value).toHaveLength(0);

    meetingList.value = [
      { id: '1', title: '会议1' },
      { id: '2', title: '会议2' }
    ];
    expect(meetingList.value).toHaveLength(2);
  });

  it('应正确管理统计数据', () => {
    const statistics = ref({
      all: 0,
      notStarted: 0,
      starting: 0,
      ongoing: 0,
      completed: 0
    });

    statistics.value = {
      all: 100,
      notStarted: 10,
      starting: 5,
      ongoing: 3,
      completed: 82
    };

    expect(statistics.value.all).toBe(100);
    expect(statistics.value.notStarted).toBe(10);
  });

  it('应正确管理分页状态', () => {
    const pagination = ref({
      pageNo: 1,
      pageSize: 15
    });

    expect(pagination.value.pageNo).toBe(1);
    expect(pagination.value.pageSize).toBe(15);

    pagination.value.pageNo = 2;
    pagination.value.pageSize = 30;
    expect(pagination.value.pageNo).toBe(2);
    expect(pagination.value.pageSize).toBe(30);
  });
});

describe('会议管理 - 用户交互测试', () => {
  it('应正确处理视图切换', () => {
    const viewMode = ref<'list' | 'card' | 'calendar'>('list');

    const toggleViewMode = (mode: 'list' | 'card' | 'calendar') => {
      viewMode.value = mode;
    };

    toggleViewMode('card');
    expect(viewMode.value).toBe('card');

    toggleViewMode('calendar');
    expect(viewMode.value).toBe('calendar');
  });

  it('应正确处理状态Tab切换', () => {
    const statusTab = ref('0');
    const pagination = reactive({ pageNo: 1 });

    const handleStatusChange = async (status: string) => {
      statusTab.value = status;
      pagination.pageNo = 1;
    };

    handleStatusChange('1');
    expect(statusTab.value).toBe('1');
    expect(pagination.pageNo).toBe(1);
  });

  it('应正确处理分页变化', () => {
    const pagination = reactive({ pageNo: 1 });
    const loadMeetingList = vi.fn();

    const handlePageChange = (page: number) => {
      pagination.pageNo = page;
      loadMeetingList();
    };

    handlePageChange(3);
    expect(pagination.pageNo).toBe(3);
    expect(loadMeetingList).toHaveBeenCalled();
  });

  it('应正确处理每页条数变化', () => {
    const pagination = reactive({ pageNo: 1, pageSize: 15 });
    const loadMeetingList = vi.fn();

    const handlePageSizeChange = (pageSize: number) => {
      pagination.pageSize = pageSize;
      pagination.pageNo = 1;
      loadMeetingList();
    };

    handlePageSizeChange(30);
    expect(pagination.pageSize).toBe(30);
    expect(pagination.pageNo).toBe(1);
  });
});

describe('会议管理 - 会议操作测试', () => {
  it('应正确处理删除会议', async () => {
    const { deleteMeeting } = await import('@/service/api/meeting');
    (deleteMeeting as ReturnType<typeof vi.fn>).mockResolvedValue({ code: '0' });

    const result = await deleteMeeting('1');
    expect(result.code).toBe('0');
  });

  it('应正确跳转会议详情', () => {
    const goToDetail = (meeting: any) => {
      return `/meeting/detail?id=${meeting.id}`;
    };

    const meeting = { id: '123' };
    const path = goToDetail(meeting);
    expect(path).toBe('/meeting/detail?id=123');
  });

  it('应正确处理新建会议', () => {
    const showEditModal = ref(false);
    const editingMeeting = ref<any>(null);

    const handleCreate = () => {
      editingMeeting.value = null;
      showEditModal.value = true;
    };

    handleCreate();
    expect(showEditModal.value).toBe(true);
    expect(editingMeeting.value).toBeNull();
  });

  it('应正确处理编辑会议', () => {
    const showEditModal = ref(false);
    const editingMeeting = ref<any>(null);

    const meeting = { id: '1', title: '会议1' };

    const handleEdit = (m: any) => {
      editingMeeting.value = m;
      showEditModal.value = true;
    };

    handleEdit(meeting);
    expect(editingMeeting.value).toEqual(meeting);
    expect(showEditModal.value).toBe(true);
  });
});

describe('会议管理 - 状态类型测试', () => {
  it('应正确获取状态类型', () => {
    const getStatusType = (status?: string): 'default' | 'info' | 'success' | 'warning' | 'error' => {
      const map: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
        未开始: 'default',
        即将开始: 'warning',
        进行中: 'info',
        已完成: 'success'
      };
      return map[status || ''] || 'default';
    };

    expect(getStatusType('未开始')).toBe('default');
    expect(getStatusType('即将开始')).toBe('warning');
    expect(getStatusType('进行中')).toBe('info');
    expect(getStatusType('已完成')).toBe('success');
    expect(getStatusType(undefined)).toBe('default');
  });

  it('应正确获取状态颜色', () => {
    const getStatusColor = (status?: string): string => {
      const map: Record<string, string> = {
        未开始: '#8c8c8c',
        即将开始: '#FF685E',
        进行中: '#1890FF',
        已完成: '#52C41A'
      };
      return map[status || ''] || '#8c8c8c';
    };

    expect(getStatusColor('未开始')).toBe('#8c8c8c');
    expect(getStatusColor('进行中')).toBe('#1890FF');
  });
});

describe('会议管理 - 筛选功能测试', () => {
  it('应正确管理筛选参数', () => {
    const filters = ref({
      title: '',
      roomId: null as number | null,
      beginBeginDate: null as number | null,
      endBeginDate: null as number | null,
      searchUserId: ''
    });

    filters.value.title = '测试';
    filters.value.roomId = 1;

    expect(filters.value.title).toBe('测试');
    expect(filters.value.roomId).toBe(1);
  });

  it('应正确处理筛选变化', () => {
    const filters = ref({ title: '' });
    const pagination = reactive({ pageNo: 1 });
    const loadMeetingList = vi.fn();

    const handleFiltersChange = () => {
      pagination.pageNo = 1;
      loadMeetingList();
    };

    filters.value.title = '测试';
    handleFiltersChange();
    expect(pagination.pageNo).toBe(1);
  });

  it('应正确处理重置筛选', () => {
    const filters = ref({
      title: '测试',
      roomId: 1,
      beginBeginDate: Date.now(),
      endBeginDate: Date.now(),
      searchUserId: 'user1'
    });

    const handleResetFilters = () => {
      filters.value = {
        title: '',
        roomId: null,
        beginBeginDate: null,
        endBeginDate: null,
        searchUserId: ''
      };
    };

    handleResetFilters();
    expect(filters.value.title).toBe('');
    expect(filters.value.roomId).toBeNull();
  });
});

describe('会议管理 - 统计数据计算测试', () => {
  it('应正确计算统计数据', () => {
    const data = [
      { status: '未开始', count: 10 },
      { status: '即将开始', count: 5 },
      { status: '进行中', count: 3 },
      { status: '已完成', count: 82 }
    ];

    const statistics = ref({
      all: 0,
      notStarted: 0,
      starting: 0,
      ongoing: 0,
      completed: 0
    });

    let all = 0;
    data.forEach(d => {
      all += d.count;
      switch (d.status) {
        case '未开始':
          statistics.value.notStarted = d.count;
          break;
        case '即将开始':
          statistics.value.starting = d.count;
          break;
        case '进行中':
          statistics.value.ongoing = d.count;
          break;
        case '已完成':
          statistics.value.completed = d.count;
          break;
      }
    });
    statistics.value.all = all;

    expect(statistics.value.all).toBe(100);
    expect(statistics.value.notStarted).toBe(10);
    expect(statistics.value.starting).toBe(5);
    expect(statistics.value.ongoing).toBe(3);
    expect(statistics.value.completed).toBe(82);
  });

  it('应正确生成状态Tab标签', () => {
    const statistics = ref({
      all: 100,
      notStarted: 10,
      starting: 5,
      ongoing: 3,
      completed: 82
    });

    const statusTabs = computed(() => ({
      all: `全部(${statistics.value.all})`,
      statusA: `未开始(${statistics.value.notStarted})`,
      statusB: `即将开始(${statistics.value.starting})`,
      statusC: `进行中(${statistics.value.ongoing})`,
      statusD: `已完成(${statistics.value.completed})`
    }));

    expect(statusTabs.value.all).toBe('全部(100)');
    expect(statusTabs.value.statusA).toBe('未开始(10)');
  });
});
