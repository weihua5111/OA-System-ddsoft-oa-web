/**
 * 消息面板组件 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import MessagePanel from '@/views/portal/panel-settings/components/MessagePanel.vue';

describe('MessagePanel - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { messages: [], unreadCount: 0 };

  it('应该正确挂载组件', () => {
    wrapper = mount(MessagePanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-badge': true, 'n-list': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示消息面板', () => {
    wrapper = mount(MessagePanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-badge': true, 'n-list': true } }
    });
    expect(wrapper.find('.message-panel').exists()).toBe(true);
  });
});

describe('MessagePanel - 消息渲染', () => {
  it('应该正确渲染消息列表', () => {
    const testMessages = [
      { id: 1, title: '消息1', read: false },
      { id: 2, title: '消息2', read: true }
    ];
    const wrapper = mount(MessagePanel, {
      props: { messages: testMessages, unreadCount: 1 },
      global: { stubs: { 'n-card': true, 'n-badge': true, 'n-list': true } }
    });
    expect(wrapper.findAll('.message-item').length).toBe(2);
  });

  it('应该显示未读数量徽章', () => {
    const wrapper = mount(MessagePanel, {
      props: { messages: [], unreadCount: 5 },
      global: { stubs: { 'n-card': true, 'n-badge': true, 'n-list': true } }
    });
    expect(wrapper.find('n-badge').exists()).toBe(true);
  });
});

describe('MessagePanel - 用户交互', () => {
  it('应该触发消息点击事件', async () => {
    const wrapper = mount(MessagePanel, {
      props: { messages: [{ id: 1, title: '消息1' }], unreadCount: 0 },
      global: { stubs: { 'n-card': true, 'n-badge': true, 'n-list': true } }
    });
    await wrapper.find('.message-item').trigger('click');
    expect(wrapper.emitted('message-click')).toBeTruthy();
  });
});
