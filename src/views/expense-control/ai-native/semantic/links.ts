// 20261229-chenweihua：费控域路由与对象深链（纯 TS）。
// 传统页面是 AI 投影失败 / 关闭 AI / 低置信度时的人工兜底落点，路由与 extended-views.ts 登记一一对应。
import type { ExpenseObjectType } from './objects';

export const EXPENSE_ROUTES = {
  workspace: '/expense-control/workspace',
  dashboard: '/expense-control/dashboard',
  subject: '/expense-control/subject',
  period: '/expense-control/period',
  budget: '/expense-control/budget',
  adjust: '/expense-control/adjust',
  ledger: '/expense-control/ledger',
  usage: '/expense-control/usage',
  rule: '/expense-control/rule',
  report: '/expense-control/report',
  workflowInstances: '/workflow/workflow/approval'
} as const;

export type ExpenseRouteKey = keyof typeof EXPENSE_ROUTES;

export interface ExpenseLegacyLink {
  key: ExpenseRouteKey;
  label: string;
  route: string;
  desc: string;
}

export const EXPENSE_LEGACY_LINKS: ExpenseLegacyLink[] = [
  { key: 'dashboard', label: '费控驾驶舱', route: EXPENSE_ROUTES.dashboard, desc: 'KPI 与图表总览（传统兜底）' },
  { key: 'subject', label: '费用科目', route: EXPENSE_ROUTES.subject, desc: '树形科目维护' },
  { key: 'period', label: '预算期间', route: EXPENSE_ROUTES.period, desc: '年度期间激活与关闭' },
  { key: 'budget', label: '预算编制', route: EXPENSE_ROUTES.budget, desc: '部门 × 科目 × 月度分解' },
  { key: 'adjust', label: '预算调整', route: EXPENSE_ROUTES.adjust, desc: '追加 / 调减 / 调剂与超预算闭环' },
  { key: 'ledger', label: '预算执行一览表', route: EXPENSE_ROUTES.ledger, desc: 'RPT-01 执行明细与合计' },
  { key: 'usage', label: '费用使用台账', route: EXPENSE_ROUTES.usage, desc: 'RPT-04 使用明细与预算试算' },
  { key: 'rule', label: '控制规则', route: EXPENSE_ROUTES.rule, desc: '刚性 / 柔性 / 不控制与预算外要求' },
  { key: 'report', label: '报表中心', route: EXPENSE_ROUTES.report, desc: 'RPT-02~07 报表与导出打印' }
];

export const EXPENSE_OBJECT_ROUTES: Record<ExpenseObjectType, string> = {
  ExpenseSubject: EXPENSE_ROUTES.subject,
  BudgetPeriod: EXPENSE_ROUTES.period,
  Budget: EXPENSE_ROUTES.ledger,
  BudgetAdjust: EXPENSE_ROUTES.adjust,
  ExpenseUsage: EXPENSE_ROUTES.usage,
  ExpenseUsageItem: EXPENSE_ROUTES.usage,
  ControlRule: EXPENSE_ROUTES.rule,
  ExpenseAlert: EXPENSE_ROUTES.report,
  ReportView: EXPENSE_ROUTES.report
};

export function classicRouteOf(objectType: ExpenseObjectType): string {
  return EXPENSE_OBJECT_ROUTES[objectType] ?? EXPENSE_ROUTES.dashboard;
}

/** 校验路由是否是费控域内的安全站内路径（块与投影只允许落到本模块传统页或已登记站内页）。 */
export function isSafeExpenseRoute(route: unknown): route is string {
  if (typeof route !== 'string') return false;
  if (!route.startsWith('/') || route.startsWith('//')) return false;
  const allowedPrefixes = ['/expense-control/', '/workflow/'];
  return allowedPrefixes.some(prefix => route.startsWith(prefix));
}

/** 本页快捷任务路由 → 对应传统页（用于【本页解读】等前缀落到 page fallback）。 */
export function normalizeExpenseRoutePath(path: string): string {
  const trimmed = (path || '').split('?')[0].replace(/\/+$/, '');
  if (!trimmed) return EXPENSE_ROUTES.dashboard;
  if (trimmed.startsWith('/expense-control')) return trimmed;
  return EXPENSE_ROUTES.dashboard;
}

/** 报表中心页签（与 legacy/report.vue 的 VALID_TABS 保持一致，页面与语义层唯一事实源）。 */
export const EXPENSE_REPORT_TABS = ['summary', 'adjust', 'over', 'alert', 'rule'] as const;
export type ExpenseReportTab = (typeof EXPENSE_REPORT_TABS)[number];

export interface ExpensePageContext {
  /** 传统页路径（已归一化，不含 query）。 */
  path: string;
  /** 报表中心页签；非报表页或未登记页签时为空。 */
  tab?: string;
}

/** 解析页面上下文：路径 + 报表页签（未登记页签一律丢弃，避免把脏 query 当成业务口径）。 */
export function parseExpensePageContext(raw: string): ExpensePageContext {
  const value = (raw || '').trim();
  const [pathPart, queryPart] = value.split('?');
  const path = normalizeExpenseRoutePath(pathPart);
  const tabMatched = /(?:^|&)tab=([^&]+)/.exec(queryPart || '');
  const tab = tabMatched ? tabMatched[1] : '';
  const isReport = path === EXPENSE_ROUTES.report;
  const valid = isReport && (EXPENSE_REPORT_TABS as readonly string[]).includes(tab);
  return valid ? { path, tab } : { path };
}

export type ExpensePageTaskKind = '解读' | '分析' | '草稿';

/** 构造「本页任务」prompt：传统页 AI 按钮与工作台快捷任务共用，避免各页各写一套字符串。 */
export function buildExpensePageTask(kind: ExpensePageTaskKind, path: string, tab?: string): string {
  const suffix = tab ? `?tab=${tab}` : '';
  return `【本页${kind}】${path}${suffix}`;
}

/** 解析 prompt 中的【本页解读/分析/草稿】前缀任务（页面上下文与页签一并解析出来）。 */
export function parseExpensePageTask(prompt: string): { kind: ExpensePageTaskKind } & ExpensePageContext | null {
  const matched = /^【本页(解读|分析|草稿)】\s*(.*)$/.exec((prompt || '').trim());
  if (!matched) return null;
  const kind = matched[1] as ExpensePageTaskKind;
  const context = parseExpensePageContext(matched[2]);
  return { kind, ...context };
}
