/**
 * 认证相关 API 测试
 */
import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchCaptchaCode,
  fetchGetUserInfo,
  fetchLogin,
  fetchLogout,
  fetchRegister,
  fetchSocialLoginCallback,
  fetchTenantList
} from '@/service/api/auth';

describe('认证相关 API', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(axios);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('fetchTenantList', () => {
    it('应正确获取租户列表', async () => {
      const mockData = [
        { tenantId: '1', tenantName: '租户1' },
        { tenantId: '2', tenantName: '租户2' }
      ];
      mock.onGet('/auth/tenant/list').reply(200, mockData);
      const result = await fetchTenantList();
      expect(result.data).toHaveLength(2);
    });
  });

  describe('fetchCaptchaCode', () => {
    it('应正确获取验证码', async () => {
      const mockData = {
        uuid: 'test-uuid',
        img: 'data:image/png;base64,abc123'
      };
      mock.onGet('/auth/code').reply(200, mockData);
      const result = await fetchCaptchaCode();
      expect(result.data.uuid).toBe('test-uuid');
    });
  });

  describe('fetchLogin', () => {
    it('应正确登录', async () => {
      const mockData = {
        token: 'test-token',
        userInfo: { userId: 1, userName: 'admin' }
      };
      mock.onPost('/auth/login').reply(200, mockData);
      const result = await fetchLogin({ username: 'admin', password: '123456' });
      expect(result.data.token).toBe('test-token');
    });

    it('应设置正确的请求头', async () => {
      mock.onPost('/auth/login').reply(200, {});
      await fetchLogin({ username: 'admin', password: '123456' });
      const headers = mock.history.post[0].headers;
      expect(headers.isToken).toBe(false);
      expect(headers.isEncrypt).toBe(true);
      expect(headers.repeatSubmit).toBe(false);
    });
  });

  describe('fetchSocialLoginCallback', () => {
    it('应正确处理社交登录回调', async () => {
      mock.onPost('/auth/social/callback').reply(200, {});
      await fetchSocialLoginCallback({ source: 'weixin', code: 'test' });
      expect(mock.history.post[0].method).toBe('post');
    });
  });

  describe('fetchRegister', () => {
    it('应正确注册用户', async () => {
      const mockData = {
        token: 'new-user-token',
        userInfo: { userId: 2, userName: 'newuser' }
      };
      mock.onPost('/auth/register').reply(200, mockData);
      const result = await fetchRegister({ username: 'newuser', password: '123456' });
      expect(result.data.token).toBe('new-user-token');
    });

    it('应设置正确的请求头', async () => {
      mock.onPost('/auth/register').reply(200, {});
      await fetchRegister({ username: 'test', password: 'pass' });
      const headers = mock.history.post[0].headers;
      expect(headers.isToken).toBe(false);
    });
  });

  describe('fetchGetUserInfo', () => {
    it('应正确获取用户信息', async () => {
      const mockData = {
        userId: 1,
        userName: 'admin',
        roles: ['admin']
      };
      mock.onGet('/system/user/getInfo').reply(200, mockData);
      const result = await fetchGetUserInfo();
      expect(result.data.userId).toBe(1);
    });
  });

  describe('fetchLogout', () => {
    it('应正确登出', async () => {
      mock.onPost('/auth/logout').reply(200);
      await fetchLogout();
      expect(mock.history.post[0].url).toContain('/auth/logout');
    });
  });
});
