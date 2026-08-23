/**
 * useTable Hook 测试
 * 测试表格相关功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref } from 'vue';

// Mock @sa/hooks
vi.mock('@sa/hooks', () => ({
  useBoolean: vi.fn(() => ({
    bool: { value: false },
    setTrue: vi.fn(),
    setFalse: vi.fn(),
    toggle: vi.fn()
  })),
  useTable: vi.fn()
}));

// Mock app store
vi.mock('@/store/modules/app', () => ({
  useAppStore: () => ({
    locale: ref('zh-CN'),
    isMobile: ref(false)
  })
}));

// Mock utils
vi.mock('@/utils/common', () => ({
  handleTree: vi.fn((data) => ({ tree: data, flatData: data }))
}));

vi.mock('@/locales', () => ({
  t: (key: string) => key,
  $t: (key: string) => key
}));

describe('useNaiveTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useNaiveTable hook', async () => {
      const { useNaiveTable } = await import('@/hooks/common/table');
      const result = useNaiveTable({
        api: vi.fn(),
        columns: () => []
      });

      expect(result).toBeDefined();
      expect(result.columns).toBeDefined();
      expect(result.loading).toBeDefined();
      expect(result.reloadColumns).toBeDefined();
      expect(result.scrollX).toBeDefined();
    });

    it('应该计算 scrollX', async () => {
      const { useNaiveTable } = await import('@/hooks/common/table');
      const result = useNaiveTable({
        api: vi.fn(),
        columns: () => [
          { key: 'col1', title: 'Column 1', width: 100 },
          { key: 'col2', title: 'Column 2', width: 150 }
        ]
      });

      const scrollX = result.scrollX.value;

      expect(scrollX).toBe(250);
    });

    it('应该支持 minWidth', async () => {
      const { useNaiveTable } = await import('@/hooks/common/table');
      const result = useNaiveTable({
        api: vi.fn(),
        columns: () => [
          { key: 'col1', title: 'Column 1', minWidth: 100 },
          { key: 'col2', title: 'Column 2', width: 150 }
        ]
      });

      const scrollX = result.scrollX.value;

      expect(scrollX).toBe(250);
    });
  });
});

describe('useNaivePaginatedTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useNaivePaginatedTable hook', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const result = useNaivePaginatedTable({
        api: vi.fn(),
        columns: () => []
      });

      expect(result).toBeDefined();
      expect(result.pagination).toBeDefined();
      expect(result.getDataByPage).toBeDefined();
    });

    it('应该有默认分页配置', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const result = useNaivePaginatedTable({
        api: vi.fn(),
        columns: () => []
      });

      expect(result.pagination.page).toBe(1);
      expect(result.pagination.pageSize).toBe(10);
      expect(result.pagination.itemCount).toBe(0);
    });

    it('应该支持自定义 paginationProps', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const result = useNaivePaginatedTable({
        api: vi.fn(),
        columns: () => [],
        paginationProps: {
          pageSize: 20
        }
      });

      expect(result.pagination.pageSize).toBe(20);
    });

    it('应该计算 scrollX', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const result = useNaivePaginatedTable({
        api: vi.fn(),
        columns: () => [
          { key: 'col1', title: 'Column 1', width: 100 }
        ]
      });

      expect(result.scrollX.value).toBe(100);
    });
  });

  describe('mobilePagination', () => {
    it('应该返回移动端分页配置', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const { useAppStore } = await import('@/store/modules/app');
      vi.mocked(useAppStore).mockReturnValue({
        locale: ref('zh-CN'),
        isMobile: ref(true)
      } as any);

      const result = useNaivePaginatedTable({
        api: vi.fn(),
        columns: () => []
      });

      expect(result.mobilePagination.value.pageSlot).toBe(3);
    });

    it('桌面端应该有正确的 pageSlot', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const { useAppStore } = await import('@/store/modules/app');
      vi.mocked(useAppStore).mockReturnValue({
        locale: ref('zh-CN'),
        isMobile: ref(false)
      } as any);

      const result = useNaivePaginatedTable({
        api: vi.fn(),
        columns: () => []
      });

      expect(result.mobilePagination.value.pageSlot).toBe(9);
    });
  });

  describe('getDataByPage', () => {
    it('应该获取数据', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const mockApi = vi.fn().mockResolvedValue({ data: [] });
      const result = useNaivePaginatedTable({
        api: mockApi,
        columns: () => []
      });

      await result.getDataByPage(1);

      expect(mockApi).toHaveBeenCalled();
    });

    it('应该更新页码', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const result = useNaivePaginatedTable({
        api: vi.fn(),
        columns: () => []
      });

      await result.getDataByPage(2);

      expect(result.pagination.page).toBe(2);
    });
  });

  describe('paginationParams', () => {
    it('应该返回分页参数', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const result = useNaivePaginatedTable({
        api: vi.fn(),
        columns: () => []
      });

      result.pagination.page = 2;
      result.pagination.pageSize = 20;

      const params = result.paginationParams.value;

      expect(params.page).toBe(2);
      expect(params.pageSize).toBe(20);
    });
  });
});

describe('useTableOperate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useTableOperate hook', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const result = useTableOperate(
        ref([{ id: 1, name: 'Test' }]),
        'id',
        vi.fn()
      );

      expect(result).toBeDefined();
      expect(result.drawerVisible).toBeDefined();
      expect(result.handleAdd).toBeDefined();
      expect(result.handleEdit).toBeDefined();
      expect(result.onDeleted).toBeDefined();
    });
  });

  describe('handleAdd', () => {
    it('应该设置 operateType 为 add', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const result = useTableOperate(
        ref([{ id: 1, name: 'Test' }]),
        'id',
        vi.fn()
      );

      result.handleAdd();

      expect(result.operateType.value).toBe('add');
    });
  });

  describe('handleEdit', () => {
    it('应该设置 operateType 为 edit', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const data = ref([{ id: 1, name: 'Test' }, { id: 2, name: 'Test2' }]);
      const result = useTableOperate(data, 'id', vi.fn());

      result.handleEdit(1);

      expect(result.operateType.value).toBe('edit');
    });

    it('应该设置 editingData', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const data = ref([{ id: 1, name: 'Test' }]);
      const result = useTableOperate(data, 'id', vi.fn());

      result.handleEdit(1);

      expect(result.editingData.value).toEqual({ id: 1, name: 'Test' });
    });

    it('找不到数据时应该设置为 null', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const data = ref([{ id: 1, name: 'Test' }]);
      const result = useTableOperate(data, 'id', vi.fn());

      result.handleEdit(999);

      expect(result.editingData.value).toBeNull();
    });
  });

  describe('onDeleted', () => {
    it('应该调用 getData', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const getData = vi.fn();
      const result = useTableOperate(
        ref([{ id: 1, name: 'Test' }]),
        'id',
        getData
      );

      await result.onDeleted();

      expect(getData).toHaveBeenCalled();
    });
  });

  describe('onBatchDeleted', () => {
    it('应该清空 checkedRowKeys', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const getData = vi.fn();
      const result = useTableOperate(
        ref([{ id: 1, name: 'Test' }]),
        'id',
        getData
      );

      result.checkedRowKeys.value = [1, 2, 3];
      await result.onBatchDeleted();

      expect(result.checkedRowKeys.value).toEqual([]);
    });
  });
});

describe('useNaiveTreeTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useNaiveTreeTable hook', async () => {
      const { useNaiveTreeTable } = await import('@/hooks/common/table');
      const result = useNaiveTreeTable({
        api: vi.fn(),
        columns: () => [],
        keyField: 'id',
        transform: (data: any) => ({ tree: data, flatData: data })
      });

      expect(result).toBeDefined();
      expect(result.expandAll).toBeDefined();
      expect(result.collapseAll).toBeDefined();
    });

    it('应该支持 defaultExpandAll', async () => {
      const { useNaiveTreeTable } = await import('@/hooks/common/table');
      const result = useNaiveTreeTable({
        api: vi.fn(),
        columns: () => [],
        keyField: 'id',
        defaultExpandAll: true,
        transform: (data: any) => ({ tree: data, flatData: data })
      });

      expect(result.isCollapse.value).toBe(true);
    });
  });

  describe('expandAll / collapseAll', () => {
    it('expandAll 应该展开所有行', async () => {
      const { useNaiveTreeTable } = await import('@/hooks/common/table');
      const result = useNaiveTreeTable({
        api: vi.fn(),
        columns: () => [],
        keyField: 'id',
        transform: (data: any) => ({
          tree: data,
          flatData: data,
          rows: ref([{ id: 1 }, { id: 2 }, { id: 3 }])
        })
      });

      result.expandAll();

      expect(result.expandedRowKeys.value).toHaveLength(3);
    });

    it('collapseAll 应该清空 expandedRowKeys', async () => {
      const { useNaiveTreeTable } = await import('@/hooks/common/table');
      const result = useNaiveTreeTable({
        api: vi.fn(),
        columns: () => [],
        keyField: 'id',
        transform: (data: any) => ({
          tree: data,
          flatData: data,
          rows: ref([{ id: 1 }, { id: 2 }])
        })
      });

      result.collapseAll();

      expect(result.expandedRowKeys.value).toEqual([]);
    });
  });
});

describe('treeTransform', () => {
  it('应该转换树形数据', async () => {
    const { treeTransform } = await import('@/hooks/common/table');
    const data = [
      { id: 1, parentId: 0, name: 'Root' },
      { id: 2, parentId: 1, name: 'Child' }
    ];

    const result = treeTransform({ data, error: null } as any);

    expect(result).toHaveProperty('tree');
    expect(result).toHaveProperty('flatData');
  });

  it('错误时应该返回空数据', async () => {
    const { treeTransform } = await import('@/hooks/common/table');

    const result = treeTransform({ data: null, error: 'error' } as any);

    expect(result.tree).toEqual([]);
    expect(result.flatData).toEqual([]);
  });
});

describe('isTableColumnHasKey', () => {
  it('应该正确判断列是否有 key', async () => {
    const { isTableColumnHasKey } = await import('@/hooks/common/table');

    expect(isTableColumnHasKey({ key: 'test' })).toBe(true);
    expect(isTableColumnHasKey({ type: 'selection' })).toBe(false);
  });
});
