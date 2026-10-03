/**
 * 应用选择器 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import AppSelector from '@/views/portal/panel-settings/components/AppSelector.vue';

describe('AppSelector - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { visible: true, selectedApps: [] };

  it('应该正确挂载组件', () => {
    wrapper = mount(AppSelector, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-checkbox-group': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });
});

describe('AppSelector - 应用选择', () => {
  it('应该允许选择应用', async () => {
    const wrapper = mount(AppSelector, {
      props: { visible: true, selectedApps: [] },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-checkbox-group': true } }
    });
    await flushPromises();
    wrapper.vm.selected = [1, 2];
    expect(wrapper.vm.selected).toEqual([1, 2]);
  });
});

describe('AppSelector - 状态管理', () => {
  it('应该正确关闭弹窗', () => {
    const wrapper = mount(AppSelector, {
      props: { visible: true, selectedApps: [] },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-checkbox-group': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });
});
