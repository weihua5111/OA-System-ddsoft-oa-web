/**
 * 流程 AI 原生工作台受控块协议（纯 TS，白名单类型固定）。
 * 所有块由能力投影生成，不承载业务规则、不接受模型直出组件名或 HTML。
 */
import type { WorkflowObjectRef } from '../semantic/objects';

export type WorkflowBlockType =
  'kpiGrid' | 'dataTable' | 'objectCards' | 'approvalCard' | 'timeline' | 'notice' | 'nextActions' | 'draftDocument';

export const WORKFLOW_BLOCK_TYPES: readonly WorkflowBlockType[] = [
  'kpiGrid',
  'dataTable',
  'objectCards',
  'approvalCard',
  'timeline',
  'notice',
  'nextActions',
  'draftDocument'
];

// RETRY：步骤/运行失败后的重试入口（由工作台 runtime 承接，不直接发请求）。
export type WorkflowBlockActionKind = 'ASK' | 'CAPABILITY' | 'ROUTE' | 'RETRY';

export interface WorkflowBlockAction {
  id: string;
  label: string;
  kind: WorkflowBlockActionKind;
  capabilityId?: string;
  route?: string;
  prompt?: string;
  requiresApproval?: boolean;
}

export interface WorkflowBlockBase {
  id: string;
  type: WorkflowBlockType;
  version: '1';
  title?: string;
  dataReady: boolean;
  notice?: string;
  sourceRefs: WorkflowObjectRef[];
  actions?: WorkflowBlockAction[];
  fallbackRoute?: string;
  data: Record<string, unknown>;
}

export type WorkflowBlock = WorkflowBlockBase;

export interface KpiGridItem {
  key: string;
  label: string;
  value: string | number;
  unit?: string;
  tone?: 'default' | 'danger' | 'warn' | 'success';
  sourceRef?: WorkflowObjectRef;
}

export interface TableColumn {
  key: string;
  label: string;
}

export interface TableRow {
  [key: string]: string | number | boolean | null;
}

export interface ObjectCardItem {
  type: string;
  id: string;
  title: string;
  status?: string;
  metrics?: Array<{ label: string; value: string | number }>;
  route?: string;
}

export interface TimelineItem {
  at: string;
  actor: string;
  action: string;
  detail: string;
}

export type ApprovalCardState =
  | 'pending_confirmation'
  | 'pending_approval'
  | 'confirmed'
  | 'approved'
  | 'rejected'
  | 'cancelled'
  | 'executed'
  | 'failed'
  | 'handoff';

export interface ApprovalCardData {
  capabilityId: string;
  actionLabel: string;
  paramsPreview: Record<string, string | number | boolean>;
  // UNKNOWN：后端未给风险等级或数据未就绪，芯片显中文“未知（数据未就绪）”，不得回退英文 code。
  riskLevel: 'LOW' | 'MID' | 'HIGH' | 'UNKNOWN';
  /** 投影层已生成的中文风险文案（如“L2 中风险”）；缺省时组件用 riskLevelLabel 兜底。 */
  riskLevelLabel?: string;
  approvalRoute: string;
  idempotencyKey: string;
  state: ApprovalCardState;
  reason?: string;
  hitlId?: number | string;
  confirmCode?: string;
  dualReviewRequired?: boolean;
  expireTime?: string;
  handoff?: boolean;
  handoffReason?: string;
  [key: string]: unknown;
}

export interface NoticeData {
  level: 'info' | 'warn' | 'error' | 'success';
  text: string;
}

export interface RowActionDef {
  id: string;
  label: string;
  askPrefix: string;
  field: string;
}

export interface NextActionItem {
  label: string;
  kind: WorkflowBlockActionKind;
  capabilityId?: string;
  route?: string;
  prompt?: string;
  requiresApproval?: boolean;
}

export interface DraftSection {
  heading: string;
  points: string[];
}

export interface WorkflowApprovalActionPayload {
  blockId: string;
  proposalAction: 'confirm' | 'approve' | 'reject' | 'cancel';
  capabilityId: string;
  idempotencyKey: string;
}

export function isWorkflowBlockType(value: unknown): value is WorkflowBlockType {
  return typeof value === 'string' && (WORKFLOW_BLOCK_TYPES as readonly string[]).includes(value);
}
