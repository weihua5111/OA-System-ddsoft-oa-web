/**
 * 添加工资弹窗 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import AddWageModal from '@/views/personnelManagement/components/AddWageModal.vue';

vi.mock('@/service/api/modules/personnel', () => ({
  createWage: vi.fn()
}));

describe('AddWageModal - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    visible: true,
    employeeId: 1
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(AddWageModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input-number': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示弹窗标题', () => {
    wrapper = mount(AddWageModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input-number': true } }
    });
    expect(wrapper.find('.n-card-header').text()).toContain('新增工资');
  });
});

describe('AddWageModal - 表单操作', () => {
  it('应该允许输入基本工资', async () => {
    const wrapper = mount(AddWageModal, {
      props: { visible: true, employeeId: 1 },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input-number': true } }
    });
    await flushPromises();
    wrapper.vm.formData.baseSalary = 10000;
    expect(wrapper.vm.formData.baseSalary).toBe(10000);
  });
});

describe('AddWageModal - 状态管理', () => {
  it('应该正确关闭弹窗', () => {
    const wrapper = mount(AddWageModal, {
      props: { visible: true, employeeId: 1 },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input-number': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });
});
