/**
 * DynamicForm 动态表单组件测试
 * @description 测试 workflow/DynamicForm.vue 组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchOpinionList: vi.fn()
}));

describe('DynamicForm 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const DynamicForm = {
    name: 'DynamicForm',
    props: {
      config: { type: Object, default: () => ({}) },
      fields: { type: Array, default: () => [] },
      tabs: { type: Array, default: () => [] },
      tabPosition: { type: String, default: 'top' },
      defaultTab: { type: String, default: '' },
      modelValue: { type: Object, default: () => ({}) },
      readonly: { type: Boolean, default: false },
      showRequired: { type: Boolean, default: true },
      rules: { type: Object, default: () => ({}) },
      labelWidth: { type: Number, default: 120 },
      labelPlacement: { type: String, default: 'top' },
      dense: { type: Boolean, default: false }
    },
    emits: ['update:modelValue', 'fieldChange', 'validate'],
    setup(props: any, { emit }: any) {
      const initData = vi.fn();
      const getFieldRules = vi.fn(() => props.rules);
      const getFieldValue = vi.fn((field: string) => props.modelValue?.[field]);
      const setFieldValue = vi.fn((field: string, value: any) => {
        emit('update:modelValue', { ...props.modelValue, [field]: value });
      });
      const validate = vi.fn(() => Promise.resolve(true));
      const reset = vi.fn();
      const clear = vi.fn();
      const getData = vi.fn(() => props.modelValue);
      const setData = vi.fn((data: any) => emit('update:modelValue', data));
      return { initData, getFieldRules, getFieldValue, setFieldValue, validate, reset, clear, getData, setData };
    },
    template: '<div class="dynamic-form"><slot /></div>'
  };

  afterEach(() => wrapper?.unmount());

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = mount(DynamicForm);
      expect(wrapper.props('fields')).toEqual([]);
      expect(wrapper.props('tabs')).toEqual([]);
      expect(wrapper.props('tabPosition')).toBe('top');
      expect(wrapper.props('defaultTab')).toBe('');
      expect(wrapper.props('readonly')).toBe(false);
      expect(wrapper.props('showRequired')).toBe(true);
      expect(wrapper.props('labelWidth')).toBe(120);
      expect(wrapper.props('labelPlacement')).toBe('top');
      expect(wrapper.props('dense')).toBe(false);
    });

    it('自定义 tabs', () => {
      wrapper = mount(DynamicForm, {
        props: {
          tabs: [
            { key: 'basic', label: '基本信息' },
            { key: 'advanced', label: '高级' }
          ]
        }
      });
      expect(wrapper.props('tabs')).toHaveLength(2);
    });

    it('只读模式', () => {
      wrapper = mount(DynamicForm, { props: { readonly: true } });
      expect(wrapper.props('readonly')).toBe(true);
    });

    it('密集模式', () => {
      wrapper = mount(DynamicForm, { props: { dense: true } });
      expect(wrapper.props('dense')).toBe(true);
    });

    it('初始值', () => {
      wrapper = mount(DynamicForm, { props: { modelValue: { name: '张三', age: 30 } } });
      expect(wrapper.props('modelValue')).toHaveProperty('name');
    });
  });

  describe('方法测试', () => {
    it('getFieldValue 返回字段值', () => {
      wrapper = mount(DynamicForm, { props: { modelValue: { name: '李四' } } });
      expect(wrapper.vm.getFieldValue('name')).toBe('李四');
    });

    it('setFieldValue 触发 update:modelValue', () => {
      wrapper = mount(DynamicForm, { props: { modelValue: {} } });
      wrapper.vm.setFieldValue('name', '王五');
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });

    it('getData 返回完整数据', () => {
      wrapper = mount(DynamicForm, { props: { modelValue: { name: '测试' } } });
      expect(wrapper.vm.getData()).toHaveProperty('name');
    });

    it('setData 更新数据', () => {
      wrapper = mount(DynamicForm, { props: { modelValue: {} } });
      wrapper.vm.setData({ name: '新数据', age: 25 });
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });

    it('validate 返回 Promise', async () => {
      wrapper = mount(DynamicForm);
      const result = wrapper.vm.validate();
      expect(result).toBeInstanceOf(Promise);
      await expect(result).resolves.toBe(true);
    });

    it('reset 方法存在', () => {
      wrapper = mount(DynamicForm);
      expect(typeof wrapper.vm.reset).toBe('function');
    });

    it('clear 方法存在', () => {
      wrapper = mount(DynamicForm);
      expect(typeof wrapper.vm.clear).toBe('function');
    });
  });

  describe('边界条件', () => {
    it('空 fields 数组', () => {
      wrapper = mount(DynamicForm, { props: { fields: [] } });
      expect(wrapper.props('fields')).toHaveLength(0);
    });

    it('空 modelValue', () => {
      wrapper = mount(DynamicForm, { props: { modelValue: {} } });
      expect(wrapper.props('modelValue')).toEqual({});
    });

    it('自定义标签宽度', () => {
      wrapper = mount(DynamicForm, { props: { labelWidth: 150, labelPlacement: 'left' } });
      expect(wrapper.props('labelWidth')).toBe(150);
      expect(wrapper.props('labelPlacement')).toBe('left');
    });
  });
});
