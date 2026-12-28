import type { WorkflowBlock } from '../blocks/types';
import type { WorkflowObjectRef } from '../semantic/objects';

export type CapabilityKind = 'READ' | 'ANALYZE' | 'DRAFT' | 'WRITE';

export type CapabilityInputType = 'string' | 'integer' | 'boolean' | 'object' | 'jsonString';

export interface WorkflowCapabilityInput {
  name: string;
  label: string;
  type: CapabilityInputType;
  required?: boolean;
  min?: number;
  max?: number;
  description?: string;
}

export interface WorkflowCapability {
  id: string;
  title: string;
  description: string;
  kind: CapabilityKind;
  riskLevel: 0 | 1 | 2 | 3;
  requiresConfirmation: boolean;
  requiresHumanApproval: boolean;
  handoffOnly: boolean;
  handoffReason?: string;
  inputs: WorkflowCapabilityInput[];
  fallbackRoute: string;
  resultKind: 'list' | 'detail' | 'write' | 'delegation' | 'handoff';
  keywords: string[];
}

export interface ActionProposal {
  id: string;
  capabilityId: string;
  actionLabel: string;
  params: Record<string, unknown>;
  paramsPreview: Record<string, string | number | boolean>;
  riskLevel: 'LOW' | 'MID' | 'HIGH';
  approvalRoute: string;
  idempotencyKey: string;
  state: 'pending_confirmation' | 'pending_approval';
  sourceRefs: WorkflowObjectRef[];
  reason?: string;
  hitlId?: number | string;
  confirmCode?: string;
  dualReviewRequired?: boolean;
  /** 仅 handoffOnly（agent_allowed=false 或需人工界面）时为 true，不进入网关确认单 */
  handoff?: boolean;
}

export interface CapabilityResult {
  blocks: WorkflowBlock[];
  sourceRefs: WorkflowObjectRef[];
  dataReady: boolean;
  notice?: string;
  actionProposal?: ActionProposal | null;
  traceId?: string;
  demo: false;
}
