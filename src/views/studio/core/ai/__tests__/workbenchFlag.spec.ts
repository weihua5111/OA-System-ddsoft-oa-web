/**
 * STUDIO-FE-04：AI 生成工作台 feature flag 灰度解析单测。
 * 覆盖 URL/env/系统配置优先级、租户/用户白名单、配置失败/空值/异常格式默认启用（不抛错）。
 * 20261228-chenweihua STUDIO-FE-04
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  WORKBENCH_FLAG_CONFIG_KEY,
  WORKBENCH_FLAG_ENV_KEY,
  WORKBENCH_FLAG_URL_PARAM,
  interpretWorkbenchConfig,
  resolveDefaultWorkbenchIdentity,
  resolveWorkbenchFlag
} from '../workbenchFlag';

const localState = vi.hoisted(() => ({ store: {} as Record<string, unknown> }));

vi.mock('@/utils/storage', () => ({
  localStg: {
    get: (key: string) => localState.store[key]
  }
}));

vi.mock('@/service/api/system/config', () => ({
  fetchGetConfigByKey: vi.fn()
}));

function configFetcher(data: unknown, error: unknown = null) {
  return vi.fn(async () => ({ data, error }));
}

describe('STUDIO-FE-04 工作台 feature flag 优先级', () => {
  beforeEach(() => {
    localState.store = {};
  });

  it('URL 参数优先于 env 与系统配置', async () => {
    const fetcher = configFetcher({ enabled: true });
    const off = await resolveWorkbenchFlag({
      search: `?${WORKBENCH_FLAG_URL_PARAM}=off`,
      envValue: 'on',
      fetchConfig: fetcher
    });
    expect(off.enabled).toBe(false);
    expect(off.source).toBe('url');
    expect(fetcher).not.toHaveBeenCalled();

    const on = await resolveWorkbenchFlag({
      search: `?${WORKBENCH_FLAG_URL_PARAM}=on`,
      envValue: 'off',
      fetchConfig: fetcher
    });
    expect(on.enabled).toBe(true);
    expect(on.source).toBe('url');
  });

  it('环境变量优先于系统配置', async () => {
    const fetcher = configFetcher('on');
    const off = await resolveWorkbenchFlag({ search: '', envValue: 'off', fetchConfig: fetcher });
    expect(off.enabled).toBe(false);
    expect(off.source).toBe('env');
    expect(fetcher).not.toHaveBeenCalled();

    const on = await resolveWorkbenchFlag({ search: '', envValue: 'true', fetchConfig: fetcher });
    expect(on.enabled).toBe(true);
    expect(on.source).toBe('env');
  });

  it('系统配置 JSON 关闭/开启均生效并读取配置键 studio.ai.workbench', async () => {
    const offFetcher = configFetcher(JSON.stringify({ enabled: false }));
    const off = await resolveWorkbenchFlag({ search: '', envValue: '', fetchConfig: offFetcher });
    expect(offFetcher).toHaveBeenCalledWith(WORKBENCH_FLAG_CONFIG_KEY);
    expect(WORKBENCH_FLAG_CONFIG_KEY).toBe('studio.ai.workbench');
    expect(off.enabled).toBe(false);
    expect(off.source).toBe('config');

    const on = await resolveWorkbenchFlag({
      search: '',
      envValue: '',
      fetchConfig: configFetcher(JSON.stringify({ enabled: true }))
    });
    expect(on.enabled).toBe(true);
    expect(on.source).toBe('config');
  });

  it('系统配置支持 on/off 简易字符串', async () => {
    const off = await resolveWorkbenchFlag({ search: '', envValue: '', fetchConfig: configFetcher('off') });
    expect(off.enabled).toBe(false);
    expect(off.source).toBe('config');
    const on = await resolveWorkbenchFlag({ search: '', envValue: '', fetchConfig: configFetcher('on') });
    expect(on.enabled).toBe(true);
  });

  it('租户与用户白名单：命中才启用，未命中返回 config-whitelist 关闭', async () => {
    const value = JSON.stringify({ enabled: true, tenantIds: ['t1', 't2'], userIds: [] });
    const hit = await resolveWorkbenchFlag({
      search: '',
      envValue: '',
      identity: { tenantId: 't2', userId: 'u1' },
      fetchConfig: configFetcher(value)
    });
    expect(hit.enabled).toBe(true);
    expect(hit.source).toBe('config-whitelist');

    const missTenant = await resolveWorkbenchFlag({
      search: '',
      envValue: '',
      identity: { tenantId: 't9', userId: 'u1' },
      fetchConfig: configFetcher(value)
    });
    expect(missTenant.enabled).toBe(false);
    expect(missTenant.source).toBe('config-whitelist');
    expect(missTenant.reason).toContain('租户');

    const missingIdentity = await resolveWorkbenchFlag({
      search: '',
      envValue: '',
      identity: {},
      fetchConfig: configFetcher(value)
    });
    expect(missingIdentity.enabled).toBe(false);
  });

  it('租户白名单与用户白名单同时配置时须同时命中', async () => {
    const value = JSON.stringify({ enabled: true, tenantIds: ['t1'], userIds: ['u1'] });
    const onlyTenant = await resolveWorkbenchFlag({
      search: '',
      envValue: '',
      identity: { tenantId: 't1', userId: 'u2' },
      fetchConfig: configFetcher(value)
    });
    expect(onlyTenant.enabled).toBe(false);
    expect(onlyTenant.reason).toContain('用户');

    const both = await resolveWorkbenchFlag({
      search: '',
      envValue: '',
      identity: { tenantId: 't1', userId: 'u1' },
      fetchConfig: configFetcher(value)
    });
    expect(both.enabled).toBe(true);
    expect(both.source).toBe('config-whitelist');
  });

  it('配置接口失败/返回错误/空值/格式异常均默认启用且不抛错', async () => {
    const rejected = vi.fn(async () => {
      throw new Error('network down');
    });
    const fromReject = await resolveWorkbenchFlag({ search: '', envValue: '', fetchConfig: rejected });
    expect(fromReject.enabled).toBe(true);
    expect(fromReject.source).toBe('default');

    const fromError = await resolveWorkbenchFlag({
      search: '',
      envValue: '',
      fetchConfig: configFetcher(null, { message: '500' })
    });
    expect(fromError.enabled).toBe(true);
    expect(fromError.source).toBe('default');

    const fallbackInputs: unknown[] = [null, undefined, '', '   ', '{broken-json', '[]', 42];
    const fallbackStates = await Promise.all(
      fallbackInputs.map(raw => resolveWorkbenchFlag({ search: '', envValue: '', fetchConfig: configFetcher(raw) }))
    );
    for (const state of fallbackStates) {
      expect(state.enabled).toBe(true);
      expect(state.source).toBe('default');
    }
  });

  it('interpretWorkbenchConfig 归一化数字型 ID 白名单并对未知值默认启用', () => {
    const state = interpretWorkbenchConfig({ enabled: 'on', tenantIds: [1001, ' 1002 '] }, { tenantId: '1002' });
    expect(state.enabled).toBe(true);
    expect(state.source).toBe('config-whitelist');

    const numeric = interpretWorkbenchConfig({ tenantIds: [1001] }, { tenantId: 1001 as unknown as string });
    expect(numeric.enabled).toBe(true);

    const weird = interpretWorkbenchConfig({ enabled: 'maybe' }, {});
    expect(weird.enabled).toBe(true);
    expect(weird.source).toBe('config');
  });

  it('默认身份从本地存储读取 userId/tenantId 并兼容 loginRember', () => {
    localState.store = { lastLoginUserId: 'u-9', tenantId: 't-9' };
    expect(resolveDefaultWorkbenchIdentity()).toEqual({ userId: 'u-9', tenantId: 't-9' });

    localState.store = { lastLoginUserId: ' u-7 ', loginRember: JSON.stringify({ tenantId: 't-7' }) };
    expect(resolveDefaultWorkbenchIdentity()).toEqual({ userId: 'u-7', tenantId: 't-7' });

    localState.store = { loginRember: 'not-json' };
    expect(resolveDefaultWorkbenchIdentity()).toEqual({});

    localState.store = { lastLoginUserId: 'u-1', loginRember: JSON.stringify({ tenantId: '  ' }) };
    expect(resolveDefaultWorkbenchIdentity()).toEqual({ userId: 'u-1' });
  });

  it('默认身份参与白名单判定：白名单未命中时关闭', async () => {
    localState.store = { lastLoginUserId: 'u-outside', tenantId: 't-outside' };
    const state = await resolveWorkbenchFlag({
      search: '',
      envValue: '',
      fetchConfig: configFetcher({ enabled: true, tenantIds: ['t-only'], userIds: [] })
    });
    expect(state.enabled).toBe(false);
    expect(state.source).toBe('config-whitelist');
  });

  it('环境变量键名与 URL 参数键名固定', () => {
    expect(WORKBENCH_FLAG_ENV_KEY).toBe('VITE_STUDIO_AI_WORKBENCH');
    expect(WORKBENCH_FLAG_URL_PARAM).toBe('studioAiWorkbench');
  });
});
