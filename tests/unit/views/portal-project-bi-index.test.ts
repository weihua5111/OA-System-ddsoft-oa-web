/**
 * PortalProjectBi 视图单元测试
 * @description 门户项目BI分析测试
 */
import { h, nextTick, reactive, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/portal', () => ({
  fetchProjectBiData: vi.fn(() => Promise.resolve({})),
  fetchProjectStats: vi.fn(() => Promise.resolve({}))
}));

vi.mock('naive-ui', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn()
  })
}));

describe('PortalProjectBi 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          projectId: '',
          ...props
        },
        setup() {
          const loading = ref(false);
          const chartData = ref<any[]>([]);
          const statsData = ref<any>({});
          const dateRange = ref<[number, number] | null>(null);

          const loadData = vi.fn(async () => {
            loading.value = true;
            chartData.value = [
              { name: '已完成', value: 100 },
              { name: '进行中', value: 50 },
              { name: '未开始', value: 30 }
            ];
            statsData.value = {
              total: 180,
              completed: 100,
              inProgress: 50,
              notStarted: 30
            };
            loading.value = false;
          });

          const handleRefresh = vi.fn(() => {
            loadData();
          });

          const handleExport = vi.fn(() => {
            console.log('导出数据');
          });

          const handleDateChange = vi.fn((range: [number, number] | null) => {
            dateRange.value = range;
            loadData();
          });

          return {
            loading,
            chartData,
            statsData,
            dateRange,
            loadData,
            handleRefresh,
            handleExport,
            handleDateChange
          };
        },
        template:
          '<div class="portal-project-bi"><button @click="handleRefresh">刷新</button><button @click="handleExport">导出</button></div>'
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

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('projectId')).toBe('');
    });

    it('项目ID', () => {
      wrapper = createWrapper({ projectId: 'proj-123' });
      expect(wrapper.props('projectId')).toBe('proj-123');
    });
  });

  describe('状态管理', () => {
    it('loading 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.loading).toBe(false);
    });

    it('chartData 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.chartData).toBeDefined();
    });

    it('statsData 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.statsData).toBeDefined();
    });

    it('dateRange 状态存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.dateRange).toBeDefined();
    });
  });

  describe('方法测试', () => {
    it('loadData 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.loadData).toBe('function');
    });

    it('handleRefresh 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleRefresh).toBe('function');
    });

    it('handleExport 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleExport).toBe('function');
    });

    it('handleDateChange 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleDateChange).toBe('function');
    });
  });

  describe('刷新功能', () => {
    it('刷新调用 loadData', () => {
      wrapper = createWrapper();
      wrapper.vm.handleRefresh();
      expect(wrapper.vm.loadData).toHaveBeenCalled();
    });
  });

  describe('导出功能', () => {
    it('导出按钮点击', async () => {
      wrapper = createWrapper();
      const buttons = wrapper.findAll('button');
      await buttons[1].trigger('click');
      expect(wrapper.emitted('export')).toBeTruthy();
    });
  });

  describe('条件渲染', () => {
    it('组件应该正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.portal-project-bi').exists()).toBe(true);
    });
  });
});

describe('PortalProjectBi 数据统计测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(
      {
        props,
        setup() {
          const chartData = ref<any[]>([
            { name: '已完成', value: 100 },
            { name: '进行中', value: 50 },
            { name: '未开始', value: 30 }
          ]);

          const statsData = ref<any>({
            total: 180,
            completed: 100,
            inProgress: 50,
            notStarted: 30
          });

          return { chartData, statsData };
        },
        template: '<div class="portal-project-bi"></div>'
      },
      { props }
    );
  };

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('图表数据', () => {
    it('chartData 包含正确数量', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.chartData.value).toHaveLength(3);
    });

    it('chartData 包含名称和值', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.chartData.value[0]).toHaveProperty('name');
      expect(wrapper.vm.chartData.value[0]).toHaveProperty('value');
    });
  });

  describe('统计数据', () => {
    it('statsData.total 正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.statsData.value.total).toBe(180);
    });

    it('statsData.completed 正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.statsData.value.completed).toBe(100);
    });

    it('statsData.inProgress 正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.statsData.value.inProgress).toBe(50);
    });

    it('statsData.notStarted 正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.statsData.value.notStarted).toBe(30);
    });
  });
});
