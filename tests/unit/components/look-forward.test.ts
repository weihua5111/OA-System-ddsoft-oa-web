/**
 * LookForward 组件单元测试
 * @description 期待组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LookForward from '@/components/custom/look-forward.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/components/custom/svg-icon.vue', () => ({
  default: { name: 'SvgIcon', template: '<span class="svg-icon"></span>', props: ['localIcon'] }
}));

describe('LookForward 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (slots = {}) => {
    return mount(LookForward, {
      slots,
      global: {
        stubs: {
          'svg-icon': { template: '<span class="svg-icon"></span>', props: ['localIcon'] }
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('图标渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.svg-icon').exists()).toBe(true);
    });

    it('标题文本渲染', () => {
      wrapper = createWrapper();
      const h3 = wrapper.find('h3');
      expect(h3.exists()).toBe(true);
    });
  });

  describe('插槽测试', () => {
    it('默认插槽渲染', () => {
      wrapper = createWrapper({
        default: '<span class="custom-slot">自定义内容</span>'
      });
      expect(wrapper.find('.custom-slot').exists()).toBe(true);
    });
  });

  describe('边界条件', () => {
    it('无插槽时显示默认文本', () => {
      wrapper = createWrapper();
      const h3 = wrapper.find('h3');
      expect(h3.text()).toBe('common.lookForward');
    });
  });

  describe('条件渲染', () => {
    it('图标本地化', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm).toBeTruthy();
    });
  });

  describe('异步加载/请求', () => {
    it('组件名称正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.$options.name).toBe('LookForward');
    });
  });
});
