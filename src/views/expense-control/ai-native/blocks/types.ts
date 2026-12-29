// 20261229-chenweihua：费控域受控块协议（纯 TS）。
// 白名单 8 类：kpiGrid / chart / dataTable / alertList / nextActions / draftDocument / approvalCard / notice；
// 每块必须含 id/type/version/dataReady/sourceRefs/data，渲染器只认白名单，未知块安全降级。
import type { ExpenseObjectRef } from '../semantic/objects';

export type ExpenseBlockType =
  'kpiGrid' | 'chart' | 'dataTable' | 'alertList' | 'nextActions' | 'draftDocument' | 'approvalCard' | 'notice';

export const EXPENSE_BLOCK_TYPES: readonly ExpenseBlockType[] = [
  'kpiGrid',
  'chart',
  'dataTable',
  'alertList',
  'nextActions',
  'draftDocument',
  'approvalCard',
  'notice'
];

export interface ExpenseBlockAction {
  id: string;
  label: string;
  kind: 'ASK' | 'CAPABILITY' | 'ROUTE';
  capabilityId?: string;
  route?: string;
  prompt?: string;
  requiresApproval?: boolean;
}

export interface ExpenseBlockBase {
  id: string;
  type: ExpenseBlockType;
  version: '1';
  title?: string;
  dataReady: boolean;
  notice?: string;
  sourceRefs: ExpenseObjectRef[];
  fallbackRoute: string;
  actions?: ExpenseBlockAction[];
  data: Record<string, unknown>;
}

export interface KpiGridItem {
  key: string;
  label: string;
  value: string | number;
  unit?: string;
  tone?: 'default' | 'success' | 'warn' | 'danger';
  notice?: string;
  route?: string;
  sourceRef?: ExpenseObjectRef;
}

export type ExpenseChartType = 'line' | 'combo' | 'hbar' | 'donut';

export interface ExpenseChartSeries {
  name: string;
  data: number[];
  kind?: 'bar' | 'line';
}

export interface ExpenseChartSlice {
  label: string;
  value: number;
  key?: string;
}

export interface ExpenseChartData {
  chartType: ExpenseChartType;
  unit?: 'money' | 'count' | 'percent';
  categories?: string[];
  series?: ExpenseChartSeries[];
  items?: ExpenseChartSlice[];
  clickHint?: string;
}

export interface TableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
}

export type TableRow = Record<string, string | number | boolean | null>;

export interface TableRowAction {
  id: string;
  label: string;
  askPrefix: string;
  field: string;
}

export interface AlertListItem {
  id: string;
  level: 'WARN' | 'OVER' | 'INFO';
  title: string;
  detail: string;
  status?: string;
  route?: string;
  sourceRef?: ExpenseObjectRef;
}

export interface NextActionItem {
  label: string;
  kind: 'ASK' | 'CAPABILITY' | 'ROUTE' | 'PROPOSAL';
  capabilityId?: string;
  route?: string;
  prompt?: string;
  args?: Record<string, unknown>;
  requiresApproval?: boolean;
}

export interface DraftSection {
  heading: string;
  points: string[];
}

export interface ExpenseApprovalCardData {
  capabilityId: string;
  actionLabel: string;
  paramsPreview: Record<string, string>;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  approvalRoute: string;
  idempotencyKey: string;
  state: 'pending_confirmation' | 'pending_approval' | 'approved' | 'rejected' | 'cancelled';
  reason?: string;
  confirmCard?: Record<string, unknown>;
}

export type ExpenseBlock = ExpenseBlockBase;

export interface UnknownExpenseBlock {
  id?: string;
  type: string;
  version?: string;
  dataReady?: boolean;
  sourceRefs?: ExpenseObjectRef[];
  fallbackRoute?: string;
  data?: unknown;
}
