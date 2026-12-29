// 20261229-chenweihua：费控控制规则匹配与决策表（纯 TS，供传统页预演算、AI precheck 与演示适配层共用）。
// 匹配顺序：部门+科目 → 科目 → 部门 → 全局 → 默认柔性（80% 预警 / 100% 超限）；只取已启用规则。
import type {
  BudgetScope,
  ControlRule,
  ExpenseControlMode,
  OutOfBudgetRequirement,
  RuleScopeType
} from '@/types/api/expense-control';

export interface ControlRuleLike {
  id: string;
  scopeType: RuleScopeType;
  deptId?: string | null;
  subjectId?: string | null;
  mode: ExpenseControlMode;
  warnThreshold: number;
  overThreshold: number;
  allowOutOfBudget: boolean;
  outOfBudgetRequirement: OutOfBudgetRequirement;
  enabled: boolean;
}

export type RuleMatchSource = 'DEPT_SUBJECT' | 'SUBJECT' | 'DEPT' | 'GLOBAL' | 'DEFAULT';

export interface MatchedRule {
  rule: ControlRuleLike;
  matchedBy: RuleMatchSource;
  editableRule: ControlRule | null;
}

export const DEFAULT_CONTROL_RULE: ControlRuleLike = {
  id: 'DEFAULT',
  scopeType: 'GLOBAL',
  deptId: null,
  subjectId: null,
  mode: 'SOFT',
  warnThreshold: 80,
  overThreshold: 100,
  allowOutOfBudget: true,
  outOfBudgetRequirement: 'REASON',
  enabled: true
};

export function isRuleLike(rule: ControlRule | null | undefined): rule is ControlRule {
  return Boolean(rule && typeof rule === 'object');
}

export function matchControlRule(
  rules: Array<ControlRule | ControlRuleLike>,
  deptId?: string | null,
  subjectId?: string | null
): MatchedRule {
  const enabled = (rules || []).filter(rule => rule.enabled !== false);
  const toMatched = (rule: ControlRule | ControlRuleLike, matchedBy: RuleMatchSource): MatchedRule => ({
    rule,
    matchedBy,
    editableRule: isRuleLike(rule as ControlRule) && 'updatedAt' in (rule as ControlRule) ? (rule as ControlRule) : null
  });

  const deptSubject = enabled.find(
    rule =>
      rule.scopeType === 'DEPT' &&
      rule.deptId &&
      rule.subjectId &&
      rule.deptId === deptId &&
      rule.subjectId === subjectId
  );
  if (deptSubject) return toMatched(deptSubject, 'DEPT_SUBJECT');

  const subjectRule = enabled.find(
    rule => rule.scopeType === 'SUBJECT' && rule.subjectId && rule.subjectId === subjectId
  );
  if (subjectRule) return toMatched(subjectRule, 'SUBJECT');

  const deptRule = enabled.find(rule => rule.scopeType === 'DEPT' && rule.deptId && rule.deptId === deptId);
  if (deptRule) return toMatched(deptRule, 'DEPT');

  const globalRule = enabled.find(rule => rule.scopeType === 'GLOBAL');
  if (globalRule) return toMatched(globalRule, 'GLOBAL');

  return { rule: DEFAULT_CONTROL_RULE, matchedBy: 'DEFAULT', editableRule: null };
}

export type ControlDecisionType = 'PASS' | 'BLOCK' | 'SOFT_PASS' | 'OUT_OF_BUDGET' | 'NO_CONTROL';

export interface ControlDecision {
  decision: ControlDecisionType;
  amount: number;
  available: number;
  gap: number;
  overAmount: number;
  canAdjust: boolean;
  requireReason: boolean;
  requireApproval: boolean;
  code?: string;
  message: string;
}

export interface ControlDecisionInput {
  amount: number;
  budgetScope?: BudgetScope;
  rule: ControlRuleLike;
  budgetExists: boolean;
  budgetTotal: number;
  budgetCommitted: number;
  budgetUsed: number;
}

