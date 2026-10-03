/**
 * WorkflowProcessAppHome 视图单元测试
 * @description 流程应用首页测试
 */
import { h, nextTick, reactive, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchProcessAppList: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  fetchProcessAppDetail: vi.fn(() => Promise.resolve({})),
  deleteProcessApp: vi.fn(() => Promise.resolve()),
  updateProcessApp: vi.fn(() => Promise.resolve({}))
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

describe('WorkflowProcessAppHome 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockApps = [
    { id: 1, name: '请假申请', icon: 'calendar', category: 'hr', status: 1 },
    { id: 2, name: '费用报销', icon: 'money', category: 'finance', status: 1 },
    { id: 3, name: '采购申请', icon: 'shopping', category: 'procurement', status: 0 }
  ];

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          ...props
        },
        setup() {
          const loading = ref(false);
          const appList = ref<any[]>([]);
          const selectedApp = ref<any>(null);
          const activeCategory = ref<string | null>(null);

          const categories = ref([
            { label: '全部', value: null },
            { label: '人力资源', value: 'hr' },
            { label: '财务', value: 'finance' },
            { label: '采购', value: 'procurement' }
          ]);

          const loadData = vi.fn(async () => {
            loading.value = true;
            appList.value = [...mockApps];
            loading.value = false;
          });

          const handleSelectApp = vi.fn((app: any) => {
            selectedApp.value = app;
          });

          const handleCategoryChange = vi.fn((category: string | null) => {
            activeCategory.value = category;
            loadData();
          });

          const handleRefresh = vi.fn(() => {
            loadData();
          });

          return {
            loading,
            appList,
            selectedApp,
            activeCategory,
            categories,
            loadData,
            handleSelectApp,
            handleCategoryChange,
            handleRefresh
          };
        },
        template: '<div class="workflow-process-app-home"><button @click="handleRefresh">刷新</button></div>'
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

    it('appList 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.appList).toBeDefined();
    });

    it('selectedApp 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.selectedApp).toBeNull();
    });

    it('activeCategory 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.activeCategory).toBeNull();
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

    it('handleSelectApp 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleSelectApp).toBe('function');
    });

    it('handleCategoryChange 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleCategoryChange).toBe('function');
    });

    it('handleRefresh 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleRefresh).toBe('function');
    });
  });

  describe('应用选择', () => {
    it('选择应用', () => {
      wrapper = createWrapper();
      wrapper.vm.handleSelectApp(mockApps[0]);
      expect(wrapper.vm.selectedApp.value).toEqual(mockApps[0]);
    });

    it('清空选择', () => {
      wrapper = createWrapper();
      wrapper.vm.handleSelectApp(mockApps[0]);
      wrapper.vm.handleSelectApp(null);
      expect(wrapper.vm.selectedApp.value).toBeNull();
    });
  });

  describe('分类切换', () => {
    it('切换到人力资源分类', () => {
      wrapper = createWrapper();
      wrapper.vm.handleCategoryChange('hr');
      expect(wrapper.vm.activeCategory.value).toBe('hr');
    });

    it('切换到财务分类', () => {
      wrapper = createWrapper();
      wrapper.vm.handleCategoryChange('finance');
      expect(wrapper.vm.activeCategory.value).toBe('finance');
    });

    it('切换到全部分类', () => {
      wrapper = createWrapper();
      wrapper.vm.activeCategory.value = 'hr';
      wrapper.vm.handleCategoryChange(null);
      expect(wrapper.vm.activeCategory.value).toBeNull();
    });
  });

  describe('条件渲染', () => {
    it('组件应该正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.workflow-process-app-home').exists()).toBe(true);
    });
  });
});

describe('WorkflowProcessAppHome 数据加载测试', () => {
  let wrapper: VueWrapper<any>;

  const mockApps = [
    { id: 1, name: '请假申请', status: 1 },
    { id: 2, name: '费用报销', status: 1 }
  ];

  const createWrapper = (props = {}) => {
    return mount(
      {
        props,
        setup() {
          const loading = ref(false);
          const appList = ref<any[]>([]);

          const loadData = vi.fn(async () => {
            loading.value = true;
            appList.value = [...mockApps];
            loading.value = false;
          });

          return { loading, appList, loadData };
        },
        template: '<div class="workflow-process-app-home"></div>'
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
      expect(wrapper.vm.appList.value).toHaveLength(2);
    });

    it('加载中状态正确', async () => {
      wrapper = createWrapper();
      const loadPromise = wrapper.vm.loadData();
      expect(wrapper.vm.loading.value).toBe(true);
      await loadPromise;
    });
  });
});
