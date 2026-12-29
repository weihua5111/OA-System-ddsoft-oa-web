// 20261229-chenweihua：费控页面统一中文标签与语义色映射（不在页面散写字符串与硬编码颜色）。
import type {
  AdjustStatus,
  AdjustType,
  BudgetScope,
  BudgetStatus,
  ExpenseBizType,
  ExpenseControlMode,
  ExpenseUsageStatus,
  OutOfBudgetRequirement,
  PeriodStatus,
  RuleScopeType,
  UsageSourceType
} from '@/types/api/expense-control';

export type BadgeTone = 'default' | 'success' | 'warning' | 'error' | 'info' | 'primary';

export const BUDGET_STATUS_LABEL: Record<BudgetStatus, string> = {
  DRAFT: '草稿',
  SUBMITTED: '待审批',
  ACTIVE: '已生效'
};
export const BUDGET_STATUS_TONE: Record<BudgetStatus, BadgeTone> = {
  DRAFT: 'default',
  SUBMITTED: 'warning',
  ACTIVE: 'success'
};

export const PERIOD_STATUS_LABEL: Record<PeriodStatus, string> = {
  DRAFT: '编制中',
  ACTIVE: '生效中',
  CLOSED: '已关闭'
};
export const PERIOD_STATUS_TONE: Record<PeriodStatus, BadgeTone> = {
  DRAFT: 'info',
  ACTIVE: 'success',
  CLOSED: 'default'
};

export const ADJUST_TYPE_LABEL: Record<AdjustType, string> = {
  ADD: '追加',
  CUT: '调减',
  TRANSFER: '调剂'
};
export const ADJUST_TYPE_TONE: Record<AdjustType, BadgeTone> = {
  ADD: 'success',
  CUT: 'warning',
  TRANSFER: 'info'
};

export const ADJUST_STATUS_LABEL: Record<AdjustStatus, string> = {
  DRAFT: '草稿',
  PENDING: '审批中',
  APPROVED: '已生效',
  REJECTED: '已驳回',
  CANCELLED: '已撤回'
};
export const ADJUST_STATUS_TONE: Record<AdjustStatus, BadgeTone> = {
  DRAFT: 'default',
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'error',
  CANCELLED: 'default'
};

export const USAGE_STATUS_LABEL: Record<ExpenseUsageStatus, string> = {
  OCCUPIED: '占用中',
  CONSUMED: '已核销',
  RELEASED: '已释放'
};
export const USAGE_STATUS_TONE: Record<ExpenseUsageStatus, BadgeTone> = {
  OCCUPIED: 'warning',
  CONSUMED: 'success',
  RELEASED: 'default'
};

export const BUDGET_SCOPE_LABEL: Record<BudgetScope, string> = {
  IN_BUDGET: '预算内',
  OUT_OF_BUDGET: '预算外'
};
export const BUDGET_SCOPE_TONE: Record<BudgetScope, BadgeTone> = {
  IN_BUDGET: 'primary',
  OUT_OF_BUDGET: 'warning'
};

export const BIZ_TYPE_LABEL: Record<ExpenseBizType, string> = {
  EXPENSE_APPLY: '费用申请',
  REIMBURSE: '费用报销',
  PAYMENT: '费用付款',
  OTHER: '其他费用'
};

export const SOURCE_TYPE_LABEL: Record<UsageSourceType, string> = {
  WORKFLOW: '工作流',
  MODULE: '业务模块'
};

export const CONTROL_MODE_LABEL: Record<ExpenseControlMode, string> = {
  NONE: '不控制',
  SOFT: '柔性控制',
  RIGID: '刚性控制'
};
export const CONTROL_MODE_TONE: Record<ExpenseControlMode, BadgeTone> = {
  NONE: 'default',
  SOFT: 'warning',
  RIGID: 'error'
};

export const REQUIREMENT_LABEL: Record<OutOfBudgetRequirement, string> = {
  NONE: '无额外要求',
  REASON: '需填写原因',
  APPROVAL: '需审批通过'
};

export const SCOPE_TYPE_LABEL: Record<RuleScopeType, string> = {
  GLOBAL: '全局',
  DEPT: '部门',
  SUBJECT: '科目'
};

export const ALERT_LEVEL_LABEL: Record<'WARN' | 'OVER', string> = {
  WARN: '阈值预警',
  OVER: '超限预警'
};
export const ALERT_LEVEL_TONE: Record<'WARN' | 'OVER', BadgeTone> = {
  WARN: 'warning',
  OVER: 'error'
};

export const ALERT_STATUS_LABEL: Record<'PENDING' | 'ACKED', string> = {
  PENDING: '待处理',
  ACKED: '已处理'
};
export const ALERT_STATUS_TONE: Record<'PENDING' | 'ACKED', BadgeTone> = {
  PENDING: 'warning',
  ACKED: 'success'
};

export const MATCHED_BY_LABEL: Record<string, string> = {
  DEPT_SUBJECT: '部门+科目规则',
  SUBJECT: '科目规则',
  DEPT: '部门规则',
  GLOBAL: '全局规则',
  DEFAULT: '默认规则（柔性）'
};

export function selectOptionsOf<T extends string>(map: Record<T, string>): Array<{ label: string; value: T }> {
  return (Object.keys(map) as T[]).map(value => ({ label: map[value], value }));
}

export function fmtDate(value?: string | null): string {
  if (!value) return '—';
  return value.length > 10 ? value.slice(0, 16) : value;
}
