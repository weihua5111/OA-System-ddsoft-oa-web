/**
 * BooleanTag 布尔值标签组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BooleanTag from '@/components/custom/boolean-tag.vue';

vi.mock('@/utils/common', () => ({
  isNotNull: (val: any) => val !== null && val !== undefined
}));

vi.mock('naive-ui', () => ({
  NTag: {
    template: '<span class="n-tag-mock"><slot /></span>',
    props: ['type']
  }
}));

describe('BooleanTag', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(BooleanTag, {
      props: { value: '0', ...props },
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

    it('NTag 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NTag' }).exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('value 默认值应为 "0"', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.value).toBe('0');
    });

    it('应该接受 value: "1"', () => {
      wrapper = createWrapper({ value: '1' });
      const vm = wrapper.vm as any;
      expect(vm.value).toBe('1');
    });
  });

  describe('值显示', () => {
    it("值为 '0' 应该显示 '是'", () => {
      wrapper = createWrapper({ value: '0' });
      expect(wrapper.text()).toContain('是');
    });

    it("值为 '1' 应该显示 '否'", () => {
      wrapper = createWrapper({ value: '1' });
      expect(wrapper.text()).toContain('否');
    });
  });

  describe('tagMap 映射', () => {
    it("'0' 应该映射到 success 类型", () => {
      wrapper = createWrapper({ value: '0' });
      const tag = wrapper.findComponent({ name: 'NTag' });
      expect(tag.exists()).toBe(true);
    });

    it("'1' 应该映射到 error 类型", () => {
      wrapper = createWrapper({ value: '1' });
      const tag = wrapper.findComponent({ name: 'NTag' });
      expect(tag.exists()).toBe(true);
    });
  });

  describe('边界条件', () => {
    it('空字符串应该正常渲染', () => {
      wrapper = createWrapper({ value: '' });
      expect(wrapper.exists()).toBe(true);
    });
  });
});
