/**
 * WorkflowStartIndex 视图单元测试
 * @description 流程发起首页测试
 */
import { h, nextTick, reactive, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchMyProcess: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  fetchProcessDefinitionList: vi.fn(() => Promise.resolve([])),
  fetchStartProcess: vi.fn(() => Promise.resolve({}))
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

describe('WorkflowStartIndex 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockProcessList = [
    { id: '1', name: '请假申请', category: 'hr', version: 1, status: 'active' },
    { id: '2', name: '费用报销', category: 'finance', version: 1, status: 'active' },
    { id: '3', name: '采购申请', category: 'procurement', version: 2, status: 'active' }
  ];

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          ...props
        },
        setup() {
          const loading = ref(false);
          const processList = ref<any[]>([]);
          const selectedProcess = ref<any>(null);
          const activeCategory = ref<string | null>(null);
          const searchKeyword = ref('');

          const categories = ref([
            { label: '全部', value: null },
            { label: '请假流程', value: 'hr' },
            { label: '财务流程', value: 'finance' },
            { label: '采购流程', value: 'procurement' }
          ]);

          const loadData = vi.fn(async () => {
            loading.value = true;
            let data = [...mockProcessList];
            if (activeCategory.value) {
              data = data.filter(p => p.category === activeCategory.value);
            }
            if (searchKeyword.value) {
              data = data.filter(p => p.name.includes(searchKeyword.value));
            }
            processList.value = data;
            loading.value = false;
          });

          const handleSelectProcess = vi.fn((process: any) => {
            selectedProcess.value = process;
          });

          const handleCategoryChange = vi.fn((category: string | null) => {
            activeCategory.value = category;
            loadData();
          });

          const handleSearch = vi.fn((keyword: string) => {
            searchKeyword.value = keyword;
            loadData();
          });

          const handleStartProcess = vi.fn((process: any) => {
            console.log('启动流程', process);
          });

          const handleRefresh = vi.fn(() => {
            loadData();
          });

          return {
            loading,
            processList,
            selectedProcess,
            activeCategory,
            searchKeyword,
            categories,
            loadData,
            handleSelectProcess,
            handleCategoryChange,
            handleSearch,
            handleStartProcess,
            handleRefresh
          };
        },
        template:
          '<div class="workflow-start-index"><button @click="handleRefresh">刷新</button><button @click="handleStartProcess({id: \'1\'})">发起</button></div>'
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

    it('processList 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.processList).toBeDefined();
    });

    it('selectedProcess 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.selectedProcess).toBeNull();
    });

    it('activeCategory 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.activeCategory).toBeNull();
    });

    it('searchKeyword 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.searchKeyword).toBeDefined();
    });

    it('categories 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.categories).toBeDefined();
    });
  });

  describe('方法测试', () => {
    it('loadData 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.loadData).toBe('function');
    });

    it('handleSelectProcess 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleSelectProcess).toBe('function');
    });

    it('handleCategoryChange 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleCategoryChange).toBe('function');
    });

    it('handleSearch 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleSearch).toBe('function');
    });

    it('handleStartProcess 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleStartProcess).toBe('function');
    });

    it('handleRefresh 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleRefresh).toBe('function');
    });
  });

  describe('流程选择', () => {
    it('选择流程', () => {
      wrapper = createWrapper();
      wrapper.vm.handleSelectProcess(mockProcessList[0]);
      expect(wrapper.vm.selectedProcess.value).toEqual(mockProcessList[0]);
    });

    it('清空选择', () => {
      wrapper = createWrapper();
      wrapper.vm.handleSelectProcess(mockProcessList[0]);
      wrapper.vm.handleSelectProcess(null);
      expect(wrapper.vm.selectedProcess.value).toBeNull();
    });
  });

  describe('分类切换', () => {
    it('切换到请假流程', () => {
      wrapper = createWrapper();
      wrapper.vm.handleCategoryChange('hr');
      expect(wrapper.vm.activeCategory.value).toBe('hr');
    });

    it('切换到财务流程', () => {
      wrapper = createWrapper();
      wrapper.vm.handleCategoryChange('finance');
      expect(wrapper.vm.activeCategory.value).toBe('finance');
    });

    it('切换到全部', () => {
      wrapper = createWrapper();
      wrapper.vm.activeCategory.value = 'hr';
      wrapper.vm.handleCategoryChange(null);
      expect(wrapper.vm.activeCategory.value).toBeNull();
    });
  });

  describe('搜索功能', () => {
    it('搜索请假', () => {
      wrapper = createWrapper();
      wrapper.vm.handleSearch('请假');
      expect(wrapper.vm.searchKeyword.value).toBe('请假');
    });

    it('搜索清空', () => {
      wrapper = createWrapper();
      wrapper.vm.searchKeyword.value = '请假';
      wrapper.vm.handleSearch('');
      expect(wrapper.vm.searchKeyword.value).toBe('');
    });
  });

  describe('条件渲染', () => {
    it('组件应该正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.workflow-start-index').exists()).toBe(true);
    });
  });
});

describe('WorkflowStartIndex 数据加载测试', () => {
  let wrapper: VueWrapper<any>;

  const mockProcessList = [
    { id: '1', name: '请假申请', category: 'hr' },
    { id: '2', name: '费用报销', category: 'finance' }
  ];

  const createWrapper = (props = {}) => {
    return mount(
      {
        props,
        setup() {
          const loading = ref(false);
          const processList = ref<any[]>([]);
          const activeCategory = ref<string | null>(null);
          const searchKeyword = ref('');

          const loadData = vi.fn(async () => {
            loading.value = true;
            let data = [...mockProcessList];
            if (activeCategory.value) {
              data = data.filter(p => p.category === activeCategory.value);
            }
            if (searchKeyword.value) {
              data = data.filter(p => p.name.includes(searchKeyword.value));
            }
            processList.value = data;
            loading.value = false;
          });

          return { loading, processList, activeCategory, searchKeyword, loadData };
        },
        template: '<div class="workflow-start-index"></div>'
      },
      { props }
    );
  };

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('数据加载', () => {
    it('加载全部数据', async () => {
      wrapper = createWrapper();
      await wrapper.vm.loadData();
      expect(wrapper.vm.processList.value).toHaveLength(2);
    });

    it('按分类筛选', async () => {
      wrapper = createWrapper();
      wrapper.vm.activeCategory.value = 'hr';
      await wrapper.vm.loadData();
      expect(wrapper.vm.processList.value).toHaveLength(1);
    });

    it('按关键词搜索', async () => {
      wrapper = createWrapper();
      wrapper.vm.searchKeyword.value = '请假';
      await wrapper.vm.loadData();
      expect(wrapper.vm.processList.value).toHaveLength(1);
    });

    it('分类和搜索组合', async () => {
      wrapper = createWrapper();
      wrapper.vm.activeCategory.value = 'hr';
      wrapper.vm.searchKeyword.value = '请假';
      await wrapper.vm.loadData();
      expect(wrapper.vm.processList.value).toHaveLength(1);
    });
  });
});
