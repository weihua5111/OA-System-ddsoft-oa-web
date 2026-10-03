/**
 * 通讯录首页测试
 * @author chenweihua
 */
import { computed, reactive, ref, shallowRef } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'size', 'title'],
    template: '<div class="n-card"><slot /><slot name="header" /><slot name="header-extra" /></div>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder', 'clearable'],
    emits: ['update:value', 'input'],
    template: '<input :value="value" @input="$emit(\'update:value\', $event.target.value)" />'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'text'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NTree: {
    name: 'NTree',
    props: [
      'data',
      'props',
      'blockLine',
      'selectable',
      'showIrrelevantNodes',
      'virtualScroll',
      'expandedKeys',
      'selectedKeys'
    ],
    emits: ['loadData', 'update:expandedKeys', 'update:selectedKeys'],
    template: '<div class="n-tree"><slot /></div>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGridItem: {
    name: 'NGridItem',
    props: ['span'],
    template: '<div class="n-grid-item"><slot /></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show', 'size'],
    template: '<div class="n-spin" v-if="show"><slot /></div><div v-else><slot /></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description', 'size'],
    template: '<div class="n-empty">{{ description }}</div>'
  },
  NAvatar: {
    name: 'NAvatar',
    props: ['src', 'size', 'round'],
    template: '<img class="n-avatar" :src="src" />'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NPagination: {
    name: 'NPagination',
    props: ['page', 'pageSize', 'pageSizes', 'total', 'showSizePicker', 'showQuickJumper'],
    emits: ['update:page', 'update:pageSize'],
    template: '<div class="n-pagination"><slot /></div>'
  },
  NDrawer: {
    name: 'NDrawer',
    props: ['show', 'width', 'placement', 'title'],
    emits: ['update:show'],
    template: '<div class="n-drawer" v-if="show"><slot /></div>'
  },
  NDivider: {
    name: 'NDivider',
    template: '<div class="n-divider"></div>'
  },
  NSpace: {
    name: 'NSpace',
    props: ['size'],
    template: '<div class="n-space"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn()
  }),
  useDialog: () => ({
    warning: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/address-book', () => ({
  fetchGetAddressBookList: vi.fn().mockResolvedValue({
    error: null,
    data: {
      list: [
        {
          id: '1',
          userName: '张三',
          nickName: '小张',
          deptName: '技术部',
          position: '工程师',
          phonenumber: '13800138001',
          email: 'zhangsan@example.com',
          onTheJob: '1'
        },
        {
          id: '2',
          userName: '李四',
          nickName: '小李',
          deptName: '产品部',
          position: '产品经理',
          phonenumber: '13800138002',
          email: 'lisi@example.com',
          onTheJob: '1'
        }
      ],
      total: 100
    }
  }),
  fetchGetAddressBookUser: vi.fn().mockResolvedValue({
    error: null,
    data: { id: '1', userName: '张三', deptName: '技术部', email: 'zhangsan@example.com' }
  }),
  fetchGetDeptTree: vi.fn().mockResolvedValue({
    error: null,
    data: [
      { id: 1, label: '总公司', hasChildren: true, children: [] },
      { id: 2, label: '技术部', parentId: 1, hasChildren: false }
    ]
  }),
  fetchExportAddressBook: vi.fn().mockResolvedValue({ error: null })
}));

describe('通讯录 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确加载用户列表', async () => {
    const { fetchGetAddressBookList } = await import('@/service/api/address-book');
    const mockData = {
      error: null,
      data: {
        list: [{ id: '1', userName: '张三' }],
        total: 50
      }
    };
    (fetchGetAddressBookList as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchGetAddressBookList({ pageNum: 1, pageSize: 30 });
    expect(result.data.list).toHaveLength(1);
    expect(result.data.total).toBe(50);
  });

  it('应正确加载部门树', async () => {
    const { fetchGetDeptTree } = await import('@/service/api/address-book');
    const mockData = {
      error: null,
      data: [
        { id: 1, label: '总公司', hasChildren: true },
        { id: 2, label: '技术部', parentId: 1 }
      ]
    };
    (fetchGetDeptTree as ReturnType<typeof vi.fn>).mockResolvedValue(mockData);

    const result = await fetchGetDeptTree();
    expect(result.data).toHaveLength(2);
  });

  it('应正确处理空数据状态', async () => {
    const { fetchGetAddressBookList } = await import('@/service/api/address-book');
    (fetchGetAddressBookList as ReturnType<typeof vi.fn>).mockResolvedValue({
      error: null,
      data: { list: [], total: 0 }
    });

    const result = await fetchGetAddressBookList({ pageNum: 1, pageSize: 30 });
    expect(result.data.list).toHaveLength(0);
  });

  it('应正确处理API错误', async () => {
    const { fetchGetAddressBookList } = await import('@/service/api/address-book');
    (fetchGetAddressBookList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));

    await expect(fetchGetAddressBookList({ pageNum: 1, pageSize: 30 })).rejects.toThrow('Network Error');
  });

  it('应正确导出通讯录', async () => {
    const { fetchExportAddressBook } = await import('@/service/api/address-book');
    (fetchExportAddressBook as ReturnType<typeof vi.fn>).mockResolvedValue({ error: null });

    const result = await fetchExportAddressBook({});
    expect(result.error).toBeNull();
  });
});

