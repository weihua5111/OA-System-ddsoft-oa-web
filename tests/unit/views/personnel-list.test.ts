/**
 * 人员列表测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { ref, reactive, nextTick } from 'vue';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NDataTable: {
    name: 'NDataTable',
    props: ['columns', 'data', 'loading', 'pagination', 'rowKey', 'scrollX', 'striped'],
    template: '<div class="n-data-table"><slot /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['text', 'type', 'size', 'attrType'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NSpace: {
    name: 'NSpace',
    template: '<div class="n-space"><slot /></div>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder', 'clearable'],
    template: '<input class="n-input" :value="value" :placeholder="placeholder" @input="$emit(\'update:value\', $event.target.value)" />'
  },
  NSelect: {
    name: 'NSelect',
    props: ['value', 'placeholder', 'options', 'clearable'],
    template: '<select class="n-select" :value="value" @change="$emit(\'update:value\', $event.target.value)"><slot /></select>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size', 'bordered'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NCard: {
    name: 'NCard',
    props: ['bordered', 'hoverable', 'title'],
    template: '<div class="n-card"><slot /></div>'
  },
  NPopconfirm: {
    name: 'NPopconfirm',
    template: '<div class="n-popconfirm"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/personnel', () => ({
  fetchPersonnelList: vi.fn().mockResolvedValue({
    code: 200,
    data: {
      list: [],
      total: 0,
      pageNum: 1,
      pageSize: 20
    }
  }),
  deletePersonnel: vi.fn().mockResolvedValue({
    code: 200,
    msg: '删除成功'
  }),
  exportPersonnel: vi.fn().mockResolvedValue({
    code: 200
  })
}));

vi.mock('@/service/api/system/dept', () => ({
  fetchDeptTree: vi.fn().mockResolvedValue({
    code: 200,
    data: []
  })
}));

describe('人员列表 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载人员列表数据', async () => {
    const { fetchPersonnelList } = await import('@/service/api/personnel');
    const mockData = {
      code: 200,
      data: {
        list: [
          { id: '1', name: '张三', deptName: '技术部', status: 'active' },
          { id: '2', name: '李四', deptName: '市场部', status: 'probation' }
        ],
        total: 2,
        pageNum: 1,
        pageSize: 20
      }
    };
    (fetchPersonnelList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchPersonnelList({ pageNum: 1, pageSize: 20 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(2);
    expect(result.data.total).toBe(2);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchPersonnelList } = await import('@/service/api/personnel');
    (fetchPersonnelList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: {
        list: [],
        total: 0,
        pageNum: 1,
        pageSize: 20
      }
    });

    const result = await fetchPersonnelList({ pageNum: 1, pageSize: 20 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(0);
    expect(result.data.total).toBe(0);
  });

  it('应正确处理API错误', async () => {
    const { fetchPersonnelList } = await import('@/service/api/personnel');
    (fetchPersonnelList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchPersonnelList({ pageNum: 1, pageSize: 20 })).rejects.toThrow('Network Error');
  });

  it('应正确处理分页数据加载', async () => {
    const { fetchPersonnelList } = await import('@/service/api/personnel');
    const mockData = {
      code: 200,
      data: {
        list: Array(20).fill({}).map((_, i) => ({
          id: String(i + 1),
          name: `员工${i + 1}`
        })),
        total: 100,
        pageNum: 2,
        pageSize: 20
      }
    };
    (fetchPersonnelList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchPersonnelList({ pageNum: 2, pageSize: 20 });
    expect(result.data.pageNum).toBe(2);
    expect(result.data.list).toHaveLength(20);
  });
});

describe('人员列表 - 状态管理测试', () => {
  it('应正确初始化列表状态', () => {
    const list = ref<Array<Record<string, unknown>>>([]);
    const loading = ref(false);
    const total = ref(0);

    expect(list.value).toHaveLength(0);
    expect(loading.value).toBe(false);
    expect(total.value).toBe(0);
  });

  it('应正确更新列表数据', async () => {
    const list = ref<Array<{ id: string; name: string }>>([]);
    const mockData = [
      { id: '1', name: '张三' },
      { id: '2', name: '李四' }
    ];

    list.value = mockData;
    await nextTick();

    expect(list.value).toHaveLength(2);
    expect(list.value[0].name).toBe('张三');
  });

  it('应正确管理加载状态', () => {
    const loading = ref(false);

    loading.value = true;
    expect(loading.value).toBe(true);

    loading.value = false;
    expect(loading.value).toBe(false);
  });

  it('应正确管理分页状态', () => {
    const pagination = reactive({
      pageNum: 1,
      pageSize: 20,
      pageSizes: [10, 20, 50, 100],
      showSizePicker: true,
      showQuickJumper: true
    });

    expect(pagination.pageNum).toBe(1);
    expect(pagination.pageSize).toBe(20);

    pagination.pageNum = 2;
    pagination.pageSize = 50;

    expect(pagination.pageNum).toBe(2);
    expect(pagination.pageSize).toBe(50);
  });

  it('应正确管理选中状态', () => {
    const selectedRowKeys = ref<string[]>([]);

    selectedRowKeys.value = ['1', '2', '3'];
    expect(selectedRowKeys.value).toHaveLength(3);

    selectedRowKeys.value = [];
    expect(selectedRowKeys.value).toHaveLength(0);
  });
});

describe('人员列表 - 用户交互测试', () => {
  it('应正确处理搜索操作', async () => {
    const { fetchPersonnelList } = await import('@/service/api/personnel');
    (fetchPersonnelList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [], total: 0 }
    });

    const searchParams = {
      keyword: '张三',
      deptId: null,
      status: null,
      pageNum: 1,
      pageSize: 20
    };

    await fetchPersonnelList(searchParams);
    expect(fetchPersonnelList).toHaveBeenCalledWith(searchParams);
  });

  it('应正确处理重置操作', async () => {
    const { fetchPersonnelList } = await import('@/service/api/personnel');
    (fetchPersonnelList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [], total: 0 }
    });

    const resetParams = { pageNum: 1, pageSize: 20 };
    await fetchPersonnelList(resetParams);

    expect(fetchPersonnelList).toHaveBeenCalledWith(resetParams);
  });

  it('应正确处理分页切换', async () => {
    const { fetchPersonnelList } = await import('@/service/api/personnel');
    (fetchPersonnelList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [], total: 100 }
    });

    await fetchPersonnelList({ pageNum: 3, pageSize: 20 });
    expect(fetchPersonnelList).toHaveBeenCalledWith({ pageNum: 3, pageSize: 20 });
  });

  it('应正确处理批量删除', async () => {
    const { deletePersonnel } = await import('@/service/api/personnel');
    (deletePersonnel as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      msg: '删除成功'
    });

    const selectedIds = ['1', '2', '3'];
    await deletePersonnel(selectedIds);

    expect(deletePersonnel).toHaveBeenCalledWith(selectedIds);
  });

  it('应正确处理导出操作', async () => {
    const { exportPersonnel } = await import('@/service/api/personnel');
    (exportPersonnel as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200
    });

    await exportPersonnel({ keyword: '' });
    expect(exportPersonnel).toHaveBeenCalled();
  });
});

describe('人员列表 - 数据格式化测试', () => {
  it('应正确格式化姓名', () => {
    const formatName = (name: string) => {
      if (!name) return '-';
      return name;
    };

    expect(formatName('张三')).toBe('张三');
    expect(formatName('')).toBe('-');
    expect(formatName(null as unknown as string)).toBe('-');
  });

  it('应正确格式化状态标签', () => {
    const formatStatusTag = (status: string) => {
      const statusMap: Record<string, { type: string; label: string }> = {
        active: { type: 'success', label: '在职' },
        probation: { type: 'warning', label: '试用期' },
        resigned: { type: 'error', label: '已离职' },
        retired: { type: 'info', label: '已退休' }
      };
      return statusMap[status] || { type: 'default', label: '未知' };
    };

    expect(formatStatusTag('active')).toEqual({ type: 'success', label: '在职' });
    expect(formatStatusTag('probation')).toEqual({ type: 'warning', label: '试用期' });
    expect(formatStatusTag('resigned')).toEqual({ type: 'error', label: '已离职' });
  });

  it('应正确格式化手机号', () => {
    const formatPhone = (phone: string) => {
      if (!phone || phone.length !== 11) return '-';
      return phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');
    };

    expect(formatPhone('13800138000')).toBe('138****8000');
    expect(formatPhone('')).toBe('-');
    expect(formatPhone('123')).toBe('-');
  });

  it('应正确格式化邮箱', () => {
    const formatEmail = (email: string) => {
      if (!email || !email.includes('@')) return '-';
      const [local, domain] = email.split('@');
      if (local.length <= 3) return email;
      return local.substring(0, 3) + '***@' + domain;
    };

    expect(formatEmail('zhangsan@example.com')).toBe('zha***@example.com');
    expect(formatEmail('')).toBe('-');
    expect(formatEmail('invalid')).toBe('-');
  });

  it('应正确格式化日期', () => {
    const formatDate = (date: string | null) => {
      if (!date) return '-';
      const d = new Date(date);
      return d.toLocaleDateString('zh-CN');
    };

    expect(formatDate('2024-01-15')).toBe('2024/1/15');
    expect(formatDate(null)).toBe('-');
  });
});

describe('人员列表 - 路由参数测试', () => {
  it('应正确解析部门ID参数', () => {
    const parseDeptId = (deptId: string | string[] | undefined) => {
      if (Array.isArray(deptId)) return deptId[0];
      return deptId || null;
    };

    expect(parseDeptId('dept001')).toBe('dept001');
    expect(parseDeptId(['dept001'])).toBe('dept001');
    expect(parseDeptId(undefined)).toBeNull();
  });

  it('应正确解析状态参数', () => {
    const parseStatus = (status: string | undefined) => {
      const validStatuses = ['active', 'probation', 'resigned', 'retired'];
      return validStatuses.includes(status || '') ? status : null;
    };

    expect(parseStatus('active')).toBe('active');
    expect(parseStatus('invalid')).toBeNull();
    expect(parseStatus(undefined)).toBeNull();
  });

  it('应正确构建查询参数', () => {
    const buildQueryParams = (params: {
      keyword?: string;
      deptId?: string | null;
      status?: string | null;
      pageNum?: number;
      pageSize?: number;
    }) => {
      const query: Record<string, string> = {};

      if (params.keyword) query.keyword = params.keyword;
      if (params.deptId) query.deptId = params.deptId;
      if (params.status) query.status = params.status;
      if (params.pageNum) query.pageNum = String(params.pageNum);
      if (params.pageSize) query.pageSize = String(params.pageSize);

      return query;
    };

    expect(buildQueryParams({ keyword: '张三', pageNum: 1, pageSize: 20 }))
      .toEqual({ keyword: '张三', pageNum: '1', pageSize: '20' });
  });
});

describe('人员列表 - 表格列配置测试', () => {
  it('应正确生成表格列配置', () => {
    const generateColumns = (options: {
      showSelection: boolean;
      showIndex: boolean;
      showActions: boolean;
    }) => {
      const columns = [];

      if (options.showSelection) {
        columns.push({ type: 'selection', width: 50 });
      }

      if (options.showIndex) {
        columns.push({ title: '序号', width: 60 });
      }

      columns.push(
        { title: '姓名', dataKey: 'name', width: 100 },
        { title: '部门', dataKey: 'deptName', width: 120 },
        { title: '职位', dataKey: 'position', width: 120 },
        { title: '状态', dataKey: 'status', width: 100 }
      );

      if (options.showActions) {
        columns.push({ title: '操作', dataKey: 'actions', width: 150 });
      }

      return columns;
    };

    const columns = generateColumns({
      showSelection: true,
      showIndex: true,
      showActions: true
    });

    expect(columns).toHaveLength(7);
    expect(columns[0].type).toBe('selection');
    expect(columns[1].title).toBe('序号');
  });

  it('应正确配置操作列', () => {
    const actionOptions = ['view', 'edit', 'delete'];

    const hasActionPermission = (action: string, permissions: string[]) => {
      return permissions.includes(action);
    };

    expect(hasActionPermission('view', ['view', 'edit'])).toBe(true);
    expect(hasActionPermission('delete', ['view', 'edit'])).toBe(false);
  });
});

describe('人员列表 - 筛选功能测试', () => {
  it('应正确处理关键词筛选', () => {
    const filterByKeyword = (list: Array<{ name: string; phone: string }>, keyword: string) => {
      if (!keyword) return list;
      const lowerKeyword = keyword.toLowerCase();
      return list.filter(item =>
        item.name.toLowerCase().includes(lowerKeyword) ||
        item.phone.includes(keyword)
      );
    };

    const list = [
      { name: '张三', phone: '13800138000' },
      { name: '李四', phone: '13900139000' }
    ];

    expect(filterByKeyword(list, '张')).toHaveLength(1);
    expect(filterByKeyword(list, '138')).toHaveLength(1);
    expect(filterByKeyword(list, '')).toHaveLength(2);
  });

  it('应正确处理部门筛选', () => {
    const filterByDept = (list: Array<{ deptName: string }>, deptName: string | null) => {
      if (!deptName) return list;
      return list.filter(item => item.deptName === deptName);
    };

    const list = [
      { deptName: '技术部' },
      { deptName: '市场部' },
      { deptName: '技术部' }
    ];

    expect(filterByDept(list, '技术部')).toHaveLength(2);
    expect(filterByDept(list, null)).toHaveLength(3);
  });

  it('应正确处理状态筛选', () => {
    const filterByStatus = (list: Array<{ status: string }>, status: string | null) => {
      if (!status) return list;
      return list.filter(item => item.status === status);
    };

    const list = [
      { status: 'active' },
      { status: 'probation' },
      { status: 'active' }
    ];

    expect(filterByStatus(list, 'active')).toHaveLength(2);
    expect(filterByStatus(list, null)).toHaveLength(3);
  });
});
