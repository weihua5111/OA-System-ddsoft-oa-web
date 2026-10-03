/**
 * 业务面板组件 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import BusinessPanel from '@/views/portal/portal-home/panels/BusinessPanel.vue';

describe('BusinessPanel - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { data: {}, config: {} };

  it('应该正确挂载组件', () => {
    wrapper = mount(BusinessPanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-statistic': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示面板标题', () => {
    wrapper = mount(BusinessPanel, {
      props: { ...defaultProps, config: { title: '业务统计' } },
      global: { stubs: { 'n-card': true, 'n-statistic': true } }
    });
    expect(wrapper.find('.panel-title').text()).toContain('业务统计');
  });
});

describe('BusinessPanel - 数据渲染', () => {
  it('应该正确渲染统计数据', () => {
    const wrapper = mount(BusinessPanel, {
      props: {
        data: { sales: 1000, orders: 50 },
        config: { title: '业务统计' }
      },
      global: { stubs: { 'n-card': true, 'n-statistic': true } }
    });
    expect(wrapper.findAll('.statistic-item').length).toBe(2);
  });
});

describe('BusinessPanel - 用户交互', () => {
  it('应该触发面板点击事件', async () => {
    const wrapper = mount(BusinessPanel, {
      props: { data: {}, config: {} },
      global: { stubs: { 'n-card': true, 'n-statistic': true } }
    });
    await wrapper.find('.panel-content').trigger('click');
    expect(wrapper.emitted('panel-click')).toBeTruthy();
  });
});
