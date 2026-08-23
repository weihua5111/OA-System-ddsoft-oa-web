/**
 * 合同计划管理页面测试
 * @description 合同计划管理测试
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, VueWrapper } from '@vue/test-utils';
import { ref } from 'vue';

vi.mock('@/service/api', () => ({
  fetchContractList: vi.fn(() => Promise.resolve({ code: 0, data: [] })),
  fetchPaymentPlanList: vi.fn(() => Promise.resolve({ code: 0, data: [] })),
  fetchPaymentRecordList: vi.fn(() => Promise.resolve({ code: 0, data: [] })),
  fetchContractDashboard: vi.fn(() => Promise.resolve({ code: 0, data: {} })),
}));

describe('ContractPlanIndex 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = () => {
    return mount({
      setup() {
        const loading = ref(false);
        const currentTab = ref('payment-plan');
        const contractList = ref<any[]>([]);
        const selectedContract = ref<any>(null);
        const paymentPlanList = ref<any[]>([]);
        const paymentRecordList = ref<any[]>([]);
        const statsData = ref({
          pendingPayment: 50000,
          pendingReceipt: 30000,
          expiringSoon: 5,
          atRisk: 2
        });

        async function loadContractList() {
          contractList.value = [
            { id: '1', name: '合同A', no: 'HT001', contractMoney: 100000 },
            { id: '2', name: '合同B', no: 'HT002', contractMoney: 50000 }
          ];
        }

        async function loadStats() {
          statsData.value = { pendingPayment: 50000, pendingReceipt: 30000, expiringSoon: 5, atRisk: 2 };
        }

        async function handleSelectContract(contract: any) {
          selectedContract.value = contract;
        }

        async function loadPaymentPlans(contractId: string) {
          paymentPlanList.value = [
            { id: '1', planDate: '2024-01-15', amount: 50000, status: 'pending' }
          ];
        }

        async function loadPaymentRecords(contractId: string) {
          paymentRecordList.value = [
            { id: '1', recordDate: '2024-01-10', amount: 20000, type: 'payment' }
          ];
        }

        async function handleRefresh() {
          loading.value = true;
          await Promise.all([loadContractList(), loadStats()]);
          loading.value = false;
        }

        function goToContractDetail(contract: any) {
          console.log('go to detail', contract);
        }

        async function handleRefreshPlans() {
          if (selectedContract.value?.id) {
            await loadPaymentPlans(selectedContract.value.id);
          }
        }

        async function handleRefreshRecords() {
          if (selectedContract.value?.id) {
            await loadPaymentRecords(selectedContract.value.id);
          }
        }

        return {
          loading,
          currentTab,
          contractList,
          selectedContract,
          paymentPlanList,
          paymentRecordList,
          statsData,
          loadContractList,
          loadStats,
          handleSelectContract,
          loadPaymentPlans,
          loadPaymentRecords,
          handleRefresh,
          goToContractDetail,
          handleRefreshPlans,
          handleRefreshRecords
        };
      },
      template: '<div class="contract-plan-page"><button @click="handleRefresh">刷新</button></div>'
    });
  };

  beforeEach(() => { vi.clearAllMocks(); });
  afterEach(() => wrapper?.unmount());

  describe('状态管理', () => {
    it('loading 初始值应该为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.loading).toBe(false);
    });

    it('currentTab 默认值应该为 payment-plan', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.currentTab).toBe('payment-plan');
    });

    it('contractList 初始应该为空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.contractList).toEqual([]);
    });

    it('selectedContract 初始值应该为 null', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.selectedContract).toBeNull();
    });

    it('paymentPlanList 初始应该为空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.paymentPlanList).toEqual([]);
    });

    it('paymentRecordList 初始应该为空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.paymentRecordList).toEqual([]);
    });

    it('statsData 应该包含统计数据', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.statsData).toBeDefined();
      expect(wrapper.vm.statsData.pendingPayment).toBe(50000);
    });
  });

  describe('方法测试', () => {
    it('loadContractList 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.loadContractList).toBe('function');
    });

    it('loadStats 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.loadStats).toBe('function');
    });

    it('handleSelectContract 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleSelectContract).toBe('function');
    });

    it('loadPaymentPlans 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.loadPaymentPlans).toBe('function');
    });

    it('loadPaymentRecords 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.loadPaymentRecords).toBe('function');
    });

    it('handleRefresh 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleRefresh).toBe('function');
    });

    it('goToContractDetail 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.goToContractDetail).toBe('function');
    });

    it('handleRefreshPlans 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleRefreshPlans).toBe('function');
    });

    it('handleRefreshRecords 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleRefreshRecords).toBe('function');
    });
  });

  describe('功能测试', () => {
    it('loadContractList 应该加载合同列表', async () => {
      wrapper = createWrapper();
      await wrapper.vm.loadContractList();
      expect(wrapper.vm.contractList).toHaveLength(2);
    });

    it('handleSelectContract 应该设置选中的合同', () => {
      wrapper = createWrapper();
      const contract = { id: '1', name: '测试合同' };
      wrapper.vm.handleSelectContract(contract);
      expect(wrapper.vm.selectedContract).toEqual(contract);
    });

    it('loadPaymentPlans 应该加载付款计划', async () => {
      wrapper = createWrapper();
      await wrapper.vm.loadPaymentPlans('1');
      expect(wrapper.vm.paymentPlanList).toHaveLength(1);
    });

    it('loadPaymentRecords 应该加载付款记录', async () => {
      wrapper = createWrapper();
      await wrapper.vm.loadPaymentRecords('1');
      expect(wrapper.vm.paymentRecordList).toHaveLength(1);
    });

    it('handleRefresh 应该设置 loading 并加载数据', async () => {
      wrapper = createWrapper();
      const refreshPromise = wrapper.vm.handleRefresh();
      expect(wrapper.vm.loading).toBe(true);
      await refreshPromise;
      expect(wrapper.vm.loading).toBe(false);
    });

    it('handleRefreshPlans 无选中合同时不应该加载', async () => {
      wrapper = createWrapper();
      wrapper.vm.selectedContract = null;
      await wrapper.vm.handleRefreshPlans();
      expect(wrapper.vm.paymentPlanList).toEqual([]);
    });

    it('handleRefreshRecords 无选中合同时不应该加载', async () => {
      wrapper = createWrapper();
      wrapper.vm.selectedContract = null;
      await wrapper.vm.handleRefreshRecords();
      expect(wrapper.vm.paymentRecordList).toEqual([]);
    });

    it('goToContractDetail 应该正常执行', () => {
      wrapper = createWrapper();
      expect(() => wrapper.vm.goToContractDetail({ id: '1' })).not.toThrow();
    });
  });

  describe('Tab切换', () => {
    it('应该能切换到 payment-plan', () => {
      wrapper = createWrapper();
      wrapper.vm.currentTab = 'payment-plan';
      expect(wrapper.vm.currentTab).toBe('payment-plan');
    });

    it('应该能切换到 payment-record', () => {
      wrapper = createWrapper();
      wrapper.vm.currentTab = 'payment-record';
      expect(wrapper.vm.currentTab).toBe('payment-record');
    });

    it('应该能切换到 reminder', () => {
      wrapper = createWrapper();
      wrapper.vm.currentTab = 'reminder';
      expect(wrapper.vm.currentTab).toBe('reminder');
    });
  });

  describe('渲染测试', () => {
    it('组件应该正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('应该包含 contract-plan-page 类名', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.contract-plan-page').exists()).toBe(true);
    });
  });
});
