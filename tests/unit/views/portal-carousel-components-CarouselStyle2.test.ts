/**
 * 轮播图样式2 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import CarouselStyle2 from '@/views/portal/carousel/components/CarouselStyle2.vue';

describe('CarouselStyle2 - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    images: [],
    playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
    height: 400
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(CarouselStyle2, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该渲染轮播容器', () => {
    wrapper = mount(CarouselStyle2, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.find('.carousel-style2').exists()).toBe(true);
  });

  it('应该显示空状态占位符', () => {
    wrapper = mount(CarouselStyle2, {
      props: { ...defaultProps, images: [] },
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.find('.empty-placeholder').exists()).toBe(true);
  });
});

describe('CarouselStyle2 - 图片渲染', () => {
  const defaultProps = {
    images: [
      { id: 1, url: '/image1.jpg', description: '图片1' },
      { id: 2, url: '/image2.jpg', description: '图片2' }
    ],
    playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
    height: 400
  };

  it('应该渲染轮播项数量', () => {
    const wrapper = mount(CarouselStyle2, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.findAll('.carousel-item-content').length).toBe(2);
  });

  it('应该渲染图片描述', () => {
    const wrapper = mount(CarouselStyle2, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.find('.carousel-desc').text()).toBe('图片1');
  });
});

describe('CarouselStyle2 - 用户交互', () => {
  const defaultProps = {
    images: [{ id: 1, url: '/image1.jpg', description: '图片1' }],
    playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
    height: 400
  };

  it('应该触发点击事件', async () => {
    const wrapper = mount(CarouselStyle2, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    await wrapper.find('.carousel-item-content').trigger('click');
    expect(wrapper.emitted('click')).toBeTruthy();
  });
});

describe('CarouselStyle2 - 播放设置', () => {
  it('应该正确应用自动播放设置', () => {
    const props = {
      images: [{ id: 1, url: '/image1.jpg' }],
      playSettings: { autoPlay: false, displayTime: 5000, transitionSpeed: 0.5 },
      height: 400
    };
    const wrapper = mount(CarouselStyle2, {
      props,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.vm.playSettings.autoPlay).toBe(false);
  });
});

describe('CarouselStyle2 - 工具函数', () => {
  it('应该正确处理HTTP URL', () => {
    const wrapper = mount(CarouselStyle2, {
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
    const wrapper = mount(CarouselStyle2, {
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
