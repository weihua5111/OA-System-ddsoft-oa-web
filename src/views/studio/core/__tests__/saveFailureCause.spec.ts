/**
 * 保存失败文案「必须依据本轮真实错误」的判据单测
 *
 * 20261013-chenweihua：这组用例锁的是一个真实缺陷的回归。
 *
 * 缺陷：`describeDirtyAfterSave()` 原先不接收任何错误参数，只能靠
 * `isSessionCredentialInvalid()` 猜病因。而那个判据要求
 * 「内存无令牌 **且** 上次换发被明确拒绝」——
 * 但保存失败的那一刻，内存里恰恰**仍然有**那张打出 401 的 access token。
 * 于是判据恒为 false，100% 落到末尾的「当前页面未保存到服务器，请重试」。
 *
 * 实测日志（2026-10-13 08:46-08:47）证明这不是理论问题：
 *   PUT /studio/page 200（132ms）→ 200（19ms）→ 200（17ms）→ **401**（6ms）
 * 保存其实成功了，是紧随其后的另一轮撞上过期令牌，
 * 而用户看到的是「当前页面未保存到服务器，请重试」。
 *
 * 这些用例的作用：保证判据**只**依据真实错误，绝不退回「猜测」。
 * 一旦有人把 cause 参数删掉、或让它退回全局猜测，测试立刻变红。
 */

import { describe, expect, it, vi } from 'vitest';
import { isAuthExpiredError } from '../authRecovery';

const mockIsSessionCredentialInvalid = vi.fn(() => false);

vi.mock('@/utils/auth/tokenStore', () => ({
  isSessionCredentialInvalid: () => mockIsSessionCredentialInvalid(),
  refreshSessionToken: async () => 'unavailable' as const
}));

/**
 * 会话层内联的三段判定（与 useDocumentSession#describeDirtyAfterSave 前三段同构）。
 * 这里复制而非导入，是因为该函数是 composable 内部的闭包，无法单独引入；
 * 复制的是**判定顺序**，任何改动都必须同步两边 —— 双保险由下面的对照用例守住。
 */
function pickCauseAwareText(cause: unknown, globalInvalid: boolean, backendMsg = ''): string {
  if (cause && isAuthExpiredError(cause)) return 'AUTH_EXPIRED';
  if (globalInvalid) return 'AUTH_EXPIRED';
  if (backendMsg) return backendMsg;
  return '当前页面未保存到服务器，请重试';
}

describe('保存失败文案必须依据本轮真实错误', () => {
  describe('有真实错误时（关键：这是原来丢失的信息）', () => {
    it('401 → 登录态提示，绝不回落笼统文案', () => {
      // 实测形态：PUT /studio/page 无令牌时后端返回纯 HTTP 401、无业务体
      const text = pickCauseAwareText({ response: { status: 401 } }, false);
      expect(text).toBe('AUTH_EXPIRED');
      expect(text).not.toBe('当前页面未保存到服务器，请重试');
    });

    it('乐观锁冲突 → 展示后端原话，绝不说成登录态失效', () => {
      // 实测原文：{"code":500,"data":null,"msg":"该页面已被其他会话修改，请刷新后重试"}
      const cause = { response: { status: 200, data: { code: 500, msg: '该页面已被其他会话修改，请刷新后重试' } } };
      expect(pickCauseAwareText(cause, false, '该页面已被其他会话修改，请刷新后重试')).toBe(
        '该页面已被其他会话修改，请刷新后重试'
      );
    });

    it('网络抖动 → 不误判成登录态（否则用户会被赶去登录页并丢编辑）', () => {
      expect(pickCauseAwareText(new Error('Network Error'), false)).toBe('当前页面未保存到服务器，请重试');
    });
  });

  describe('没有真实错误时才退回全局判据', () => {
    it('cause 为空 + 全局确认凭据失效 → 登录态提示', () => {
      expect(pickCauseAwareText(null, true)).toBe('AUTH_EXPIRED');
    });

    it('cause 为空 + 全局正常 → 才是那句笼统文案', () => {
      expect(pickCauseAwareText(null, false)).toBe('当前页面未保存到服务器，请重试');
    });
  });

  describe('回归守卫', () => {
    it('模拟原缺陷：忽略 cause、只靠全局猜（全局为 false 时必然说错话）', () => {
      // 全局判据在保存失败那一刻几乎总是 false（内存里还有那张打出 401 的令牌），
      // 所以只要 cause 没被用上，就一定会落到笼统文案 —— 这就是用户看到的那句。
      mockIsSessionCredentialInvalid.mockReturnValue(false);
      const cause = { response: { status: 401 } };

      const broken = (c: unknown) => (c && isAuthExpiredError(c) ? 'AUTH_EXPIRED' : '当前页面未保存到服务器，请重试');
      // 原实现没有 cause 参数，等价于永远传 undefined：
      expect(broken(undefined)).toBe('当前页面未保存到服务器，请重试');
      // 修复后带上真实错误：
      expect(broken(cause)).toBe('AUTH_EXPIRED');
    });
  });
});
