// 20261115-chenweihua：单据状态操作单测。vi.mock 置于 import 之后（vitest 会自动提升，
// 与 source.spec.ts 同口径），避免 import/first 把夹在 import 间的调用判为错序。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hrList, hrUpdate } from '@/service/api/hr';
import { applyDocAction } from '../doc-actions';
import { hdb, localTimestamp } from '../store';
import { reloadHrData } from '../source';
import { setDemoMode } from '../mode';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));

describe('applyDocAction', () => {
  beforeEach(async () => {
    setDemoMode(true);
    await reloadHrData();
  });
  it('提交送审 draft→pending 并留痕', async () => {
    const doc = hdb.onboardings[1]; // draft
    const ok = await applyDocAction(hdb.onboardings, doc, 'submit');
    expect(ok).toBe(true);
    expect(doc.status).toBe('pending');
    expect(hdb.changeLogs.some(c => c.entityId === doc.id && c.after === 'pending')).toBe(true);
  });
  it('模拟审批通过 pending→approved，记录审批人与本地口径审批时间（R27）', async () => {
    // 固定本地时钟断言精确值：toISOString 是 UTC 会随时区偏移，审批时间须与台账同一本地口径（R16）。
    vi.setSystemTime(new Date(2026, 10, 15, 9, 8, 7));
    try {
      const doc = hdb.onboardings[1];
      await applyDocAction(hdb.onboardings, doc, 'submit');
      doc.approvalComment = '同意';
      await applyDocAction(hdb.onboardings, doc, 'approve');
      expect(doc.status).toBe('approved');
      expect(doc.approvedBy).toBe('HR');
      expect(doc.approvalComment).toBe('同意');
      expect(doc.approvedTime).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
      expect(doc.approvedTime).toBe(localTimestamp()); // 同刻同口径
      expect(doc.approvedTime).toBe('2026-11-15 09:08:07'); // 固定时钟下的精确本地值
    } finally {
      vi.useRealTimers();
    }
  });
  it('模拟审批驳回 pending→rejected，审批人/时间/意见落值', async () => {
    const doc = hdb.onboardings[1];
    await applyDocAction(hdb.onboardings, doc, 'submit');
    doc.approvalComment = '材料不全';
    const ok = await applyDocAction(hdb.onboardings, doc, 'reject');
    expect(ok).toBe(true);
    expect(doc.status).toBe('rejected');
    expect(doc.approvedBy).toBe('HR');
    expect(doc.approvedTime).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    expect(doc.approvalComment).toBe('材料不全');
  });
  it('后台态走 hrUpdate 路由：返回 true 不本地改状态，由 reloadDataset 回填', async () => {
    const doc = hdb.onboardings[1];
    await applyDocAction(hdb.onboardings, doc, 'submit'); // 演示态先到 pending
    doc.approvalComment = '同意';
    setDemoMode(false);
    vi.mocked(hrUpdate).mockResolvedValueOnce(undefined);
    const serverRow = { ...doc, status: 'approved', approvedBy: '后端HR', approvedTime: '2026-11-15 10:00:00' };
    vi.mocked(hrList).mockResolvedValueOnce([serverRow]); // backendWrite 成功后 reloadDataset 的回填响应
    const logsBefore = hdb.changeLogs.length;
    const ok = await applyDocAction(hdb.onboardings, doc, 'approve');
    expect(ok).toBe(true);
    expect(hrUpdate).toHaveBeenCalledWith(
      'onboarding',
      expect.objectContaining({ id: doc.id, status: 'approved', approvalComment: '同意' })
    );
    expect(doc.status).toBe('pending'); // 不做本地乐观更新
    expect(hdb.changeLogs.length).toBe(logsBefore); // 不本地留痕
    expect(hdb.onboardings).toEqual([serverRow]); // source 语义：回填整体替换数组
  });
  it('非法迁移抛错且不改状态', async () => {
    const doc = hdb.onboardings[1];
    // effect 不在 applyDocAction 契约动作内（生效由页面 emit 联动），此处探针验证规则层先抛错、状态零改动。
    await expect(applyDocAction(hdb.onboardings, doc, 'effect' as any)).rejects.toThrow();
    expect(doc.status).toBe('draft');
  });
});
