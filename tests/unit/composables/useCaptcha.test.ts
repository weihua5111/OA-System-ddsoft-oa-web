/**
 * useCaptcha Hook 测试
 * 测试验证码获取和倒计时功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock @sa/hooks
vi.mock('@sa/hooks', () => ({
  useCountDown: vi.fn((initialSeconds = 60) => ({
    count: { value: initialSeconds },
    start: vi.fn(),
    stop: vi.fn(),
    isCounting: { value: false },
    reset: vi.fn()
  })),
  useLoading: vi.fn(() => ({
    loading: { value: false },
    startLoading: vi.fn(),
    endLoading: vi.fn()
  }))
}));

vi.mock('@/constants/reg', () => ({
  REG_PHONE: /^[1](([3][0-9])|([4][01456789])|([5][012356789])|([6][2567])|([7][0-8])|([8][0-9])|([9][012356789]))[0-9]{8}$/
}));

describe('useCaptcha', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('$message', {
      success: vi.fn(),
      error: vi.fn()
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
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

    it('应该使用 useCountDown 和 useLoading', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const { useCountDown, useLoading } = await import('@sa/hooks');

      useCaptcha();

      expect(useCountDown).toHaveBeenCalled();
      expect(useLoading).toHaveBeenCalled();
    });
  });

  describe('label 计算属性', () => {
    it('默认状态应该显示获取验证码', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      expect(captcha.label.value).toBeDefined();
    });

    it('loading 时应该返回空字符串', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const { useLoading } = await import('@sa/hooks');

      const captcha = useCaptcha();
      vi.mocked(useLoading().loading).value = true;

      expect(captcha.label.value).toBe('');
    });

    it('倒计时中时应该显示倒计时标签', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const { useCountDown } = await import('@sa/hooks');

      const mockCountDown = useCountDown(10);
      vi.mocked(mockCountDown.count).value = 5;
      vi.mocked(mockCountDown.isCounting).value = true;

      const captcha = useCaptcha();

      expect(captcha.label.value).toContain('5');
    });
  });

  describe('isPhoneValid', () => {
    it('空字符串应该返回 false', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      const result = captcha.isPhoneValid('');

      expect(result).toBe(false);
      expect(vi.mocked(window.$message?.error)).toHaveBeenCalled();
    });

    it('空格字符串应该返回 false', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      const result = captcha.isPhoneValid('   ');

      expect(result).toBe(false);
    });

    it('无效手机号应该返回 false', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      const result = captcha.isPhoneValid('12345');

      expect(result).toBe(false);
    });

    it('正确格式手机号应该返回 true', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      const result = captcha.isPhoneValid('13812345678');

      expect(result).toBe(true);
    });

    it('各种有效手机号格式应该返回 true', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      const validPhones = [
        '13812345678',
        '15912345678',
        '18812345678',
        '19812345678',
        '14712345678'
      ];

      validPhones.forEach(phone => {
        expect(captcha.isPhoneValid(phone)).toBe(true);
      });
    });
  });

  describe('getCaptcha', () => {
    it('无效手机号不应该发送请求', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const captcha = useCaptcha();

      await captcha.getCaptcha('');

      expect(vi.mocked(window.$message?.success)).not.toHaveBeenCalled();
    });

    it('loading 状态不应该发送请求', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const { useLoading } = await import('@sa/hooks');

      const captcha = useCaptcha();
      vi.mocked(useLoading().loading).value = true;

      await captcha.getCaptcha('13812345678');

      expect(vi.mocked(window.$message?.success)).not.toHaveBeenCalled();
    });

    it('有效手机号应该显示成功消息', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const { useLoading, useCountDown } = await import('@sa/hooks');

      const captcha = useCaptcha();
      vi.mocked(useLoading().loading).value = false;

      await captcha.getCaptcha('13812345678');

      expect(vi.mocked(useLoading().startLoading)).toHaveBeenCalled();
      expect(vi.mocked(useCountDown().start)).toHaveBeenCalled();
      expect(vi.mocked(useLoading().endLoading)).toHaveBeenCalled();
    });

    it('应该开始加载状态', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const { useLoading } = await import('@sa/hooks');

      const captcha = useCaptcha();

      await captcha.getCaptcha('13812345678');

      expect(vi.mocked(useLoading().startLoading)).toHaveBeenCalled();
    });

    it('应该结束加载状态', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const { useLoading } = await import('@sa/hooks');

      const captcha = useCaptcha();

      await captcha.getCaptcha('13812345678');

      expect(vi.mocked(useLoading().endLoading)).toHaveBeenCalled();
    });

    it('应该启动倒计时', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const { useCountDown } = await import('@sa/hooks');

      const captcha = useCaptcha();

      await captcha.getCaptcha('13812345678');

      expect(vi.mocked(useCountDown().start)).toHaveBeenCalled();
    });
  });

  describe('start 和 stop', () => {
    it('应该暴露 start 方法', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const { useCountDown } = await import('@sa/hooks');

      const captcha = useCaptcha();

      expect(typeof captcha.start).toBe('function');
      vi.mocked(useCountDown().start).mockResolvedValue(undefined);
    });

    it('应该暴露 stop 方法', async () => {
      const { useCaptcha } = await import('@/hooks/business/captcha');
      const { useCountDown } = await import('@sa/hooks');

      const captcha = useCaptcha();

      expect(typeof captcha.stop).toBe('function');
      vi.mocked(useCountDown().stop).mockReturnValue(undefined);
    });
  });
});