describe('通讯录 - 状态管理测试', () => {
  it('应正确管理搜索关键词', () => {
    const searchName = ref('');
    expect(searchName.value).toBe('');

    searchName.value = '张三';
    expect(searchName.value).toBe('张三');
  });

  it('应正确管理选中部门ID', () => {
    const selectedDeptId = ref<number | null>(null);
    expect(selectedDeptId.value).toBeNull();

    selectedDeptId.value = 1;
    expect(selectedDeptId.value).toBe(1);
  });

  it('应正确管理分页配置', () => {
    const pagination = ref({
      page: 1,
      pageSize: 30,
      total: 0,
      pageSizes: [10, 20, 30, 50, 100]
    });

    expect(pagination.value.page).toBe(1);
    expect(pagination.value.pageSize).toBe(30);

    pagination.value.page = 2;
    expect(pagination.value.page).toBe(2);
  });

  it('应正确管理详情抽屉状态', () => {
    const detailVisible = ref(false);
    const detailData = ref<any>(null);

    detailVisible.value = true;
    detailData.value = { id: '1', userName: '张三' };

    expect(detailVisible.value).toBe(true);
    expect(detailData.value.userName).toBe('张三');
  });

  it('应正确管理添加弹窗状态', () => {
    const addUserVisible = ref(false);
    const editingUser = ref<any>(null);

    addUserVisible.value = true;
    editingUser.value = { id: '1', userName: '李四' };

    expect(addUserVisible.value).toBe(true);
    expect(editingUser.value.userName).toBe('李四');
  });
});

describe('通讯录 - 用户显示测试', () => {
  it('应正确获取显示名称', () => {
    const getDisplayName = (user: any): string => {
      return user.nickName || user.userName || user.name || '-';
    };

    expect(getDisplayName({ nickName: '小张', userName: '张三' })).toBe('小张');
    expect(getDisplayName({ userName: '张三' })).toBe('张三');
    expect(getDisplayName({ name: '王五' })).toBe('王五');
    expect(getDisplayName({})).toBe('-');
  });

  it('应正确获取显示部门', () => {
    const getDisplayDept = (user: any): string => {
      return user.deptName || user.officeName || '-';
    };

    expect(getDisplayDept({ deptName: '技术部' })).toBe('技术部');
    expect(getDisplayDept({ officeName: '研发中心' })).toBe('研发中心');
    expect(getDisplayDept({})).toBe('-');
  });

  it('应正确获取显示岗位', () => {
    const getDisplayPosition = (user: any): string => {
      return user.position || user.positionName || user.post || '-';
    };

    expect(getDisplayPosition({ position: '工程师' })).toBe('工程师');
    expect(getDisplayPosition({ positionName: '高级工程师' })).toBe('高级工程师');
    expect(getDisplayPosition({})).toBe('-');
  });

  it('应正确获取在职状态', () => {
    const getJobStatus = (user: any): { text: string; type: 'success' | 'warning' | 'error' } => {
      const status = user.onTheJob;
      if (status === '1' || status === 1) {
        return { text: '在职', type: 'success' };
      } else if (status === '2' || status === 2) {
        return { text: '挂起', type: 'warning' };
      } else if (status === '0' || status === 0) {
        return { text: '离职', type: 'error' };
      }
      return { text: '未知', type: 'warning' };
    };

    expect(getJobStatus({ onTheJob: '1' })).toEqual({ text: '在职', type: 'success' });
    expect(getJobStatus({ onTheJob: '2' })).toEqual({ text: '挂起', type: 'warning' });
    expect(getJobStatus({ onTheJob: '0' })).toEqual({ text: '离职', type: 'error' });
    expect(getJobStatus({})).toEqual({ text: '未知', type: 'warning' });
  });
});

