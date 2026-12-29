// 20261229-chenweihua：费控域 UI Schema 与覆盖矩阵契约（纯 TS）。
// 每个主功能域必须同时具备：语义对象 + 权威指标 + 已登记能力 + 工作台入口 + 传统兜底路由，
// 覆盖矩阵脚本与 T-D7 验收按本文件逐项核对（缺任一项不得判 PASS）。
import { EXPENSE_METRIC_KEYS, type ExpenseMetricKey } from './metrics';
import { EXPENSE_ROUTES } from './links';
import { EXPENSE_OBJECT_TYPE_LIST, type ExpenseObjectType } from './objects';

export interface ExpenseDomainSchema {
  id: 'budget' | 'usage' | 'control' | 'report' | 'ai';
  title: string;
  objects: ExpenseObjectType[];
  metrics: ExpenseMetricKey[];
  capabilities: string[];
  workspaceRoute: string;
  fallbackRoute: string;
  uiSchemaId: string;
}

export const EXPENSE_DOMAIN_SCHEMAS: ExpenseDomainSchema[] = [
  {
    id: 'budget',
    title: '费用预算',
    objects: ['ExpenseSubject', 'BudgetPeriod', 'Budget', 'BudgetAdjust'],
    metrics: [
      'expense.budget.total',
      'expense.budget.committed',
      'expense.budget.used',
      'expense.budget.available',
      'expense.budget.execution_rate',
      'expense.budget.over_amount',
      'expense.adjust.pending'
    ],
    capabilities: [
      'expense.subject.read',
      'expense.subject.save',
      'expense.period.read',
      'expense.period.save',
      'expense.period.close',
      'expense.budget.read',
      'expense.budget.ledger',
      'expense.budget.report.summary',
      'expense.budget.save',
      'expense.budget.submit',
      'expense.budget.approve',
      'expense.adjust.list',
      'expense.adjust.ledger',
      'expense.adjust.draft',
      'expense.adjust.save',
      'expense.adjust.submit',
      'expense.adjust.approve'
    ],
    workspaceRoute: EXPENSE_ROUTES.workspace,
    fallbackRoute: EXPENSE_ROUTES.budget,
    uiSchemaId: 'expense.budget.overview'
  },
  {
    id: 'usage',
    title: '费用使用',
    objects: ['ExpenseUsage', 'ExpenseUsageItem', 'Budget'],
    metrics: [
      'expense.budget.committed',
      'expense.budget.used',
      'expense.budget.available',
      'expense.usage.out_of_budget_amount',
      'expense.usage.out_of_budget_ratio'
    ],
    capabilities: ['expense.usage.list', 'expense.usage.detail', 'expense.usage.overList', 'expense.usage.precheck'],
    workspaceRoute: EXPENSE_ROUTES.workspace,
    fallbackRoute: EXPENSE_ROUTES.usage,
    uiSchemaId: 'expense.usage.ledger'
  },
  {
    id: 'control',
    title: '费用控制',
    objects: ['ControlRule', 'ExpenseAlert', 'Budget'],
    metrics: [
      'expense.budget.execution_rate',
      'expense.budget.over_amount',
      'expense.alert.count',
      'expense.usage.out_of_budget_amount',
      'expense.usage.out_of_budget_ratio'
    ],
    capabilities: [
      'expense.rule.read',
      'expense.rule.save',
      'expense.alert.list',
      'expense.alert.ack',
      'expense.usage.precheck'
    ],
    workspaceRoute: EXPENSE_ROUTES.workspace,
    fallbackRoute: EXPENSE_ROUTES.rule,
    uiSchemaId: 'expense.control.rules'
  },
  {
    id: 'report',
    title: '报表分析',
    objects: ['ReportView', 'Budget', 'BudgetAdjust', 'ExpenseUsage', 'ExpenseAlert'],
    metrics: EXPENSE_METRIC_KEYS,
    capabilities: [
      'expense.budget.ledger',
      'expense.budget.report.summary',
      'expense.adjust.ledger',
      'expense.usage.overList',
      'expense.alert.list',
      'expense.report.analyze',
      'expense.report.draft'
    ],
    workspaceRoute: EXPENSE_ROUTES.workspace,
    fallbackRoute: EXPENSE_ROUTES.report,
    uiSchemaId: 'expense.report.center'
  },
  {
    id: 'ai',
    title: 'AI 原生工作台',
    objects: EXPENSE_OBJECT_TYPE_LIST,
    metrics: EXPENSE_METRIC_KEYS,
    capabilities: [],
    workspaceRoute: EXPENSE_ROUTES.workspace,
    fallbackRoute: EXPENSE_ROUTES.dashboard,
    uiSchemaId: 'expense.ai.workspace'
  }
];

