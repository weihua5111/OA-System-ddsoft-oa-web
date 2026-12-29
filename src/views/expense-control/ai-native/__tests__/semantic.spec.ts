// 20261229-chenweihua：费控语义层单测（指标口径 / 控制决策表 / 规则匹配顺序 / 对象深链）。
import { describe, expect, it } from 'vitest';
import type { ControlRule } from '@/types/api/expense-control';
import {
  EXPENSE_METRICS,
  EXPENSE_METRIC_KEYS,
  computeExpenseMetrics,
  formatMoney,
  formatPercent,
  metricCardsOf
} from '../semantic/metrics';
import { DEFAULT_CONTROL_RULE, decideControl, matchControlRule } from '../semantic/rules';
import {
  EXPENSE_ROUTES,
  buildExpensePageTask,
  classicRouteOf,
  isSafeExpenseRoute,
  normalizeExpenseRoutePath,
  parseExpensePageContext,
  parseExpensePageTask
} from '../semantic/links';

const RIGID_RULE = { ...DEFAULT_CONTROL_RULE, id: 'R-RIGID', mode: 'RIGID' as const };

describe('semantic/metrics 指标口径', () => {
  it('10 个指标 key 全部有定义与公式', () => {
    expect(EXPENSE_METRIC_KEYS).toHaveLength(10);
    for (const key of EXPENSE_METRIC_KEYS) {
      expect(EXPENSE_METRICS[key].formula.length).toBeGreaterThan(0);
      expect(EXPENSE_METRICS[key].label.length).toBeGreaterThan(0);
    }
  });

  it('总额度=预算额+调整额；可用=总额度-占用-已用；执行率=(已用+占用)/总额度', () => {
    const snapshot = computeExpenseMetrics({
      budgets: [{ budgetAmount: 480000, adjustAmount: 30000, committedAmount: 32000, usedAmount: 468000 }],
      outOfBudgetAmount: 12000,
      alertCount: 3,
      pendingAdjustCount: 2
    });
    expect(snapshot.total).toBe(510000);
    expect(snapshot.committed).toBe(32000);
    expect(snapshot.used).toBe(468000);
    expect(snapshot.available).toBe(10000);
    expect(snapshot.executionRate).toBe(98.04);
    expect(snapshot.overAmount).toBe(0);
    expect(snapshot.outOfBudgetAmount).toBe(12000);
    expect(snapshot.outOfBudgetRatio).toBe(2.5);
    expect(snapshot.alertCount).toBe(3);
    expect(snapshot.pendingAdjustCount).toBe(2);
  });

  it('超预算金额按行逐笔 max(0, 已用+占用-总额度) 求和', () => {
    const snapshot = computeExpenseMetrics({
      budgets: [
        { budgetAmount: 100000, adjustAmount: 0, committedAmount: 20000, usedAmount: 90000 },
        { budgetAmount: 50000, adjustAmount: 0, committedAmount: 10000, usedAmount: 45000 }
      ]
    });
    expect(snapshot.overAmount).toBe(15000);
    expect(snapshot.available).toBe(-15000);
  });

  it('总额度为 0 时执行率返回 null 并给出提示；预算内/外均为 0 时占比返回 null', () => {
    const snapshot = computeExpenseMetrics({
      budgets: [{ budgetAmount: 0, adjustAmount: 0, committedAmount: 0, usedAmount: 0 }]
    });
    expect(snapshot.executionRate).toBeNull();
    expect(snapshot.executionNotice).toContain('总额度为 0');
    expect(snapshot.outOfBudgetRatio).toBeNull();
    expect(snapshot.outOfBudgetNotice).toContain('无法计算预算外占比');
  });

  it('KPI 卡片组共用同一投影并带深链', () => {
    const snapshot = computeExpenseMetrics({
      budgets: [{ budgetAmount: 100, adjustAmount: 0, committedAmount: 10, usedAmount: 20 }]
    });
    const cards = metricCardsOf(snapshot);
    expect(cards.length).toBeGreaterThanOrEqual(8);
    for (const card of cards) {
      expect(EXPENSE_METRIC_KEYS).toContain(card.key);
      expect(card.display.length).toBeGreaterThan(0);
    }
    expect(cards.some(card => card.route === EXPENSE_ROUTES.ledger)).toBe(true);
    expect(formatMoney(100)).toContain('¥');
    expect(formatPercent(98.04)).toBe('98.0%');
    expect(formatMoney(null)).toBe('—');
  });
});

