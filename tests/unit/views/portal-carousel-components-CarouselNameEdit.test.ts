/**
 * 轮播图名称编辑 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import CarouselNameEdit from '@/views/portal/carousel/components/CarouselNameEdit.vue';

describe('CarouselNameEdit - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    visible: true,
    row: null
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(CarouselNameEdit, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-button': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示弹窗标题', () => {
    wrapper = mount(CarouselNameEdit, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-button': true } }
    });
    expect(wrapper.find('.n-card-header').text()).toContain('编辑');
  });
});

describe('CarouselNameEdit - 表单操作', () => {
  it('应该允许输入轮播图名称', async () => {
    const wrapper = mount(CarouselNameEdit, {
      props: { visible: true, row: null },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    wrapper.vm.formData.name = '新轮播图';
    expect(wrapper.vm.formData.name).toBe('新轮播图');
  });

  it('应该允许输入轮播图描述', async () => {
    const wrapper = mount(CarouselNameEdit, {
      props: { visible: true, row: null },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    wrapper.vm.formData.description = '轮播图描述';
    expect(wrapper.vm.formData.description).toBe('轮播图描述');
  });
});

describe('CarouselNameEdit - 状态管理', () => {
  it('应该默认提交状态为false', () => {
    const wrapper = mount(CarouselNameEdit, {
      props: { visible: true, row: null },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-button': true } }
    });
    expect(wrapper.vm.submitting).toBe(false);
  });

  it('应该正确关闭弹窗', () => {
    const wrapper = mount(CarouselNameEdit, {
      props: { visible: true, row: null },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-button': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });
});
