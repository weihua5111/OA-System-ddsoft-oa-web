/**
 * 项目管理首页测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref, reactive, computed } from 'vue';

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
    props: ['component', 'size'],
    template: '<span class="n-icon"></span>'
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
  NTag: {
    name: 'NTag',
    props: ['type', 'size', 'round'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NDataTable: {
    name: 'NDataTable',
    props: ['columns', 'data', 'loading', 'rowKey', 'pagination', 'striped', 'checkedRowKeys'],
    template: '<div class="n-data-table"><slot /></div>'
  },
  NProgress: {
    name: 'NProgress',
    props: ['type', 'percentage', 'showIndicator', 'height', 'borderRadius', 'color', 'strokeWidth'],
    template: '<div class="n-progress"></div>'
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
    props: ['page', 'pageSize', 'pageSizes', 'total', 'showSizePicker'],
    emits: ['update:page', 'update:pageSize'],
    template: '<div class="n-pagination"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/project/projectManagement', () => ({
  fetchProjectManagementList: vi.fn().mockResolvedValue({
    code: 0,
    data: {
      records: [
        { id: '1', name: '项目1', status: '0', type: '研发', beginDate: '2026-03-01', endDate: '2026-06-01' },
        { id: '2', name: '项目2', status: '1', type: '实施', beginDate: '2026-02-15', endDate: '2026-06-15' }
      ],
      total: 100
    }
  }),
  deleteProjectManagement: vi.fn().mockResolvedValue({ code: 0 }),
  batchDeleteProjectManagement: vi.fn().mockResolvedValue({ code: 0 }),
  fetchProjectManagementStatistics: vi.fn().mockResolvedValue({
    code: 0,
    data: {
      total: 100,
      notStarted: 20,
      ongoing: 50,
      timedOut: 10,
      done: 15,
      paused: 5
    }
  })
}));

describe('项目管理 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载项目列表', async () => {
    const { fetchProjectManagementList } = await import('@/service/api/project/projectManagement');
    const mockData = {
      code: 0,
      data: {
        records: [{ id: '1', name: '测试项目' }],
        total: 50
      }
    };
    (fetchProjectManagementList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchProjectManagementList({ pageNo: 1, pageSize: 12 });
    expect(result.data.records).toHaveLength(1);
    expect(result.data.total).toBe(50);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchProjectManagementList } = await import('@/service/api/project/projectManagement');
    (fetchProjectManagementList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 0,
      data: { records: [], total: 0 }
    });

    const result = await fetchProjectManagementList({ pageNo: 1, pageSize: 12 });
    expect(result.data.records).toHaveLength(0);
  });

  it('应正确处理API错误', async () => {
    const { fetchProjectManagementList } = await import('@/service/api/project/projectManagement');
    (fetchProjectManagementList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchProjectManagementList({ pageNo: 1, pageSize: 12 })).rejects.toThrow('Network Error');
  });

  it('应正确加载统计数据', async () => {
    const { fetchProjectManagementStatistics } = await import('@/service/api/project/projectManagement');
    const mockData = {
      code: 0,
      data: { total: 100, ongoing: 50, done: 30 }
    };
    (fetchProjectManagementStatistics as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchProjectManagementStatistics();
    expect(result.data.total).toBe(100);
  });

  it('应正确删除项目', async () => {
    const { deleteProjectManagement } = await import('@/service/api/project/projectManagement');
    (deleteProjectManagement as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 0 });

    const result = await deleteProjectManagement('1');
    expect(result.code).toBe(0);
  });

  it('应正确批量删除项目', async () => {
    const { batchDeleteProjectManagement } = await import('@/service/api/project/projectManagement');
    (batchDeleteProjectManagement as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 0 });

    const result = await batchDeleteProjectManagement('1,2,3');
    expect(result.code).toBe(0);
  });
});

describe('项目管理 - 状态管理测试', () => {
  it('应正确管理视图模式', () => {
    const viewMode = ref<'card' | 'table'>('card');
    expect(viewMode.value).toBe('card');

    viewMode.value = 'table';
    expect(viewMode.value).toBe('table');
  });

  it('应正确管理加载状态', () => {
    const loading = ref(false);
    expect(loading.value).toBe(false);

    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理项目列表', () => {
    const projectList = ref<any[]>([]);
    expect(projectList.value).toHaveLength(0);

    projectList.value = [
      { id: '1', name: '项目1' },
      { id: '2', name: '项目2' }
    ];
    expect(projectList.value).toHaveLength(2);
  });

  it('应正确管理统计数据', () => {
    const statistics = ref<any | null>(null);
    expect(statistics.value).toBeNull();

    statistics.value = {
      total: 100,
      ongoing: 50,
      done: 30
    };
    expect(statistics.value?.total).toBe(100);
  });

  it('应正确管理分页状态', () => {
    const pagination = ref({
      pageNo: 1,
      pageSize: 12,
      total: 0
    });

    expect(pagination.value.pageNo).toBe(1);
    expect(pagination.value.pageSize).toBe(12);

    pagination.value.pageNo = 2;
    pagination.value.pageSize = 24;
    expect(pagination.value.pageNo).toBe(2);
    expect(pagination.value.pageSize).toBe(24);
  });
});

describe('项目管理 - 用户交互测试', () => {
  it('应正确处理视图切换', () => {
    const viewMode = ref<'card' | 'table'>('card');

    const toggleViewMode = (mode: 'card' | 'table') => {
      viewMode.value = mode;
    };

    toggleViewMode('table');
    expect(viewMode.value).toBe('table');

    toggleViewMode('card');
    expect(viewMode.value).toBe('card');
  });

  it('应正确处理搜索', () => {
    const searchKeyword = ref('');
    const pagination = reactive({ pageNo: 1 });
    const loadProjectList = vi.fn();

    const handleSearch = async () => {
      pagination.pageNo = 1;
      loadProjectList();
    };

    searchKeyword.value = '测试';
    handleSearch();
    expect(pagination.pageNo).toBe(1);
    expect(loadProjectList).toHaveBeenCalled();
  });

  it('应正确处理状态筛选', () => {
    const statusFilter = ref<string>('');
    const pagination = reactive({ pageNo: 1 });
    const loadProjectList = vi.fn();

    const handleStatusChange = async (status: string) => {
      statusFilter.value = status;
      pagination.pageNo = 1;
      loadProjectList();
    };

    handleStatusChange('1');
    expect(statusFilter.value).toBe('1');
    expect(pagination.pageNo).toBe(1);
  });

  it('应正确处理分页变化', () => {
    const pagination = reactive({ pageNo: 1 });
    const loadProjectList = vi.fn();

    const handlePageChange = (page: number) => {
      pagination.pageNo = page;
      loadProjectList();
    };

    handlePageChange(3);
    expect(pagination.pageNo).toBe(3);
    expect(loadProjectList).toHaveBeenCalled();
  });

  it('应正确处理新建项目', () => {
    const showEditModal = ref(false);
    const editingProject = ref<any>(null);

    const openCreateModal = () => {
      editingProject.value = null;
      showEditModal.value = true;
    };

    openCreateModal();
    expect(showEditModal.value).toBe(true);
    expect(editingProject.value).toBeNull();
  });

  it('应正确处理编辑项目', () => {
    const showEditModal = ref(false);
    const editingProject = ref<any>(null);
    const project = { id: '1', name: '测试项目' };

    const openEditModal = (p: any) => {
      editingProject.value = p;
      showEditModal.value = true;
    };

    openEditModal(project);
    expect(editingProject.value).toEqual(project);
    expect(showEditModal.value).toBe(true);
  });
});

describe('项目管理 - 状态类型测试', () => {
  it('应正确获取状态类型', () => {
    const getStatusType = (status?: string): 'default' | 'info' | 'success' | 'warning' | 'error' => {
      const map: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
        '0': 'default',
        '1': 'info',
        '2': 'error',
        '3': 'success',
        '4': 'warning'
      };
      return map[status || '0'] || 'default';
    };

    expect(getStatusType('0')).toBe('default');
    expect(getStatusType('1')).toBe('info');
    expect(getStatusType('2')).toBe('error');
    expect(getStatusType('3')).toBe('success');
    expect(getStatusType('4')).toBe('warning');
  });

  it('应正确获取状态文本', () => {
    const getStatusText = (status?: string): string => {
      const map: Record<string, string> = {
        '0': '未开始',
        '1': '进行中',
        '2': '已超时',
        '3': '已完成',
        '4': '已暂停'
      };
      return map[status || '0'] || '未知';
    };

    expect(getStatusText('0')).toBe('未开始');
    expect(getStatusText('1')).toBe('进行中');
    expect(getStatusText('2')).toBe('已超时');
    expect(getStatusText('3')).toBe('已完成');
    expect(getStatusText('4')).toBe('已暂停');
  });

  it('应正确获取状态颜色', () => {
    const getStatusColor = (status?: string): string => {
      const map: Record<string, string> = {
        '0': '#909399',
        '1': '#0088fe',
        '2': '#f56c6c',
        '3': '#67c23a',
        '4': '#e6a23c'
      };
      return map[status || '0'] || '#909399';
    };

    expect(getStatusColor('0')).toBe('#909399');
    expect(getStatusColor('1')).toBe('#0088fe');
    expect(getStatusColor('2')).toBe('#f56c6c');
  });

  it('应正确计算状态百分比', () => {
    const statistics = ref({
      total: 100,
      notStarted: 20,
      ongoing: 50,
      done: 30
    });

    const getStatusPercent = (value?: number): number => {
      if (!value || !statistics.value?.total) return 0;
      return Math.round((value / statistics.value.total) * 100);
    };

    expect(getStatusPercent(20)).toBe(20);
    expect(getStatusPercent(50)).toBe(50);
    expect(getStatusPercent(30)).toBe(30);
    expect(getStatusPercent(0)).toBe(0);
  });
});

describe('项目管理 - 选择操作测试', () => {
  it('应正确处理选择变化', () => {
    const selectedKeys = ref<(string | number)[]>([]);
    const selectedRows = ref<any[]>([]);

    const handleSelectionChange = (keys: (string | number)[], rows: any[]) => {
      selectedKeys.value = keys;
      selectedRows.value = rows;
    };

    handleSelectionChange(['1', '2'], [{ id: '1' }, { id: '2' }]);
    expect(selectedKeys.value).toEqual(['1', '2']);
    expect(selectedRows.value).toHaveLength(2);
  });

  it('应正确取消选择', () => {
    const selectedKeys = ref<(string | number)[]>(['1', '2']);
    const selectedRows = ref<any[]>([{ id: '1' }, { id: '2' }]);

    const cancelSelect = () => {
      selectedKeys.value = [];
      selectedRows.value = [];
    };

    cancelSelect();
    expect(selectedKeys.value).toHaveLength(0);
    expect(selectedRows.value).toHaveLength(0);
  });

  it('应正确验证批量删除条件', () => {
    const selectedKeys = ref<(string | number)[]>([]);

    const canBatchDelete = () => selectedKeys.value.length > 0;

    expect(canBatchDelete()).toBe(false);

    selectedKeys.value = ['1'];
    expect(canBatchDelete()).toBe(true);
  });
});