function roundAmount(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function outOfBudgetMessage(requirement: OutOfBudgetRequirement): string {
  if (requirement === 'APPROVAL') return '预算外费用：不占用预算额度，需填写原因并经审批通过后列支。';
  if (requirement === 'REASON') return '预算外费用：不占用预算额度，需填写原因后列支。';
  return '预算外费用：不占用预算额度，可直接列支。';
}

/** 决策表（FR-CTL-02/03、FR-CTL-07）：输入预算行与规则，输出唯一可判定的控制结论。 */
export function decideControl(input: ControlDecisionInput): ControlDecision {
  const amount = roundAmount(Math.max(0, Number(input.amount) || 0));
  const scope: BudgetScope = input.budgetScope === 'OUT_OF_BUDGET' ? 'OUT_OF_BUDGET' : 'IN_BUDGET';
  const rule = input.rule;
  const available = input.budgetExists
    ? Math.max(0, roundAmount(input.budgetTotal - input.budgetCommitted - input.budgetUsed))
    : 0;
  const base = {
    amount,
    available,
    gap: 0,
    overAmount: 0,
    canAdjust: false,
    requireReason: false,
    requireApproval: false
  };

  if (scope === 'OUT_OF_BUDGET') {
    if (!rule.allowOutOfBudget) {
      return {
        ...base,
        decision: 'BLOCK',
        code: 'EXP_OUT_OF_BUDGET_FORBIDDEN',
        message: '当前控制规则不允许预算外费用，请改选预算内科目或联系财务调整规则。'
      };
    }
    const requirement = rule.outOfBudgetRequirement;
    return {
      ...base,
      decision: 'OUT_OF_BUDGET',
      requireReason: requirement !== 'NONE',
      requireApproval: requirement === 'APPROVAL',
      message: outOfBudgetMessage(requirement)
    };
  }

  if (rule.mode === 'NONE') {
    return { ...base, decision: 'NO_CONTROL', message: '当前规则为不控制，费用直接通过，不校验预算余额。' };
  }

  if (!input.budgetExists) {
    if (rule.mode === 'RIGID') {
      return {
        ...base,
        decision: 'BLOCK',
        gap: amount,
        overAmount: amount,
        canAdjust: true,
        code: 'EXP_BUDGET_NOT_FOUND',
        message: `未找到对应预算行（部门/科目/期间），刚性控制已拦截；可发起预算追加调整。`
      };
    }
    return {
      ...base,
      decision: 'SOFT_PASS',
      overAmount: amount,
      requireReason: true,
      message: '未找到对应预算行，柔性控制放行并标记为超预算，需填写原因。'
    };
  }

  if (amount <= available) {
    return { ...base, decision: 'PASS', message: '预算充足，可预占本次费用额度。' };
  }

  const gap = roundAmount(amount - available);
  if (rule.mode === 'RIGID') {
    return {
      ...base,
      decision: 'BLOCK',
      gap,
      overAmount: gap,
      canAdjust: true,
      code: 'EXP_OVER_BUDGET',
      message: `预算不足，刚性控制已拦截：可用 ${available.toFixed(2)} 元，本次 ${amount.toFixed(2)} 元，差额 ${gap.toFixed(2)} 元；可发起预算调整单。`
    };
  }
  return {
    ...base,
    decision: 'SOFT_PASS',
    overAmount: gap,
    requireReason: true,
    message: `预算不足，柔性控制放行并标记超预算 ${gap.toFixed(2)} 元，需填写超预算原因。`
  };
}

export function controlModeLabel(mode: ExpenseControlMode | null | undefined): string {
  if (mode === 'RIGID') return '刚性控制';
  if (mode === 'SOFT') return '柔性控制';
  if (mode === 'NONE') return '不控制';
  return '未配置';
}

export function controlModeDescription(mode: ExpenseControlMode): string {
  if (mode === 'RIGID') return '超预算必须拦截；需发起预算调整单或特批后方可列支。';
  if (mode === 'SOFT') return '超预算放行并标记超预算，必须填写原因并进入超支台账。';
  return '不做预算余额校验，费用直接通过。';
}

export function outOfBudgetRequirementLabel(requirement: OutOfBudgetRequirement): string {
  if (requirement === 'APPROVAL') return '需审批通过';
  if (requirement === 'REASON') return '需填写原因';
  return '无额外要求';
}

export interface RuleScopeLabelInput {
  scopeType: RuleScopeType;
  deptId?: string | null;
  subjectId?: string | null;
  deptName?: string;
  subjectName?: string;
}

export function ruleScopeLabel(rule: RuleScopeLabelInput): string {
  // 页面展示用：规则对象通常带 deptName/subjectName；缺失时退化为 ID，不裸露技术键名。
  if (rule.scopeType === 'GLOBAL') return '全局默认规则';
  if (rule.scopeType === 'DEPT') return `部门：${rule.deptName || rule.deptId || '未选择部门'}`;
  return `科目：${rule.subjectName || rule.subjectId || '未选择科目'}`;
}

export function decisionLabel(decision: ControlDecisionType): string {
  if (decision === 'PASS') return '通过预占';
  if (decision === 'BLOCK') return '刚性拦截';
  if (decision === 'SOFT_PASS') return '柔性放行（标记超预算）';
  if (decision === 'OUT_OF_BUDGET') return '预算外费用';
  return '不控制（直接通过）';
}

export function decisionTone(decision: ControlDecisionType): 'success' | 'error' | 'warning' | 'info' | 'default' {
  if (decision === 'PASS') return 'success';
  if (decision === 'BLOCK') return 'error';
  if (decision === 'SOFT_PASS' || decision === 'OUT_OF_BUDGET') return 'warning';
  return 'info';
}
