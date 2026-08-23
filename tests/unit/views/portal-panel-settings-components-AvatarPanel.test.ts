/**
 * 头像面板组件 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import AvatarPanel from '@/views/portal/panel-settings/components/AvatarPanel.vue';

describe('AvatarPanel - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { user: { name: '张三', avatar: '/avatar.jpg' } };

  it('应该正确挂载组件', () => {
    wrapper = mount(AvatarPanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-avatar': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示用户头像', () => {
    wrapper = mount(AvatarPanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-avatar': true } }
    });
    expect(wrapper.find('n-avatar').exists()).toBe(true);
  });
});

describe('AvatarPanel - 用户信息', () => {
  it('应该显示用户名称', () => {
    const wrapper = mount(AvatarPanel, {
      props: { user: { name: '张三', avatar: '/avatar.jpg' } },
      global: { stubs: { 'n-card': true, 'n-avatar': true } }
    });
    expect(wrapper.find('.user-name').text()).toBe('张三');
  });
});

describe('AvatarPanel - 用户交互', () => {
  it('应该触发头像点击事件', async () => {
    const wrapper = mount(AvatarPanel, {
      props: { user: { name: '张三', avatar: '/avatar.jpg' } },
      global: { stubs: { 'n-card': true, 'n-avatar': true } }
    });
    await wrapper.find('n-avatar').trigger('click');
    expect(wrapper.emitted('avatar-click')).toBeTruthy();
  });
});
