/**
 * useTable Hook 测试
 * 测试表格操作和分页功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref, nextTick } from 'vue';

// Mock 依赖
vi.mock('@sa/hooks', () => ({
  useBoolean: vi.fn(() => ({
    bool: ref(false),
    setTrue: vi.fn(),
    setFalse: vi.fn(),
    toggle: vi.fn()
  })),
  useTable: vi.fn(() => ({
    columns: ref([]),
    data: ref([]),
    loading: ref(false),
    getData: vi.fn(),
    reloadColumns: vi.fn(),
    resetPage: vi.fn()
  }))
}));

vi.mock('@/store/modules/app', () => ({
  useAppStore: () => ({
    locale: 'zh-CN'
  })
}));

vi.mock('@/locales', () => ({
  $t: vi.fn((key: string) => key)
}));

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
      const tableData = ref<any[]>([]);

      const operate = useTableOperate(tableData, 'id', vi.fn());

      expect(operate).toBeDefined();
      expect(operate.drawerVisible).toBeDefined();
      expect(operate.openDrawer).toBeDefined();
      expect(operate.closeDrawer).toBeDefined();
      expect(operate.operateType).toBeDefined();
      expect(operate.handleAdd).toBeDefined();
      expect(operate.handleEdit).toBeDefined();
      expect(operate.checkedRowKeys).toBeDefined();
      expect(operate.onDeleted).toBeDefined();
      expect(operate.onBatchDeleted).toBeDefined();
    });

    it('初始 operateType 应该为 add', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const tableData = ref<any[]>([]);

      const operate = useTableOperate(tableData, 'id', vi.fn());

      expect(operate.operateType.value).toBe('add');
    });

    it('初始 drawerVisible 应该为 false', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const tableData = ref<any[]>([]);

      const operate = useTableOperate(tableData, 'id', vi.fn());

      expect(operate.drawerVisible.value).toBe(false);
    });
  });

  describe('handleAdd', () => {
    it('应该将 operateType 设置为 add', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const tableData = ref<any[]>([]);

      const operate = useTableOperate(tableData, 'id', vi.fn());
      operate.handleAdd();

      expect(operate.operateType.value).toBe('add');
    });

    it('应该打开抽屉', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const { useBoolean } = await import('@sa/hooks');

      const tableData = ref<any[]>([]);
      const { setTrue } = useBoolean();

      const operate = useTableOperate(tableData, 'id', vi.fn());
      operate.handleAdd();

      expect(setTrue).toHaveBeenCalled();
    });
  });

  describe('handleEdit', () => {
    it('应该将 operateType 设置为 edit', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const tableData = ref<any[]>([{ id: 1, name: 'Test' }]);

      const operate = useTableOperate(tableData, 'id', vi.fn());
      operate.handleEdit(1);

      expect(operate.operateType.value).toBe('edit');
    });

    it('应该设置 editingData 为对应的行数据', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const tableData = ref<any[]>([{ id: 1, name: 'Test' }]);

      const operate = useTableOperate(tableData, 'id', vi.fn());
      operate.handleEdit(1);

      expect(operate.editingData.value).toEqual({ id: 1, name: 'Test' });
    });

    it('找不到对应 id 时应该设置 editingData 为 null', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const tableData = ref<any[]>([{ id: 1, name: 'Test' }]);

      const operate = useTableOperate(tableData, 'id', vi.fn());
      operate.handleEdit(999);

      expect(operate.editingData.value).toBeNull();
    });

    it('应该打开抽屉', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const { useBoolean } = await import('@sa/hooks');

      const tableData = ref<any[]>([{ id: 1, name: 'Test' }]);
      const { setTrue } = useBoolean();

      const operate = useTableOperate(tableData, 'id', vi.fn());
      operate.handleEdit(1);

      expect(setTrue).toHaveBeenCalled();
    });

    it('应该深拷贝数据', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const tableData = ref<any[]>([{ id: 1, name: 'Test', nested: { value: 1 } }]);

      const operate = useTableOperate(tableData, 'id', vi.fn());
      operate.handleEdit(1);

      // 修改 operate.editingData 不应该影响原始数据
      (operate.editingData.value as any).name = 'Modified';
      expect(tableData.value[0].name).toBe('Test');
    });
  });

  describe('onDeleted', () => {
    it('应该调用 getData 刷新数据', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const getData = vi.fn();
      const tableData = ref<any[]>([]);

      const operate = useTableOperate(tableData, 'id', getData);

      Object.defineProperty(window, '$message', {
        value: { success: vi.fn() },
        writable: true
      });

      await operate.onDeleted();

      expect(getData).toHaveBeenCalled();
    });

    it('应该显示成功消息', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const getData = vi.fn();
      const tableData = ref<any[]>([]);

      const operate = useTableOperate(tableData, 'id', getData);

      Object.defineProperty(window, '$message', {
        value: { success: vi.fn() },
        writable: true
      });

      await operate.onDeleted();

      expect(window.$message.success).toHaveBeenCalled();
    });
  });

  describe('onBatchDeleted', () => {
    it('应该清空 checkedRowKeys', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const getData = vi.fn();
      const tableData = ref<any[]>([]);

      const operate = useTableOperate(tableData, 'id', getData);
      operate.checkedRowKeys.value = [1, 2, 3];

      Object.defineProperty(window, '$message', {
        value: { success: vi.fn() },
        writable: true
      });

      await operate.onBatchDeleted();

      expect(operate.checkedRowKeys.value).toEqual([]);
    });

    it('应该调用 getData 刷新数据', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const getData = vi.fn();
      const tableData = ref<any[]>([]);

      const operate = useTableOperate(tableData, 'id', getData);

      Object.defineProperty(window, '$message', {
        value: { success: vi.fn() },
        writable: true
      });

      await operate.onBatchDeleted();

      expect(getData).toHaveBeenCalled();
    });
  });

  describe('closeDrawer', () => {
    it('应该关闭抽屉', async () => {
      const { useTableOperate } = await import('@/hooks/common/table');
      const { useBoolean } = await import('@sa/hooks');

      const tableData = ref<any[]>([]);
      const { setFalse } = useBoolean();

      const operate = useTableOperate(tableData, 'id', vi.fn());
      operate.closeDrawer();

      expect(setFalse).toHaveBeenCalled();
    });
  });
});

describe('useNaiveTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useNaiveTable hook', async () => {
      const { useNaiveTable } = await import('@/hooks/common/table');
      const table = useNaiveTable({
        api: vi.fn()
      });

      expect(table).toBeDefined();
      expect(table.columns).toBeDefined();
      expect(table.data).toBeDefined();
      expect(table.loading).toBeDefined();
      expect(table.getData).toBeDefined();
      expect(table.reloadColumns).toBeDefined();
      expect(table.scrollX).toBeDefined();
    });
  });

  describe('scrollX 计算', () => {
    it('应该计算列的总宽度', async () => {
      const { useNaiveTable } = await import('@/hooks/common/table');
      const table = useNaiveTable({
        api: vi.fn(),
        columns: () => [
          { key: 'col1', width: 100 },
          { key: 'col2', width: 200 }
        ]
      });

      table.columns.value = [
        { key: 'col1', width: 100 },
        { key: 'col2', width: 200 }
      ] as any;

      expect(table.scrollX.value).toBe(300);
    });

    it('应该处理 minWidth', async () => {
      const { useNaiveTable } = await import('@/hooks/common/table');
      const table = useNaiveTable({
        api: vi.fn(),
        columns: () => [
          { key: 'col1', minWidth: 150 },
          { key: 'col2', width: 200 }
        ]
      });

      table.columns.value = [
        { key: 'col1', minWidth: 150 },
        { key: 'col2', width: 200 }
      ] as any;

      expect(table.scrollX.value).toBe(350);
    });
  });
});

describe('useNaivePaginatedTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useNaivePaginatedTable hook', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const table = useNaivePaginatedTable({
        api: vi.fn()
      });

      expect(table).toBeDefined();
      expect(table.pagination).toBeDefined();
      expect(table.mobilePagination).toBeDefined();
      expect(table.getDataByPage).toBeDefined();
    });
  });

  describe('pagination', () => {
    it('应该有默认分页参数', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const table = useNaivePaginatedTable({
        api: vi.fn()
      });

      expect(table.pagination.page).toBe(1);
      expect(table.pagination.pageSize).toBe(10);
      expect(table.pagination.itemCount).toBe(0);
    });

    it('应该有页面大小选项', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const table = useNaivePaginatedTable({
        api: vi.fn()
      });

      expect(table.pagination.pageSizes).toContain(10);
      expect(table.pagination.pageSizes).toContain(20);
    });

    it('应该支持自定义 paginationProps', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const table = useNaivePaginatedTable({
        api: vi.fn(),
        paginationProps: {
          pageSize: 20
        }
      });

      expect(table.pagination.pageSize).toBe(20);
    });
  });

  describe('paginationParams', () => {
    it('应该返回当前分页参数', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const table = useNaivePaginatedTable({
        api: vi.fn()
      });

      table.pagination.page = 2;
      table.pagination.pageSize = 20;

      expect(table.paginationParams.value).toEqual({
        page: 2,
        pageSize: 20
      });
    });
  });

  describe('mobilePagination', () => {
    it('移动端应该限制显示的页码数量', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const { useAppStore } = await import('@/store/modules/app');

      vi.mocked(useAppStore).mockReturnValue({
        locale: 'zh-CN',
        isMobile: true
      } as any);

      const table = useNaivePaginatedTable({
        api: vi.fn()
      });

      expect(table.mobilePagination.value.pageSlot).toBe(3);
    });

    it('非移动端应该显示更多页码', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const { useAppStore } = await import('@/store/modules/app');

      vi.mocked(useAppStore).mockReturnValue({
        locale: 'zh-CN',
        isMobile: false
      } as any);

      const table = useNaivePaginatedTable({
        api: vi.fn()
      });

      expect(table.mobilePagination.value.pageSlot).toBe(9);
    });
  });

  describe('getDataByPage', () => {
    it('应该更新页码并获取数据', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const { useTable } = await import('@sa/hooks');

      const mockGetData = vi.fn();
      vi.mocked(useTable).mockReturnValue({
        columns: ref([]),
        data: ref([]),
        loading: ref(false),
        getData: mockGetData,
        reloadColumns: vi.fn(),
        resetPage: vi.fn()
      });

      const table = useNaivePaginatedTable({
        api: vi.fn()
      });

      table.pagination.page = 1;

      await table.getDataByPage(2);

      expect(table.pagination.page).toBe(2);
    });

    it('如果页码相同应该直接获取数据', async () => {
      const { useNaivePaginatedTable } = await import('@/hooks/common/table');
      const { useTable } = await import('@sa/hooks');

      const mockGetData = vi.fn();
      vi.mocked(useTable).mockReturnValue({
        columns: ref([]),
        data: ref([]),
        loading: ref(false),
        getData: mockGetData,
        reloadColumns: vi.fn(),
        resetPage: vi.fn()
      });

      const table = useNaivePaginatedTable({
        api: vi.fn()
      });

      table.pagination.page = 2;

      await table.getDataByPage(2);

      expect(mockGetData).toHaveBeenCalled();
    });
  });
});
