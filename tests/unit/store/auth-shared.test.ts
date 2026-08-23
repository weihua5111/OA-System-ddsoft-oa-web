/**
 * Auth Shared Utilities 单元测试
 * 测试 src/store/modules/auth/shared.ts 中的 token 存储工具函数
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getToken, setToken, clearAuthStorage } from '@/store/modules/auth/shared';

describe('Auth Shared Utilities', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe('getToken', () => {
    it('应返回空字符串当 access_token 不存在', () => {
      const result = getToken();
      expect(result).toBe('');
    });

    it('应正确返回已存储的 access_token', () => {
      localStorage.setItem('access_token', 'test-token-123');
      const result = getToken();
      expect(result).toBe('test-token-123');
    });

    it('应返回空字符串当 access_token 为空字符串', () => {
      localStorage.setItem('access_token', '');
      const result = getToken();
      expect(result).toBe('');
    });
  });

  describe('setToken', () => {
    it('应写入 localStg token', () => {
      setToken('new-token-abc');
      const localStgToken = localStorage.getItem('token');
      expect(localStgToken).toBeTruthy();
    });

    it('应写入 access_token 到 localStorage', () => {
      setToken('access-token-xyz');
      const accessToken = localStorage.getItem('access_token');
      expect(accessToken).toBe('access-token-xyz');
    });

    it('应写入 sso_token 到 localStorage', () => {
      setToken('sso-compatible-token');
      const ssoToken = localStorage.getItem('sso_token');
      expect(ssoToken).toBe('sso-compatible-token');
    });

    it('应覆盖已存在的 token', () => {
      localStorage.setItem('access_token', 'old-token');
      setToken('new-token');
      expect(localStorage.getItem('access_token')).toBe('new-token');
    });
  });

  describe('clearAuthStorage', () => {
    it('应清除 localStg token', () => {
      localStorage.setItem('token', '"test-token"');
      clearAuthStorage();
      const token = localStorage.getItem('token');
      expect(token).toBeNull();
    });

    it('应清除 refreshToken', () => {
      localStorage.setItem('refreshToken', '"refresh-token"');
      clearAuthStorage();
      const refreshToken = localStorage.getItem('refreshToken');
      expect(refreshToken).toBeNull();
    });

    it('应清除 sso_token', () => {
      localStorage.setItem('sso_token', 'sso-token');
      clearAuthStorage();
      const ssoToken = localStorage.getItem('sso_token');
      expect(ssoToken).toBeNull();
    });

    it('应清除 sso_user', () => {
      localStorage.setItem('sso_user', '{"userId":"1"}');
      clearAuthStorage();
      const ssoUser = localStorage.getItem('sso_user');
      expect(ssoUser).toBeNull();
    });

    it('应清除 sso_backend', () => {
      localStorage.setItem('sso_backend', 'ruoyi');
      clearAuthStorage();
      const ssoBackend = localStorage.getItem('sso_backend');
      expect(ssoBackend).toBeNull();
    });

    it('应清除 login_type', () => {
      localStorage.setItem('login_type', 'local');
      clearAuthStorage();
      const loginType = localStorage.getItem('login_type');
      expect(loginType).toBeNull();
    });

    it('应清除 login_app_id', () => {
      localStorage.setItem('login_app_id', 'app-123');
      clearAuthStorage();
      const loginAppId = localStorage.getItem('login_app_id');
      expect(loginAppId).toBeNull();
    });

    it('应清除 access_token', () => {
      localStorage.setItem('access_token', 'access-token');
      clearAuthStorage();
      const accessToken = localStorage.getItem('access_token');
      expect(accessToken).toBeNull();
    });

    it('应同时清除所有存储键', () => {
      localStorage.setItem('token', '"token"');
      localStorage.setItem('refreshToken', '"refresh"');
      localStorage.setItem('access_token', 'access');
      localStorage.setItem('sso_token', 'sso');
      localStorage.setItem('sso_user', 'user');
      localStorage.setItem('sso_backend', 'backend');
      localStorage.setItem('login_type', 'type');
      localStorage.setItem('login_app_id', 'app');

      clearAuthStorage();

      expect(localStorage.getItem('token')).toBeNull();
      expect(localStorage.getItem('refreshToken')).toBeNull();
      expect(localStorage.getItem('access_token')).toBeNull();
      expect(localStorage.getItem('sso_token')).toBeNull();
      expect(localStorage.getItem('sso_user')).toBeNull();
      expect(localStorage.getItem('sso_backend')).toBeNull();
      expect(localStorage.getItem('login_type')).toBeNull();
      expect(localStorage.getItem('login_app_id')).toBeNull();
    });

    it('在无任何存储时应正常工作', () => {
      expect(() => clearAuthStorage()).not.toThrow();
    });
  });
});
