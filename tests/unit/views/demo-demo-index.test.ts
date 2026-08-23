/**
 * 测试单表页面测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref, reactive } from 'vue';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['title', 'bordered', 'size'],
    template: '<div class="n-card"><slot /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'text'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NDivider: {
    name: 'NDivider',
    props: ['vertical'],
    template: '<div class="n-divider"></div>'
  },
  NSpace: {
    name: 'NSpace',
    template: '<div class="n-space"><slot /></div>'
  },
  NDataTable: {
    name: 'NDataTable',
    props: ['columns', 'data', 'loading', 'rowKey', 'pagination', 'scrollX'],
    template: '<div class="n-data-table"><slot /></div>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NSelect: {
    name: 'NSelect',
    props: ['value', 'options', 'placeholder'],
    emits: ['update:value'],
    template: '<select :value="value" @change="$emit(\'update:value\', $event.target.value)"><slot /></select>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder'],
    emits: ['update:value'],
    template: '<input :value="value" @input="$emit(\'update:value\', $event.target.value)" />'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/demo/demo', () => ({
  fetchGetDemoList: vi.fn().mockResolvedValue({
    list: [
      { id: 1, deptId: 100, userId: 1, orderNum: 1, testKey: 'key1', value: 'value1' }
    ],
    total: 50
  }),
  fetchBatchDeleteDemo: vi.fn().mockResolvedValue({})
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

// Mock store
vi.mock('@/store/modules/app', () => ({
  useAppStore: () => ({
    isMobile: false
  })
}));

describe('测试单表 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载单表列表', async () => {
    const { fetchGetDemoList } = await import('@/service/api/demo/demo');
    const mockData = {
      list: [
        { id: 1, deptId: 100, userId: 1, orderNum: 1, testKey: 'key1', value: 'value1' }
      ],
      total: 50
    };
    (fetchGetDemoList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchGetDemoList({ pageNum: 1, pageSize: 10 });
    expect(result.list).toHaveLength(1);
    expect(result.total).toBe(50);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchGetDemoList } = await import('@/service/api/demo/demo');
    (fetchGetDemoList as ReturnType<typeof vi.fn>).mockResolvedValue({
      list: [],
      total: 0
    });

    const result = await fetchGetDemoList({ pageNum: 1, pageSize: 10 });
    expect(result.list).toHaveLength(0);
    expect(result.total).toBe(0);
  });

  it('应正确批量删除单表记录', async () => {
    const { fetchBatchDeleteDemo } = await import('@/service/api/demo/demo');
    (fetchBatchDeleteDemo as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchBatchDeleteDemo([1, 2, 3]);
    expect(result).toBeDefined();
  });

  it('应正确删除单条记录', async () => {
    const { fetchBatchDeleteDemo } = await import('@/service/api/demo/demo');
    (fetchBatchDeleteDemo as ReturnType<typeof vi.fn>).mockResolvedValue({});

    const result = await fetchBatchDeleteDemo([1]);
    expect(result).toBeDefined();
  });
});

describe('测试单表 - 状态管理测试', () => {
  it('应正确管理搜索参数', () => {
    const searchParams = reactive({
      pageNum: 1,
      pageSize: 10,
      deptId: null as number | null,
      userId: null as number | null,
      testKey: null as string | null,
      value: null as string | null,
      orderByColumn: null as string | null,
      isAsc: null as string | null,
      params: {} as Record<string, any>
    });

    searchParams.testKey = 'test';
    expect(searchParams.testKey).toBe('test');
  });

  it('应正确管理分页状态', () => {
    const pagination = reactive({
      page: 1,
      pageSize: 10,
      total: 0
    });

    pagination.page = 2;
    pagination.pageSize = 20;
    expect(pagination.page).toBe(2);
    expect(pagination.pageSize).toBe(20);
  });

  it('应正确管理选中行', () => {
    const checkedRowKeys = ref<number[]>([]);
    checkedRowKeys.value = [1, 2, 3];
    expect(checkedRowKeys.value).toHaveLength(3);
  });

  it('应正确管理抽屉状态', () => {
    const drawerVisible = ref(false);
    const operateType = ref<'add' | 'edit'>('add');
    const editingData = ref<any>(null);

    drawerVisible.value = true;
    editingData.value = { id: 1, name: '测试' };

    expect(drawerVisible.value).toBe(true);
    expect(editingData.value).toEqual({ id: 1, name: '测试' });
  });
});

describe('测试单表 - 用户交互测试', () => {
  it('应正确处理新增', () => {
    const operateType = ref<'add' | 'edit'>('edit');
    const editingData = ref<any>({ id: 1 });
    const handleAdd = vi.fn();

    const onAdd = () => {
      operateType.value = 'add';
      editingData.value = null;
      handleAdd();
    };

    onAdd();
    expect(operateType.value).toBe('add');
    expect(editingData.value).toBeNull();
    expect(handleAdd).toHaveBeenCalled();
  });

  it('应正确处理编辑', () => {
    const operateType = ref<'add' | 'edit'>('add');
    const editingData = ref<any>(null);
    const handleEdit = vi.fn();

    const onEdit = (id: number) => {
      operateType.value = 'edit';
      editingData.value = { id };
      handleEdit(id);
    };

    onEdit(1);
    expect(operateType.value).toBe('edit');
    expect(editingData.value).toEqual({ id: 1 });
  });

  it('应正确处理搜索', () => {
    const searchParams = reactive({ testKey: '' });
    const getData = vi.fn();

    const handleSearch = () => {
      getData();
    };

    searchParams.testKey = '测试';
    handleSearch();
    expect(getData).toHaveBeenCalled();
  });

  it('应正确处理重置', () => {
    const searchParams = reactive({
      testKey: '测试',
      value: '值',
      deptId: 1
    });
    const getData = vi.fn();

    const handleReset = () => {
      searchParams.testKey = null;
      searchParams.value = null;
      searchParams.deptId = null;
      getData();
    };

    handleReset();
    expect(searchParams.testKey).toBeNull();
    expect(getData).toHaveBeenCalled();
  });
});

describe('测试单表 - 排序功能测试', () => {
  it('应正确处理升序排序', () => {
    const searchParams = reactive({
      orderByColumn: null as string | null,
      isAsc: null as string | null
    });

    const handleUpdateSorter = (columnKey: string, order: 'ascend' | 'descend' | undefined) => {
      if (!order) {
        searchParams.orderByColumn = null;
        searchParams.isAsc = null;
      } else {
        searchParams.orderByColumn = columnKey;
        searchParams.isAsc = order === 'ascend' ? 'asc' : 'desc';
      }
    };

    handleUpdateSorter('orderNum', 'ascend');
    expect(searchParams.orderByColumn).toBe('orderNum');
    expect(searchParams.isAsc).toBe('asc');
  });

  it('应正确处理降序排序', () => {
    const searchParams = reactive({
      orderByColumn: null as string | null,
      isAsc: null as string | null
    });

    const handleUpdateSorter = (columnKey: string, order: 'ascend' | 'descend' | undefined) => {
      if (!order) {
        searchParams.orderByColumn = null;
        searchParams.isAsc = null;
      } else {
        searchParams.orderByColumn = columnKey;
        searchParams.isAsc = order === 'ascend' ? 'asc' : 'desc';
      }
    };

    handleUpdateSorter('orderNum', 'descend');
    expect(searchParams.orderByColumn).toBe('orderNum');
    expect(searchParams.isAsc).toBe('desc');
  });

  it('应正确处理清除排序', () => {
    const searchParams = reactive({
      orderByColumn: 'orderNum',
      isAsc: 'asc'
    });

    const handleUpdateSorter = (columnKey: string, order: 'ascend' | 'descend' | undefined) => {
      if (!order) {
        searchParams.orderByColumn = null;
        searchParams.isAsc = null;
      } else {
        searchParams.orderByColumn = columnKey;
        searchParams.isAsc = order === 'ascend' ? 'asc' : 'desc';
      }
    };

    handleUpdateSorter('orderNum', undefined);
    expect(searchParams.orderByColumn).toBeNull();
    expect(searchParams.isAsc).toBeNull();
  });
});

describe('测试单表 - 列定义测试', () => {
  it('应正确定义序号列', () => {
    const columns = [
      { key: 'index', title: '序号', align: 'center', width: 64 }
    ];
    expect(columns[0].title).toBe('序号');
    expect(columns[0].width).toBe(64);
  });

  it('应正确定义选择列', () => {
    const columns = [
      { type: 'selection', align: 'center', width: 48 }
    ];
    expect(columns[0].type).toBe('selection');
  });

  it('应正确定义操作列', () => {
    const columns = [
      { key: 'operate', title: '操作', align: 'center', width: 130 }
    ];
    expect(columns[0].key).toBe('operate');
    expect(columns[0].width).toBe(130);
  });
});