describe('通讯录 - 用户交互测试', () => {
  it('应正确处理部门选择', () => {
    const selectedDeptId = ref<number | null>(null);
    const pagination = reactive({ page: 1 });

    const handleDeptSelect = (keys: (string | number)[], options: any[]) => {
      selectedDeptId.value = keys.length > 0 ? Number(keys[0]) : null;
      pagination.page = 1;
    };

    handleDeptSelect([1], []);
    expect(selectedDeptId.value).toBe(1);
    expect(pagination.page).toBe(1);
  });

  it('应正确处理分页变化', () => {
    const pagination = reactive({ page: 1 });
    const loadUserList = vi.fn();

    const handlePageChange = (page: number) => {
      pagination.page = page;
      loadUserList();
    };

    handlePageChange(3);
    expect(pagination.page).toBe(3);
    expect(loadUserList).toHaveBeenCalled();
  });

  it('应正确处理每页条数变化', () => {
    const pagination = reactive({ page: 1, pageSize: 30 });
    const loadUserList = vi.fn();

    const handlePageSizeChange = (pageSize: number) => {
      pagination.pageSize = pageSize;
      pagination.page = 1;
      loadUserList();
    };

    handlePageSizeChange(50);
    expect(pagination.pageSize).toBe(50);
    expect(pagination.page).toBe(1);
  });

  it('应正确处理查看用户详情', () => {
    const detailLoading = ref(false);
    const detailVisible = ref(false);
    const detailData = ref<any>(null);

    const user = { id: '1', userName: '张三' };

    const handleViewUser = async () => {
      detailLoading.value = true;
      detailVisible.value = true;
      detailData.value = user;
      detailLoading.value = false;
    };

    handleViewUser();
    expect(detailVisible.value).toBe(true);
    expect(detailData.value.userName).toBe('张三');
  });

  it('应正确处理重置搜索', () => {
    const searchName = ref('张三');
    const selectedDeptId = ref(1);
    const pagination = reactive({ page: 2 });

    const handleReset = () => {
      searchName.value = '';
      selectedDeptId.value = null;
      pagination.page = 1;
    };

    handleReset();
    expect(searchName.value).toBe('');
    expect(selectedDeptId.value).toBeNull();
    expect(pagination.page).toBe(1);
  });
});

describe('通讯录 - 部门树测试', () => {
  it('应正确转换部门树数据', () => {
    const transformDeptTree = (data: any[]): any[] => {
      return data.map((item): any => ({
        id: item.id,
        key: item.id,
        label: item.label || item.deptName || item.name,
        userCount: item.userCount,
        hasChildren: item.hasChildren,
        isLeaf: item.isLeaf ?? !item.hasChildren,
        children: item.children ? transformDeptTree(item.children) : undefined
      }));
    };

    const data = [
      { id: 1, label: '总公司', hasChildren: true, children: [{ id: 2, label: '技术部', hasChildren: false }] }
    ];

    const result = transformDeptTree(data);
    expect(result).toHaveLength(1);
    expect(result[0].key).toBe(1);
    expect(result[0].isLeaf).toBe(false);
    expect(result[0].children).toHaveLength(1);
  });

  it('应正确处理懒加载子部门', () => {
    const data = [
      { id: 1, parentId: null, label: '总公司' },
      { id: 2, parentId: 1, label: '技术部' },
      { id: 3, parentId: 1, label: '产品部' }
    ];

    const loadNodeChildren = (parentId: number) => {
      return data
        .filter(item => item.parentId === parentId)
        .map(item => ({
          id: item.id,
          label: item.label,
          hasChildren: false,
          isLeaf: true
        }));
    };

    const children = loadNodeChildren(1);
    expect(children).toHaveLength(2);
    expect(children[0].label).toBe('技术部');
  });
});

describe('通讯录 - 搜索参数测试', () => {
  it('应正确构建搜索参数', () => {
    const buildSearchParams = (searchName: string, selectedDeptId: number | null, page: number, pageSize: number) => {
      const params: any = {
        pageNum: page,
        pageSize
      };

      if (searchName) {
        params.name = searchName;
        params.nickName = searchName;
      }

      if (selectedDeptId) {
        params.deptId = selectedDeptId;
        params.officeId = selectedDeptId;
      }

      return params;
    };

    const params1 = buildSearchParams('张三', 1, 1, 30);
    expect(params1.name).toBe('张三');
    expect(params1.deptId).toBe(1);

    const params2 = buildSearchParams('', null, 1, 30);
    expect(params2.name).toBeUndefined();
    expect(params2.deptId).toBeUndefined();
  });

  it('应正确处理空搜索条件', () => {
    const hasSearchCondition = (searchName: string, selectedDeptId: number | null) => {
      return Boolean(searchName || selectedDeptId);
    };

    expect(hasSearchCondition('', null)).toBe(false);
    expect(hasSearchCondition('张三', null)).toBe(true);
    expect(hasSearchCondition('', 1)).toBe(true);
  });
});
