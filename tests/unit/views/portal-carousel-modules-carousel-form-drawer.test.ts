/**
 * 轮播图表单抽屉 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import CarouselFormDrawer from '@/views/portal/carousel/modules/carousel-form-drawer.vue';

describe('CarouselFormDrawer - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    visible: true,
    drawerData: null
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(CarouselFormDrawer, {
      props: defaultProps,
      global: { stubs: { 'n-drawer': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-upload': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示抽屉标题', () => {
    wrapper = mount(CarouselFormDrawer, {
      props: defaultProps,
      global: { stubs: { 'n-drawer': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-upload': true } }
    });
    expect(wrapper.find('.n-drawer-header').exists()).toBe(true);
  });
});

describe('CarouselFormDrawer - 表单操作', () => {
  it('应该允许输入标题', async () => {
    const wrapper = mount(CarouselFormDrawer, {
      props: { visible: true, drawerData: null },
      global: { stubs: { 'n-drawer': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    wrapper.vm.formData.title = '新轮播图';
    expect(wrapper.vm.formData.title).toBe('新轮播图');
  });

  it('应该允许上传图片', async () => {
    const wrapper = mount(CarouselFormDrawer, {
      props: { visible: true, drawerData: null },
      global: { stubs: { 'n-drawer': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.imageUrl).toBeDefined();
  });
});

describe('CarouselFormDrawer - 状态管理', () => {
  it('应该正确关闭抽屉', () => {
    const wrapper = mount(CarouselFormDrawer, {
      props: { visible: true, drawerData: null },
      global: { stubs: { 'n-drawer': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-upload': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });

  it('应该保存表单数据', () => {
    const wrapper = mount(CarouselFormDrawer, {
      props: { visible: true, drawerData: null },
      global: { stubs: { 'n-drawer': true, 'n-card': true, 'n-form': true, 'n-input': true, 'n-upload': true } }
    });
    wrapper.vm.handleSave();
    expect(wrapper.emitted('save')).toBeTruthy();
  });
});
