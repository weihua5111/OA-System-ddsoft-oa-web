/**
 * 文件管理域受控块协议（20261228-chenweihua）。
 * 对齐前端 4.0 §6.1：白名单类型 + version='1' + dataReady + sourceRefs + fallbackRoute；
 * 对齐后端 4.0 §15.3 E-02：禁止模型输出任意 HTML/脚本/组件路径。
 */
import type { FileObjectRef } from '../semantic/objects';

export type FileBlockType =
  | 'kpiGrid'
  | 'dataTable'
  | 'objectCards'
  | 'approvalCard'
  | 'timeline'
  | 'notice'
  | 'nextActions'
  | 'draftDocument';

export const FILE_BLOCK_TYPES: readonly FileBlockType[] = [
  'kpiGrid',
  'dataTable',
  'objectCards',
  'approvalCard',
  'timeline',
  'notice',
  'nextActions',
  'draftDocument'
];

export interface FileBlockAction {
  id: string;
  label: string;
  kind: 'ASK' | 'CAPABILITY' | 'ROUTE';
  capabilityId?: string;
  route?: string;
  prompt?: string;
  requiresApproval?: boolean;
}

export interface FileBlockBase {
  id: string;
  type: FileBlockType;
  version: '1';
  title?: string;
  dataReady: boolean;
  notice?: string;
  sourceRefs: FileObjectRef[];
  fallbackRoute: string;
  actions?: FileBlockAction[];
  data: Record<string, unknown>;
}

export interface KpiGridItem {
  key: string;
  label: string;
  value: string | number;
  unit?: string;
  tone?: 'default' | 'success' | 'warn' | 'danger';
  sourceRef?: FileObjectRef;
}

export interface TableColumn {
  key: string;
  label: string;
}

export type TableRow = Record<string, string | number | boolean | null>;

export interface ObjectCardItem {
  type: string;
  id: string;
  title: string;
  status?: string;
  metrics: Array<{ label: string; value: string }>;
  route: string;
}

export interface DraftSection {
  heading: string;
  points: string[];
}

export interface NextActionItem {
  label: string;
  kind: 'ASK' | 'CAPABILITY' | 'ROUTE';
  capabilityId?: string;
  route?: string;
  prompt?: string;
  requiresApproval?: boolean;
}

export interface TimelineItem {
  at: string;
  actor: string;
  action: string;
  detail: string;
}

export interface FileApprovalCardData {
  capabilityId: string;
  actionLabel: string;
  paramsPreview: Record<string, string>;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  approvalRoute: string;
  idempotencyKey: string;
  state: 'pending_confirmation' | 'pending_approval' | 'handoff' | 'approved' | 'rejected' | 'cancelled';
  handoff?: boolean;
  handoffReason?: string;
  reason?: string;
  confirmCard?: Record<string, unknown>;
}

export type FilemanagerBlock = FileBlockBase;
