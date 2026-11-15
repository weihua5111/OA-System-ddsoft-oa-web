// 20261115-chenweihua：单据状态操作单测。vi.mock 置于 import 之后（vitest 会自动提升，
// 与 source.spec.ts 同口径），避免 import/first 把夹在 import 间的调用判为错序。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDocAction } from '../doc-actions';
import { hdb } from '../store';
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
  it('模拟审批通过 pending→approved，记录审批人', async () => {
    const doc = hdb.onboardings[1];
    await applyDocAction(hdb.onboardings, doc, 'submit');
    doc.approvalComment = '同意';
    await applyDocAction(hdb.onboardings, doc, 'approve');
    expect(doc.status).toBe('approved');
    expect(doc.approvedBy).toBe('HR');
    expect(doc.approvalComment).toBe('同意');
  });
  it('非法迁移抛错且不改状态', async () => {
    const doc = hdb.onboardings[1];
    // effect 不在 applyDocAction 契约动作内（生效由页面 emit 联动），此处探针验证规则层先抛错、状态零改动。
    await expect(applyDocAction(hdb.onboardings, doc, 'effect' as any)).rejects.toThrow();
    expect(doc.status).toBe('draft');
  });
});
