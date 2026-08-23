/**
 * useCaptcha Hook 测试
 * 测试验证码发送和倒计时功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock 依赖
vi.mock('@sa/hooks', () => ({
  useCountDown: vi.fn(() => ({
    count: { value: 0 },
    start: vi.fn(),
    stop: vi.fn(),
    isCounting: { value: false }
  })),
  useLoading: vi.fn(() => ({
    loading: { value: false },
    startLoading: vi.fn(),
    endLoading: vi.fn()
  }))
}));

vi.mock('@/constants/reg', () => ({
  REG_PHONE: /^[1][3-9]\d{9}$/
}));

vi.mock('@/locales', () => ({
  $t: vi.fn((key: string) => key)
}));

// Mock window.$message
Object.defineProperty(window, '$message', {
  value: {
    error: vi.fn(),
    success: vi.fn()
  },
  writable: true
});

describe('useCaptcha', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('初始化', () => {
    it('应该创建 useCaptcha hook', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      expect(captcha).toBeDefined();
      expect(captcha.label).toBeDefined();
      expect(captcha.start).toBeDefined();
      expect(captcha.stop).toBeDefined();
      expect(captcha.isCounting).toBeDefined();
      expect(captcha.loading).toBeDefined();
      expect(captcha.getCaptcha).toBeDefined();
    });

    it('应该返回初始状态', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      expect(captcha.loading.value).toBe(false);
    });
  });

  describe('isPhoneValid', () => {
    it('空手机号应该返回 false', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      const result = captcha.isPhoneValid('');
      expect(result).toBe(false);
      expect(window.$message.error).toHaveBeenCalled();
    });

    it('空格手机号应该返回 false', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      const result = captcha.isPhoneValid('   ');
      expect(result).toBe(false);
    });

    it('格式正确的手机号应该返回 true', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      const result = captcha.isPhoneValid('13812345678');
      expect(result).toBe(true);
    });

    it('格式错误的手机号应该返回 false', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      const result = captcha.isPhoneValid('1234567890');
      expect(result).toBe(false);
      expect(window.$message.error).toHaveBeenCalled();
    });

    it('过短的手机号应该返回 false', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      const result = captcha.isPhoneValid('12345');
      expect(result).toBe(false);
    });
  });

  describe('getCaptcha', () => {
    it('无效手机号时不应该发送请求', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      await captcha.getCaptcha('');

      expect(captcha.loading.value).toBe(false);
    });

    it('加载中时不应该重复发送请求', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      captcha.loading.value = true;

      await captcha.getCaptcha('13812345678');

      expect(window.$message.error).not.toHaveBeenCalled();
    });

    it('有效手机号应该开始加载并发送请求', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      const requestPromise = captcha.getCaptcha('13812345678');

      expect(captcha.loading.value).toBe(true);

      vi.advanceTimersByTime(500);
      await requestPromise;

      expect(captcha.loading.value).toBe(false);
      expect(window.$message.success).toHaveBeenCalled();
    });
  });

  describe('label 计算属性', () => {
    it('非加载和非倒计时状态应该显示默认文本', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const { useCountDown } = await import('@sa/hooks');

      const mockCountDown = useCountDown(10);
      mockCountDown.isCounting.value = false;

      const captcha = useCaptcha();

      expect(captcha.label.value).toContain('page.login.codeLogin.getCode');
    });

    it('加载状态应该显示空文本', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      captcha.loading.value = true;

      expect(captcha.label.value).toBe('');
    });
  });

  describe('倒计时控制', () => {
    it('start 函数应该可用', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const { useCountDown } = await import('@sa/hooks');

      const mockCountDown = useCountDown(10);
      const captcha = useCaptcha();

      expect(captcha.start).toBeDefined();
      captcha.start();
      expect(mockCountDown.start).toHaveBeenCalled();
    });

    it('stop 函数应该可用', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const { useCountDown } = await import('@sa/hooks');

      const mockCountDown = useCountDown(10);
      const captcha = useCaptcha();

      expect(captcha.stop).toBeDefined();
      captcha.stop();
      expect(mockCountDown.stop).toHaveBeenCalled();
    });
  });
});
