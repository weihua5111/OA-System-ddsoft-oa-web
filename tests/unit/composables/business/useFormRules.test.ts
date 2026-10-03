/**
 * useFormRules Hook 测试
 * 测试表单验证规则创建功能
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock 依赖
vi.mock('@/constants/reg', () => ({
  REG_CODE_SIX: /^\d{6}$/,
  REG_EMAIL: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
  REG_PHONE: /^[1][3-9]\d{9}$/,
  REG_PWD: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/,
  REG_USER_NAME: /^[a-zA-Z0-9_]{4,16}$/
}));

vi.mock('@/utils/common', () => ({
  isNull: vi.fn(val => val === null || val === undefined || val === '')
}));

vi.mock('@/locales', () => ({
  $t: vi.fn((key: string) => key)
}));

describe('useFormRules', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useFormRules hook', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      expect(rules).toBeDefined();
      expect(rules.patternRules).toBeDefined();
      expect(rules.formRules).toBeDefined();
      expect(rules.defaultRequiredRule).toBeDefined();
      expect(rules.createRequiredRule).toBeDefined();
      expect(rules.createConfirmPwdRule).toBeDefined();
      expect(rules.createNumberRequiredRule).toBeDefined();
    });
  });

  describe('patternRules', () => {
    it('应该包含所有必要的模式规则', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { patternRules } = useFormRules();

      expect(patternRules.userName).toBeDefined();
      expect(patternRules.userName.pattern).toBeDefined();
      expect(patternRules.userName.trigger).toBeDefined();

      expect(patternRules.phone).toBeDefined();
      expect(patternRules.pwd).toBeDefined();
      expect(patternRules.code).toBeDefined();
      expect(patternRules.email).toBeDefined();
    });

    it('规则应该包含验证消息', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { patternRules } = useFormRules();

      expect(patternRules.userName.message).toBeDefined();
      expect(patternRules.phone.message).toBeDefined();
    });
  });

  describe('formRules', () => {
    it('应该包含所有必要的表单规则', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { formRules } = useFormRules();

      expect(formRules.userName).toBeDefined();
      expect(Array.isArray(formRules.userName)).toBe(true);

      expect(formRules.phone).toBeDefined();
      expect(formRules.pwd).toBeDefined();
      expect(formRules.code).toBeDefined();
      expect(formRules.email).toBeDefined();
      expect(formRules.tenantId).toBeDefined();
    });

    it('规则数组应该包含必填规则', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { formRules } = useFormRules();

      const userNameRules = formRules.userName;
      expect(userNameRules.some((rule: any) => rule.required === true)).toBe(true);
    });
  });

  describe('createRequiredRule', () => {
    it('应该创建必填验证规则', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { createRequiredRule } = useFormRules();

      const rule = createRequiredRule('此字段必填');
      expect(rule.required).toBe(true);
      expect(rule.trigger).toContain('input');
      expect(rule.trigger).toContain('blur');
    });

    it('应该包含 validator 函数', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { createRequiredRule } = useFormRules();

      const rule = createRequiredRule('必填');
      expect(typeof rule.validator).toBe('function');
    });

    it('空值应该验证失败', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { createRequiredRule } = useFormRules();

      const rule = createRequiredRule('必填');

      let error: any;
      const result = rule.validator({}, null, (e: any) => {
        error = e;
      });
      expect(result).toBeInstanceOf(Error);
    });

    it('空字符串应该验证失败', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { createRequiredRule } = useFormRules();

      const rule = createRequiredRule('必填');

      let error: any;
      rule.validator({}, '', (e: any) => {
        error = e;
      });
      expect(error).toBeDefined();
    });

    it('空数组应该验证失败', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { createRequiredRule } = useFormRules();

      const rule = createRequiredRule('必填');

      let error: any;
      rule.validator({}, [], (e: any) => {
        error = e;
      });
      expect(error).toBeDefined();
    });

    it('非空值应该验证通过', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { createRequiredRule } = await import('@/hooks/common/form');
      const rules = useFormRules();
      const { createRequiredRule: createRule } = rules;

      const rule = createRule('必填');
      const result = rule.validator({}, 'value', () => {});
      expect(result).toBe(true);
    });
  });

  describe('createNumberRequiredRule', () => {
    it('应该创建数字必填验证规则', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { createNumberRequiredRule } = useFormRules();

      const rule = createNumberRequiredRule('必须为数字');
      expect(rule.required).toBe(true);
      expect(rule.type).toBe('number');
    });
  });

  describe('createConfirmPwdRule', () => {
    it('应该创建密码确认规则', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { createConfirmPwdRule } = useFormRules();

      const rules = createConfirmPwdRule('password123');
      expect(Array.isArray(rules)).toBe(true);
      expect(rules.length).toBeGreaterThan(0);
    });

    it('规则应该包含 required', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { createConfirmPwdRule } = useFormRules();

      const rules = createConfirmPwdRule('password123');
      expect(rules[0].required).toBe(true);
    });

    it('规则应该包含 asyncValidator', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { createConfirmPwdRule } = useFormRules();

      const rules = createConfirmPwdRule('password123');
      expect(rules[1].asyncValidator).toBeDefined();
    });

    it('不匹配的密码应该验证失败', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { createConfirmPwdRule } = useFormRules();

      const rules = createConfirmPwdRule('password123');

      const asyncValidator = rules[1].asyncValidator;
      let rejected = false;

      asyncValidator(
        {},
        'wrongpassword',
        () => {},
        (reason?: any) => {
          rejected = true;
        }
      );

      expect(rejected).toBe(true);
    });

    it('匹配的密码应该验证通过', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { createConfirmPwdRule } = useFormRules();

      const rules = createConfirmPwdRule('password123');

      const asyncValidator = rules[1].asyncValidator;
      let resolved = false;

      asyncValidator(
        {},
        'password123',
        () => {},
        () => {}
      ).then(() => {
        resolved = true;
      });

      expect(resolved).toBe(true);
    });
  });

  describe('defaultRequiredRule', () => {
    it('应该返回默认必填规则', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { defaultRequiredRule } = useFormRules();

      expect(defaultRequiredRule.required).toBe(true);
    });
  });
});

describe('useNaiveForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useNaiveForm hook', async () => {
      const { useNaiveForm } = await import('@/hooks/common/form');
      const form = useNaiveForm();

      expect(form).toBeDefined();
      expect(form.formRef).toBeDefined();
      expect(form.validate).toBeDefined();
      expect(form.restoreValidation).toBeDefined();
    });

    it('formRef 初始值应该为 null', async () => {
      const { useNaiveForm } = await import('@/hooks/common/form');
      const form = useNaiveForm();

      expect(form.formRef.value).toBeNull();
    });
  });

  describe('validate', () => {
    it('应该调用 formRef 的 validate 方法', async () => {
      const { useNaiveForm } = await import('@/hooks/common/form');
      const form = useNaiveForm();

      form.formRef.value = {
        validate: vi.fn().mockResolvedValue(undefined)
      } as any;

      await form.validate();

      expect(form.formRef.value.validate).toHaveBeenCalled();
    });

    it('formRef 为 null 时不应该抛出错误', async () => {
      const { useNaiveForm } = await import('@/hooks/common/form');
      const form = useNaiveForm();

      await expect(form.validate()).resolves.not.toThrow();
    });
  });

  describe('restoreValidation', () => {
    it('应该调用 formRef 的 restoreValidation 方法', async () => {
      const { useNaiveForm } = await import('@/hooks/common/form');
      const form = useNaiveForm();

      form.formRef.value = {
        restoreValidation: vi.fn()
      } as any;

      form.restoreValidation();

      expect(form.formRef.value.restoreValidation).toHaveBeenCalled();
    });

    it('formRef 为 null 时不应该抛出错误', async () => {
      const { useNaiveForm } = await import('@/hooks/common/form');
      const form = useNaiveForm();

      expect(() => form.restoreValidation()).not.toThrow();
    });
  });
});
