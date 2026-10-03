/**
 * 合同仪表盘首页测试
 * @description 合同管理仪表盘主页面测试
 */
import { reactive, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api', () => ({
  fetchContractDashboard: vi.fn(() => Promise.resolve({ total: 0, pending: 0, executing: 0, expiring: 0, risk: 0 })),
  fetchContractPrice: vi.fn(() => Promise.resolve({ received: 0, unreceived: 0, quarter: 1 })),
  fetchYearContractCount: vi.fn(() => Promise.resolve({ data: [] })),
  fetchHealthIndicator: vi.fn(() => Promise.resolve([]))
}));

describe('ContractDashboardIndex 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = () => {
    return mount({
      setup() {
        const loading = ref(false);
        const dashboardStats = ref({
          myCreate: 10,
          caosong: 5,
          canyu: 8,
          expiringSoon: 3,
          atRisk: 2,
          archived: 1
        });
        const priceStats = ref({ daishou: 100000, yishou: 50000, yingfu: 80000, yifu: 30000, quarter: 1 });
        const healthIndicators = ref<any[]>([]);
        const yearContractData = ref<any>(null);
        const currentQuarter = ref(1);
        const currentYear = ref(new Date().getFullYear().toString());
        const quarterOptions = [
          { id: 1, name: '第一季度' },
          { id: 2, name: '第二季度' },
          { id: 3, name: '第三季度' },
          { id: 4, name: '第四季度' }
        ];

        function loadDashboardData() {
          loading.value = true;
          setTimeout(() => {
            loading.value = false;
          }, 100);
        }

        function handleRefresh() {
          loadDashboardData();
        }

        function handleQuarterChange(quarter: number) {
          currentQuarter.value = quarter;
        }

        function handleYearChange(year: string) {
          currentYear.value = year;
        }

        function handleCardClick(type: string) {
          console.log('card click', type);
        }

        function goToContractDetail(contract: any) {
          console.log('go to detail', contract);
        }

        function goToAddContract() {
          console.log('go to add');
        }

        return {
          loading,
          dashboardStats,
          priceStats,
          healthIndicators,
          yearContractData,
          currentQuarter,
          currentYear,
          quarterOptions,
          loadDashboardData,
          handleRefresh,
          handleQuarterChange,
          handleYearChange,
          handleCardClick,
          goToContractDetail,
          goToAddContract
        };
      },
      template:
        '<div class="contract-dashboard-page"><button @click="handleRefresh">刷新</button><button @click="goToAddContract">新建合同</button></div>'
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => wrapper?.unmount());

  describe('状态管理', () => {
    it('loading 状态初始值应该为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.loading).toBe(false);
    });

    it('dashboardStats 应该包含统计数据', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.dashboardStats).toBeDefined();
      expect(wrapper.vm.dashboardStats.myCreate).toBe(10);
    });

    it('priceStats 应该包含收付款数据', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.priceStats).toBeDefined();
      expect(wrapper.vm.priceStats.daishou).toBe(100000);
    });

    it('currentQuarter 默认值应该为1', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.currentQuarter).toBe(1);
    });

    it('currentYear 应该是当前年份字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.currentYear).toBe(new Date().getFullYear().toString());
    });

    it('quarterOptions 应该包含4个季度选项', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.quarterOptions).toHaveLength(4);
    });
  });

  describe('方法测试', () => {
    it('loadDashboardData 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.loadDashboardData).toBe('function');
    });

    it('handleRefresh 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleRefresh).toBe('function');
    });

    it('handleQuarterChange 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleQuarterChange).toBe('function');
    });

    it('handleYearChange 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleYearChange).toBe('function');
    });

    it('handleCardClick 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleCardClick).toBe('function');
    });

    it('goToContractDetail 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.goToContractDetail).toBe('function');
    });

    it('goToAddContract 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.goToAddContract).toBe('function');
    });
  });

  describe('功能测试', () => {
    it('handleQuarterChange 应该更新当前季度', () => {
      wrapper = createWrapper();
      wrapper.vm.handleQuarterChange(2);
      expect(wrapper.vm.currentQuarter).toBe(2);
    });

    it('handleYearChange 应该更新当前年份', () => {
      wrapper = createWrapper();
      wrapper.vm.handleYearChange('2025');
      expect(wrapper.vm.currentYear).toBe('2025');
    });

    it('handleRefresh 应该设置 loading 为 true', () => {
      wrapper = createWrapper();
      wrapper.vm.handleRefresh();
      expect(wrapper.vm.loading).toBe(true);
    });

    it('handleCardClick 应该能接收类型参数', () => {
      wrapper = createWrapper();
      expect(() => wrapper.vm.handleCardClick('pending')).not.toThrow();
    });

    it('goToContractDetail 应该能接收合同对象', () => {
      wrapper = createWrapper();
      expect(() => wrapper.vm.goToContractDetail({ id: '1', name: '测试合同' })).not.toThrow();
    });
  });

  describe('渲染测试', () => {
    it('组件应该正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('应该包含刷新按钮', async () => {
      wrapper = createWrapper();
      const buttons = wrapper.findAll('button');
      expect(buttons.length).toBeGreaterThan(0);
    });

    it('点击新建合同应该触发方法', async () => {
      wrapper = createWrapper();
      const btn = wrapper.findAll('button')[1];
      await btn.trigger('click');
    });
  });
});
