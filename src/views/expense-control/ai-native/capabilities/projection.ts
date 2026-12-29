// 20261229-chenweihua：能力结果 → 受控块投影（纯 TS，唯一块构造入口）。
// 所有块都带 id/type/version/dataReady/sourceRefs/fallbackRoute/data；空数据统一 dataReady=false + notice。
import {
  type AlertListItem,
  type DraftSection,
  type ExpenseApprovalCardData,
  type ExpenseBlock,
  type ExpenseBlockAction,
  type ExpenseChartData,
  type KpiGridItem,
  type NextActionItem,
  type TableColumn,
  type TableRow,
  type TableRowAction
} from '../blocks/types';
import type { ExpenseObjectRef, ExpenseObjectType } from '../semantic/objects';
import { EXPENSE_ROUTES, classicRouteOf, isSafeExpenseRoute } from '../semantic/links';
import type { ActionProposal } from './types';

export function safeText(raw: unknown, maxLen = 300): string {
  const text = typeof raw === 'string' ? raw.replace(/<[^>]*>/g, '').trim() : '';
  return text.length > maxLen ? `${text.slice(0, maxLen)}…` : text;
}

export function sourceRefOf(type: ExpenseObjectType, id: string, title: string): ExpenseObjectRef {
  return {
    type,
    id,
    title: safeText(title, 120) || id,
    route: classicRouteOf(type)
  };
}

function safeRoute(route: string | undefined, fallback: string): string {
  if (route && isSafeExpenseRoute(route)) return route;
  return isSafeExpenseRoute(fallback) ? fallback : EXPENSE_ROUTES.dashboard;
}

interface BaseBlockInput {
  id: string;
  title?: string;
  dataReady: boolean;
  notice?: string;
  sourceRefs: ExpenseObjectRef[];
  fallbackRoute: string;
  actions?: ExpenseBlockAction[];
  data: Record<string, unknown>;
}

function makeBlock(type: ExpenseBlock['type'], input: BaseBlockInput): ExpenseBlock {
  return {
    id: input.id,
    type,
    version: '1',
    title: input.title,
    dataReady: input.dataReady,
    notice: input.notice,
    sourceRefs: input.sourceRefs,
    fallbackRoute: safeRoute(input.fallbackRoute, EXPENSE_ROUTES.dashboard),
    actions: input.actions,
    data: input.data
  };
}

export function makeKpiBlock(input: {
  id: string;
  title?: string;
  items: KpiGridItem[];
  sourceRefs: ExpenseObjectRef[];
  fallbackRoute: string;
  dataReady?: boolean;
  notice?: string;
}): ExpenseBlock {
  const dataReady = input.dataReady ?? input.items.length > 0;
  return makeBlock('kpiGrid', {
    id: input.id,
    title: input.title ?? '指标概览',
    dataReady,
    notice: dataReady ? input.notice : input.notice || '暂无可展示的指标数据。',
    sourceRefs: input.sourceRefs,
    fallbackRoute: input.fallbackRoute,
    data: { items: input.items }
  });
}

export function makeTableBlock(input: {
  id: string;
  title?: string;
  columns: TableColumn[];
  rows: TableRow[];
  sourceRefs: ExpenseObjectRef[];
  fallbackRoute: string;
  dataReady?: boolean;
  notice?: string;
  actions?: ExpenseBlockAction[];
  rowActions?: TableRowAction[];
  emptyText?: string;
}): ExpenseBlock {
  const dataReady = input.dataReady ?? input.rows.length > 0;
  const notice = dataReady ? input.notice : input.notice || input.emptyText || '暂无数据，可前往传统视图查看完整内容。';
  return makeBlock('dataTable', {
    id: input.id,
    title: input.title ?? '数据表格',
    dataReady,
    notice,
    sourceRefs: input.sourceRefs,
    fallbackRoute: input.fallbackRoute,
    actions: input.actions,
    data: {
      columns: input.columns,
      rows: input.rows,
      rowActions: input.rowActions ?? [],
      emptyText: input.emptyText ?? '暂无数据，可前往传统视图查看完整内容。'
    }
  });
}

