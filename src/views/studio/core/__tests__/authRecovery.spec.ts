/**
 * 登录态恢复与失效识别（A / B 的判据层）单测
 *
 * 20261013-chenweihua：这些判据的唯一价值在于「把登录态失效和别的失败区分开」。
 * 一旦退化成「什么都返回 true/false」，用户就会重新看到那句笼统的
 * 「当前页面未保存到服务器，请重试」，并再次陷入反复点重试的死循环。
 * 因此这里既有正向用例，也有**负向**用例（网络抖动绝不能被判成登录态失效）。
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isAuthExpiredError } from '../authRecovery';

// tokenStore 只用两个能力：判「凭据是否已确定失效」、以及换发。
// 这里 mock 掉，避免单测真的打后端（换发是动态 import 的 service/api/session）。
const mockIsSessionCredentialInvalid = vi.fn(() => false);
const mockRefreshSessionToken = vi.fn(async () => 'unavailable' as const);

vi.mock('@/utils/auth/tokenStore', () => ({
  isSessionCredentialInvalid: () => mockIsSessionCredentialInvalid(),
  refreshSessionToken: () => mockRefreshSessionToken()
}));

describe('isAuthExpiredError', () => {
  beforeEach(() => {
    mockIsSessionCredentialInvalid.mockReturnValue(false);
    mockRefreshSessionToken.mockResolvedValue('unavailable');
  });

  describe('应判为登录态失效', () => {
    it('HTTP 401（响应拦截器抛出的形态）', () => {
      expect(isAuthExpiredError({ response: { status: 401, data: {} } })).toBe(true);
    });

    it('HTTP 403', () => {
      expect(isAuthExpiredError({ response: { status: 403, data: {} } })).toBe(true);
    });

    it('裸错误对象上的 status=401', () => {
      expect(isAuthExpiredError({ status: 401 })).toBe(true);
    });

    it('业务码 401', () => {
      expect(isAuthExpiredError({ code: 401, msg: '未登录' })).toBe(true);
    });

    it('业务码 500 但 msg 是凭据失效语义（后端 R.fail 默认码就是 500）', () => {
      expect(
        isAuthExpiredError({ response: { status: 200, data: { code: 500, msg: '登录状态已失效，请重新登录' } } })
      ).toBe(true);
    });

    it('msg 命中「令牌无效」语义（无响应体，flatRequest 重抛的裸错误）', () => {
      expect(isAuthExpiredError({ message: '令牌无效' })).toBe(true);
    });

    it('tokenStore 明确认定凭据失效时兜底为真', () => {
      mockIsSessionCredentialInvalid.mockReturnValue(true);
      expect(isAuthExpiredError(new Error('某个说不清的原因'))).toBe(true);
    });
  });

  describe('绝不能判为登录态失效（否则会误导用户去重新登录）', () => {
    it('网络不可达：无响应、无状态码', () => {
      expect(isAuthExpiredError(new Error('Network Error'))).toBe(false);
    });

    it('超时', () => {
      expect(isAuthExpiredError({ code: 'ECONNABORTED', message: 'timeout of 60000ms exceeded' })).toBe(false);
    });

    it('HTTP 500 服务器内部错误', () => {
      expect(isAuthExpiredError({ response: { status: 500, data: { msg: '服务器内部错误' } } })).toBe(false);
    });

    it('乐观锁冲突 409 —— 是并发问题，重新登录没用', () => {
      expect(
        isAuthExpiredError({ response: { status: 200, data: { code: 409, msg: '该页面已被其他会话修改' } } })
      ).toBe(false);
    });

    it('后端业务报错（无鉴权语义）', () => {
      expect(isAuthExpiredError({ response: { status: 200, data: { code: 500, msg: '画布背景保存失败' } } })).toBe(
        false
      );
    });

    it('空值', () => {
      expect(isAuthExpiredError(null)).toBe(false);
      expect(isAuthExpiredError(undefined)).toBe(false);
    });
  });

  /**
   * 以下响应体是 20261013 用 curl 直接打后端实测抓到的**原文**，不是推测。
   * 锁死它们的目的：判据必须只对「登录态」敏感，对「业务失败」免疫 ——
   * 认错了就会出现两种典型事故：
   *   ① 把乐观锁冲突说成「请重新登录」，用户跑去重登，冲突原封不动还在；
   *   ② 把真实可救的业务失败说成「登录态已失效」，用户被赶去登录页丢编辑。
   *
   * 实测记录（valid token，PUT /studio/page）：
   *   正常保存 → {"code":200,"data":"6","msg":"操作成功"}
   *   同版本重放 → {"code":500,"data":null,"msg":"该页面已被其他会话修改，请刷新后重试"}
   *   无令牌   → HTTP 401（无业务体）
   */
  describe('实测真实响应（curl 打后端抓取）', () => {
    it('乐观锁冲突的真实报文 → 不得判成登录态失效', () => {
      expect(
        isAuthExpiredError({
          response: { status: 200, data: { code: 500, data: null, msg: '该页面已被其他会话修改，请刷新后重试' } }
        })
      ).toBe(false);
    });

    it('乐观锁冲突被 flatRequest 重抛成裸错误 → 同样不得判成登录态失效', () => {
      expect(isAuthExpiredError({ msg: '该页面已被其他会话修改，请刷新后重试' })).toBe(false);
    });

    it('无令牌的纯 HTTP 401（无业务体）→ 必须判成登录态失效', () => {
      expect(isAuthExpiredError({ response: { status: 401 } })).toBe(true);
    });
  });
});

describe('recoverAuthForSave', () => {
  beforeEach(() => {
    mockIsSessionCredentialInvalid.mockReturnValue(false);
    mockRefreshSessionToken.mockReset();
  });

  it('换发成功 → 返回 true，调用方应重试这次保存', async () => {
    mockRefreshSessionToken.mockResolvedValue('ok' as never);
    const { recoverAuthForSave } = await import('../authRecovery');
    await expect(recoverAuthForSave()).resolves.toBe(true);
  });

  it('凭据真失效 → 返回 false，调用方按原失败处理', async () => {
    mockRefreshSessionToken.mockResolvedValue('unauthorized' as never);
    const { recoverAuthForSave } = await import('../authRecovery');
    await expect(recoverAuthForSave()).resolves.toBe(false);
  });

  it('后端暂时不可达 → 返回 false（不是 true！会话可能仍有效，不得据此清登录态）', async () => {
    mockRefreshSessionToken.mockResolvedValue('unavailable' as never);
    const { recoverAuthForSave } = await import('../authRecovery');
    await expect(recoverAuthForSave()).resolves.toBe(false);
  });

  it('换发抛异常也不外抛（诊断交给调用点文案）', async () => {
    mockRefreshSessionToken.mockRejectedValue(new Error('network down'));
    const { recoverAuthForSave } = await import('../authRecovery');
    await expect(recoverAuthForSave()).resolves.toBe(false);
  });
});
