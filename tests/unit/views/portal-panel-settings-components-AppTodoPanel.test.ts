/**
 * 待办面板组件 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import AppTodoPanel from '@/views/portal/panel-settings/components/AppTodoPanel.vue';

describe('AppTodoPanel - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { todos: [] };

  it('应该正确挂载组件', () => {
    wrapper = mount(AppTodoPanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-list': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示面板标题', () => {
    wrapper = mount(AppTodoPanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-list': true } }
    });
    expect(wrapper.find('.panel-title').text()).toContain('待办');
  });
});

describe('AppTodoPanel - 待办渲染', () => {
  it('应该正确渲染待办列表', () => {
    const testTodos = [
      { id: 1, title: '待办1', completed: false },
      { id: 2, title: '待办2', completed: true }
    ];
    const wrapper = mount(AppTodoPanel, {
      props: { todos: testTodos },
      global: { stubs: { 'n-card': true, 'n-list': true } }
    });
    expect(wrapper.findAll('.todo-item').length).toBe(2);
  });
});

describe('AppTodoPanel - 用户交互', () => {
  it('应该触发待办点击事件', async () => {
    const wrapper = mount(AppTodoPanel, {
      props: { todos: [{ id: 1, title: '待办1' }] },
      global: { stubs: { 'n-card': true, 'n-list': true } }
    });
    await wrapper.find('.todo-item').trigger('click');
    expect(wrapper.emitted('todo-click')).toBeTruthy();
  });
});
