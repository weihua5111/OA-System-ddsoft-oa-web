/**
 * useAuth Hook 测试
 * 测试权限和角色检查功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock 依赖
vi.mock('@/store/modules/auth', () => ({
  useAuthStore: () => ({
    isLogin: true,
    userInfo: {
      permissions: [],
      roles: []
    }
  })
}));

describe('useAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useAuth hook', async () => {
      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth).toBeDefined();
      expect(auth.hasAuth).toBeDefined();
      expect(auth.hasRole).toBeDefined();
    });
  });

  describe('hasAuth', () => {
    it('未登录时应该返回 false', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: false,
        userInfo: { permissions: [], roles: [] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasAuth('test:read')).toBe(false);
    });

    it('超级管理员权限应该返回 true', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: true,
        userInfo: { permissions: ['*:*:*'], roles: [] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasAuth('any:permission')).toBe(true);
    });

    it('拥有对应权限时应该返回 true', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: true,
        userInfo: { permissions: ['user:read', 'user:write'], roles: [] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasAuth('user:read')).toBe(true);
    });

    it('没有对应权限时应该返回 false', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: true,
        userInfo: { permissions: ['user:read'], roles: [] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasAuth('user:delete')).toBe(false);
    });

    it('单个权限字符串应该正常工作', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: true,
        userInfo: { permissions: ['system:config'], roles: [] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasAuth('system:config')).toBe(true);
    });

    it('权限数组中有一个匹配应该返回 true', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: true,
        userInfo: { permissions: ['user:read'], roles: [] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasAuth(['user:read', 'user:write', 'user:delete'])).toBe(true);
    });

    it('权限数组全部不匹配应该返回 false', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: true,
        userInfo: { permissions: ['user:read'], roles: [] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasAuth(['admin:read', 'admin:write'])).toBe(false);
    });
  });

  describe('hasRole', () => {
    it('未登录时应该返回 false', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: false,
        userInfo: { permissions: [], roles: ['admin'] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasRole('admin')).toBe(false);
    });

    it('superadmin 角色应该返回 true', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: true,
        userInfo: { permissions: [], roles: ['superadmin'] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasRole('any:role')).toBe(true);
    });

    it('admin 角色应该返回 true', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: true,
        userInfo: { permissions: [], roles: ['admin'] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasRole('any:role')).toBe(true);
    });

    it('拥有对应角色时应该返回 true', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: true,
        userInfo: { permissions: [], roles: ['manager', 'hr'] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasRole('manager')).toBe(true);
    });

    it('没有对应角色时应该返回 false', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: true,
        userInfo: { permissions: [], roles: ['employee'] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasRole('manager')).toBe(false);
    });

    it('单个角色字符串应该正常工作', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: true,
        userInfo: { permissions: [], roles: ['developer'] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasRole('developer')).toBe(true);
    });

    it('角色数组中有一个匹配应该返回 true', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: true,
        userInfo: { permissions: [], roles: ['developer'] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasRole(['developer', 'manager', 'admin'])).toBe(true);
    });

    it('角色数组全部不匹配应该返回 false', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: true,
        userInfo: { permissions: [], roles: ['employee'] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasRole(['manager', 'admin', 'superadmin'])).toBe(false);
    });

    it('空权限数组应该返回 false', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: true,
        userInfo: { permissions: [], roles: [] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasAuth([])).toBe(false);
    });

    it('空角色数组应该返回 false', async () => {
      const { useAuthStore } = await import('@/store/modules/auth');
      vi.mocked(useAuthStore).mockReturnValue({
        isLogin: true,
        userInfo: { permissions: [], roles: [] }
      } as any);

      const { useAuth } = await import('@/hooks/business/auth');
      const auth = useAuth();

      expect(auth.hasRole([])).toBe(false);
    });
  });
});
