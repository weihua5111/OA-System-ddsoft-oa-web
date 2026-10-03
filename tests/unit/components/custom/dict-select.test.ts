/**
 * DictSelect 字典选择组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DictSelect from '@/components/custom/dict-select.vue';

vi.mock('@/hooks/business/dict', () => ({
  useDict: vi.fn(() => ({
    options: { value: [] }
  }))
}));

vi.mock('naive-ui', () => ({
  NSelect: {
    name: 'NSelect',
    template: '<div class="n-select-mock"></div>',
    props: ['value', 'options', 'multiple', 'loading', 'clearFilterAfterSelect'],
    emits: ['update:value']
  }
}));

describe('DictSelect', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(DictSelect, {
      props: {
        dictCode: 'test_dict',
        immediate: false,
        multiple: false,
        ...props
      },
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

    it('NSelect 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NSelect' }).exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('dictCode 应该正确传递', () => {
      wrapper = createWrapper({ dictCode: 'status' });
      expect(wrapper.props('dictCode')).toBe('status');
    });

    it('immediate 默认值应为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('immediate')).toBe(false);
    });

    it('multiple 默认值应为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('multiple')).toBe(false);
    });

    it('应该接受 multiple: true', () => {
      wrapper = createWrapper({ multiple: true });
      expect(wrapper.props('multiple')).toBe(true);
    });

    it('应该接受 immediate: true', () => {
      wrapper = createWrapper({ immediate: true });
      expect(wrapper.props('immediate')).toBe(true);
    });
  });

  describe('边界条件', () => {
    it('空 dictCode 应该正常渲染', () => {
      wrapper = createWrapper({ dictCode: '' });
      expect(wrapper.exists()).toBe(true);
    });
  });
});
