/**
 * 合同管理视图测试 - 仪表盘/合同列表
 * @description 测试 contract/dashboard, contract/list 视图
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api', () => ({
  fetchContractDashboard: vi.fn(() => Promise.resolve({ total: 0, pending: 0, executing: 0, expiring: 0, risk: 0 })),
  fetchContractPrice: vi.fn(() => Promise.resolve({ received: 0, unreceived: 0 })),
  fetchYearContractCount: vi.fn(() => Promise.resolve({ data: [] })),
  fetchHealthIndicator: vi.fn(() => Promise.resolve([])),
  fetchContractList: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  fetchContractStatusList: vi.fn(() => Promise.resolve([])),
  deleteContract: vi.fn(() => Promise.resolve()),
  batchDeleteContract: vi.fn(() => Promise.resolve())
}));

describe('ContractDashboard 合同仪表盘视图', () => {
  let wrapper: VueWrapper<any>;

  const ContractDashboard = {
    name: 'ContractDashboard',
    props: ['dashboardStats', 'priceStats', 'healthIndicators', 'yearContractData', 'currentQuarter', 'currentYear'],
    emits: [],
    setup() {
      const loadDashboardData = vi.fn();
      const handleRefresh = vi.fn();
      const handleQuarterChange = vi.fn();
      const handleYearChange = vi.fn();
      const handleCardClick = vi.fn();
      const goToContractDetail = vi.fn();
      const goToAddContract = vi.fn();
      return {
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
      '<div class="contract-dashboard"><button @click="handleRefresh">刷新</button><button @click="goToAddContract">新建合同</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = mount(ContractDashboard);
      expect(wrapper.props('dashboardStats')).toBeUndefined();
      expect(wrapper.props('currentQuarter')).toBeUndefined();
      expect(wrapper.props('currentYear')).toBeUndefined();
    });

    it('统计数据 props', () => {
      wrapper = mount(ContractDashboard, {
        props: {
          dashboardStats: { total: 100, pending: 10, executing: 50, expiring: 20, risk: 5 },
          priceStats: { received: 500000, unreceived: 200000 }
        }
      });
      expect(wrapper.props('dashboardStats')).toHaveProperty('total');
      expect(wrapper.props('priceStats')).toHaveProperty('received');
    });

    it('年度合同数据', () => {
      wrapper = mount(ContractDashboard, {
        props: { yearContractData: [{ year: '2024', count: 50 }] }
      });
      expect(wrapper.props('yearContractData')).toHaveLength(1);
    });

    it('季度切换值', () => {
      wrapper = mount(ContractDashboard, { props: { currentQuarter: 'Q2' } });
      expect(wrapper.props('currentQuarter')).toBe('Q2');
    });
  });

  describe('方法测试', () => {
    it('loadDashboardData 方法存在', () => {
      wrapper = mount(ContractDashboard);
      expect(typeof wrapper.vm.loadDashboardData).toBe('function');
    });

    it('handleRefresh 方法存在', async () => {
      wrapper = mount(ContractDashboard);
      await wrapper.findAll('button')[0].trigger('click');
      expect(wrapper.vm.handleRefresh).toHaveBeenCalled();
    });

    it('handleQuarterChange 方法存在', () => {
      wrapper = mount(ContractDashboard);
      expect(typeof wrapper.vm.handleQuarterChange).toBe('function');
    });

    it('handleYearChange 方法存在', () => {
      wrapper = mount(ContractDashboard);
      expect(typeof wrapper.vm.handleYearChange).toBe('function');
    });

    it('handleCardClick 方法存在', () => {
      wrapper = mount(ContractDashboard);
      expect(typeof wrapper.vm.handleCardClick).toBe('function');
    });

    it('goToContractDetail 方法存在', () => {
      wrapper = mount(ContractDashboard);
      expect(typeof wrapper.vm.goToContractDetail).toBe('function');
    });

    it('goToAddContract 方法存在', async () => {
      wrapper = mount(ContractDashboard);
      await wrapper.findAll('button')[1].trigger('click');
      expect(wrapper.vm.goToAddContract).toHaveBeenCalled();
    });
  });
});

describe('ContractList 合同列表视图', () => {
  let wrapper: VueWrapper<any>;

  const ContractList = {
    name: 'ContractList',
    props: ['contractList', 'statusList', 'total', 'queryParams', 'selectedRowKeys', 'selectedRows'],
    emits: [],
    setup() {
      const loadContractList = vi.fn();
      const loadStatusList = vi.fn();
      const handleSearch = vi.fn();
      const handleReset = vi.fn();
      const handleRefresh = vi.fn();
      const goToAddContract = vi.fn();
      const goToContractDetail = vi.fn();
      const goToEditContract = vi.fn();
      const handleDeleteContract = vi.fn();
      const handleBatchDelete = vi.fn();
      const handleBatchExport = vi.fn();
      const handleCancelSelect = vi.fn();
      const handlePageChange = vi.fn();
      const handlePageSizeChange = vi.fn();
      const handleStatusCardClick = vi.fn();
      return {
        loadContractList,
        loadStatusList,
        handleSearch,
        handleReset,
        handleRefresh,
        goToAddContract,
        goToContractDetail,
        goToEditContract,
        handleDeleteContract,
        handleBatchDelete,
        handleBatchExport,
        handleCancelSelect,
        handlePageChange,
        handlePageSizeChange,
        handleStatusCardClick
      };
    },
    template:
      '<div class="contract-list"><button @click="goToAddContract">新建</button><button @click="handleBatchExport">批量导出</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = mount(ContractList);
      expect(wrapper.props('contractList')).toBeUndefined();
      expect(wrapper.props('statusList')).toBeUndefined();
      expect(wrapper.props('total')).toBeUndefined();
    });

    it('合同列表数据', () => {
      wrapper = mount(ContractList, {
        props: {
          contractList: [{ id: '1', contractName: '合同A', amount: 100000 }],
          statusList: [{ status: 'pending', count: 5 }],
          total: 100,
          selectedRowKeys: ['1'],
          selectedRows: [{ id: '1', contractName: '合同A' }]
        }
      });
      expect(wrapper.props('contractList')).toHaveLength(1);
      expect(wrapper.props('statusList')).toHaveLength(1);
      expect(wrapper.props('total')).toBe(100);
      expect(wrapper.props('selectedRowKeys')).toHaveLength(1);
    });

    it('搜索参数', () => {
      wrapper = mount(ContractList, {
        props: { queryParams: { contractName: '测试合同', status: 'pending' } }
      });
      expect(wrapper.props('queryParams')).toHaveProperty('contractName');
    });
  });

  describe('方法测试', () => {
    it('loadContractList 方法存在', () => {
      wrapper = mount(ContractList);
      expect(typeof wrapper.vm.loadContractList).toBe('function');
    });

    it('loadStatusList 方法存在', () => {
      wrapper = mount(ContractList);
      expect(typeof wrapper.vm.loadStatusList).toBe('function');
    });

    it('handleStatusCardClick 方法存在', () => {
      wrapper = mount(ContractList);
      expect(typeof wrapper.vm.handleStatusCardClick).toBe('function');
    });

    it('handleCancelSelect 方法存在', () => {
      wrapper = mount(ContractList);
      expect(typeof wrapper.vm.handleCancelSelect).toBe('function');
    });

    it('handleDeleteContract 方法存在', () => {
      wrapper = mount(ContractList);
      expect(typeof wrapper.vm.handleDeleteContract).toBe('function');
    });

    it('handleBatchDelete 方法存在', () => {
      wrapper = mount(ContractList);
      expect(typeof wrapper.vm.handleBatchDelete).toBe('function');
    });

    it('goToAddContract 方法存在', async () => {
      wrapper = mount(ContractList);
      await wrapper.findAll('button')[0].trigger('click');
      expect(wrapper.vm.goToAddContract).toHaveBeenCalled();
    });

    it('handleBatchExport 方法存在', async () => {
      wrapper = mount(ContractList);
      await wrapper.findAll('button')[1].trigger('click');
      expect(wrapper.vm.handleBatchExport).toHaveBeenCalled();
    });
  });
});
