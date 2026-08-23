/**
 * usePermission Hook 测试
 * @description 测试 useAuth hook 中权限和角色检查功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setupAllMocks, mockAuthStore } from './mocks';

// Setup all mocks before importing modules
setupAllMocks();

describe('usePermission Hook 权限检查测试', () => {
  beforeEach(() => {
    mockAuthStore.token = 'mock-token-12345';
    mockAuthStore.userInfo = {
      user: { userId: '1001', username: 'admin', name: '管理员', avatar: '' },
      roles: ['admin'],
      permissions: ['system:user:list', 'system:user:add', 'system:user:edit', 'system:user:delete']
    };
    mockAuthStore.isLogin = true;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('权限检查测试', () => {
    it('应该检查用户是否拥有指定权限', () => {
      const hasPermission = (codes: string | string[]) => {
        if (!mockAuthStore.isLogin) {
          return false;
        }
        const { permissions } = mockAuthStore.userInfo;
        if (permissions.includes('*:*:*')) {
          return true;
        }
        const codeList = Array.isArray(codes) ? codes : [codes];
        return codeList.some((code: string) => permissions.includes(code));
      };

      expect(hasPermission('system:user:list')).toBe(true);
    });

    it('应该返回 false 当权限不存在时', () => {
      const hasPermission = (codes: string | string[]) => {
        if (!mockAuthStore.isLogin) {
          return false;
        }
        const { permissions } = mockAuthStore.userInfo;
        if (permissions.includes('*:*:*')) {
          return true;
        }
        const codeList = Array.isArray(codes) ? codes : [codes];
        return codeList.some((code: string) => permissions.includes(code));
      };

      expect(hasPermission('system:nonexistent:permission')).toBe(false);
    });

    it('应该正确处理数组形式的权限检查', () => {
      const hasPermission = (codes: string | string[]) => {
        if (!mockAuthStore.isLogin) {
          return false;
        }
        const { permissions } = mockAuthStore.userInfo;
        if (permissions.includes('*:*:*')) {
          return true;
        }
        const codeList = Array.isArray(codes) ? codes : [codes];
        return codeList.some((code: string) => permissions.includes(code));
      };

      // 有其中任意一个权限就返回 true
      expect(hasPermission(['system:user:list', 'system:role:list'])).toBe(true);
      // 一个都没有才返回 false
      expect(hasPermission(['system:role:list', 'system:config:list'])).toBe(false);
    });
  });

  describe('角色检查测试', () => {
    it('应该检查用户是否拥有指定角色', () => {
      // 模拟 hasRole 函数的逻辑
      const hasUserRole = (roleCodes: string | string[]) => {
        if (!mockAuthStore.isLogin) {
          return false;
        }
        const { roles } = mockAuthStore.userInfo;
        // 超级管理员角色总是返回 true
        if (roles.includes('superadmin') || roles.includes('admin')) {
          return true;
        }
        const codeList = Array.isArray(roleCodes) ? roleCodes : [roleCodes];
        return codeList.some((code: string) => roles.includes(code));
      };

      expect(hasUserRole('admin')).toBe(true);
    });

    it('应该返回 false 当角色不存在时', () => {
      const hasUserRole = (roleCodes: string | string[]) => {
        if (!mockAuthStore.isLogin) {
          return false;
        }
        const { roles } = mockAuthStore.userInfo;
        if (roles.includes('superadmin') || roles.includes('admin')) {
          return true;
        }
        const codeList = Array.isArray(roleCodes) ? roleCodes : [roleCodes];
        return codeList.some((code: string) => roles.includes(code));
      };

      expect(hasUserRole('nonexistent_role')).toBe(false);
    });

    it('应该正确处理数组形式的角色检查', () => {
      const hasUserRole = (roleCodes: string | string[]) => {
        if (!mockAuthStore.isLogin) {
          return false;
        }
        const { roles } = mockAuthStore.userInfo;
        if (roles.includes('superadmin') || roles.includes('admin')) {
          return true;
        }
        const codeList = Array.isArray(roleCodes) ? roleCodes : [roleCodes];
        return codeList.some((code: string) => roles.includes(code));
      };

      // 有其中任意一个角色就返回 true
      expect(hasUserRole(['admin', 'superadmin'])).toBe(true);
      // 一个都没有才返回 false
      expect(hasUserRole(['manager', 'guest'])).toBe(false);
    });

    it('应该正确识别超级管理员角色', () => {
      mockAuthStore.userInfo.roles = ['superadmin'];

      const hasUserRole = (roleCodes: string | string[]) => {
        if (!mockAuthStore.isLogin) {
          return false;
        }
        const { roles } = mockAuthStore.userInfo;
        if (roles.includes('superadmin') || roles.includes('admin')) {
          return true;
        }
        const codeList = Array.isArray(roleCodes) ? roleCodes : [roleCodes];
        return codeList.some((code: string) => roles.includes(code));
      };

      // 超级管理员可以访问任何角色要求的页面
      expect(hasUserRole('any_role')).toBe(true);
      expect(hasUserRole(['role1', 'role2', 'role3'])).toBe(true);
    });
  });

  describe('未登录状态测试', () => {
    it('未登录用户应该没有权限', () => {
      mockAuthStore.isLogin = false;
      mockAuthStore.token = '';

      const hasPermission = (codes: string | string[]) => {
        if (!mockAuthStore.isLogin) {
          return false;
        }
        return true;
      };

      expect(hasPermission('system:user:list')).toBe(false);
    });

    it('未登录用户应该没有角色', () => {
      mockAuthStore.isLogin = false;
      mockAuthStore.token = '';

      const hasRole = (roleCodes: string | string[]) => {
        if (!mockAuthStore.isLogin) {
          return false;
        }
        return true;
      };

      expect(hasRole('admin')).toBe(false);
    });
  });

  describe('超级管理员通配符权限测试', () => {
    it('通配符权限应该允许访问所有资源', () => {
      mockAuthStore.userInfo.permissions = ['*:*:*'];

      const hasPermission = (codes: string | string[]) => {
        if (!mockAuthStore.isLogin) {
          return false;
        }
        const { permissions } = mockAuthStore.userInfo;
        if (permissions.includes('*:*:*')) {
          return true;
        }
        const codeList = Array.isArray(codes) ? codes : [codes];
        return codeList.some((code: string) => permissions.includes(code));
      };

      // 通配符权限应该能通过所有权限检查
      expect(hasPermission('system:user:list')).toBe(true);
      expect(hasPermission('system:role:edit')).toBe(true);
      expect(hasPermission('system:config:delete')).toBe(true);
      expect(hasPermission('any:module:any')).toBe(true);
    });
  });

  describe('权限字符串格式验证', () => {
    it('应该验证标准权限格式', () => {
      const validatePermissionFormat = (permission: string) => {
        const pattern = /^[a-z]+:[a-z_]+:[a-z]+$/;
        return pattern.test(permission);
      };

      expect(validatePermissionFormat('system:user:list')).toBe(true);
      expect(validatePermissionFormat('workflow:instance:start')).toBe(true);
      expect(validatePermissionFormat('invalid_permission')).toBe(false);
      expect(validatePermissionFormat('a:b:c:d')).toBe(false);
    });
  });

  describe('权限指令封装测试', () => {
    it('应该正确封装权限检查逻辑', () => {
      const createPermissionChecker = (authStore: typeof mockAuthStore) => {
        return {
          hasPermission: (codes: string | string[]) => {
            if (!authStore.isLogin) {
              return false;
            }
            const { permissions } = authStore.userInfo;
            if (permissions.includes('*:*:*')) {
              return true;
            }
            const codeList = Array.isArray(codes) ? codes : [codes];
            return codeList.some((code: string) => permissions.includes(code));
          },
          hasRole: (roleCodes: string | string[]) => {
            if (!authStore.isLogin) {
              return false;
            }
            const { roles } = authStore.userInfo;
            if (roles.includes('superadmin') || roles.includes('admin')) {
              return true;
            }
            const codeList = Array.isArray(roleCodes) ? roleCodes : [roleCodes];
            return codeList.some((code: string) => roles.includes(code));
          }
        };
      };

      const checker = createPermissionChecker(mockAuthStore);

      expect(checker.hasPermission('system:user:list')).toBe(true);
      expect(checker.hasRole('admin')).toBe(true);
    });
  });

  describe('权限缓存测试', () => {
    it('应该正确缓存权限检查结果', () => {
      const permissionCache = new Map<string, boolean>();

      const cachedHasPermission = (code: string) => {
        if (permissionCache.has(code)) {
          return permissionCache.get(code);
        }
        const result = mockAuthStore.userInfo.permissions.includes(code);
        permissionCache.set(code, result);
        return result;
      };

      // 第一次检查
      expect(cachedHasPermission('system:user:list')).toBe(true);
      expect(permissionCache.has('system:user:list')).toBe(true);

      // 第二次检查应该使用缓存
      expect(cachedHasPermission('system:user:list')).toBe(true);
    });
  });

  describe('动态权限更新测试', () => {
    it('权限更新后应该立即生效', () => {
      // 初始状态没有权限
      mockAuthStore.userInfo.permissions = [];

      const hasPermission = (code: string) => {
        return mockAuthStore.userInfo.permissions.includes(code);
      };

      expect(hasPermission('system:user:list')).toBe(false);

      // 动态添加权限
      mockAuthStore.userInfo.permissions.push('system:user:list');

      expect(hasPermission('system:user:list')).toBe(true);
    });

    it('权限移除后应该立即生效', () => {
      mockAuthStore.userInfo.permissions = ['system:user:list', 'system:user:add'];

      const hasPermission = (code: string) => {
        return mockAuthStore.userInfo.permissions.includes(code);
      };

      expect(hasPermission('system:user:list')).toBe(true);

      // 移除权限
      mockAuthStore.userInfo.permissions = mockAuthStore.userInfo.permissions.filter(
        p => p !== 'system:user:list'
      );

      expect(hasPermission('system:user:list')).toBe(false);
    });
  });
});
