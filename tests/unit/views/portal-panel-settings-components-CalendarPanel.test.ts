/**
 * 日历面板组件 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import CalendarPanel from '@/views/portal/panel-settings/components/CalendarPanel.vue';

describe('CalendarPanel - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { events: [], viewType: 'month' };

  it('应该正确挂载组件', () => {
    wrapper = mount(CalendarPanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-calendar': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示日历面板', () => {
    wrapper = mount(CalendarPanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-calendar': true } }
    });
    expect(wrapper.find('.calendar-panel').exists()).toBe(true);
  });
});

describe('CalendarPanel - 日历事件', () => {
  it('应该正确渲染事件标记', () => {
    const testEvents = [
      { id: 1, date: '2024-01-01', title: '事件1' },
      { id: 2, date: '2024-01-02', title: '事件2' }
    ];
    const wrapper = mount(CalendarPanel, {
      props: { events: testEvents, viewType: 'month' },
      global: { stubs: { 'n-card': true, 'n-calendar': true } }
    });
    expect(wrapper.findAll('.event-marker').length).toBe(2);
  });
});

describe('CalendarPanel - 用户交互', () => {
  it('应该触发日期点击事件', async () => {
    const wrapper = mount(CalendarPanel, {
      props: { events: [], viewType: 'month' },
      global: { stubs: { 'n-card': true, 'n-calendar': true } }
    });
    await wrapper.find('.calendar-day').trigger('click');
    expect(wrapper.emitted('date-click')).toBeTruthy();
  });
});
