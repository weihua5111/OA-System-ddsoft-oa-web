// 20261229-chenweihua：费控 Agent Runtime 场景单测（S1~S5 等价：解读 / 分析 / 草稿 / 无数据降级 / 写链路）。
import { beforeEach, describe, expect, it } from 'vitest';
import { resetExpenseDemoState } from '../../demo/store';
import { expenseDataSource } from '../../adapter';
import { createExpenseAgentRuntime } from '../agent/runtime';
import { createMemoryIdempotencyStore } from '../agent/approval';
import { validateExpenseBlocks } from '../blocks/registry';
import { EXPENSE_ROUTES } from '../semantic/links';

const NOW = '2026-12-29T08:00:00.000Z';

function makeRuntime(store = createMemoryIdempotencyStore()) {
  return createExpenseAgentRuntime({
    idempotencyStore: store,
    nowFn: () => NOW,
    idFn: (() => {
      let seq = 0;
      return () => {
        seq += 1;
        return `run-${seq}`;
      };
    })(),
    applicant: '张申请',
    approver: '李审批'
  });
}

async function adjustCount(): Promise<number> {
  return (await expenseDataSource.listAdjusts({ periodId: 'P202600' })).length;
}

beforeEach(() => {
  resetExpenseDemoState();
});

describe('Agent Runtime 场景 S1~S4（读 / 分析 / 草稿 / 降级）', () => {
  it('S1 看板/一览表解读：产出 kpiGrid + dataTable + nextActions，带 sourceRefs 与演示标注', async () => {
    const runtime = makeRuntime();
    const run = await runtime.start(`【本页解读】${EXPENSE_ROUTES.ledger}`);
    expect(run.status).toBe('completed');
    expect(run.demo).toBe(true);
    expect(run.engineLabel).toBe('演示数据 · 本地规则引擎');
    expect(validateExpenseBlocks(run.blocks)).toEqual([]);
    const types = run.blocks.map(block => block.type);
    expect(types).toContain('kpiGrid');
    expect(types).toContain('dataTable');
    expect(types).toContain('nextActions');
    expect(run.sourceRefs.length).toBeGreaterThan(0);
    for (const block of run.blocks) {
      expect(block.dataReady).toBe(true);
      expect(block.sourceRefs.length).toBeGreaterThanOrEqual(0);
      expect(block.fallbackRoute.startsWith('/expense-control/')).toBe(true);
    }
    expect(run.events.some(event => event.type === 'run.completed')).toBe(true);
  });

  it('S2 分析归因：产出 chart / alertList / draftDocument 归因草稿', async () => {
    const runtime = makeRuntime();
    const run = await runtime.start(`【本页分析】${EXPENSE_ROUTES.dashboard}`);
    expect(run.status).toBe('completed');
    expect(validateExpenseBlocks(run.blocks)).toEqual([]);
    const types = run.blocks.map(block => block.type);
    expect(types).toContain('chart');
    expect(types).toContain('draftDocument');
    const draft = run.blocks.find(block => block.id === 'blk-expense.report.analyze-draft');
    expect(draft?.type).toBe('draftDocument');
    const sections = (draft?.data.sections ?? []) as Array<{ heading: string; points: string[] }>;
    expect(sections.length).toBeGreaterThanOrEqual(2);
  });

  it('S3 草稿生成：预算执行报告草稿 ≥3 节且可导出', async () => {
    const runtime = makeRuntime();
    const run = await runtime.start(`【本页草稿】${EXPENSE_ROUTES.ledger}`);
    expect(run.status).toBe('completed');
    const draft = run.blocks.find(block => block.type === 'draftDocument');
    expect(draft).toBeTruthy();
    const sections = (draft?.data.sections ?? []) as Array<{ heading: string; points: string[] }>;
    expect(sections.length).toBeGreaterThanOrEqual(3);
    expect(draft?.data.exportable).toBe(true);
    expect(draft?.dataReady).toBe(true);
  });

  it('S4 无数据/缺参降级：返回 notice（dataReady=false），不编造数据', async () => {
    const runtime = makeRuntime();
    const run = await runtime.start('使用单详情');
    expect(run.status).toBe('completed');
    const notice = run.blocks.find(block => block.type === 'notice');
    expect(notice).toBeTruthy();
    expect(notice?.dataReady).toBe(false);
    expect(run.blocks.some(block => block.type === 'dataTable')).toBe(false);
  });

  it('无法匹配的意图：输出提示块并以 PLAN_NO_MATCH 失败，不可重试', async () => {
    const runtime = makeRuntime();
    const run = await runtime.start('帮我写一首诗');
    expect(run.status).toBe('failed');
    expect(run.error?.code).toBe('PLAN_NO_MATCH');
    expect(run.error?.retryable).toBe(false);
    const notice = run.blocks.find(block => block.type === 'notice');
    expect(notice?.fallbackRoute).toBe(EXPENSE_ROUTES.dashboard);
  });

  it('取消任务：进行中的 run 标记 cancelled，不产生写入', async () => {
    const runtime = makeRuntime();
    const before = await adjustCount();
    const run = await runtime.start('给销售部差旅费追加 5000 元预算');
    const cancelled = await runtime.cancel(run.id);
    expect(cancelled.status).toBe('cancelled');
    expect(await adjustCount()).toBe(before);
  });

  it('retry 复用同一 prompt 生成新 run', async () => {
    const runtime = makeRuntime();
    const run = await runtime.start('预算执行一览表');
    const retried = await runtime.retry(run.id);
    expect(retried.id).not.toBe(run.id);
    expect(retried.status).toBe('completed');
    expect(retried.prompt).toBe('预算执行一览表');
  });
});

