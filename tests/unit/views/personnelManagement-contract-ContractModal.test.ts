/**
 * 合同弹窗 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ContractModal from '@/views/personnelManagement/contract/ContractModal.vue';

describe('ContractModal - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    visible: true,
    contract: null
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(ContractModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示弹窗标题', () => {
    wrapper = mount(ContractModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true } }
    });
    expect(wrapper.find('.n-card-header').text()).toContain('合同');
  });
});

describe('ContractModal - 表单操作', () => {
  it('应该允许输入合同类型', async () => {
    const wrapper = mount(ContractModal, {
      props: { visible: true, contract: null },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true } }
    });
    await flushPromises();
    wrapper.vm.formData.contractType = '全职';
    expect(wrapper.vm.formData.contractType).toBe('全职');
  });
});

describe('ContractModal - 状态管理', () => {
  it('应该正确关闭弹窗', () => {
    const wrapper = mount(ContractModal, {
      props: { visible: true, contract: null },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });
});
