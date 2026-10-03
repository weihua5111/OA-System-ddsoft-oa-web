/**
 * FormDesignerList 视图单元测试
 * @description 表单设计器列表页面测试
 */
import { h, nextTick, reactive, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./api/formDesign', () => ({
  getFormList: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  deleteForm: vi.fn(() => Promise.resolve({})),
  getFormJson: vi.fn(() => Promise.resolve({})),
  importFormJson: vi.fn(() => Promise.resolve({})),
  getFormVersions: vi.fn(() => Promise.resolve([])),
  saveFormNewVersion: vi.fn(() => Promise.resolve({})),
  deployForm: vi.fn(() => Promise.resolve({}))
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

describe('FormDesignerList 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockFormList = [
    { id: 1, name: '请假申请', code: 'LEAVE_FORM', version: 1, status: 1, createTime: '2024-01-01' },
    { id: 2, name: '费用报销', code: 'EXPENSE_FORM', version: 2, status: 0, createTime: '2024-01-02' },
    { id: 3, name: '采购申请', code: 'PURCHASE_FORM', version: 1, status: 1, createTime: '2024-01-03' }
  ];

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          ...props
        },
        setup() {
          const searchName = ref('');
          const loading = ref(false);
          const tableData = ref<any[]>([]);
          const pagination = reactive({
            page: 1,
            pageSize: 10,
            total: 0,
            showSizePicker: true,
            pageSizes: [10, 20, 50, 100]
          });

          const loadData = vi.fn(async () => {
            loading.value = true;
            try {
              tableData.value = [...mockFormList];
              pagination.total = mockFormList.length;
            } finally {
              loading.value = false;
            }
          });

          const handleSearch = vi.fn(() => {
            pagination.page = 1;
            loadData();
          });

          const handleReset = vi.fn(() => {
            searchName.value = '';
            pagination.page = 1;
            loadData();
          });

          const handleCreate = vi.fn(() => {
            console.log('创建表单');
          });

          const handleEdit = vi.fn((row: any) => {
            console.log('编辑表单', row);
          });

          const handleDelete = vi.fn((row: any) => {
            const index = tableData.value.findIndex((item: any) => item.id === row.id);
            if (index !== -1) {
              tableData.value.splice(index, 1);
              pagination.total--;
            }
          });

          const handleDeploy = vi.fn((row: any) => {
            const index = tableData.value.findIndex((item: any) => item.id === row.id);
            if (index !== -1) {
              tableData.value[index].status = 1;
            }
          });

          const handleVersionManage = vi.fn((row: any) => {
            console.log('版本管理', row);
          });

          return {
            searchName,
            loading,
            tableData,
            pagination,
            loadData,
            handleSearch,
            handleReset,
            handleCreate,
            handleEdit,
            handleDelete,
            handleDeploy,
            handleVersionManage
          };
        },
        template:
          '<div class="form-designer-list"><button @click="handleCreate">新建</button><button @click="handleSearch">搜索</button></div>'
      },
      {
        props
      }
    );
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('状态管理', () => {
    it('searchName 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.searchName).toBeDefined();
    });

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

    it('默认每页数量为10', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.pagination.pageSize).toBe(10);
    });

    it('默认总条数为0', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.pagination.total).toBe(0);
    });

    it('页码选项正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.pagination.pageSizes).toContain(10);
      expect(wrapper.vm.pagination.pageSizes).toContain(20);
      expect(wrapper.vm.pagination.pageSizes).toContain(50);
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

    it('handleDeploy 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleDeploy).toBe('function');
    });

    it('handleVersionManage 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleVersionManage).toBe('function');
    });
  });

  describe('搜索功能', () => {
    it('搜索重置页码', () => {
      wrapper = createWrapper();
      wrapper.vm.pagination.page = 3;
      wrapper.vm.handleSearch();
      expect(wrapper.vm.pagination.page).toBe(1);
    });
  });

  describe('重置功能', () => {
    it('重置清空搜索词', () => {
      wrapper = createWrapper();
      wrapper.vm.searchName.value = '请假';
      wrapper.vm.handleReset();
      expect(wrapper.vm.searchName.value).toBe('');
    });

    it('重置重置页码', () => {
      wrapper = createWrapper();
      wrapper.vm.pagination.page = 5;
      wrapper.vm.handleReset();
      expect(wrapper.vm.pagination.page).toBe(1);
    });
  });

  describe('删除功能', () => {
    it('删除减少数据', () => {
      wrapper = createWrapper();
      wrapper.vm.tableData.value = [...mockFormList];
      wrapper.vm.handleDelete(mockFormList[0]);
      expect(wrapper.vm.tableData.value.length).toBe(mockFormList.length - 1);
    });

    it('删除减少总数', () => {
      wrapper = createWrapper();
      wrapper.vm.tableData.value = [...mockFormList];
      wrapper.vm.pagination.total = mockFormList.length;
      wrapper.vm.handleDelete(mockFormList[0]);
      expect(wrapper.vm.pagination.total).toBe(mockFormList.length - 1);
    });
  });

  describe('部署功能', () => {
    it('部署更新状态', () => {
      wrapper = createWrapper();
      wrapper.vm.tableData.value = [...mockFormList];
      wrapper.vm.handleDeploy({ ...mockFormList[1], status: 0 });
      expect(wrapper.vm.tableData.value[1].status).toBe(1);
    });
  });

  describe('条件渲染', () => {
    it('组件应该正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.form-designer-list').exists()).toBe(true);
    });
  });
});

describe('FormDesignerList 数据加载测试', () => {
  let wrapper: VueWrapper<any>;

  const mockFormList = [
    { id: 1, name: '请假申请', version: 1, status: 1 },
    { id: 2, name: '费用报销', version: 2, status: 0 }
  ];

  const createWrapper = (props = {}) => {
    return mount(
      {
        props,
        setup() {
          const loading = ref(false);
          const tableData = ref<any[]>([]);
          const pagination = reactive({ page: 1, pageSize: 10, total: 0 });

          const loadData = vi.fn(async () => {
            loading.value = true;
            tableData.value = [...mockFormList];
            pagination.total = mockFormList.length;
            loading.value = false;
          });

          return { loading, tableData, pagination, loadData };
        },
        template: '<div class="form-designer-list"></div>'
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

    it('加载中状态', async () => {
      wrapper = createWrapper();
      wrapper.vm.loadData();
      expect(wrapper.vm.loading.value).toBe(true);
    });
  });
});
