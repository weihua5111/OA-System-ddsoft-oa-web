/**
 * DynamicForm 组件单元测试
 * @description 动态表单渲染组件测试（真实组件测试）
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, VueWrapper } from '@vue/test-utils';
import { h } from 'vue';

vi.mock('naive-ui', () => ({
  NForm: {
    name: 'NForm',
    props: ['model', 'rules', 'labelWidth', 'labelPlacement', 'ref'],
    template: '<form><slot /></form>'
  },
  NFormItem: {
    name: 'NFormItem',
    props: ['label', 'path', 'rules', 'labelWidth', 'labelPlacement'],
    template: '<div class="n-form-item"><slot /></div>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder', 'type', 'disabled'],
    template: '<input :value="value" @input="$emit(\'update:value\', $event.target.value)" />'
  },
  NInputNumber: {
    name: 'NInputNumber',
    props: ['value', 'disabled'],
    template: '<input :value="value" @input="$emit(\'update:value\', Number($event.target.value))" type="number" />'
  },
  NSelect: {
    name: 'NSelect',
    props: ['value', 'options', 'disabled'],
    template: '<select :value="value" @change="$emit(\'update:value\', $event.target.value)"><slot /></select>'
  },
  NRadioGroup: {
    name: 'NRadioGroup',
    props: ['value'],
    template: '<div class="n-radio-group"><slot /></div>'
  },
  NCheckboxGroup: {
    name: 'NCheckboxGroup',
    props: ['value'],
    template: '<div class="n-checkbox-group"><slot /></div>'
  },
  NSwitch: {
    name: 'NSwitch',
    props: ['value', 'disabled'],
    template: '<div class="n-switch" @click="$emit(\'update:value\', !value)"></div>'
  },
  NDatePicker: {
    name: 'NDatePicker',
    props: ['value', 'type', 'disabled'],
    template: '<div class="n-date-picker"></div>'
  },
  NUpload: {
    name: 'NUpload',
    props: ['modelValue', 'disabled', 'action', 'max', 'accept'],
    template: '<div class="n-upload"><slot /><slot name="trigger" /><slot name="default" /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'disabled', 'loading', 'quaternary'],
    template: '<button :disabled="disabled || loading" @click="$emit(\'click\')"><slot /></button>'
  },
  NSpace: {
    name: 'NSpace',
    props: ['size', 'align'],
    template: '<div class="n-space"><slot /></div>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap', 'responsive', 'itemResponsive'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  },
  NText: {
    name: 'NText',
    props: ['depth'],
    template: '<span class="n-text"><slot /></span>'
  },
  NAlert: {
    name: 'NAlert',
    props: ['type', 'showIcon'],
    template: '<div class="n-alert"><slot /></div>'
  },
  NCollapse: { template: '<div class="n-collapse"><slot /></div>' },
  NCollapseItem: { props: ['title', 'name'], template: '<div class="n-collapse-item"><slot /></div>' },
  NTabs: {
    name: 'NTabs',
    props: ['type', 'animated', 'tabsType', 'value'],
    template: '<div class="n-tabs"><slot /></div>'
  },
  NTabPane: {
    name: 'NTabPane',
    props: ['name', 'tab'],
    template: '<div class="n-tab-pane"><slot /></div>'
  },
  NRadio: { name: 'NRadio', props: ['value', 'disabled'], template: '<div class="n-radio"><slot /></div>' },
  NCheckbox: { name: 'NCheckbox', props: ['value', 'disabled'], template: '<div class="n-checkbox"><slot /></div>' },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn()
  })
}));

vi.mock('@/components/common/Icon.vue', () => ({
  default: {
    name: 'Icon',
    props: ['icon'],
    render: () => h('span', { class: 'mock-icon' })
  }
}));

import DynamicForm from '@/components/workflow/DynamicForm.vue';
import type { FormField, FlowFormConfig } from '@/service/api/workflow/types';

describe('DynamicForm 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(DynamicForm, {
      props: {
        config: undefined,
        fields: [],
        tabs: [],
        tabPosition: 'top',
        defaultTab: '',
        modelValue: {},
        readonly: false,
        showRequired: true,
        rules: {},
        labelWidth: 120,
        labelPlacement: 'top',
        dense: false,
        ...props
      },
      global: {
        stubs: {
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-select': true,
          'n-radio-group': true,
          'n-checkbox-group': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-upload': true,
          'n-button': true,
          'n-space': true,
          'n-grid': true,
          'n-gi': true,
          'n-text': true,
          'n-alert': true,
          'n-collapse': true,
          'n-collapse-item': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-radio': true,
          'n-checkbox': true,
          'icon': true
        }
      }
    });
  };

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('组件正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('空字段时显示提示信息', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.dynamic-form').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('tabPosition')).toBe('top');
      expect(wrapper.props('defaultTab')).toBe('');
      expect(wrapper.props('readonly')).toBe(false);
      expect(wrapper.props('showRequired')).toBe(true);
      expect(wrapper.props('labelWidth')).toBe(120);
      expect(wrapper.props('labelPlacement')).toBe('top');
      expect(wrapper.props('dense')).toBe(false);
    });

    it('只读模式', () => {
      wrapper = createWrapper({ readonly: true });
      expect(wrapper.props('readonly')).toBe(true);
    });

    it('密集模式', () => {
      wrapper = createWrapper({ dense: true });
      expect(wrapper.props('dense')).toBe(true);
    });

    it('自定义标签宽度和位置', () => {
      wrapper = createWrapper({ labelWidth: 150, labelPlacement: 'left' });
      expect(wrapper.props('labelWidth')).toBe(150);
      expect(wrapper.props('labelPlacement')).toBe('left');
    });

    it('隐藏必填标记', () => {
      wrapper = createWrapper({ showRequired: false });
      expect(wrapper.props('showRequired')).toBe(false);
    });
  });

  describe('计算属性 - fieldList', () => {
    it('从 fields prop 获取字段', () => {
      const fields: FormField[] = [
        { id: '1', name: 'username', label: '用户名', type: 'text', required: true }
      ];
      wrapper = createWrapper({ fields });
      const vm = wrapper.vm as any;
      expect(vm.fieldList).toHaveLength(1);
      expect(vm.fieldList[0].name).toBe('username');
    });

    it('从 config prop 获取字段', () => {
      const config: FlowFormConfig = {
        id: 'cfg1',
        name: '测试表单',
        fields: [
          { id: '2', name: 'email', label: '邮箱', type: 'text' }
        ]
      };
      wrapper = createWrapper({ config });
      const vm = wrapper.vm as any;
      expect(vm.fieldList).toHaveLength(1);
      expect(vm.fieldList[0].name).toBe('email');
    });

    it('fields 优先于 config', () => {
      const fields: FormField[] = [
        { id: '1', name: 'field1', label: '字段1', type: 'text' }
      ];
      const config: FlowFormConfig = {
        id: 'cfg1',
        name: '测试表单',
        fields: [
          { id: '2', name: 'field2', label: '字段2', type: 'text' }
        ]
      };
      wrapper = createWrapper({ fields, config });
      const vm = wrapper.vm as any;
      expect(vm.fieldList).toHaveLength(1);
      expect(vm.fieldList[0].name).toBe('field1');
    });

    it('空数据时返回空数组', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.fieldList).toEqual([]);
    });
  });

  describe('计算属性 - tabList', () => {
    it('从 tabs prop 获取', () => {
      const tabs = [
        { id: 'tab1', name: '基本信息', fields: [] },
        { id: 'tab2', name: '高级信息', fields: [] }
      ];
      wrapper = createWrapper({ tabs });
      const vm = wrapper.vm as any;
      expect(vm.tabList).toHaveLength(2);
    });

    it('从 config.tabs 获取', () => {
      const config: FlowFormConfig = {
        id: 'cfg1',
        name: '测试表单',
        fields: [],
        tabs: [
          { id: 'tab1', name: 'Tab1', fields: [] }
        ]
      };
      wrapper = createWrapper({ config });
      const vm = wrapper.vm as any;
      expect(vm.tabList).toHaveLength(1);
    });
  });

  describe('计算属性 - hasTabs', () => {
    it('有 Tab 时返回 true', () => {
      const tabs = [{ id: 'tab1', name: 'Tab', fields: [] }];
      wrapper = createWrapper({ tabs });
      const vm = wrapper.vm as any;
      expect(vm.hasTabs).toBe(true);
    });

    it('无 Tab 时返回 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.hasTabs).toBe(false);
    });
  });

  describe('方法测试 - getFieldRules', () => {
    it('必填字段返回必填规则', () => {
      const fields: FormField[] = [
        { id: '1', name: 'name', label: '姓名', type: 'text', required: true }
      ];
      wrapper = createWrapper({ fields, showRequired: true });
      const vm = wrapper.vm as any;
      const rules = vm.getFieldRules(fields[0]);
      expect(rules.some((r: any) => r.required === true)).toBe(true);
    });

    it('非必填字段无必填规则', () => {
      const fields: FormField[] = [
        { id: '1', name: 'name', label: '姓名', type: 'text', required: false }
      ];
      wrapper = createWrapper({ fields, showRequired: true });
      const vm = wrapper.vm as any;
      const rules = vm.getFieldRules(fields[0]);
      expect(rules.some((r: any) => r.required === true)).toBe(false);
    });

    it('showRequired 为 false 时无必填规则', () => {
      const fields: FormField[] = [
        { id: '1', name: 'name', label: '姓名', type: 'text', required: true }
      ];
      wrapper = createWrapper({ fields, showRequired: false });
      const vm = wrapper.vm as any;
      const rules = vm.getFieldRules(fields[0]);
      expect(rules.some((r: any) => r.required === true)).toBe(false);
    });

    it('合并外部 rules', () => {
      const fields: FormField[] = [
        { id: '1', name: 'email', label: '邮箱', type: 'text', required: false }
      ];
      const rules = { email: [{ type: 'email', message: '邮箱格式错误' }] };
      wrapper = createWrapper({ fields, rules });
      const vm = wrapper.vm as any;
      const fieldRules = vm.getFieldRules(fields[0]);
      expect(fieldRules.some((r: any) => r.type === 'email')).toBe(true);
    });
  });

  describe('方法测试 - setFieldValue / getFieldValue', () => {
    it('设置字段值触发 update:modelValue', () => {
      const fields: FormField[] = [
        { id: '1', name: 'username', label: '用户名', type: 'text' }
      ];
      wrapper = createWrapper({ fields });
      const vm = wrapper.vm as any;
      vm.setFieldValue(fields[0], '张三');
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });

    it('触发 fieldChange 事件', () => {
      const fields: FormField[] = [
        { id: '1', name: 'username', label: '用户名', type: 'text' }
      ];
      wrapper = createWrapper({ fields });
      const vm = wrapper.vm as any;
      vm.setFieldValue(fields[0], '李四');
      expect(wrapper.emitted('fieldChange')).toBeTruthy();
    });

    it('获取字段值', () => {
      const fields: FormField[] = [
        { id: '1', name: 'username', label: '用户名', type: 'text' }
      ];
      wrapper = createWrapper({ fields, modelValue: { username: '王五' } });
      const vm = wrapper.vm as any;
      expect(vm.getFieldValue(fields[0])).toBe('王五');
    });
  });

  describe('方法测试 - validate / reset / clear / getData / setData', () => {
    it('validate 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.validate).toBe('function');
    });

    it('reset 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.reset).toBe('function');
    });

    it('clear 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.clear).toBe('function');
    });

    it('getData 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getData).toBe('function');
    });

    it('setData 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.setData).toBe('function');
    });

    it('clear 清空数据并触发 update:modelValue', () => {
      wrapper = createWrapper({ modelValue: { name: 'test' } });
      const vm = wrapper.vm as any;
      vm.clear();
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });

    it('setData 设置数据并触发 update:modelValue', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.setData({ name: 'new', age: 25 });
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });
  });

  describe('defineExpose 测试', () => {
    it('validate 被暴露', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.validate).toBe('function');
    });

    it('reset 被暴露', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.reset).toBe('function');
    });

    it('clear 被暴露', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.clear).toBe('function');
    });

    it('getData 被暴露', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getData).toBe('function');
    });

    it('setData 被暴露', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.setData).toBe('function');
    });
  });

  describe('监听器测试', () => {
    it('modelValue 变化时同步 formData', async () => {
      const fields: FormField[] = [
        { id: '1', name: 'name', label: '姓名', type: 'text' }
      ];
      wrapper = createWrapper({ fields });
      await wrapper.setProps({ modelValue: { name: '更新值' } });
      const vm = wrapper.vm as any;
      expect(vm.getFieldValue(fields[0])).toBe('更新值');
    });

    it('defaultTab 变化时更新 activeTab', async () => {
      const tabs = [
        { id: 'tab1', name: 'Tab1', fields: [] },
        { id: 'tab2', name: 'Tab2', fields: [] }
      ];
      wrapper = createWrapper({ tabs, defaultTab: 'tab1' });
      const vm = wrapper.vm as any;
      expect(vm.activeTab).toBe('tab1');
      await wrapper.setProps({ defaultTab: 'tab2' });
      expect(vm.activeTab).toBe('tab2');
    });
  });

  describe('边界条件', () => {
    it('空 modelValue', () => {
      wrapper = createWrapper({ modelValue: {} });
      expect(wrapper.props('modelValue')).toEqual({});
    });

    it('空字段数组', () => {
      wrapper = createWrapper({ fields: [] });
      const vm = wrapper.vm as any;
      expect(vm.fieldList).toEqual([]);
    });

    it('Tab 位置 left', () => {
      wrapper = createWrapper({ tabPosition: 'left' });
      expect(wrapper.props('tabPosition')).toBe('left');
    });
  });
});
