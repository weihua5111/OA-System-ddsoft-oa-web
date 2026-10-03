/**
 * useFormRules & useNaiveForm Hooks 单元测试
 */
import { ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('useFormRules Hook 测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('patternRules 返回值结构', () => {
    it('返回所有模式规则', () => {
      const { patternRules } = useFormRules();
      expect(patternRules).toBeDefined();
      expect(patternRules.userName).toBeDefined();
      expect(patternRules.phone).toBeDefined();
      expect(patternRules.pwd).toBeDefined();
      expect(patternRules.code).toBeDefined();
      expect(patternRules.email).toBeDefined();
    });

    it('每条规则包含必要字段', () => {
      const { patternRules } = useFormRules();
      expect(patternRules.userName).toHaveProperty('pattern');
      expect(patternRules.userName).toHaveProperty('message');
      expect(patternRules.userName).toHaveProperty('trigger');
    });
  });

  describe('formRules 返回值结构', () => {
    it('返回所有表单规则', () => {
      const { formRules } = useFormRules();
      expect(formRules).toBeDefined();
      expect(formRules.userName).toBeInstanceOf(Array);
      expect(formRules.phone).toBeInstanceOf(Array);
      expect(formRules.pwd).toBeInstanceOf(Array);
      expect(formRules.code).toBeInstanceOf(Array);
      expect(formRules.email).toBeInstanceOf(Array);
    });

    it('表单规则数组不为空', () => {
      const { formRules } = useFormRules();
      expect(formRules.userName.length).toBeGreaterThan(0);
      expect(formRules.phone.length).toBeGreaterThan(0);
    });
  });

  describe('createRequiredRule 函数', () => {
    it('创建必填规则', () => {
      const { createRequiredRule } = useFormRules();
      const rule = createRequiredRule('此字段必填');
      expect(rule).toHaveProperty('required', true);
      expect(rule).toHaveProperty('trigger');
    });

    it('创建数字必填规则', () => {
      const { createNumberRequiredRule } = useFormRules();
      const rule = createNumberRequiredRule('请输入数字');
      expect(rule).toHaveProperty('required', true);
      expect(rule).toHaveProperty('type', 'number');
    });
  });

  describe('createConfirmPwdRule 函数', () => {
    it('创建确认密码规则', () => {
      const { createConfirmPwdRule } = useFormRules();
      const rules = createConfirmPwdRule('password123');
      expect(rules).toBeInstanceOf(Array);
      expect(rules.length).toBeGreaterThan(0);
    });

    it('支持 ref 类型参数', () => {
      const { createConfirmPwdRule } = useFormRules();
      const pwdRef = ref('password123');
      const rules = createConfirmPwdRule(pwdRef);
      expect(rules).toBeInstanceOf(Array);
    });
  });

  describe('默认规则', () => {
    it('返回默认必填规则', () => {
      const { defaultRequiredRule } = useFormRules();
      expect(defaultRequiredRule).toBeDefined();
      expect(defaultRequiredRule.required).toBe(true);
    });
  });
});

describe('useNaiveForm Hook 测试', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('基本返回值', () => {
    it('返回 formRef', () => {
      wrapper = mount({
        setup() {
          const form = useNaiveForm();
          return { form };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { formRef } = wrapper.vm.form;
      expect(formRef).toBeDefined();
    });

    it('返回 validate 方法', () => {
      wrapper = mount({
        setup() {
          const form = useNaiveForm();
          return { form };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { validate } = wrapper.vm.form;
      expect(typeof validate).toBe('function');
    });

    it('返回 restoreValidation 方法', () => {
      wrapper = mount({
        setup() {
          const form = useNaiveForm();
          return { form };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { restoreValidation } = wrapper.vm.form;
      expect(typeof restoreValidation).toBe('function');
    });
  });

  describe('边界条件', () => {
    it('formRef 初始为 null', () => {
      wrapper = mount({
        setup() {
          const form = useNaiveForm();
          return { form };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { formRef } = wrapper.vm.form;
      expect(formRef.value).toBeNull();
    });

    it('validate 方法调用不抛异常（无 formRef）', async () => {
      wrapper = mount({
        setup() {
          const form = useNaiveForm();
          return { form };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { validate } = wrapper.vm.form;
      await expect(validate()).resolves.not.toThrow();
    });

    it('restoreValidation 方法调用不抛异常（无 formRef）', () => {
      wrapper = mount({
        setup() {
          const form = useNaiveForm();
          return { form };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { restoreValidation } = wrapper.vm.form;
      expect(() => restoreValidation()).not.toThrow();
    });
  });
});
