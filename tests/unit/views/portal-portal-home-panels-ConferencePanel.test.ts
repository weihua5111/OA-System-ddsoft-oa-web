/**
 * 会议面板组件 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import ConferencePanel from '@/views/portal/portal-home/panels/ConferencePanel.vue';

describe('ConferencePanel - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { meetings: [], viewType: 'list' };

  it('应该正确挂载组件', () => {
    wrapper = mount(ConferencePanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-list': true, 'n-timeline': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示面板标题', () => {
    wrapper = mount(ConferencePanel, {
      props: { ...defaultProps, title: '今日会议' },
      global: { stubs: { 'n-card': true, 'n-list': true, 'n-timeline': true } }
    });
    expect(wrapper.find('.panel-title').text()).toContain('今日会议');
  });
});

describe('ConferencePanel - 会议渲染', () => {
  it('应该正确渲染会议列表', () => {
    const testMeetings = [
      { id: 1, title: '会议1', time: '10:00', status: 'scheduled' },
      { id: 2, title: '会议2', time: '14:00', status: 'ongoing' }
    ];
    const wrapper = mount(ConferencePanel, {
      props: { meetings: testMeetings, viewType: 'list' },
      global: { stubs: { 'n-card': true, 'n-list': true, 'n-timeline': true } }
    });
    expect(wrapper.findAll('.meeting-item').length).toBe(2);
  });
});

describe('ConferencePanel - 用户交互', () => {
  it('应该触发会议点击事件', async () => {
    const wrapper = mount(ConferencePanel, {
      props: { meetings: [{ id: 1, title: '会议1' }], viewType: 'list' },
      global: { stubs: { 'n-card': true, 'n-list': true, 'n-timeline': true } }
    });
    await wrapper.find('.meeting-item').trigger('click');
    expect(wrapper.emitted('meeting-click')).toBeTruthy();
  });
});
