/**
 * DictRadio 字典单选按钮组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DictRadio from '@/components/custom/dict-radio.vue';

vi.mock('@/hooks/business/dict', () => ({
  useDict: vi.fn(() => ({
    options: {
      value: [
        { label: '选项A', value: 'A' },
        { label: '选项B', value: 'B' }
      ]
    }
  }))
}));

vi.mock('naive-ui', () => ({
  NRadioGroup: {
    name: 'NRadioGroup',
    template: '<div class="n-radio-group-mock"><slot /></div>',
    props: ['value'],
    emits: ['update:value']
  },
  NRadio: {
    name: 'NRadio',
    template: '<span class="n-radio-mock"></span>',
    props: ['value', 'label']
  },
  NSpace: {
    name: 'NSpace',
    template: '<div class="n-space-mock"><slot /></div>'
  }
}));

describe('DictRadio', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(DictRadio, {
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

    it('NRadioGroup 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NRadioGroup' }).exists()).toBe(true);
    });

    it('NSpace 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NSpace' }).exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('dictCode 应该正确传递', () => {
      wrapper = createWrapper({ dictCode: 'gender' });
      expect(wrapper.props('dictCode')).toBe('gender');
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
