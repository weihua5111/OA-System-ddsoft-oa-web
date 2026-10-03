/**
 * LookForward 敬请期待组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LookForward from '@/components/custom/look-forward.vue';

vi.mock('@/locales', () => ({
  $t: vi.fn((key: string) => key)
}));

vi.mock('@/components/custom/svg-icon.vue', () => ({
  default: { name: 'SvgIcon', props: ['localIcon'], template: '<svg class="svg-icon-mock"></svg>' }
}));

describe('LookForward', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (slots = {}) => {
    return mount(LookForward, {
      slots,
      global: { stubs: {} }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('组件挂载', () => {
    it('应该正确挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('应该包含 flex-col-center 类', () => {
      wrapper = createWrapper();
      const container = wrapper.find('.flex-col-center');
      expect(container.exists()).toBe(true);
    });

    it('应该包含 size-full 类', () => {
      wrapper = createWrapper();
      expect(wrapper.classes()).toContain('size-full');
    });
  });

  describe('SvgIcon 组件', () => {
    it('应该包含 SvgIcon 本地图标', () => {
      wrapper = createWrapper();
      expect(wrapper.html()).toContain('expectation');
    });
  });

  describe('插槽内容', () => {
    it('无插槽时应显示默认标题', () => {
      wrapper = createWrapper();
      expect(wrapper.text()).toContain('common.lookForward');
    });

    it('默认插槽应该覆盖默认内容', () => {
      wrapper = createWrapper({
        default: '<span>自定义敬请期待</span>'
      });
      expect(wrapper.text()).toContain('自定义敬请期待');
    });

    it('多个插槽内容应该正常显示', () => {
      wrapper = createWrapper({
        default: '<p>段落内容</p><div>div内容</div>'
      });
      expect(wrapper.text()).toContain('段落内容');
      expect(wrapper.text()).toContain('div内容');
    });
  });

  describe('边界条件', () => {
    it('空插槽应该显示默认标题', () => {
      wrapper = createWrapper({ default: '' });
      expect(wrapper.text()).toContain('common.lookForward');
    });
  });
});
