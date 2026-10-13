import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isStudioRevisionConflict } from '../message';
import { planRevisionConflict, saveWithConflictRetry } from '../revisionConflict';

/** curl 直打后端抓到的真实响应（20261013-chenweihua） */
const CONFLICT_BODY = {
  response: { status: 200, data: { code: 500, msg: '该页面已被其他会话修改，请刷新后重试' } }
};
const NETWORK_BODY = { response: { status: 200, data: { code: 500, msg: '画布背景保存失败' } } };
const AUTH_BODY = { response: { status: 401, data: null } };

describe('planRevisionConflict', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('🔴 冲突判据必须认得 flatRequest 的真实形态（msg 在 response.data.msg）', () => {
    // 这是后端实测原文。若判据只读顶层 message，这里就会红 ——
    // 而一旦认不出冲突，自愈整套逻辑都不会触发。
    expect(isStudioRevisionConflict(CONFLICT_BODY)).toBe(true);
  });

  it('非冲突错误（网络/业务失败）不触发任何版本号动作', async () => {
    const lookup = vi.fn();
    const plan = await planRevisionConflict(NETWORK_BODY, { p1: 5 }, lookup);
    expect(plan.isConflict).toBe(false);
    expect(plan.pages).toHaveLength(0);
    // 关键：不该去读服务端，那是网络失败，对齐版本号毫无意义
    expect(lookup).not.toHaveBeenCalled();
  });

  it('登录态失效不走这套处置（那是重新登录的事，不是换票能解决的）', async () => {
    const plan = await planRevisionConflict(AUTH_BODY, { p1: 5 }, async () => 9);
    expect(plan.isConflict).toBe(false);
  });

  it('冲突且本机版本号落后 ⇒ 换票 + 丢基线，为下一轮重试铺路', async () => {
    // 实测场景：库里已被推进到 6，浏览器仍持 5
    const plan = await planRevisionConflict(CONFLICT_BODY, { p1: 5 }, async () => 6);
    expect(plan.isConflict).toBe(true);
    expect(plan.pages).toHaveLength(1);
    expect(plan.pages[0].shouldRealign).toBe(true);
    expect(plan.hintRetrySucceeds).toBe(true);
  });

  it('🔴 换票就必须丢差分基线 —— 留着会静默丢用户改动', async () => {
    // 基线是「上次成功落库的内容」。版本号已落后说明服务端被别人改过，
    // 继续拿旧基线算 diff，漏掉的节点会被当成「服务端没有」而无声丢弃。
    const plan = await planRevisionConflict(CONFLICT_BODY, { p1: 5 }, async () => 6);
    expect(plan.pages[0].shouldDropBaseline).toBe(true);
  });

  it('版本号已一致 ⇒ 不动作，也不谎称「重试就能成」', async () => {
    const plan = await planRevisionConflict(CONFLICT_BODY, { p1: 6 }, async () => 6);
    expect(plan.pages[0].shouldRealign).toBe(false);
    // 谎报成功会把用户送进死循环：反复点、反复冲突
    expect(plan.hintRetrySucceeds).toBe(false);
  });

  it('读不到服务端版本号 ⇒ 保持原状，绝不猜（不更差）', async () => {
    const plan = await planRevisionConflict(CONFLICT_BODY, { p1: 5 }, async () => null);
    expect(plan.pages[0].shouldRealign).toBe(false);
    expect(plan.pages[0].shouldDropBaseline).toBe(false);
    expect(plan.hintRetrySucceeds).toBe(false);
  });

  it('多页各自独立判断', async () => {
    const server: Record<string, number> = { p1: 6, p2: 3 };
    const plan = await planRevisionConflict(CONFLICT_BODY, { p1: 5, p2: 3 }, async id => server[id]);
    const byId = Object.fromEntries(plan.pages.map(p => [p.pageId, p]));
    expect(byId.p1.shouldRealign).toBe(true);
    expect(byId.p2.shouldRealign).toBe(false);
  });

  it('缺版本号的页不参与（没有票可换）', async () => {
    const plan = await planRevisionConflict(CONFLICT_BODY, { p1: 5, p2: undefined }, async () => 9);
    expect(plan.pages.map(p => p.pageId)).toEqual(['p1']);
  });
});

