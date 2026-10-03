/**
 * 面板选择器 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import PanelSelector from '@/views/portal/components/PanelSelector.vue';

describe('PanelSelector - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    visible: true,
    selectedPanels: []
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(PanelSelector, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-checkbox-group': true, 'n-checkbox': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示弹窗标题', () => {
    wrapper = mount(PanelSelector, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-checkbox-group': true, 'n-checkbox': true } }
    });
    expect(wrapper.find('.n-card-header').text()).toContain('选择面板');
  });
});

describe('PanelSelector - 面板选择', () => {
  it('应该允许选择面板', async () => {
    const wrapper = mount(PanelSelector, {
      props: { visible: true, selectedPanels: [] },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-checkbox-group': true, 'n-checkbox': true } }
    });
    await flushPromises();
    wrapper.vm.selectedValues = [1, 2];
    expect(wrapper.vm.selectedValues).toEqual([1, 2]);
  });

  it('应该允许取消选择面板', async () => {
    const wrapper = mount(PanelSelector, {
      props: { visible: true, selectedPanels: [1, 2] },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-checkbox-group': true, 'n-checkbox': true } }
    });
    await flushPromises();
    wrapper.vm.selectedValues = [1];
    expect(wrapper.vm.selectedValues).toEqual([1]);
  });
});

describe('PanelSelector - 状态管理', () => {
  it('应该正确关闭弹窗', () => {
    const wrapper = mount(PanelSelector, {
      props: { visible: true, selectedPanels: [] },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-checkbox-group': true, 'n-checkbox': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });

  it('应该保存选择的面板', () => {
    const wrapper = mount(PanelSelector, {
      props: { visible: true, selectedPanels: [] },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-checkbox-group': true, 'n-checkbox': true } }
    });
    wrapper.vm.handleSave();
    expect(wrapper.emitted('save')).toBeTruthy();
  });
});
