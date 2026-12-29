// 20261229-chenweihua：确定性 Planner 单测（本页前缀 / 业务问答 / 写意图 / 非法意图校验）。
import { describe, expect, it } from 'vitest';
import { EXPENSE_DEFAULT_MAX_STEPS, EXPENSE_PLANNER_ID, expensePlanner, validateExpensePlan } from '../agent/planner';
import { listExpenseCapabilities } from '../capabilities/registry';
import { EXPENSE_ROUTES } from '../semantic/links';

const availableIds = listExpenseCapabilities().map(cap => cap.id);

function planOf(prompt: string) {
  return expensePlanner.plan({ prompt });
}

describe('agent/planner 确定性规划', () => {
  it('planner id 固定且只输出已注册能力', () => {
    expect(expensePlanner.id).toBe(EXPENSE_PLANNER_ID);
    const prompts = [
      '【本页解读】/expense-control/ledger',
      '【本页分析】/expense-control/dashboard',
      '【本页草稿】/expense-control/ledger',
      '销售部差旅费这个月还剩多少预算？',
      '哪些部门预算快超了？给整改建议',
      '给销售部差旅费追加 5000 元预算',
      '本月预算外费用占比多少？列清单',
      '超预算与预算外费用清单',
      '预算试算 销售部 差旅费 8000 元'
    ];
    for (const prompt of prompts) {
      const plan = planOf(prompt);
      expect(plan.length, prompt).toBeGreaterThan(0);
      for (const item of plan) expect(availableIds).toContain(item.capabilityId);
    }
  });

  it('【本页解读】按路径落到对应能力：ledger → 一览表 + 预警', () => {
    const plan = planOf(`【本页解读】${EXPENSE_ROUTES.ledger}`);
    expect(plan.map(item => item.capabilityId)).toEqual(['expense.budget.ledger', 'expense.alert.list']);
    expect(plan.map(item => item.stepId)).toEqual(['s1', 's2']);
  });

  it('【本页分析】dashboard → 异常归因；【本页草稿】→ 报告草稿', () => {
    const analysis = planOf(`【本页分析】${EXPENSE_ROUTES.dashboard}`);
    expect(analysis[0].capabilityId).toBe('expense.report.analyze');
    expect(analysis[0].args.focus).toBe('OVERVIEW');

    const draft = planOf(`【本页草稿】${EXPENSE_ROUTES.ledger}`);
    expect(draft[0].capabilityId).toBe('expense.report.draft');
  });

  it('额度问答：销售部差旅费还剩多少预算 → expense.budget.read 并解析部门/科目', () => {
    const plan = planOf('销售部差旅费这个月还剩多少预算？');
    expect(plan).toHaveLength(1);
    expect(plan[0].capabilityId).toBe('expense.budget.read');
    expect(plan[0].args.deptName).toBe('销售部');
    expect(plan[0].args.subjectName).toBe('差旅费');
  });

  it('超支预警分析：哪些部门预算快超了？给整改建议 → analyze focus=OVER', () => {
    const plan = planOf('哪些部门预算快超了？给整改建议');
    expect(plan[0].capabilityId).toBe('expense.report.analyze');
    expect(plan[0].args.focus).toBe('OVER');
  });

  it('预算外分析：「本月预算外费用占比多少？列清单」→ analyze focus=OUT', () => {
    const plan = planOf('本月预算外费用占比多少？列清单');
    expect(plan[0].capabilityId).toBe('expense.report.analyze');
    expect(plan[0].args.focus).toBe('OUT');
  });

  it('写意图：给销售部差旅费追加 5000 元预算 → 草稿 + 保存两步（先草稿后提案）', () => {
    const plan = planOf('给销售部差旅费追加 5000 元预算');
    expect(plan.map(item => item.capabilityId)).toEqual(['expense.adjust.draft', 'expense.adjust.save']);
    expect(plan[0].args).toMatchObject({ type: 'ADD', amount: 5000, deptName: '销售部', subjectName: '差旅费' });
    expect(plan[1].args).toMatchObject({ type: 'ADD', amount: 5000 });
  });

  it('缺金额的调整意图只生成草稿步骤并给出可读原因；无匹配意图返回空计划', () => {
    const missingAmount = planOf('给销售部差旅费追加预算');
    expect(missingAmount.map(item => item.capabilityId)).toEqual(['expense.adjust.draft']);
    expect(missingAmount[0].reason).toContain('缺少金额');
    expect(planOf('今天天气怎么样')).toEqual([]);
    expect(planOf('   ')).toEqual([]);
  });

  it('报表中心按页签落到对应能力（不再一律解读为执行一览表）', () => {
    const expectTab = (tab: string, capabilityId: string) => {
      const plan = planOf(`【本页解读】${EXPENSE_ROUTES.report}?tab=${tab}`);
      expect(plan.map(item => item.capabilityId), tab).toEqual([capabilityId]);
    };
    expectTab('summary', 'expense.budget.report.summary');
    expectTab('adjust', 'expense.adjust.ledger');
    expectTab('over', 'expense.usage.overList');
    expectTab('alert', 'expense.alert.list');
    expectTab('rule', 'expense.rule.read');
  });

  it('报表中心页签只认已登记页签：脏 tab 退化为汇总表 + 预警', () => {
    const plan = planOf(`【本页解读】${EXPENSE_ROUTES.report}?tab=not_exist`);
    expect(plan.map(item => item.capabilityId)).toEqual(['expense.budget.report.summary', 'expense.alert.list']);
  });

  it('报表中心「超预算与预算外」页签分析 focus=OUT', () => {
    const plan = planOf(`【本页分析】${EXPENSE_ROUTES.report}?tab=over`);
    expect(plan[0].capabilityId).toBe('expense.report.analyze');
    expect(plan[0].args.focus).toBe('OUT');
  });

  it('路由上下文兜底：来源页给定且意图不明确时，按来源页解读而不是反问', () => {
    const plan = expensePlanner.plan({ prompt: '帮我看看这里的情况', routePath: EXPENSE_ROUTES.budget });
    expect(plan.map(item => item.capabilityId)).toEqual(['expense.budget.read']);
    const usagePlan = expensePlanner.plan({ prompt: '帮我看看这里的情况', routePath: EXPENSE_ROUTES.usage });
    expect(usagePlan.map(item => item.capabilityId)).toEqual(['expense.usage.list', 'expense.alert.list']);
  });

  it('路由上下文兜底不生效于工作台自身（无来源页时仍返回空计划）', () => {
    const plan = expensePlanner.plan({ prompt: '帮我看看这里的情况', routePath: EXPENSE_ROUTES.workspace });
    expect(plan).toEqual([]);
  });

  it('validateExpensePlan：未注册能力 / 超步数 / 重复 stepId 均被拒', () => {
    const tooLong = Array.from({ length: EXPENSE_DEFAULT_MAX_STEPS + 1 }, (_, index) => ({
      stepId: `s${index + 1}`,
      capabilityId: 'expense.budget.read',
      args: {},
      reason: '测试'
    }));
    expect(validateExpensePlan(tooLong, { maxSteps: EXPENSE_DEFAULT_MAX_STEPS, availableIds }).code).toBe(
      'PLAN_TOO_LONG'
    );
    const unknown = validateExpensePlan([{ stepId: 's1', capabilityId: 'expense.not.exists', args: {}, reason: 'x' }], {
      maxSteps: 8,
      availableIds
    });
    expect(unknown.ok).toBe(false);
    expect(unknown.errors.join('；')).toContain('未注册能力');
    const dup = validateExpensePlan(
      [
        { stepId: 's1', capabilityId: 'expense.budget.read', args: {}, reason: 'x' },
        { stepId: 's1', capabilityId: 'expense.alert.list', args: {}, reason: 'y' }
      ],
      { maxSteps: 8, availableIds }
    );
    expect(dup.ok).toBe(false);
    expect(dup.errors.join('；')).toContain('重复');
  });
});
