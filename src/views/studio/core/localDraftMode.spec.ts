/**
 * 本地草稿模式单测（P1-T27-08）。
 * 20260923-chenweihua
 */

import { afterEach, describe, expect, it } from 'vitest';
import {
  enterLocalDraftMode,
  exitLocalDraftMode,
  getStudioStorageMode,
  isLocalDraftMode,
  isRetriableBackendError,
  resetLocalDraftModeForTest
} from './localDraftMode';
import { getStudioRepository, httpStudioRepository, localStudioRepository } from '../repository';

describe('localDraftMode', () => {
  afterEach(() => resetLocalDraftModeForTest());

  it('默认 remote，enter/exit 切换', () => {
    expect(getStudioStorageMode()).toBe('remote');
    expect(isLocalDraftMode()).toBe(false);
    enterLocalDraftMode();
    expect(isLocalDraftMode()).toBe(true);
    expect(getStudioStorageMode()).toBe('local');
    exitLocalDraftMode();
    expect(isLocalDraftMode()).toBe(false);
  });

  it('401/403 不降级', () => {
    expect(isRetriableBackendError({ response: { status: 401 } })).toBe(false);
    expect(isRetriableBackendError({ response: { status: 403 } })).toBe(false);
    expect(isRetriableBackendError(new Error('Unauthorized'))).toBe(false);
  });

  it('5xx / 404 / 网络错误可降级', () => {
    expect(isRetriableBackendError({ response: { status: 502 } })).toBe(true);
    expect(isRetriableBackendError({ response: { status: 404 } })).toBe(true);
    expect(isRetriableBackendError({ code: 'ERR_NETWORK', message: 'Network Error' })).toBe(true);
    expect(isRetriableBackendError({ code: 'ECONNABORTED', message: 'timeout' })).toBe(true);
  });

  it('仓储随模式切换', () => {
    expect(getStudioRepository()).toBe(httpStudioRepository);
    enterLocalDraftMode();
    expect(getStudioRepository()).toBe(localStudioRepository);
  });
});
