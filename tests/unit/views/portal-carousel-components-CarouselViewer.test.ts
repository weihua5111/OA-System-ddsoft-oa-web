/**
 * 轮播图查看器 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import CarouselViewer from '@/views/portal/carousel/components/CarouselViewer.vue';

describe('CarouselViewer - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    images: [],
    currentIndex: 0
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(CarouselViewer, {
      props: defaultProps,
      global: { stubs: { 'n-image': true, 'n-button': true, 'n-icon': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示空状态', () => {
    wrapper = mount(CarouselViewer, {
      props: { ...defaultProps, images: [] },
      global: { stubs: { 'n-image': true, 'n-button': true, 'n-icon': true } }
    });
    expect(wrapper.find('.empty-state').exists()).toBe(true);
  });
});

describe('CarouselViewer - 图片导航', () => {
  const defaultProps = {
    images: [
      { id: 1, url: '/image1.jpg' },
      { id: 2, url: '/image2.jpg' },
      { id: 3, url: '/image3.jpg' }
    ],
    currentIndex: 0
  };

  it('应该显示当前图片', () => {
    const wrapper = mount(CarouselViewer, {
      props: defaultProps,
      global: { stubs: { 'n-image': true, 'n-button': true, 'n-icon': true } }
    });
    expect(wrapper.vm.currentImage).toEqual(defaultProps.images[0]);
  });

  it('应该正确切换到下一张图片', async () => {
    const wrapper = mount(CarouselViewer, {
      props: defaultProps,
      global: { stubs: { 'n-image': true, 'n-button': true, 'n-icon': true } }
    });
    await wrapper.vm.nextImage();
    expect(wrapper.vm.currentIndex).toBe(1);
  });

  it('应该正确切换到上一张图片', async () => {
    const wrapper = mount(CarouselViewer, {
      props: { ...defaultProps, currentIndex: 1 },
      global: { stubs: { 'n-image': true, 'n-button': true, 'n-icon': true } }
    });
    await wrapper.vm.prevImage();
    expect(wrapper.vm.currentIndex).toBe(0);
  });

  it('应该正确循环到最后一张图片', async () => {
    const wrapper = mount(CarouselViewer, {
      props: { ...defaultProps, currentIndex: 2 },
      global: { stubs: { 'n-image': true, 'n-button': true, 'n-icon': true } }
    });
    await wrapper.vm.nextImage();
    expect(wrapper.vm.currentIndex).toBe(0);
  });

  it('应该正确循环到第一张图片', async () => {
    const wrapper = mount(CarouselViewer, {
      props: defaultProps,
      global: { stubs: { 'n-image': true, 'n-button': true, 'n-icon': true } }
    });
    await wrapper.vm.prevImage();
    expect(wrapper.vm.currentIndex).toBe(2);
  });
});

describe('CarouselViewer - 用户交互', () => {
  const defaultProps = {
    images: [{ id: 1, url: '/image1.jpg' }],
    currentIndex: 0
  };

  it('应该触发关闭事件', async () => {
    const wrapper = mount(CarouselViewer, {
      props: defaultProps,
      global: { stubs: { 'n-image': true, 'n-button': true, 'n-icon': true } }
    });
    await wrapper.find('.close-btn').trigger('click');
    expect(wrapper.emitted('close')).toBeTruthy();
  });
});
