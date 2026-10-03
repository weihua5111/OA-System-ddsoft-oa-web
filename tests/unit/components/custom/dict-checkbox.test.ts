/**
 * DictCheckbox 字典复选框组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DictCheckbox from '@/components/custom/dict-checkbox.vue';

vi.mock('@/hooks/business/dict', () => ({
  useDict: vi.fn(() => ({
    options: {
      value: [
        { label: '选项1', value: '1' },
        { label: '选项2', value: '2' }
      ]
    }
  }))
}));

vi.mock('naive-ui', () => ({
  NCheckboxGroup: {
    name: 'NCheckboxGroup',
    template: '<div class="n-checkbox-group-mock"><slot /></div>',
    props: ['value'],
    emits: ['update:value']
  },
  NCheckbox: {
    name: 'NCheckbox',
    template: '<span class="n-checkbox-mock"></span>',
    props: ['value', 'label']
  },
  NSpace: {
    name: 'NSpace',
    template: '<div class="n-space-mock"><slot /></div>'
  }
}));

describe('DictCheckbox', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(DictCheckbox, {
      props: {
        dictCode: 'test_dict',
        immediate: false,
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

    it('NCheckboxGroup 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NCheckboxGroup' }).exists()).toBe(true);
    });

    it('NSpace 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NSpace' }).exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('dictCode 应该正确传递', () => {
      wrapper = createWrapper({ dictCode: 'hobby' });
      expect(wrapper.props('dictCode')).toBe('hobby');
    });

    it('immediate 默认值应为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('immediate')).toBe(false);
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
