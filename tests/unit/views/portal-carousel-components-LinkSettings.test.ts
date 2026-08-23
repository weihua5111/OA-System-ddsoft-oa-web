/**
 * 链接设置 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import LinkSettings from '@/views/portal/carousel/components/LinkSettings.vue';

describe('LinkSettings - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    visible: true,
    linkData: null
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(LinkSettings, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-select': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示弹窗标题', () => {
    wrapper = mount(LinkSettings, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-select': true } }
    });
    expect(wrapper.find('.n-card-header').text()).toContain('链接');
  });
});

describe('LinkSettings - 表单操作', () => {
  it('应该允许输入链接地址', async () => {
    const wrapper = mount(LinkSettings, {
      props: { visible: true, linkData: null },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-select': true } }
    });
    await flushPromises();
    wrapper.vm.formData.linkUrl = 'https://example.com';
    expect(wrapper.vm.formData.linkUrl).toBe('https://example.com');
  });

  it('应该允许选择跳转方式', async () => {
    const wrapper = mount(LinkSettings, {
      props: { visible: true, linkData: null },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-select': true } }
    });
    await flushPromises();
    wrapper.vm.formData.target = '_blank';
    expect(wrapper.vm.formData.target).toBe('_blank');
  });
});

describe('LinkSettings - 状态管理', () => {
  it('应该正确关闭弹窗', () => {
    const wrapper = mount(LinkSettings, {
      props: { visible: true, linkData: null },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-select': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });

  it('应该保存链接设置', () => {
    const wrapper = mount(LinkSettings, {
      props: { visible: true, linkData: null },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-select': true } }
    });
    wrapper.vm.handleSave();
    expect(wrapper.emitted('save')).toBeTruthy();
  });
});
