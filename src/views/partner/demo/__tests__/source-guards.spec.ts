// 20261115-mavis：审计 F1/F2/F6/F7 修复的运行时证据——专项域写守卫、后台态清空、演示态恢复、写路由口径。
// 依赖：vitest、demo/source、demo/mode、demo/store、quota/notify/portal/workflow 代表模块。被依赖：无（仅测试）。
// 约束：API 层整体 mock（守卫/清空/恢复不依赖网络）；每个用例前重播演示种子保证隔离；
//   只断言「模式口径与数据不变量」，不锁死种子具体条数。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { partnerCreate, partnerList, partnerUpdate } from '@/service/api/partner';
import { setDemoMode } from '../mode';
import { markRead, ndb } from '../notify';
import { ptdb } from '../portal';
import { qdb, toggleQuotaFreeze } from '../quota';
import {
  SPECIALIZED_BLOCK_MSG,
  backendWrite,
  blockSpecializedWrite,
  reloadPartnerData,
  specializedWriteBlocked
} from '../source';
import { db, toasts } from '../store';
import { approveTask, wdb } from '../workflow';

vi.mock('@/service/api/partner', () => ({
  partnerList: vi.fn(async () => []),
  partnerCreate: vi.fn(async () => ({})),
  partnerUpdate: vi.fn(async () => ({})),
  partnerRemove: vi.fn(async () => ({}))
}));

beforeEach(async () => {
  vi.mocked(partnerList).mockReset();
  vi.mocked(partnerList).mockImplementation(async () => []);
  vi.mocked(partnerCreate).mockClear();
  vi.mocked(partnerUpdate).mockClear();
  setDemoMode(true);
  await reloadPartnerData();
  toasts.value = [];
});

describe('专项域写守卫（审计 F2）', () => {
  it('演示态：守卫不触发、不弹提示', () => {
    expect(blockSpecializedWrite()).toBe(false);
    expect(specializedWriteBlocked()).toBe(false);
    expect(toasts.value).toHaveLength(0);
  });

  it('后台态：boolean/void 型守卫拦截并弹统一文案', () => {
    setDemoMode(false);
    expect(blockSpecializedWrite()).toBe(true);
    expect(toasts.value.some(t => t.type === 'warning' && t.text === SPECIALIZED_BLOCK_MSG)).toBe(true);
  });

  it('后台态：{ok} 型纯判断不弹提示（提示由页面层负责）', () => {
    setDemoMode(false);
    const before = toasts.value.length;
    expect(specializedWriteBlocked()).toBe(true);
    expect(toasts.value.length).toBe(before);
  });

  it('后台态：boolean 写函数返回 false 且不改数据', () => {
    setDemoMode(false);
    const q = qdb.quotas[0];
    const snapshot = JSON.stringify(qdb.quotas);
    expect(toggleQuotaFreeze(q.id, true)).toBe(false);
    expect(JSON.stringify(qdb.quotas)).toBe(snapshot);
  });

  it('后台态：void 写函数不改数据', () => {
    setDemoMode(false);
    const m = ndb.messages.find(x => !x.read);
    expect(m).toBeTruthy();
    markRead(m!.id);
    expect(m!.read).toBe(false);
  });

  it('后台态：{ok} 写函数返回拦截 message', () => {
    setDemoMode(false);
    const res = approveTask({ id: 'any', actor: '测试', opinion: '同意' });
    expect(res.ok).toBe(false);
    expect(res.message).toBe(SPECIALIZED_BLOCK_MSG);
  });

  it('演示态：三类写函数正常生效（守卫只拦后台态）', () => {
    const q = qdb.quotas[0];
    expect(toggleQuotaFreeze(q.id, true)).toBe(true);
    expect(q.status).toBe('frozen');
    toggleQuotaFreeze(q.id, false);

    const m = ndb.messages[0];
    markRead(m.id);
    expect(m.read).toBe(true);

    // 不存在的单据：返回业务校验文案而非拦截文案，证明守卫未触发
    const res = approveTask({ id: 'not-exist', actor: '测试', opinion: '同意' });
    expect(res.ok).toBe(false);
    expect(res.message).not.toBe(SPECIALIZED_BLOCK_MSG);
  });
});

describe('后台态清空与演示态恢复（审计 F1）', () => {
  it('后台态正常回填路径：主数据与专项域种子全部清空', async () => {
    setDemoMode(false);
    await reloadPartnerData();
    expect(db.partners).toHaveLength(0);
    expect(qdb.quotas).toHaveLength(0);
    expect(qdb.usages).toHaveLength(0);
    expect(ndb.messages).toHaveLength(0);
    expect(wdb.tasks).toHaveLength(0);
    expect(ptdb.partnerId).toBe('');
  });

  it('后台态探测失败路径：同样清空，不静默回退假数据', async () => {
    setDemoMode(false);
    vi.mocked(partnerList).mockRejectedValueOnce(new Error('backend down'));
    await reloadPartnerData();
    expect(db.partners).toHaveLength(0);
    expect(qdb.quotas).toHaveLength(0);
    expect(ndb.messages).toHaveLength(0);
    expect(ptdb.partnerId).toBe('');
  });

  it('切回演示态：专项域种子整体恢复（含无 reset 函数的模块）', async () => {
    setDemoMode(false);
    await reloadPartnerData();
    expect(qdb.quotas).toHaveLength(0);

    setDemoMode(true);
    await reloadPartnerData();
    expect(qdb.quotas.length).toBeGreaterThan(0);
    expect(ndb.messages.length).toBeGreaterThan(0);
    expect(wdb.tasks.length).toBeGreaterThan(0);
    expect(ptdb.partnerId).toBe('p007');
    expect(db.partners.length).toBeGreaterThan(0);
  });
});

describe('后台写路由口径（审计 F6/F7）', () => {
  it('后台态更新：走资源映射 + 单资源刷新，不再全量重拉', async () => {
    setDemoMode(false);
    const payload = { id: 'p1', name: '测试伙伴' };
    const handled = await backendWrite(db.partners, 'update', payload);
    expect(handled).toBe(true);
    expect(partnerUpdate).toHaveBeenCalledWith('info', payload);
    // 单资源刷新：只回拉 info 一个数据集
    expect(partnerList).toHaveBeenCalledTimes(1);
    expect(partnerList).toHaveBeenCalledWith('info');
  });

  it('资源映射缺失：阻断且不调 API、弹错误提示', async () => {
    setDemoMode(false);
    const rogue: any[] = [];
    const handled = await backendWrite(rogue, 'create', { name: 'x' });
    expect(handled).toBe(true);
    expect(partnerCreate).not.toHaveBeenCalled();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '后台资源映射缺失，本次操作已阻止')).toBe(true);
  });

  it('演示态：backendWrite 直接放行，由调用方本地乐观更新', async () => {
    const handled = await backendWrite(db.partners, 'update', { id: 'p1' });
    expect(handled).toBe(false);
    expect(partnerUpdate).not.toHaveBeenCalled();
  });
});
