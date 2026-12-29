// 20261229-chenweihua：能力注册与执行单测（27 能力 / WRITE L3 需审批 / 块协议校验 / 空数据降级）。
import { beforeEach, describe, expect, it } from 'vitest';
import { resetExpenseDemoState } from '../../demo/store';
import { listExpenseBlockTypes, validateExpenseBlocks } from '../blocks/registry';
import { EXPENSE_BLOCK_TYPES } from '../blocks/types';
import { ExpenseCapabilityError, executeCapability } from '../capabilities/executor';
import { getExpenseCapability, listExpenseCapabilities, validateCapabilityInput } from '../capabilities/registry';
import { isSafeExpenseRoute } from '../semantic/links';

beforeEach(() => {
  resetExpenseDemoState();
});

describe('capabilities/registry 能力注册表', () => {
  it('共 27 个能力：13 READ + 1 ANALYZE + 2 DRAFT + 11 WRITE，命名全部 expense.*', () => {
    const caps = listExpenseCapabilities();
    expect(caps).toHaveLength(27);
    const countOf = (kind: string) => caps.filter(cap => cap.kind === kind).length;
    expect(countOf('READ')).toBe(13);
    expect(countOf('ANALYZE')).toBe(1);
    expect(countOf('DRAFT')).toBe(2);
    expect(countOf('WRITE')).toBe(11);
    for (const cap of caps) {
      expect(cap.id.startsWith('expense.')).toBe(true);
      expect(cap.backendAction.length).toBeGreaterThan(0);
      expect(cap.description.length).toBeGreaterThan(0);
      expect(isSafeExpenseRoute(cap.fallbackRoute)).toBe(true);
      expect(Array.isArray(cap.keywords)).toBe(true);
    }
  });

  it('WRITE 一律 L3、requiresApproval=true、requiresConfirmation=true', () => {
    const writes = listExpenseCapabilities().filter(cap => cap.kind === 'WRITE');
    expect(writes).toHaveLength(11);
    for (const cap of writes) {
      expect(cap.riskLevel).toBe(3);
      expect(cap.requiresApproval).toBe(true);
      expect(cap.requiresConfirmation).toBe(true);
    }
    const nonWrites = listExpenseCapabilities().filter(cap => cap.kind !== 'WRITE');
    for (const cap of nonWrites) expect(cap.requiresApproval).toBe(false);
  });

  it('validateCapabilityInput 拒绝缺必填与非法枚举，规范化合法输入', () => {
    const budgetSave = getExpenseCapability('expense.budget.save');
    expect(budgetSave).toBeTruthy();
    const missing = validateCapabilityInput(budgetSave!, { periodId: 'P202600' });
    expect(missing.ok).toBe(false);
    expect(missing.errors.length).toBeGreaterThan(0);

    const rule = getExpenseCapability('expense.rule.save')!;
    const badEnum = validateCapabilityInput(rule, {
      scopeType: 'WRONG',
      mode: 'SOFT',
      warnThreshold: 80,
      overThreshold: 100,
      allowOutOfBudget: true,
      outOfBudgetRequirement: 'REASON',
      enabled: true
    });
    expect(badEnum.ok).toBe(false);
    expect(badEnum.errors.join('；')).toContain('范围类型');
  });
});

