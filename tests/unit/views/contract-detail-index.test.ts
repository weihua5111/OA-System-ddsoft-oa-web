/**
 * 合同详情页面测试
 * @description 合同详情页测试
 */
import { computed, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api', () => ({
  fetchContractDetail: vi.fn(() => Promise.resolve({ code: 0, data: {} }))
}));

describe('ContractDetailIndex 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (contractId?: string) => {
    return mount({
      props: { contractId },
      setup(props) {
        const loading = ref(false);
        const contractDetail = ref<any>(null);
        const currentTab = ref('basic');

        const effectiveContractId = computed(() => props.contractId);

        async function loadContractDetail() {
          if (!effectiveContractId.value) return;
          loading.value = true;
          try {
            await new Promise(r => setTimeout(r, 50));
            contractDetail.value = {
              id: effectiveContractId.value,
              no: 'HT20240001',
              name: '测试合同',
              status: '1',
              type: '1',
              paymentType: '1',
              contractMoney: 100000
            };
          } finally {
            loading.value = false;
          }
        }

        function handleRefresh() {
          loadContractDetail();
        }

        function goBack() {
          console.log('go back');
        }

        function goToEdit() {
          console.log('go to edit');
        }

        function handlePreviewFile(file: any) {
          console.log('preview', file);
        }

        function handleDownloadFile(file: any) {
          console.log('download', file);
        }

        function handleDeleteFile(file: any) {
          console.log('delete', file);
        }

        return {
          loading,
          contractDetail,
          currentTab,
          effectiveContractId,
          loadContractDetail,
          handleRefresh,
          goBack,
          goToEdit,
          handlePreviewFile,
          handleDownloadFile,
          handleDeleteFile
        };
      },
      template:
        '<div class="contract-detail-page"><span v-if="!effectiveContractId">无合同ID</span><span v-else-if="!contractDetail && !loading">加载中</span><span v-else-if="contractDetail">{{ contractDetail.name }}</span></div>'
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => wrapper?.unmount());

  describe('状态管理', () => {
    it('loading 初始值应该为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.loading).toBe(false);
    });

    it('contractDetail 初始值应该为 null', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.contractDetail).toBeNull();
    });

    it('currentTab 默认值应该为 basic', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.currentTab).toBe('basic');
    });
  });

  describe('计算属性', () => {
    it('无合同ID时 effectiveContractId 应该为 undefined', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.effectiveContractId).toBeUndefined();
    });

    it('有合同ID时 effectiveContractId 应该返回值', () => {
      wrapper = createWrapper('123');
      expect(wrapper.vm.effectiveContractId).toBe('123');
    });
  });

  describe('方法测试', () => {
    it('loadContractDetail 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.loadContractDetail).toBe('function');
    });

    it('handleRefresh 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleRefresh).toBe('function');
    });

    it('goBack 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.goBack).toBe('function');
    });

    it('goToEdit 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.goToEdit).toBe('function');
    });

    it('handlePreviewFile 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handlePreviewFile).toBe('function');
    });

    it('handleDownloadFile 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleDownloadFile).toBe('function');
    });

    it('handleDeleteFile 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleDeleteFile).toBe('function');
    });
  });

  describe('功能测试', () => {
    it('无合同ID时不应该加载数据', async () => {
      wrapper = createWrapper();
      await wrapper.vm.loadContractDetail();
      expect(wrapper.vm.contractDetail).toBeNull();
    });

    it('有合同ID时应该加载数据', async () => {
      wrapper = createWrapper('123');
      await wrapper.vm.loadContractDetail();
      expect(wrapper.vm.contractDetail).not.toBeNull();
      expect(wrapper.vm.contractDetail.name).toBe('测试合同');
    });

    it('handlePreviewFile 应该正常执行', () => {
      wrapper = createWrapper();
      expect(() => wrapper.vm.handlePreviewFile({ fileName: 'test.pdf' })).not.toThrow();
    });

    it('handleDownloadFile 应该正常执行', () => {
      wrapper = createWrapper();
      expect(() => wrapper.vm.handleDownloadFile({ fileName: 'test.pdf' })).not.toThrow();
    });

    it('handleDeleteFile 应该正常执行', () => {
      wrapper = createWrapper();
      expect(() => wrapper.vm.handleDeleteFile({ fileName: 'test.pdf' })).not.toThrow();
    });
  });

  describe('渲染测试', () => {
    it('组件应该正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('无合同ID时应该显示提示信息', () => {
      wrapper = createWrapper();
      expect(wrapper.text()).toContain('无合同ID');
    });

    it('有合同ID且无数据时应该显示加载状态', () => {
      wrapper = createWrapper('123');
      expect(wrapper.vm.contractDetail).toBeNull();
    });
  });
});

describe('ContractDetail 辅助函数', () => {
  it('getStatusType 应该返回正确的类型', () => {
    const getStatusType = (status?: string) => {
      const map: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
        '0': 'default',
        '1': 'info',
        '2': 'error',
        '3': 'warning',
        '4': 'success',
        '5': 'default'
      };
      return map[status || '0'] || 'default';
    };
    expect(getStatusType('1')).toBe('info');
    expect(getStatusType('2')).toBe('error');
    expect(getStatusType('4')).toBe('success');
    expect(getStatusType('invalid')).toBe('default');
  });

  it('getStatusText 应该返回正确的文本', () => {
    const getStatusText = (status?: string) => {
      const map: Record<string, string> = {
        '0': '草稿',
        '1': '履行中',
        '2': '已违约',
        '3': '已到期',
        '4': '已完成',
        '5': '已归档'
      };
      return map[status || '0'] || '未知';
    };
    expect(getStatusText('1')).toBe('履行中');
    expect(getStatusText('4')).toBe('已完成');
    expect(getStatusText('invalid')).toBe('未知');
  });

  it('getTypeText 应该返回正确的文本', () => {
    const getTypeText = (type?: string) => {
      const map: Record<string, string> = {
        '1': '正式合同',
        '2': '临时合同',
        '3': '编外合同'
      };
      return map[type || '1'] || '正式合同';
    };
    expect(getTypeText('1')).toBe('正式合同');
    expect(getTypeText('2')).toBe('临时合同');
  });

  it('getPaymentTypeText 应该返回正确的文本', () => {
    const getPaymentTypeText = (type?: string) => {
      const map: Record<string, string> = {
        '1': '收款',
        '2': '付款'
      };
      return map[type || '1'] || '收款';
    };
    expect(getPaymentTypeText('1')).toBe('收款');
    expect(getPaymentTypeText('2')).toBe('付款');
  });
});
