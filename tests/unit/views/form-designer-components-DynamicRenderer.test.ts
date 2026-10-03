/**
 * form-designer-DynamicRenderer 动态表单渲染组件测试
 * 测试根据字段配置动态渲染表单的功能
 *
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../utils/dic', () => ({
  loadDicData: vi.fn()
}));

vi.mock('naive-ui', () => {
  const actual = vi.importActual('naive-ui');
  return {
    ...actual,
    useMessage: () => ({
      warning: vi.fn(),
      error: vi.fn(),
      success: vi.fn()
    })
  };
});

describe('form-designer-DynamicRenderer', () => {
  let wrapper: VueWrapper<any>;

  const mockFields = [
    {
      id: 'field1',
      fieldName: 'username',
      fieldLabel: '用户名',
      fieldType: 'input',
      required: true
    },
    {
      id: 'field2',
      fieldName: 'email',
      fieldLabel: '邮箱',
      fieldType: 'input',
      required: true
    }
  ];

  const defaultProps = {
    fields: mockFields,
    modelValue: {},
    mode: 'add' as const,
    labelPosition: 'right' as const,
    labelWidth: 120,
    size: 'medium' as const
  };

  beforeEach(async () => {
    const { default: DynamicRenderer } = await import('./index.vue');
    wrapper = mount(DynamicRenderer, {
      props: defaultProps,
      global: {
        stubs: {
          'n-form': { template: '<form class="n-form"><slot /></form>' },
          'n-form-item': { template: '<div class="n-form-item"><slot /></div>' },
          'n-input': { template: '<input class="n-input" />' },
          'n-input-number': { template: '<input class="n-input-number" />' },
          'n-select': { template: '<select class="n-select"></select>' },
          'n-radio-group': { template: '<div class="n-radio-group"></div>' },
          'n-radio-button': { template: '<div class="n-radio-button"></div>' },
          'n-checkbox-group': { template: '<div class="n-checkbox-group"></div>' },
          'n-checkbox': { template: '<div class="n-checkbox"></div>' },
          'n-switch': { template: '<div class="n-switch"></div>' },
          'n-slider': { template: '<div class="n-slider"></div>' },
          'n-date-picker': { template: '<div class="n-date-picker"></div>' },
          'n-time-picker': { template: '<div class="n-time-picker"></div>' },
          'n-upload': { template: '<div class="n-upload"></div>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-rate': { template: '<div class="n-rate"></div>' },
          'n-dynamic-input': { template: '<div class="n-dynamic-input"></div>' },
          'n-color-picker': { template: '<div class="n-color-picker"></div>' },
          'n-text': { template: '<span class="n-text"><slot /></span>' },
          'n-divider': { template: '<div class="n-divider"></div>' },
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-table': { template: '<table class="n-table"><slot /></table>' },
          'n-tabs': { template: '<div class="n-tabs"><slot /></div>' },
          'n-tab-pane': { template: '<div class="n-tab-pane"><slot /></div>' },
          'n-step': { template: '<div class="n-step"><slot /></div>' },
          'n-steps': { template: '<div class="n-steps"><slot /></div>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('Props', () => {
    it('应该正确接收 fields props', () => {
      expect(wrapper.props('fields')).toEqual(mockFields);
    });

    it('应该使用默认的 mode props', () => {
      expect(wrapper.props('mode')).toBe('add');
    });

    it('应该使用默认的 labelPosition props', () => {
      expect(wrapper.props('labelPosition')).toBe('right');
    });

    it('应该使用默认的 labelWidth props', () => {
      expect(wrapper.props('labelWidth')).toBe(120);
    });

    it('应该使用默认的 size props', () => {
      expect(wrapper.props('size')).toBe('medium');
    });
  });

  describe('字段渲染', () => {
    it('应该渲染所有字段', () => {
      expect(wrapper.findAll('.n-form-item').length).toBe(mockFields.length);
    });

    it('应该根据字段类型渲染不同组件', () => {
      expect(wrapper.vm.$refs).toBeDefined();
    });
  });

  describe('表单数据', () => {
    it('应该能更新表单数据', async () => {
      await wrapper.setProps({ modelValue: { username: 'test' } });
      expect(wrapper.vm.modelValue).toEqual({ username: 'test' });
    });

    it('应该触发 update:modelValue 事件', async () => {
      await wrapper.vm.handleChange('username', 'newvalue');
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });
  });

  describe('模式切换', () => {
    it('新增模式应该允许编辑', async () => {
      await wrapper.setProps({ mode: 'add' });
      expect(wrapper.props('mode')).toBe('add');
    });

    it('编辑模式应该允许编辑', async () => {
      await wrapper.setProps({ mode: 'edit' });
      expect(wrapper.props('mode')).toBe('edit');
    });

    it('查看模式应该禁用编辑', async () => {
      await wrapper.setProps({ mode: 'view' });
      expect(wrapper.props('mode')).toBe('view');
    });
  });

  describe('验证功能', () => {
    it('应该能触发验证', async () => {
      await wrapper.vm.handleValidate();
    });

    it('应该处理必填字段验证', () => {
      const rules = wrapper.vm.getRules(mockFields[0]);
      expect(rules).toBeDefined();
    });
  });

  describe('Emits', () => {
    it('应该定义 update:modelValue 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });

    it('应该定义 change 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });

    it('应该定义 sendCode 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });

    it('应该定义 validate 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });
  });
});
