/**
 * WaveBg 波浪背景装饰组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WaveBg from '@/components/custom/wave-bg.vue';

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: vi.fn().mockReturnValue({
    darkMode: false,
    setThemeScheme: vi.fn()
  })
}));

describe('WaveBg', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(WaveBg, { props });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('组件挂载', () => {
    it('应该正确挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('应该包含 wave-bg 容器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.wave-bg').exists()).toBe(true);
    });

    it('应该包含 geometric-decorations 区域', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.geometric-decorations').exists()).toBe(true);
    });
  });

  describe('几何装饰元素', () => {
    it('应该渲染圆形轮廓', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.circle-outline').exists()).toBe(true);
    });

    it('应该渲染旋转方块', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.square-rotated').exists()).toBe(true);
    });

    it('应该渲染小圆圈', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.circle-small').exists()).toBe(true);
    });

    it('应该渲染背景泡泡', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.bg-bubble').exists()).toBe(true);
    });

    it('应该渲染主题切换圆圈', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.circle-top-right').exists()).toBe(true);
    });

    it('应该渲染装饰点', () => {
      wrapper = createWrapper();
      expect(wrapper.findAll('.dot').length).toBe(3);
    });

    it('应该渲染方块组', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.squares-group').exists()).toBe(true);
    });

    it('应该渲染蓝色方块', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.square-blue').exists()).toBe(true);
    });

    it('应该渲染粉色方块', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.square-pink').exists()).toBe(true);
    });

    it('应该渲染紫色方块', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.square-purple').exists()).toBe(true);
    });
  });

  describe('动画样式类', () => {
    it('应该包含淡入上移动画类', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.animate-fade-in-up').exists()).toBe(true);
    });

    it('应该包含淡入左移动画类', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.animate-fade-in-left').exists()).toBe(true);
    });

    it('应该包含缩放入场动画类', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.animate-scale-in').exists()).toBe(true);
    });

    it('应该包含弹跳入场动画类', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.animate-bounce-in').exists()).toBe(true);
    });
  });

  describe('主题切换', () => {
    it('toggleThemeScheme 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.toggleThemeScheme).toBe('function');
    });

    it('点击主题切换圆圈不应抛出错误', async () => {
      wrapper = createWrapper();
      const circle = wrapper.find('.circle-top-right');
      await circle.trigger('click');
      expect(wrapper.find('.circle-top-right').exists()).toBe(true);
    });
  });

  describe('边界条件', () => {
    it('无 props 时正常渲染', () => {
      wrapper = createWrapper({});
      expect(wrapper.exists()).toBe(true);
    });
  });
});