describe('saveWithConflictRetry（点保存必须落库）', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('一轮就成功 ⇒ 立刻返回，不做多余的换票读取', async () => {
    const realign = vi.fn(async () => true);
    const saved = await saveWithConflictRetry({
      maxAttempts: 2,
      saveOnce: async () => ({ saved: true, cause: null }),
      realign
    });
    expect(saved).toBe(true);
    expect(realign).not.toHaveBeenCalled();
  });

  it('🔴 撞冲突 ⇒ 换票后自动再来一轮，第二轮成功即算保存成功', async () => {
    // 用户诉求原话：「只要后台通一定要成功」——
    // 不该把「请再点一次」甩给用户，重试必须发生在内部。
    const saveOnce = vi
      .fn()
      .mockResolvedValueOnce({ saved: false, cause: CONFLICT_BODY })
      .mockResolvedValueOnce({ saved: true, cause: null });
    const realign = vi.fn(async () => true);
    const saved = await saveWithConflictRetry({ maxAttempts: 2, saveOnce, realign });
    expect(saved).toBe(true);
    expect(saveOnce).toHaveBeenCalledTimes(2);
    expect(realign).toHaveBeenCalledTimes(1);
  });

  it('非冲突失败（网络不可达）⇒ 一次都不重试', async () => {
    // 后端不通时重试只会放大故障，且必然同样失败。
    const saveOnce = vi.fn(async () => ({ saved: false, cause: NETWORK_BODY }));
    const realign = vi.fn(async () => true);
    const saved = await saveWithConflictRetry({ maxAttempts: 2, saveOnce, realign });
    expect(saved).toBe(false);
    expect(saveOnce).toHaveBeenCalledTimes(1);
    expect(realign).not.toHaveBeenCalled();
  });

  it('登录态失效不重试（重试改变不了「你没登录」）', async () => {
    const saveOnce = vi.fn(async () => ({ saved: false, cause: AUTH_BODY }));
    const saved = await saveWithConflictRetry({ maxAttempts: 2, saveOnce, realign: async () => true });
    expect(saved).toBe(false);
    expect(saveOnce).toHaveBeenCalledTimes(1);
  });

  it('换不到票（后端读不到权威版本）⇒ 停止，不空转', async () => {
    const saveOnce = vi.fn(async () => ({ saved: false, cause: CONFLICT_BODY }));
    const saved = await saveWithConflictRetry({ maxAttempts: 2, saveOnce, realign: async () => false });
    expect(saved).toBe(false);
    expect(saveOnce).toHaveBeenCalledTimes(1);
  });

  it('🔴 真并发分歧（有第三方持续改）⇒ 到上限就停，不无限 spin', async () => {
    const saveOnce = vi.fn(async () => ({ saved: false, cause: CONFLICT_BODY }));
    const realign = vi.fn(async () => true);
    const saved = await saveWithConflictRetry({ maxAttempts: 2, saveOnce, realign });
    expect(saved).toBe(false);
    expect(saveOnce).toHaveBeenCalledTimes(2);
    // 关键：第 2 轮已经是上限，不再为「已经没有下一轮」白换一次票
    expect(realign).toHaveBeenCalledTimes(1);
  });

  it('轮次编号从 1 开始递增（便于日志定位是第几轮失败）', async () => {
    const seen: number[] = [];
    await saveWithConflictRetry({
      maxAttempts: 3,
      saveOnce: async attempt => {
        seen.push(attempt);
        return { saved: false, cause: CONFLICT_BODY };
      },
      realign: async () => true
    });
    expect(seen).toEqual([1, 2, 3]);
  });
});
