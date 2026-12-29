// 20261229-chenweihua：费控域能力契约（纯 TS）。
// 能力 ID 与《20261229-费控模块-功能需求说明书》§3.5 表一一对应；WRITE 必须 requiresApproval=true。
import type { ExpenseBlock } from '../blocks/types';
import type { ExpenseObjectRef } from '../semantic/objects';

export type ExpenseCapabilityKind = 'READ' | 'ANALYZE' | 'DRAFT' | 'WRITE';

export type ExpenseCapabilityInputType =
  'string' | 'number' | 'integer' | 'boolean' | 'enum' | 'stringArray' | 'numberArray';

export interface ExpenseCapabilityInput {
  name: string;
  label: string;
  type: ExpenseCapabilityInputType;
  required?: boolean;
  allowEmpty?: boolean;
  min?: number;
  max?: number;
  enumValues?: string[];
  /** numberArray 固定长度（如月度分解必须 12 个月） */
  itemCount?: number;
  description?: string;
}

export interface ExpenseCapability {
  /** 前端能力 ID（expense.*） */
  id: string;
  /** 对应后端 Action Manifest ID */
  backendAction: string;
  title: string;
  description: string;
  kind: ExpenseCapabilityKind;
  riskLevel: 0 | 1 | 2 | 3;
  requiresApproval: boolean;
  requiresConfirmation: boolean;
  inputs: ExpenseCapabilityInput[];
  fallbackRoute: string;
  resultKind: 'list' | 'detail' | 'kpi' | 'analyze' | 'draft' | 'write' | 'precheck';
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
  state: 'pending_confirmation' | 'pending_approval' | 'approved' | 'rejected' | 'cancelled';
  sourceRefs: ExpenseObjectRef[];
  reason?: string;
  confirmCard?: Record<string, unknown>;
}

export interface CapabilityResult {
  blocks: ExpenseBlock[];
  sourceRefs: ExpenseObjectRef[];
  dataReady: boolean;
  notice?: string;
  actionProposal: ActionProposal | null;
  demo: boolean;
  engineLabel: string;
  traceId?: string;
}

export interface CapabilityInputValidation {
  ok: boolean;
  errors: string[];
  args: Record<string, unknown>;
}