describe('capabilities/executor 能力执行', () => {
  const READ_CASES: Array<{ id: string; args: Record<string, unknown> }> = [
    { id: 'expense.subject.read', args: {} },
    { id: 'expense.period.read', args: {} },
    { id: 'expense.budget.read', args: { periodId: 'P202600' } },
    { id: 'expense.budget.ledger', args: { periodId: 'P202600' } },
    { id: 'expense.budget.report.summary', args: { periodId: 'P202600' } },
    { id: 'expense.adjust.list', args: { periodId: 'P202600' } },
    { id: 'expense.adjust.ledger', args: { periodId: 'P202600' } },
    { id: 'expense.usage.list', args: { periodId: 'P202600' } },
    { id: 'expense.rule.read', args: {} },
    { id: 'expense.alert.list', args: { periodId: 'P202600' } },
    { id: 'expense.usage.precheck', args: { periodId: 'P202600', deptId: 'D140', subjectId: 'S201', amount: 5000 } },
    { id: 'expense.report.analyze', args: { periodId: 'P202600' } },
    { id: 'expense.report.draft', args: { periodId: 'P202600' } },
    {
      id: 'expense.adjust.draft',
      args: {
        periodId: 'P202600',
        type: 'ADD',
        deptName: '销售部',
        subjectName: '差旅费',
        amount: 5000,
        reason: '单测草稿'
      }
    }
  ];

  it('全部 READ/ANALYZE/DRAFT 能力对样例输入不抛异常且块协议合法', async () => {
    await Promise.all(
      READ_CASES.map(async item => {
        const result = await executeCapability(item.id, item.args);
        expect(result.blocks.length, item.id).toBeGreaterThan(0);
        expect(validateExpenseBlocks(result.blocks), item.id).toEqual([]);
        expect(result.demo).toBe(true);
        expect(result.engineLabel).toBe('演示数据 · 本地规则引擎');
        expect(result.actionProposal).toBeNull();
        for (const block of result.blocks) {
          expect(EXPENSE_BLOCK_TYPES).toContain(block.type);
          expect(isSafeExpenseRoute(block.fallbackRoute)).toBe(true);
        }
      })
    );
  });

  it('使用单详情：合法 ID 返回明细块；缺 ID 返回 dataReady=false + notice 不编造数据', async () => {
    const list = await executeCapability('expense.usage.list', { periodId: 'P202600' });
    const table = list.blocks.find(block => block.type === 'dataTable');
    const rows = (table?.data.rows ?? []) as Array<Record<string, unknown>>;
    expect(rows.length).toBeGreaterThan(0);
    const usedCode = String(rows[0].code ?? '');
    const detail = await executeCapability('expense.usage.detail', { id: usedCode });
    expect(detail.dataReady).toBe(true);
    expect(validateExpenseBlocks(detail.blocks)).toEqual([]);

    const degraded = await executeCapability('expense.usage.detail', {});
    expect(degraded.dataReady).toBe(false);
    const notice = degraded.blocks.find(block => block.type === 'notice');
    expect(notice).toBeTruthy();
    expect(notice?.dataReady).toBe(false);
    expect(String(notice?.notice)).toContain('使用单');
  });

  it('块注册表覆盖白名单 8 类；未知块类型被校验拒绝', () => {
    expect(listExpenseBlockTypes()).toHaveLength(8);
    expect(EXPENSE_BLOCK_TYPES).toEqual([
      'kpiGrid',
      'chart',
      'dataTable',
      'alertList',
      'nextActions',
      'draftDocument',
      'approvalCard',
      'notice'
    ]);
    const violations = validateExpenseBlocks([
      { id: 'x', type: 'rawHtml', version: '1', dataReady: true, sourceRefs: [], data: {} }
    ]);
    expect(violations).toHaveLength(1);
    expect(violations[0].errors.join('；')).toContain('未知块类型');
  });

  it('未知能力拒绝并抛出 CAPABILITY_NOT_FOUND', async () => {
    await expect(executeCapability('expense.unknown.cap', {})).rejects.toMatchObject({
      code: 'CAPABILITY_NOT_FOUND'
    });
    await expect(executeCapability('expense.unknown.cap', {})).rejects.toBeInstanceOf(ExpenseCapabilityError);
  });

  it('WRITE 能力只生成 approvalCard 提案：requiresApproval、idempotencyKey 齐全，零业务写入', async () => {
    const before = await executeCapability('expense.adjust.list', { periodId: 'P202600' });
    const beforeRows = ((before.blocks.find(block => block.type === 'dataTable')?.data.rows ?? []) as unknown[]).length;
    const result = await executeCapability('expense.adjust.save', {
      type: 'ADD',
      periodId: 'P202600',
      deptName: '销售部',
      subjectName: '差旅费',
      amount: 5000,
      reason: '单测写提案'
    });
    expect(result.actionProposal).toBeTruthy();
    const proposal = result.actionProposal!;
    expect(proposal.idempotencyKey).toBeTruthy();
    expect(proposal.riskLevel).toBe('HIGH');
    expect(proposal.state).toBe('pending_confirmation');
    expect(proposal.paramsPreview['调整金额']).toBeTruthy();
    const card = result.blocks.find(block => block.type === 'approvalCard');
    expect(card).toBeTruthy();
    expect(validateExpenseBlocks(result.blocks)).toEqual([]);
    expect(card?.data.state).toBe('pending_confirmation');
    expect(String(card?.data.idempotencyKey)).toBe(proposal.idempotencyKey);
    const after = await executeCapability('expense.adjust.list', { periodId: 'P202600' });
    const afterRows = ((after.blocks.find(block => block.type === 'dataTable')?.data.rows ?? []) as unknown[]).length;
    expect(afterRows).toBe(beforeRows);
  });
});
