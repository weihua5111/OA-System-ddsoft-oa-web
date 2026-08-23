/**
 * useLoginModule Hook 测试
 * 测试登录模块导航功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock 依赖
const mockToggleLoginModule = vi.fn();

vi.mock('@/hooks/common/router', () => ({
  useRouterPush: () => ({
    toggleLoginModule: mockToggleLoginModule
  })
}));

describe('useLoginModule', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockToggleLoginModule.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useLoginModule hook', async () => {
      const { useLoginModule } = await import('@/hooks/common/login-module');
      const module = useLoginModule();

      expect(module).toBeDefined();
      expect(module.toRegister).toBeDefined();
      expect(module.toResetPwd).toBeDefined();
      expect(module.toLoginModule).toBeDefined();
    });
  });

  describe('toRegister', () => {
    it('应该跳转到注册页面', async () => {
      const { useLoginModule } = await import('@/hooks/common/login-module');
      const { toRegister } = useLoginModule();

      await toRegister();

      expect(mockToggleLoginModule).toHaveBeenCalledWith('register');
    });
  });

  describe('toResetPwd', () => {
    it('应该跳转到重置密码页面', async () => {
      const { useLoginModule } = await import('@/hooks/common/login-module');
      const { toResetPwd } = useLoginModule();

      await toResetPwd();

      expect(mockToggleLoginModule).toHaveBeenCalledWith('reset-pwd');
    });
  });

  describe('toLoginModule', () => {
    it('应该跳转到指定的登录模块', async () => {
      const { useLoginModule } = await import('@/hooks/common/login-module');
      const { toLoginModule } = useLoginModule();

      await toLoginModule('pwd-login');

      expect(mockToggleLoginModule).toHaveBeenCalledWith('pwd-login');
    });

    it('应该支持手机验证码登录模块', async () => {
      const { useLoginModule } = await import('@/hooks/common/login-module');
      const { toLoginModule } = useLoginModule();

      await toLoginModule('code-login');

      expect(mockToggleLoginModule).toHaveBeenCalledWith('code-login');
    });
  });
});
