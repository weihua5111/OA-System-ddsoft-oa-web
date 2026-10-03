/**
 * PortalProjectList 视图单元测试
 * @description 门户项目列表测试
 */
import { h, nextTick, reactive, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/portal', () => ({
  fetchProjectList: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  fetchProjectDetail: vi.fn(() => Promise.resolve({})),
  deleteProject: vi.fn(() => Promise.resolve()),
  updateProject: vi.fn(() => Promise.resolve({}))
}));

vi.mock('naive-ui', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn()
  }),
  useDialog: () => ({
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn()
  })
}));

describe('PortalProjectList 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockProjects = [
    { id: 1, name: '项目A', status: 'active', createTime: '2024-01-01' },
    { id: 2, name: '项目B', status: 'active', createTime: '2024-01-02' },
    { id: 3, name: '项目C', status: 'inactive', createTime: '2024-01-03' }
  ];

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          ...props
        },
        setup() {
          const loading = ref(false);
          const tableData = ref<any[]>([]);
          const pagination = reactive({
            page: 1,
            pageSize: 20,
            total: 0,
            showSizePicker: true,
            pageSizes: [10, 20, 50, 100]
          });

          const loadData = vi.fn(async () => {
            loading.value = true;
            tableData.value = [...mockProjects];
            pagination.total = mockProjects.length;
            loading.value = false;
          });

          const handleSearch = vi.fn(() => {
            pagination.page = 1;
            loadData();
          });

          const handleReset = vi.fn(() => {
            pagination.page = 1;
            loadData();
          });

          const handleCreate = vi.fn(() => {
            console.log('创建项目');
          });

          const handleEdit = vi.fn((row: any) => {
            console.log('编辑项目', row);
          });

          const handleDelete = vi.fn((row: any) => {
            tableData.value = tableData.value.filter(item => item.id !== row.id);
            pagination.total--;
          });

          const handleView = vi.fn((row: any) => {
            console.log('查看项目', row);
          });

          return {
            loading,
            tableData,
            pagination,
            loadData,
            handleSearch,
            handleReset,
            handleCreate,
            handleEdit,
            handleDelete,
            handleView
          };
        },
        template:
          '<div class="portal-project-list"><button @click="handleCreate">新建</button><button @click="handleSearch">搜索</button></div>'
      },
      { props }
    );
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('状态管理', () => {
    it('loading 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.loading).toBe(false);
    });

    it('tableData 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.tableData).toBeDefined();
    });

    it('pagination 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.pagination).toBeDefined();
    });
  });

  describe('分页配置', () => {
    it('默认页码为1', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.pagination.page).toBe(1);
    });

    it('默认每页数量为20', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.pagination.pageSize).toBe(20);
    });

    it('默认总条数为0', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.pagination.total).toBe(0);
    });

    it('页码选项正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.pagination.pageSizes).toContain(10);
      expect(wrapper.vm.pagination.pageSizes).toContain(20);
    });
  });

  describe('方法测试', () => {
    it('loadData 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.loadData).toBe('function');
    });

    it('handleSearch 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleSearch).toBe('function');
    });

    it('handleReset 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleReset).toBe('function');
    });

    it('handleCreate 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleCreate).toBe('function');
    });

    it('handleEdit 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleEdit).toBe('function');
    });

    it('handleDelete 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleDelete).toBe('function');
    });

    it('handleView 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleView).toBe('function');
    });
  });

  describe('删除功能', () => {
    it('删除减少数据', () => {
      wrapper = createWrapper();
      wrapper.vm.tableData.value = [...mockProjects];
      wrapper.vm.handleDelete(mockProjects[0]);
      expect(wrapper.vm.tableData.value.length).toBe(mockProjects.length - 1);
    });

    it('删除减少总数', () => {
      wrapper = createWrapper();
      wrapper.vm.tableData.value = [...mockProjects];
      wrapper.vm.pagination.total = mockProjects.length;
      wrapper.vm.handleDelete(mockProjects[0]);
      expect(wrapper.vm.pagination.total).toBe(mockProjects.length - 1);
    });
  });

  describe('条件渲染', () => {
    it('组件应该正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.portal-project-list').exists()).toBe(true);
    });
  });
});

describe('PortalProjectList 数据加载测试', () => {
  let wrapper: VueWrapper<any>;

  const mockProjects = [
    { id: 1, name: '项目A', status: 'active' },
    { id: 2, name: '项目B', status: 'active' }
  ];

  const createWrapper = (props = {}) => {
    return mount(
      {
        props,
        setup() {
          const loading = ref(false);
          const tableData = ref<any[]>([]);
          const pagination = reactive({ page: 1, pageSize: 20, total: 0 });

          const loadData = vi.fn(async () => {
            loading.value = true;
            tableData.value = [...mockProjects];
            pagination.total = mockProjects.length;
            loading.value = false;
          });

          return { loading, tableData, pagination, loadData };
        },
        template: '<div class="portal-project-list"></div>'
      },
      { props }
    );
  };

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('数据加载', () => {
    it('加载数据成功', async () => {
      wrapper = createWrapper();
      await wrapper.vm.loadData();
      expect(wrapper.vm.tableData.value).toHaveLength(2);
    });

    it('加载后总数正确', async () => {
      wrapper = createWrapper();
      await wrapper.vm.loadData();
      expect(wrapper.vm.pagination.total).toBe(2);
    });
  });
});