describe('semantic/rules 控制决策表', () => {
  const input = {
    amount: 5000,
    budgetScope: 'IN_BUDGET' as const,
    rule: DEFAULT_CONTROL_RULE,
    budgetExists: true,
    budgetTotal: 510000,
    budgetCommitted: 32000,
    budgetUsed: 468000
  };

  it('可用充足 → PASS', () => {
    const decision = decideControl({ ...input, amount: 5000 });
    expect(decision.decision).toBe('PASS');
    expect(decision.requireReason).toBe(false);
  });

  it('刚性 + 可用不足 → BLOCK，给出差额并允许发起调整', () => {
    const decision = decideControl({ ...input, rule: RIGID_RULE, amount: 20000 });
    expect(decision.decision).toBe('BLOCK');
    expect(decision.gap).toBe(10000);
    expect(decision.overAmount).toBe(10000);
    expect(decision.canAdjust).toBe(true);
    expect(decision.code).toBe('EXP_OVER_BUDGET');
  });

  it('柔性 + 超预算 → SOFT_PASS，标记超预算且必填原因', () => {
    const decision = decideControl({ ...input, amount: 20000 });
    expect(decision.decision).toBe('SOFT_PASS');
    expect(decision.overAmount).toBe(10000);
    expect(decision.requireReason).toBe(true);
  });

  it('预算外：不允许 → BLOCK；允许且要求审批 → OUT_OF_BUDGET + requireApproval', () => {
    const forbidden = decideControl({
      ...input,
      budgetScope: 'OUT_OF_BUDGET',
      rule: { ...DEFAULT_CONTROL_RULE, allowOutOfBudget: false }
    });
    expect(forbidden.decision).toBe('BLOCK');

    const approval = decideControl({
      ...input,
      budgetScope: 'OUT_OF_BUDGET',
      rule: { ...DEFAULT_CONTROL_RULE, outOfBudgetRequirement: 'APPROVAL' }
    });
    expect(approval.decision).toBe('OUT_OF_BUDGET');
    expect(approval.requireApproval).toBe(true);
    expect(approval.requireReason).toBe(true);
  });

  it('不控制 → NO_CONTROL；无预算行 + 刚性 → BLOCK 且可发起调整', () => {
    const none = decideControl({ ...input, rule: { ...DEFAULT_CONTROL_RULE, mode: 'NONE' }, amount: 999999 });
    expect(none.decision).toBe('NO_CONTROL');

    const missing = decideControl({
      ...input,
      rule: RIGID_RULE,
      budgetExists: false,
      budgetTotal: 0,
      budgetCommitted: 0,
      budgetUsed: 0
    });
    expect(missing.decision).toBe('BLOCK');
    expect(missing.code).toBe('EXP_BUDGET_NOT_FOUND');
    expect(missing.canAdjust).toBe(true);
    expect(missing.gap).toBe(5000);
  });

  it('规则匹配顺序：部门+科目 → 科目 → 部门 → 全局 → 默认柔性', () => {
    const base = {
      warnThreshold: 80,
      overThreshold: 100,
      allowOutOfBudget: true,
      outOfBudgetRequirement: 'REASON' as const,
      enabled: true,
      updatedAt: '2026-12-29T00:00:00.000Z'
    };
    const rules: ControlRule[] = [
      { ...base, id: 'R-G', scopeType: 'GLOBAL', deptId: null, subjectId: null, mode: 'SOFT' },
      { ...base, id: 'R-D', scopeType: 'DEPT', deptId: 'D140', subjectId: null, mode: 'SOFT' },
      { ...base, id: 'R-S', scopeType: 'SUBJECT', deptId: null, subjectId: 'S201', mode: 'RIGID' },
      { ...base, id: 'R-DS', scopeType: 'DEPT', deptId: 'D140', subjectId: 'S201', mode: 'RIGID' }
    ];
    expect(matchControlRule(rules, 'D140', 'S201').rule.id).toBe('R-DS');
    expect(matchControlRule(rules, 'D140', 'S202').rule.id).toBe('R-D');
    expect(matchControlRule(rules, 'D150', 'S201').rule.id).toBe('R-S');
    expect(matchControlRule(rules, 'D150', 'S202').rule.id).toBe('R-G');
    expect(matchControlRule([], 'D150', 'S202').matchedBy).toBe('DEFAULT');
    expect(rules.find(rule => rule.id === 'R-DS')).toBeTruthy();
  });
});

describe('semantic/links 本页任务与页签上下文', () => {
  it('构造与解析「本页任务」prompt 双向一致', () => {
    const task = buildExpensePageTask('解读', EXPENSE_ROUTES.budget);
    expect(task).toBe('【本页解读】/expense-control/budget');
    const parsed = parseExpensePageTask(task);
    expect(parsed).toEqual({ kind: '解读', path: EXPENSE_ROUTES.budget });
  });

  it('报表页签被解析出来，未登记页签一律丢弃', () => {
    expect(parseExpensePageContext(`${EXPENSE_ROUTES.report}?tab=over`)).toEqual({
      path: EXPENSE_ROUTES.report,
      tab: 'over'
    });
    expect(parseExpensePageContext(`${EXPENSE_ROUTES.report}?tab=not_exist`)).toEqual({
      path: EXPENSE_ROUTES.report
    });
    expect(parseExpensePageContext(`${EXPENSE_ROUTES.budget}?tab=over`)).toEqual({ path: EXPENSE_ROUTES.budget });
  });

  it('非本站路径归一化到看板，不放行外部地址', () => {
    expect(parseExpensePageContext('https://evil.example.com/x')).toEqual({ path: EXPENSE_ROUTES.dashboard });
    expect(parseExpensePageTask('解读一下')).toBeNull();
  });
});

describe('semantic/links 对象深链', () => {
  it('对象类型都有安全的传统页路由；非法路径回退到看板', () => {
    const routes = [
      classicRouteOf('ExpenseSubject'),
      classicRouteOf('BudgetPeriod'),
      classicRouteOf('Budget'),
      classicRouteOf('BudgetAdjust'),
      classicRouteOf('ExpenseUsage'),
      classicRouteOf('ControlRule'),
      classicRouteOf('ExpenseAlert')
    ];
    for (const route of routes) expect(isSafeExpenseRoute(route)).toBe(true);
    expect(isSafeExpenseRoute(['java', 'script:alert(1)'].join(''))).toBe(false);
    expect(isSafeExpenseRoute('https://evil.example.com')).toBe(false);
    expect(normalizeExpenseRoutePath('/expense-control/ledger/')).toBe(EXPENSE_ROUTES.ledger);
  });
});
