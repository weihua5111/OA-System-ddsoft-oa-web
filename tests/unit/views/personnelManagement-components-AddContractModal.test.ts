/**
 * 添加合同弹窗 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import AddContractModal from '@/views/personnelManagement/components/AddContractModal.vue';

vi.mock('@/service/api/modules/personnel', () => ({
  createContract: vi.fn()
}));

describe('AddContractModal - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    visible: true,
    employeeId: 1
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(AddContractModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-date-picker': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示弹窗标题', () => {
    wrapper = mount(AddContractModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-date-picker': true } }
    });
    expect(wrapper.find('.n-card-header').text()).toContain('新增合同');
  });
});

describe('AddContractModal - 表单操作', () => {
  it('应该允许输入合同类型', async () => {
    const wrapper = mount(AddContractModal, {
      props: { visible: true, employeeId: 1 },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-date-picker': true } }
    });
    await flushPromises();
    wrapper.vm.formData.contractType = '全职';
    expect(wrapper.vm.formData.contractType).toBe('全职');
  });
});

describe('AddContractModal - 状态管理', () => {
  it('应该正确关闭弹窗', () => {
    const wrapper = mount(AddContractModal, {
      props: { visible: true, employeeId: 1 },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-date-picker': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });
});
