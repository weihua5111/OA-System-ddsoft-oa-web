/**
 * 轮播图样式1 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import CarouselStyle1 from '@/views/portal/carousel/components/CarouselStyle1.vue';

describe('CarouselStyle1 - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    images: [],
    playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
    height: 400
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(CarouselStyle1, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该渲染轮播容器', () => {
    wrapper = mount(CarouselStyle1, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.find('.carousel-style1').exists()).toBe(true);
  });

  it('应该显示空状态占位符', () => {
    wrapper = mount(CarouselStyle1, {
      props: { ...defaultProps, images: [] },
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.find('.empty-placeholder').exists()).toBe(true);
  });

  it('应该隐藏空状态占位符当有图片时', () => {
    wrapper = mount(CarouselStyle1, {
      props: {
        ...defaultProps,
        images: [{ id: 1, url: '/test.jpg', description: '测试' }]
      },
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.find('.empty-placeholder').exists()).toBe(false);
  });
});

describe('CarouselStyle1 - 图片渲染', () => {
  const defaultProps = {
    images: [
      { id: 1, url: '/image1.jpg', description: '图片1' },
      { id: 2, url: '/image2.jpg', description: '图片2' }
    ],
    playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
    height: 400
  };

  it('应该渲染轮播项数量', () => {
    const wrapper = mount(CarouselStyle1, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.findAll('n-carousel-item, .carousel-item-content').length).toBe(2);
  });

  it('应该渲染图片描述', () => {
    const wrapper = mount(CarouselStyle1, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.find('.carousel-desc').text()).toBe('图片1');
  });

  it('应该隐藏描述当不显示时', () => {
    const props = {
      ...defaultProps,
      images: [{ id: 1, url: '/image1.jpg', description: '测试', showDescription: false }]
    };
    const wrapper = mount(CarouselStyle1, {
      props,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.find('.carousel-desc').exists()).toBe(false);
  });
});

describe('CarouselStyle1 - 用户交互', () => {
  const defaultProps = {
    images: [{ id: 1, url: '/image1.jpg', description: '图片1' }],
    playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
    height: 400
  };

  it('应该触发点击事件', async () => {
    const wrapper = mount(CarouselStyle1, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    await wrapper.find('.carousel-item-content').trigger('click');
    expect(wrapper.emitted('click')).toBeTruthy();
  });

  it('应该触发带链接的点击事件', async () => {
    const props = {
      ...defaultProps,
      images: [{ id: 1, url: '/image1.jpg', link: 'https://example.com', openMode: 'new' }]
    };
    const wrapper = mount(CarouselStyle1, {
      props,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    const openStub = vi.fn();
    window.open = openStub;
    await wrapper.find('.carousel-item-content').trigger('click');
    expect(openStub).toHaveBeenCalledWith('https://example.com', '_blank');
  });

  it('应该触发当前索引变化事件', async () => {
    const wrapper = mount(CarouselStyle1, {
      props: defaultProps,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.vm.currentIndex).toBe(0);
  });
});

describe('CarouselStyle1 - 播放设置', () => {
  it('应该正确应用自动播放设置', () => {
    const props = {
      images: [{ id: 1, url: '/image1.jpg' }],
      playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
      height: 400
    };
    const wrapper = mount(CarouselStyle1, {
      props,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.vm.playSettings.autoPlay).toBe(true);
  });

  it('应该正确应用显示时间', () => {
    const props = {
      images: [{ id: 1, url: '/image1.jpg' }],
      playSettings: { autoPlay: true, displayTime: 5000, transitionSpeed: 0.5 },
      height: 400
    };
    const wrapper = mount(CarouselStyle1, {
      props,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.vm.playSettings.displayTime).toBe(5000);
  });

  it('应该正确应用过渡速度', () => {
    const props = {
      images: [{ id: 1, url: '/image1.jpg' }],
      playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 1.0 },
      height: 400
    };
    const wrapper = mount(CarouselStyle1, {
      props,
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.vm.playSettings.transitionSpeed).toBe(1.0);
  });
});

describe('CarouselStyle1 - 工具函数', () => {
  it('应该正确处理HTTP URL', () => {
    const wrapper = mount(CarouselStyle1, {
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

  it('应该正确处理API路径', () => {
    const wrapper = mount(CarouselStyle1, {
      props: {
        images: [],
        playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
        height: 400
      },
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    const url = wrapper.vm.getImageUrl('/api/upload/test.jpg');
    expect(url).toBe('/api/upload/test.jpg');
  });

  it('应该正确处理相对路径', () => {
    const wrapper = mount(CarouselStyle1, {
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

  it('应该正确处理空字符串', () => {
    const wrapper = mount(CarouselStyle1, {
      props: {
        images: [],
        playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
        height: 400
      },
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    const url = wrapper.vm.getImageUrl('');
    expect(url).toBe('');
  });
});

describe('CarouselStyle1 - 样式设置', () => {
  it('应该正确应用高度属性', () => {
    const wrapper = mount(CarouselStyle1, {
      props: {
        images: [{ id: 1, url: '/image1.jpg' }],
        playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
        height: 600
      },
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(wrapper.vm.height).toBe(600);
  });

  it('应该正确应用数字高度', () => {
    const wrapper = mount(CarouselStyle1, {
      props: {
        images: [{ id: 1, url: '/image1.jpg' }],
        playSettings: { autoPlay: true, displayTime: 3000, transitionSpeed: 0.5 },
        height: 500
      },
      global: { stubs: { 'n-carousel': true, 'n-carousel-item': true, 'n-image': true } }
    });
    expect(typeof wrapper.vm.height).toBe('number');
  });
});
