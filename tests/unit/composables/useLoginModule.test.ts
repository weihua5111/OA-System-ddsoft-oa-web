/**
 * useLoginModule Hook 测试
 * 测试登录模块导航功能
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock 依赖
vi.mock('@/hooks/common/router', () => ({
  useRouterPush: () => ({
    toggleLoginModule: vi.fn().mockResolvedValue(undefined)
  })
}));

describe('useLoginModule', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useLoginModule hook', async () => {
      const { useLoginModule } = await import('@/hooks/common/login-module');
      const loginModule = useLoginModule();

      expect(loginModule).toBeDefined();
      expect(loginModule.toRegister).toBeDefined();
      expect(loginModule.toResetPwd).toBeDefined();
      expect(loginModule.toLoginModule).toBeDefined();
    });

    it('应该使用 useRouterPush', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');

      await import('@/hooks/common/login-module');

      expect(useRouterPush).toHaveBeenCalled();
    });
  });

  describe('toRegister', () => {
    it('应该跳转到注册页面', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toggleLoginModule } = vi.mocked(useRouterPush());

      const { useLoginModule } = await import('@/hooks/common/login-module');
      await useLoginModule().toRegister();

      expect(toggleLoginModule).toHaveBeenCalledWith('register');
    });

    it('应该正确处理 Promise', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toggleLoginModule } = vi.mocked(useRouterPush());

      const { useLoginModule } = await import('@/hooks/common/login-module');
      const result = useLoginModule().toRegister();

      await expect(result).resolves.toBeUndefined();
    });
  });

  describe('toResetPwd', () => {
    it('应该跳转到重置密码页面', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toggleLoginModule } = vi.mocked(useRouterPush());

      const { useLoginModule } = await import('@/hooks/common/login-module');
      await useLoginModule().toResetPwd();

      expect(toggleLoginModule).toHaveBeenCalledWith('reset-pwd');
    });

    it('应该正确处理 Promise', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toggleLoginModule } = vi.mocked(useRouterPush());

      const { useLoginModule } = await import('@/hooks/common/login-module');
      const result = useLoginModule().toResetPwd();

      await expect(result).resolves.toBeUndefined();
    });
  });

  describe('toLoginModule', () => {
    it('应该跳转到指定登录模块', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toggleLoginModule } = vi.mocked(useRouterPush());

      const { useLoginModule } = await import('@/hooks/common/login-module');
      await useLoginModule().toLoginModule('pwd-login');

      expect(toggleLoginModule).toHaveBeenCalledWith('pwd-login');
    });

    it('应该支持手机号登录模块', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toggleLoginModule } = vi.mocked(useRouterPush());

      const { useLoginModule } = await import('@/hooks/common/login-module');
      await useLoginModule().toLoginModule('code-login');

      expect(toggleLoginModule).toHaveBeenCalledWith('code-login');
    });

    it('应该支持扫码登录模块', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toggleLoginModule } = vi.mocked(useRouterPush());

      const { useLoginModule } = await import('@/hooks/common/login-module');
      await useLoginModule().toLoginModule('qrcode-login');

      expect(toggleLoginModule).toHaveBeenCalledWith('qrcode-login');
    });

    it('应该正确处理 Promise', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toggleLoginModule } = vi.mocked(useRouterPush());

      const { useLoginModule } = await import('@/hooks/common/login-module');
      const result = useLoginModule().toLoginModule('register');

      await expect(result).resolves.toBeUndefined();
    });

    it('应该支持三方登录模块', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toggleLoginModule } = vi.mocked(useRouterPush());

      const { useLoginModule } = await import('@/hooks/common/login-module');
      await useLoginModule().toLoginModule('third-login');

      expect(toggleLoginModule).toHaveBeenCalledWith('third-login');
    });
  });

  describe('导航集成', () => {
    it('所有导航方法都使用 toggleLoginModule', async () => {
      const { useRouterPush } = await import('@/hooks/common/router');
      const { toggleLoginModule } = vi.mocked(useRouterPush());

      const { useLoginModule } = await import('@/hooks/common/login-module');
      const loginModule = useLoginModule();

      await loginModule.toRegister();
      await loginModule.toResetPwd();
      await loginModule.toLoginModule('pwd-login');

      expect(toggleLoginModule).toHaveBeenCalledTimes(3);
    });
  });
});