export function makeChartBlock(input: {
  id: string;
  title?: string;
  chart: ExpenseChartData;
  sourceRefs: ExpenseObjectRef[];
  fallbackRoute: string;
  dataReady?: boolean;
  notice?: string;
}): ExpenseBlock {
  return makeBlock('chart', {
    id: input.id,
    title: input.title ?? '图表',
    dataReady: input.dataReady ?? true,
    notice: input.notice,
    sourceRefs: input.sourceRefs,
    fallbackRoute: input.fallbackRoute,
    data: { ...input.chart }
  });
}

export function makeAlertBlock(input: {
  id: string;
  title?: string;
  items: AlertListItem[];
  sourceRefs: ExpenseObjectRef[];
  fallbackRoute: string;
  notice?: string;
}): ExpenseBlock {
  const dataReady = input.items.length > 0;
  return makeBlock('alertList', {
    id: input.id,
    title: input.title ?? '预警清单',
    dataReady,
    notice: dataReady ? input.notice : input.notice || '当前没有待处理的预警。',
    sourceRefs: input.sourceRefs,
    fallbackRoute: input.fallbackRoute,
    data: { items: input.items }
  });
}

export function makeNextActionsBlock(input: {
  id: string;
  title?: string;
  items: NextActionItem[];
  sourceRefs: ExpenseObjectRef[];
  fallbackRoute: string;
}): ExpenseBlock {
  return makeBlock('nextActions', {
    id: input.id,
    title: input.title ?? '下一步建议',
    dataReady: input.items.length > 0,
    notice: input.items.length ? undefined : '暂无可执行的后续动作。',
    sourceRefs: input.sourceRefs,
    fallbackRoute: input.fallbackRoute,
    data: { items: input.items }
  });
}

export function makeDraftBlock(input: {
  id: string;
  title?: string;
  sections: DraftSection[];
  sourceRefs: ExpenseObjectRef[];
  fallbackRoute: string;
  dataReady?: boolean;
  notice?: string;
  exportable?: boolean;
  actions?: ExpenseBlockAction[];
}): ExpenseBlock {
  const dataReady = input.dataReady ?? input.sections.length > 0;
  return makeBlock('draftDocument', {
    id: input.id,
    title: input.title ?? '草稿文档',
    dataReady,
    notice: dataReady ? input.notice : input.notice || '暂无可生成的草稿内容。',
    sourceRefs: input.sourceRefs,
    fallbackRoute: input.fallbackRoute,
    actions: input.actions,
    data: { sections: input.sections, exportable: input.exportable !== false }
  });
}

export function makeNoticeBlock(input: {
  id: string;
  text: string;
  level: 'info' | 'warn' | 'error' | 'success';
  sourceRefs?: ExpenseObjectRef[];
  fallbackRoute?: string;
  dataReady?: boolean;
}): ExpenseBlock {
  const text = safeText(input.text, 400) || '暂无提示';
  const fallbackRoute = input.fallbackRoute ?? EXPENSE_ROUTES.dashboard;
  return makeBlock('notice', {
    id: input.id,
    title: '提示',
    dataReady: input.dataReady ?? input.level !== 'error',
    notice: text,
    sourceRefs: input.sourceRefs ?? [],
    fallbackRoute,
    data: { level: input.level, text }
  });
}

/** 审批卡块：参数预览由能力输入校验后的确定值生成，确认前不产生业务写入。 */
export function makeApprovalBlock(proposal: ActionProposal): ExpenseBlock {
  const card: ExpenseApprovalCardData = {
    capabilityId: proposal.capabilityId,
    actionLabel: proposal.actionLabel,
    paramsPreview: proposal.paramsPreview,
    riskLevel: proposal.riskLevel,
    approvalRoute: proposal.approvalRoute,
    idempotencyKey: proposal.idempotencyKey,
    state: proposal.state,
    reason: proposal.reason,
    confirmCard: proposal.confirmCard
  };
  return makeBlock('approvalCard', {
    id: `blk-approval-${proposal.idempotencyKey}`,
    title: `${proposal.actionLabel} · 待人工确认`,
    dataReady: true,
    notice: proposal.reason || '确认前不会执行业务写入。',
    sourceRefs: proposal.sourceRefs,
    fallbackRoute: proposal.approvalRoute,
    data: card as unknown as Record<string, unknown>
  });
}
