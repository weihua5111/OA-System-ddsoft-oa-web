/**
 * 栏目面板组件 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import ColumnPanel from '@/views/portal/panel-settings/components/ColumnPanel.vue';

describe('ColumnPanel - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { columns: [], category: 'news' };

  it('应该正确挂载组件', () => {
    wrapper = mount(ColumnPanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-tabs': true, 'n-tab-pane': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示栏目面板', () => {
    wrapper = mount(ColumnPanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-tabs': true, 'n-tab-pane': true } }
    });
    expect(wrapper.find('.column-panel').exists()).toBe(true);
  });
});

describe('ColumnPanel - 栏目渲染', () => {
  it('应该正确渲染栏目列表', () => {
    const testColumns = [
      { id: 1, name: '栏目1', articleCount: 10 },
      { id: 2, name: '栏目2', articleCount: 20 }
    ];
    const wrapper = mount(ColumnPanel, {
      props: { columns: testColumns, category: 'news' },
      global: { stubs: { 'n-card': true, 'n-tabs': true, 'n-tab-pane': true } }
    });
    expect(wrapper.findAll('.column-item').length).toBe(2);
  });
});

describe('ColumnPanel - 用户交互', () => {
  it('应该触发栏目点击事件', async () => {
    const wrapper = mount(ColumnPanel, {
      props: { columns: [{ id: 1, name: '栏目1' }], category: 'news' },
      global: { stubs: { 'n-card': true, 'n-tabs': true, 'n-tab-pane': true } }
    });
    await wrapper.find('.column-item').trigger('click');
    expect(wrapper.emitted('column-click')).toBeTruthy();
  });
});
