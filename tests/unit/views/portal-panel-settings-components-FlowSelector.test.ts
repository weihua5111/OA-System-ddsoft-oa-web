/**
 * 流程选择器 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import FlowSelector from '@/views/portal/panel-settings/components/FlowSelector.vue';

describe('FlowSelector - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { visible: true, selectedFlows: [] };

  it('应该正确挂载组件', () => {
    wrapper = mount(FlowSelector, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-tree': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示弹窗标题', () => {
    wrapper = mount(FlowSelector, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-tree': true } }
    });
    expect(wrapper.find('.n-card-header').text()).toContain('流程');
  });
});

describe('FlowSelector - 流程选择', () => {
  it('应该正确渲染流程树', () => {
    const testFlows = [
      { id: 1, name: '流程1', children: [{ id: 2, name: '子流程' }] }
    ];
    const wrapper = mount(FlowSelector, {
      props: { visible: true, selectedFlows: [], flows: testFlows },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-tree': true } }
    });
    expect(wrapper.find('n-tree').exists()).toBe(true);
  });
});

describe('FlowSelector - 状态管理', () => {
  it('应该正确关闭弹窗', () => {
    const wrapper = mount(FlowSelector, {
      props: { visible: true, selectedFlows: [] },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-tree': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });
});