/** 按传统页路由返回语义上下文（工作台上下文面板与投影共用，不另建口径）。 */
export interface ExpenseUiSchema {
  uiSchemaId: string;
  route: string;
  title: string;
  objects: ExpenseObjectType[];
  metrics: ExpenseMetricKey[];
  capabilities: string[];
  fallbackRoute: string;
}

export function buildUiSchemaForRoute(routePath: string): ExpenseUiSchema {
  const normalized = (routePath || '').split('?')[0].replace(/\/+$/, '');
  const mapping: Record<string, ExpenseDomainSchema['id']> = {
    [EXPENSE_ROUTES.dashboard]: 'report',
    [EXPENSE_ROUTES.subject]: 'budget',
    [EXPENSE_ROUTES.period]: 'budget',
    [EXPENSE_ROUTES.budget]: 'budget',
    [EXPENSE_ROUTES.adjust]: 'budget',
    [EXPENSE_ROUTES.ledger]: 'report',
    [EXPENSE_ROUTES.usage]: 'usage',
    [EXPENSE_ROUTES.rule]: 'control',
    [EXPENSE_ROUTES.report]: 'report',
    [EXPENSE_ROUTES.workspace]: 'ai'
  };
  const domainId = mapping[normalized] ?? 'ai';
  const domain =
    EXPENSE_DOMAIN_SCHEMAS.find(item => item.id === domainId) ??
    EXPENSE_DOMAIN_SCHEMAS[EXPENSE_DOMAIN_SCHEMAS.length - 1];
  return {
    uiSchemaId: domain.uiSchemaId,
    route: normalized || EXPENSE_ROUTES.workspace,
    title: domain.title,
    objects: domain.objects,
    metrics: domain.metrics,
    capabilities: domain.capabilities,
    fallbackRoute: domain.fallbackRoute
  };
}

/** 覆盖矩阵自检：所有域对象/指标/能力均已定义，AI 域至少覆盖全部能力。 */
export function auditDomainCoverage(allCapabilityIds: string[]): string[] {
  const errors: string[] = [];
  const capabilitySet = new Set(allCapabilityIds);
  const coveredCapabilities = new Set<string>();
  for (const domain of EXPENSE_DOMAIN_SCHEMAS) {
    if (domain.objects.length === 0) errors.push(`域 ${domain.id} 缺少语义对象`);
    if (domain.metrics.length === 0) errors.push(`域 ${domain.id} 缺少权威指标`);
    for (const objectType of domain.objects) {
      if (!EXPENSE_OBJECT_TYPE_LIST.includes(objectType)) errors.push(`域 ${domain.id} 引用未登记对象 ${objectType}`);
    }
    for (const metric of domain.metrics) {
      if (!EXPENSE_METRIC_KEYS.includes(metric)) errors.push(`域 ${domain.id} 引用未登记指标 ${metric}`);
    }
    for (const cap of domain.capabilities) {
      coveredCapabilities.add(cap);
      if (!capabilitySet.has(cap)) errors.push(`域 ${domain.id} 引用未登记能力 ${cap}`);
    }
    if (!domain.workspaceRoute.startsWith(EXPENSE_ROUTES.workspace)) errors.push(`域 ${domain.id} 缺少工作台入口`);
    if (!domain.fallbackRoute.startsWith('/expense-control/')) errors.push(`域 ${domain.id} 缺少传统兜底路由`);
  }
  for (const cap of allCapabilityIds) {
    if (!coveredCapabilities.has(cap)) errors.push(`能力未归入任何主功能域：${cap}`);
  }
  return errors;
}
