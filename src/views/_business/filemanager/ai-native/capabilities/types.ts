/**
 * 文件管理域能力契约类型（20261228-chenweihua）。
 * 能力 ID 与后端 spec/actions/file.*.json 一一对应，输入/输出受 action input/output schema 约束。
 */
import type { FileObjectRef } from '../semantic/objects';
import type { FilemanagerBlock } from '../blocks/types';

export type FileCapabilityKind = 'READ' | 'WRITE';

export interface FileCapabilityInput {
  name: string;
  label: string;
  type: 'string' | 'integer';
  required?: boolean;
  /** 必填但允许空串（file.move.parentId 空串在后端表示移动到根目录） */
  allowEmpty?: boolean;
  min?: number;
  max?: number;
}

export interface FileCapability {
  id: string;
  title: string;
  description: string;
  kind: FileCapabilityKind;
  /** 对齐后端 manifest 的 risk 字段数值；L4 且 agent_allowed=false 的能力 handoffOnly */
  riskLevel: 0 | 1 | 2 | 3 | 4;
  requiresConfirmation: boolean;
  requiresHumanApproval: boolean;
  handoffOnly: boolean;
  handoffReason?: string;
  inputs: FileCapabilityInput[];
  fallbackRoute: string;
  resultKind: 'list' | 'detail' | 'write' | 'handoff';
  keywords: string[];
}

export interface ActionProposal {
  id: string;
  capabilityId: string;
  actionLabel: string;
  params: Record<string, unknown>;
  paramsPreview: Record<string, string>;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  approvalRoute: string;
  idempotencyKey: string;
  state: 'pending_confirmation' | 'pending_approval' | 'handoff' | 'approved' | 'rejected' | 'cancelled';
  sourceRefs: FileObjectRef[];
  reason?: string;
  handoff?: boolean;
  confirmCard?: Record<string, unknown>;
}

export interface CapabilityResult {
  blocks: FilemanagerBlock[];
  sourceRefs: FileObjectRef[];
  dataReady: boolean;
  notice?: string;
  actionProposal: ActionProposal | null;
  demo: false;
  traceId?: string;
}
