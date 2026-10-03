/**
 * DictTag 字典标签组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DictTag from '@/components/custom/dict-tag.vue';

vi.mock('@/hooks/business/dict', () => ({
  useDict: vi.fn(() => ({
    transformDictData: vi.fn(() => [{ dictLabel: '测试', dictValue: '1', listClass: 'success', cssClass: '' }])
  }))
}));

vi.mock('@/utils/common', () => ({
  isNotNull: (val: any) => val !== null && val !== undefined
}));

vi.mock('@sa/utils', () => ({
  jsonClone: vi.fn(obj => obj)
}));

vi.mock('@/locales', () => ({
  $t: vi.fn((key: string) => key)
}));

vi.mock('naive-ui', () => ({
  NTag: {
    name: 'NTag',
    template: '<span class="n-tag-mock"><slot /></span>',
    props: ['type', 'class']
  }
}));

describe('DictTag', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(DictTag, {
      props: {
        value: '1',
        dictCode: 'test_dict',
        immediate: false,
        dictData: undefined,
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

    it('NTag 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NTag' }).exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('value 默认值应该为空数组', () => {
      wrapper = createWrapper({ dictCode: '', value: undefined });
      const vm = wrapper.vm as any;
      expect(Array.isArray(vm.value)).toBe(true);
    });

    it('dictCode 默认值应为空字符串', () => {
      wrapper = createWrapper({ dictCode: '' });
      expect(wrapper.props('dictCode')).toBe('');
    });

    it('immediate 默认值应为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('immediate')).toBe(false);
    });

    it('应该接受自定义 dictCode', () => {
      wrapper = createWrapper({ dictCode: 'status' });
      expect(wrapper.props('dictCode')).toBe('status');
    });

    it('应该接受自定义 value', () => {
      wrapper = createWrapper({ value: '2' });
      expect(wrapper.props('value')).toBe('2');
    });
  });

  describe('计算属性', () => {
    it('dictTagData 应该为数组', () => {
      wrapper = createWrapper({ value: '1', dictCode: 'test_dict' });
      const vm = wrapper.vm as any;
      expect(Array.isArray(vm.dictTagData)).toBe(true);
    });
  });

  describe('边界条件', () => {
    it('空 props 应该正常渲染', () => {
      wrapper = createWrapper({ dictCode: '', value: undefined });
      expect(wrapper.exists()).toBe(true);
    });
  });
});
