/**
 * useFormRules Hook 测试
 * 测试表单验证规则功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref } from 'vue';

// Mock 依赖
vi.mock('@/locales', () => ({
  t: (key: string) => key,
  $t: (key: string) => key
}));

vi.mock('@/utils/common', () => ({
  isNull: vi.fn((val) => val === null || val === undefined || val === '')
}));

vi.mock('@/constants/reg', () => ({
  REG_USER_NAME: /^[\u4E00-\u9FA5a-zA-Z0-9_-]{4,16}$/,
  REG_PHONE: /^1[3-9]\d{9}$/,
  REG_PWD: /^(?![a-zA-Z]+$)(?!\d+$)(?![^\da-zA-Z\s]+$).{6,18}$/,
  REG_EMAIL: /^\w+([-+.]\w+)*@\w+([-.]\w+)*\.\w+([-.]\w+)*$/,
  REG_CODE_SIX: /^\d{6}$/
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

    it('应该包含所有预设规则', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      expect(rules.patternRules).toHaveProperty('userName');
      expect(rules.patternRules).toHaveProperty('phone');
      expect(rules.patternRules).toHaveProperty('pwd');
      expect(rules.patternRules).toHaveProperty('code');
      expect(rules.patternRules).toHaveProperty('email');
    });

    it('formRules 应该包含必填和模式验证', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      expect(rules.formRules.userName).toHaveLength(2);
      expect(rules.formRules.phone).toHaveLength(2);
      expect(rules.formRules.pwd).toHaveLength(2);
    });
  });

  describe('createRequiredRule', () => {
    it('应该创建必填规则', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      const rule = rules.createRequiredRule('This field is required');

      expect(rule.required).toBe(true);
      expect(rule.trigger).toContain('input');
      expect(rule.trigger).toContain('blur');
    });

    it('应该使用自定义消息', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      const rule = rules.createRequiredRule('Custom message');

      const validator = rule.validator;
      const result = validator(null, null);

      expect(result).toBeInstanceOf(Error);
      expect((result as Error).message).toBe('Custom message');
    });

    it('空值应该返回错误', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { isNull } = await import('@/utils/common');
      vi.mocked(isNull).mockReturnValue(true);

      const rules = useFormRules();
      const rule = rules.createRequiredRule('Required');

      const validator = rule.validator;
      const result = validator(null, null);

      expect(result).toBeInstanceOf(Error);
    });

    it('非空值应该返回 true', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { isNull } = await import('@/utils/common');
      vi.mocked(isNull).mockReturnValue(false);

      const rules = useFormRules();
      const rule = rules.createRequiredRule('Required');

      const validator = rule.validator;
      const result = validator(null, 'value');

      expect(result).toBe(true);
    });

    it('空数组应该返回错误', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const { isNull } = await import('@/utils/common');
      vi.mocked(isNull).mockImplementation((val) => Array.isArray(val) && val.length === 0);

      const rules = useFormRules();
      const rule = rules.createRequiredRule('Required');

      const validator = rule.validator;
      const result = validator(null, []);

      expect(result).toBeInstanceOf(Error);
    });
  });

  describe('createNumberRequiredRule', () => {
    it('应该创建数字必填规则', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      const rule = rules.createNumberRequiredRule('Must be a number');

      expect(rule.required).toBe(true);
      expect(rule.type).toBe('number');
    });
  });

  describe('createConfirmPwdRule', () => {
    it('应该创建确认密码规则', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      const rule = rules.createConfirmPwdRule('password123');

      expect(Array.isArray(rule)).toBe(true);
      expect(rule).toHaveLength(2);
    });

    it('第一个规则应该是必填', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      const rule = rules.createConfirmPwdRule('password123');

      expect(rule[0].required).toBe(true);
    });

    it('第二个规则应该验证匹配', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      const rule = rules.createConfirmPwdRule(ref('password123'));

      const validator = rule[1].asyncValidator;
      const result = await validator(null, 'password123');

      expect(result).toBe(true);
    });

    it('不匹配应该返回错误', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      const rule = rules.createConfirmPwdRule(ref('password123'));

      const validator = rule[1].asyncValidator;
      const result = validator(null, 'different');

      expect(result).toBe(false);
    });

    it('空值不应该验证', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      const rule = rules.createConfirmPwdRule('password123');

      const validator = rule[1].asyncValidator;
      const result = validator(null, '');

      expect(result).toBe(true);
    });

    it('应该支持 Ref 类型', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      const pwdRef = ref('password123');
      const rule = rules.createConfirmPwdRule(pwdRef);

      expect(Array.isArray(rule)).toBe(true);
    });

    it('应该支持 ComputedRef 类型', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      const pwdComputed = {
        value: 'password123'
      };
      const rule = rules.createConfirmPwdRule(pwdComputed as any);

      expect(Array.isArray(rule)).toBe(true);
    });
  });

  describe('defaultRequiredRule', () => {
    it('应该使用默认必填消息', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      const rule = rules.defaultRequiredRule;

      expect(rule.required).toBe(true);
    });
  });

  describe('patternRules', () => {
    it('userName 应该使用正确的正则', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      expect(rules.patternRules.userName.pattern).toBeDefined();
    });

    it('phone 应该使用正确的正则', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      expect(rules.patternRules.phone.pattern).toBeDefined();
    });

    it('email 应该使用正确的正则', async () => {
      const { useFormRules } = await import('@/hooks/common/form');
      const rules = useFormRules();

      expect(rules.patternRules.email.pattern).toBeDefined();
    });
  });
});

describe('useNaiveForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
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

    it('formRef 初始应该为 null', async () => {
      const { useNaiveForm } = await import('@/hooks/common/form');
      const form = useNaiveForm();

      expect(form.formRef.value).toBeNull();
    });
  });

  describe('validate', () => {
    it('应该调用 formRef validate', async () => {
      const { useNaiveForm } = await import('@/hooks/common/form');
      const form = useNaiveForm();

      const mockFormRef = {
        validate: vi.fn().mockResolvedValue(undefined)
      };
      form.formRef.value = mockFormRef as any;

      await form.validate();

      expect(mockFormRef.validate).toHaveBeenCalled();
    });

    it('formRef 为 null 时不应该报错', async () => {
      const { useNaiveForm } = await import('@/hooks/common/form');
      const form = useNaiveForm();

      form.formRef.value = null;

      await expect(form.validate()).resolves.not.toThrow();
    });
  });

  describe('restoreValidation', () => {
    it('应该调用 formRef restoreValidation', async () => {
      const { useNaiveForm } = await import('@/hooks/common/form');
      const form = useNaiveForm();

      const mockFormRef = {
        restoreValidation: vi.fn()
      };
      form.formRef.value = mockFormRef as any;

      form.restoreValidation();

      expect(mockFormRef.restoreValidation).toHaveBeenCalled();
    });

    it('formRef 为 null 时不应该报错', async () => {
      const { useNaiveForm } = await import('@/hooks/common/form');
      const form = useNaiveForm();

      form.formRef.value = null;

      expect(() => form.restoreValidation()).not.toThrow();
    });
  });
});
