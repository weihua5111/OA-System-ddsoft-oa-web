/**
 * 社交管理 API 测试
 * @description 测试 modules/system/social.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchSocialAuthBinding,
  fetchSocialAuthUnbinding,
  fetchSocialList,
} from '@/service/api/system/social';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchSocialAuthBinding - 获取跳转URL', () => {
  it('should return binding url', async () => {
    const mockData = 'https://oauth.example.com/authorize';
    mock.onGet(`${BASE_URL}/auth/binding/wechat`).reply(200, mockData);

    const result = await fetchSocialAuthBinding('wechat');
    expect(result.data).toBe('https://oauth.example.com/authorize');
  });

  it('should pass tenantId parameter', async () => {
    mock.onGet(`${BASE_URL}/auth/binding/github`).reply(200, '');

    await fetchSocialAuthBinding('github', 'tenant-001');
    expect(mock.history.get[0].params.tenantId).toBe('tenant-001');
  });

  it('should use default tenantId', async () => {
    mock.onGet(`${BASE_URL}/auth/binding/dingtalk`).reply(200, '');

    await fetchSocialAuthBinding('dingtalk');
    expect(mock.history.get[0].params.tenantId).toBe('000000');
  });
});

describe('fetchSocialAuthUnbinding - 解绑账户', () => {
  it('should unbind successfully', async () => {
    mock.onDelete(`${BASE_URL}/auth/unlock/1`).reply(200, true);

    const result = await fetchSocialAuthUnbinding(1);
    expect(result.data).toBe(true);
  });

  it('should handle string id', async () => {
    mock.onDelete(`${BASE_URL}/auth/unlock/social-001`).reply(200, true);

    const result = await fetchSocialAuthUnbinding('social-001');
    expect(result.data).toBe(true);
  });
});

describe('fetchSocialList - 查询社会化关系列表', () => {
  it('should return social list', async () => {
    const mockData = [
      { id: 1, source: 'wechat', nickname: '微信用户' },
      { id: 2, source: 'github', nickname: 'GitHub用户' },
    ];
    mock.onGet(`${BASE_URL}/system/social/list`).reply(200, mockData);

    const result = await fetchSocialList();
    expect(result.data).toHaveLength(2);
  });

  it('should return empty list', async () => {
    mock.onGet(`${BASE_URL}/system/social/list`).reply(200, []);

    const result = await fetchSocialList();
    expect(result.data).toHaveLength(0);
  });
});
