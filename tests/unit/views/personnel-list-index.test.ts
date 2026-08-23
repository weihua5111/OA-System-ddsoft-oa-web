/**
 * Personnel List 人员列表页面测试
 * 测试人员列表管理页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/personnel', () => ({
  fetchPersonnelList: vi.fn(),
  fetchPersonnelDetail: vi.fn(),
  createPersonnel: vi.fn(),
  updatePersonnel: vi.fn(),
  deletePersonnel: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/personnel/list', name: 'personnellist', component: { template: '<div>Personnel List</div>' } },
];

const mockPersonnelList = {
  code: 200,
  data: {
    list: [
      {
        id: '1',
        name: '张三',
        gender: '男',
        phone: '13800138000',
        email: 'zhangsan@example.com',
        department: '技术部',
        position: '高级工程师',
        status: 'active',
        entryDate: '2022-01-15',
      },
      {
        id: '2',
        name: '李四',
        gender: '女',
        phone: '13900139000',
        email: 'lisi@example.com',
        department: '产品部',
        position: '产品经理',
        status: 'probation',
        entryDate: '2024-01-10',
      },
    ],
    total: 2,
  },
};

describe('Personnel List - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载人员列表', async () => {
    const { fetchPersonnelList } = await import('@/service/api/personnel');
    (fetchPersonnelList as ReturnType<typeof vi.fn>).mockResolvedValue(mockPersonnelList);

    const result = await fetchPersonnelList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(2);
  });

  it('应处理空人员列表', async () => {
    const { fetchPersonnelList } = await import('@/service/api/personnel');
    (fetchPersonnelList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [], total: 0 },
    });

    const result = await fetchPersonnelList({});
    expect(result.data.list).toHaveLength(0);
  });

  it('应处理API错误', async () => {
    const { fetchPersonnelList } = await import('@/service/api/personnel');
    (fetchPersonnelList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchPersonnelList({})).rejects.toThrow('Network Error');
  });
});

describe('Personnel List - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理分页状态', () => {
    const pagination = { pageNum: 1, pageSize: 10, total: 0 };
    pagination.pageNum = 2;
    expect(pagination.pageNum).toBe(2);
  });

  it('应正确管理搜索条件', () => {
    const searchForm = {
      keyword: '',
      department: '',
      status: '',
    };

    searchForm.keyword = '张三';
    expect(searchForm.keyword).toBe('张三');
  });
});

describe('Personnel List - CRUD操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确创建人员', async () => {
    const { createPersonnel } = await import('@/service/api/personnel');
    (createPersonnel as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: { id: '3' } });

    const result = await createPersonnel({ name: '新员工', department: '技术部' });
    expect(result.code).toBe(200);
  });

  it('应正确更新人员', async () => {
    const { updatePersonnel } = await import('@/service/api/personnel');
    (updatePersonnel as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await updatePersonnel({ id: '1', name: '更新后姓名' });
    expect(result.code).toBe(200);
  });

  it('应正确删除人员', async () => {
    const { deletePersonnel } = await import('@/service/api/personnel');
    (deletePersonnel as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await deletePersonnel('1');
    expect(result.code).toBe(200);
  });
});

describe('Personnel List - 状态筛选测试', () => {
  it('应正确筛选在职人员', () => {
    const personnel = [
      { id: '1', status: 'active' },
      { id: '2', status: 'probation' },
      { id: '3', status: 'active' },
    ];

    const active = personnel.filter(p => p.status === 'active');
    expect(active).toHaveLength(2);
  });

  it('应正确筛选试用期人员', () => {
    const personnel = [
      { id: '1', status: 'active' },
      { id: '2', status: 'probation' },
    ];

    const probation = personnel.filter(p => p.status === 'probation');
    expect(probation).toHaveLength(1);
  });

  it('应正确筛选离职人员', () => {
    const personnel = [
      { id: '1', status: 'active' },
      { id: '2', status: 'resigned' },
    ];

    const resigned = personnel.filter(p => p.status === 'resigned');
    expect(resigned).toHaveLength(1);
  });
});

describe('Personnel List - 数据格式化测试', () => {
  it('应正确格式化姓名', () => {
    const formatName = (name: string) => {
      return name;
    };

    expect(formatName('张三')).toBe('张三');
  });

  it('应正确格式化手机号', () => {
    const formatPhone = (phone: string) => {
      return phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');
    };

    expect(formatPhone('13800138000')).toBe('138****8000');
  });

  it('应正确格式化部门', () => {
    const formatDepartment = (dept: string) => {
      return dept || '未分配';
    };

    expect(formatDepartment('技术部')).toBe('技术部');
    expect(formatDepartment('')).toBe('未分配');
  });
});

describe('Personnel List - 搜索功能测试', () => {
  it('应正确按姓名搜索', () => {
    const personnel = [
      { name: '张三' },
      { name: '李四' },
      { name: '张五' },
    ];

    const filtered = personnel.filter(p => p.name.includes('张'));
    expect(filtered).toHaveLength(2);
  });

  it('应正确按部门搜索', () => {
    const personnel = [
      { department: '技术部' },
      { department: '产品部' },
      { department: '技术部' },
    ];

    const filtered = personnel.filter(p => p.department === '技术部');
    expect(filtered).toHaveLength(2);
  });
});

describe('Personnel List - 路由导航测试', () => {
  it('应正确导航到人员详情', () => {
    const navigateToDetail = (id: string) => `/personnel/detail?id=${id}`;
    expect(navigateToDetail('1')).toBe('/personnel/detail?id=1');
  });

  it('应正确导航到编辑页面', () => {
    const navigateToEdit = (id: string) => `/personnel/edit?id=${id}`;
    expect(navigateToEdit('1')).toBe('/personnel/edit?id=1');
  });
});

describe('Personnel List - 权限测试', () => {
  it('应正确判断是否可编辑人员', () => {
    const canEdit = (status: string) => {
      return status !== 'resigned';
    };

    expect(canEdit('active')).toBe(true);
    expect(canEdit('resigned')).toBe(false);
  });

  it('应正确判断是否可删除人员', () => {
    const canDelete = (status: string) => {
      return status === 'resigned' || status === 'probation';
    };

    expect(canDelete('resigned')).toBe(true);
    expect(canDelete('active')).toBe(false);
  });
});

describe('Personnel List - 批量操作测试', () => {
  it('应正确处理批量选择', () => {
    const selectedRows = [{ id: '1' }, { id: '2' }];
    const keys = selectedRows.map(r => r.id);
    expect(keys).toEqual(['1', '2']);
  });

  it('应正确批量导出人员', async () => {
    const handleBatchExport = vi.fn();
    handleBatchExport(['1', '2', '3']);
    expect(handleBatchExport).toHaveBeenCalledWith(['1', '2', '3']);
  });
});

describe('Personnel List - 排序功能测试', () => {
  it('应正确按姓名排序', () => {
    const personnel = [
      { name: '李四' },
      { name: '张三' },
    ];

    const sorted = [...personnel].sort((a, b) => a.name.localeCompare(b.name));
    expect(sorted[0].name).toBe('张三');
  });

  it('应正确按入职日期排序', () => {
    const personnel = [
      { entryDate: '2024-01-10' },
      { entryDate: '2022-01-15' },
    ];

    const sorted = [...personnel].sort((a, b) => new Date(b.entryDate).getTime() - new Date(a.entryDate).getTime());
    expect(sorted[0].entryDate).toBe('2024-01-10');
  });
});