describe('Agent Runtime 场景 S5（写链路：确认 → 审批 → 幂等执行一次 → 留痕）', () => {
  it('提案阶段零写入；确认后仍零写入；审批通过后执行一次并留痕', async () => {
    const runtime = makeRuntime();
    const before = await adjustCount();
    const run = await runtime.start('给销售部差旅费追加 5000 元预算');
    expect(run.status).toBe('awaiting_confirm');
    expect(run.demo).toBe(true);
    const proposal = run.pendingProposal!;
    expect(proposal.capabilityId).toBe('expense.adjust.save');
    expect(proposal.state).toBe('pending_confirmation');
    expect(proposal.idempotencyKey).toBeTruthy();
    expect(run.blocks.some(block => block.type === 'approvalCard')).toBe(true);
    expect(validateExpenseBlocks(run.blocks)).toEqual([]);
    expect(await adjustCount()).toBe(before);

    const confirmed = await runtime.confirmProposal(run.id);
    expect(confirmed.status).toBe('awaiting_approval');
    expect(proposal.state).toBe('pending_approval');
    const cardAfterConfirm = confirmed.blocks.find(block => block.type === 'approvalCard');
    expect(cardAfterConfirm?.data.state).toBe('pending_approval');
    expect(await adjustCount()).toBe(before);

    const approved = await runtime.approveProposal(run.id);
    expect(approved.status).toBe('completed');
    expect(approved.pendingProposal).toBeUndefined();
    expect(await adjustCount()).toBe(before + 1);
    const timeline = approved.blocks.find(block => block.title === '执行留痕');
    expect(timeline?.type).toBe('dataTable');
    const rows = (timeline?.data.rows ?? []) as Array<Record<string, unknown>>;
    expect(rows[0].applicant).toBe('张申请');
    expect(rows[0].approver).toBe('李审批');
    expect(rows[0].at).toBe(NOW);
    expect(String(rows[0].action)).toContain('发起预算调整单');
    expect(rows[0].objectId).toBeTruthy();
    expect(approved.events.some(event => event.type === 'tool.completed')).toBe(true);

    const created = await expenseDataSource.listAdjusts({ periodId: 'P202600' });
    const saved = created.find(item => item.id === String(rows[0].objectId));
    expect(saved?.type).toBe('ADD');
    expect(saved?.amount).toBe(5000);
    expect(saved?.deptName).toBe('销售部');
    expect(saved?.status).toBe('DRAFT');

    const cancelDone = await runtime.cancel(run.id);
    expect(cancelDone.status).toBe('completed');
  });

  it('拒绝分支：提案标记 rejected，run 结束为 cancelled，零写入', async () => {
    const runtime = makeRuntime();
    const before = await adjustCount();
    const run = await runtime.start('给销售部差旅费追加 5000 元预算');
    const rejected = await runtime.rejectProposal(run.id);
    expect(rejected.status).toBe('cancelled');
    const proposal = rejected.approvals[0];
    expect(proposal.state).toBe('rejected');
    const card = rejected.blocks.find(block => block.type === 'approvalCard');
    expect(card?.data.state).toBe('rejected');
    expect(await adjustCount()).toBe(before);
  });

  it('幂等重放：同 idempotencyKey 命中首次结果，不重复写入', async () => {
    const store = createMemoryIdempotencyStore();
    const runtime = makeRuntime(store);
    const before = await adjustCount();
    const run = await runtime.start('给销售部差旅费追加 5000 元预算');
    const proposal = run.pendingProposal!;
    store.set({
      key: proposal.idempotencyKey,
      capabilityId: 'expense.adjust.save',
      summary: '首次执行结果：预算调整单已保存为草稿',
      resultId: 'ADJ-FIRST',
      objectType: 'BudgetAdjust',
      objectTitle: 'ADJ-FIRST 销售部·差旅费',
      targetRoute: EXPENSE_ROUTES.adjust,
      executedAt: '2026-12-29T07:00:00.000Z'
    });
    const replayed = await runtime.approveProposal(run.id);
    expect(replayed.status).toBe('completed');
    expect(await adjustCount()).toBe(before);
    const notice = replayed.blocks.find(block => block.type === 'notice' && String(block.notice).includes('幂等重放'));
    expect(notice).toBeTruthy();
    const timeline = replayed.blocks.find(block => block.id.startsWith('blk-timeline-replay-'));
    expect(timeline).toBeTruthy();
    const rows = (timeline?.data.rows ?? []) as Array<Record<string, unknown>>;
    expect(String(rows[0].action)).toContain('幂等重放');
    expect(rows[0].result).toBe('首次执行结果：预算调整单已保存为草稿');
    expect(store.all?.()).toHaveLength(1);
  });
});

describe('Model provider 未接入时的兜底', () => {
  it('model 模式显式抛 MODEL_PROVIDER_NOT_READY，runtime 失败并给出传统页兜底提示', async () => {
    const { modelPlannerProvider } = await import('../agent/providers/model-provider');
    const runtime = createExpenseAgentRuntime({ provider: modelPlannerProvider });
    const run = await runtime.start('预算执行一览表');
    expect(run.status).toBe('failed');
    expect(run.error?.code).toBe('MODEL_PROVIDER_NOT_READY');
    expect(run.error?.retryable).toBe(false);
    expect(run.demo).toBe(false);
    const notice = run.blocks.find(block => block.type === 'notice');
    expect(notice?.dataReady).toBe(false);
    expect(notice?.fallbackRoute).toBe(EXPENSE_ROUTES.dashboard);
  });
});
