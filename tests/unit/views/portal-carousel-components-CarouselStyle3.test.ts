/**
 * 轮播图样式3 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import CarouselStyle3 from '@/views/portal/carousel/components/CarouselStyle3.vue';

describe('CarouselStyle3 - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    images: [],
    playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
    height: 400
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(CarouselStyle3, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该渲染轮播容器', () => {
    wrapper = mount(CarouselStyle3, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.find('.carousel-style3').exists()).toBe(true);
  });

  it('应该显示空状态占位符', () => {
    wrapper = mount(CarouselStyle3, {
      props: { ...defaultProps, images: [] },
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.find('.empty-placeholder').exists()).toBe(true);
  });
});

describe('CarouselStyle3 - 图片渲染', () => {
  const defaultProps = {
    images: [
      { id: 1, url: '/image1.jpg', description: '图片1' },
      { id: 2, url: '/image2.jpg', description: '图片2' }
    ],
    playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
    height: 400
  };

  it('应该渲染轮播项数量', () => {
    const wrapper = mount(CarouselStyle3, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.findAll('.carousel-item-content').length).toBe(2);
  });

  it('应该渲染图片描述', () => {
    const wrapper = mount(CarouselStyle3, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.find('.carousel-desc').text()).toBe('图片1');
  });
});

describe('CarouselStyle3 - 用户交互', () => {
  const defaultProps = {
    images: [{ id: 1, url: '/image1.jpg', description: '图片1' }],
    playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
    height: 400
  };

  it('应该触发点击事件', async () => {
    const wrapper = mount(CarouselStyle3, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    await wrapper.find('.carousel-item-content').trigger('click');
    expect(wrapper.emitted('click')).toBeTruthy();
  });
});

describe('CarouselStyle3 - 播放设置', () => {
  it('应该正确应用自动播放设置', () => {
    const props = {
      images: [{ id: 1, url: '/image1.jpg' }],
      playSettings: { autoPlay: false, displayTime: 5000, transitionSpeed: 0.5 },
      height: 400
    };
    const wrapper = mount(CarouselStyle3, {
      props,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.vm.playSettings.autoPlay).toBe(false);
  });
});

describe('CarouselStyle3 - 工具函数', () => {
  it('应该正确处理HTTP URL', () => {
    const wrapper = mount(CarouselStyle3, {
      props: {
        images: [],
        playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
        height: 400
      },
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    const url = wrapper.vm.getImageUrl('https://example.com/image.jpg');
    expect(url).toBe('https://example.com/image.jpg');
  });

  it('应该正确处理相对路径', () => {
    const wrapper = mount(CarouselStyle3, {
      props: {
        images: [],
        playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
        height: 400
      },
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    const url = wrapper.vm.getImageUrl('upload/test.jpg');
    expect(url).toBe('/api/upload/test.jpg');
  });
});
