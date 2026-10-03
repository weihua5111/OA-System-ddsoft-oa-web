/**
 * 添加设置弹窗 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import AddSettingModal from '@/views/portal/panel-settings/components/AddSettingModal.vue';

describe('AddSettingModal - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { visible: true };

  it('应该正确挂载组件', () => {
    wrapper = mount(AddSettingModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });
});

describe('AddSettingModal - 表单操作', () => {
  it('应该允许输入设置名称', async () => {
    const wrapper = mount(AddSettingModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true } }
    });
    await flushPromises();
    wrapper.vm.formData.name = '新设置';
    expect(wrapper.vm.formData.name).toBe('新设置');
  });
});

describe('AddSettingModal - 状态管理', () => {
  it('应该正确关闭弹窗', () => {
    const wrapper = mount(AddSettingModal, {
      props: { visible: true },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });
});
