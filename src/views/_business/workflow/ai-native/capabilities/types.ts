import type { WorkflowBlock } from '../blocks/types';
import type { WorkflowObjectRef } from '../semantic/objects';

export type CapabilityKind = 'READ' | 'ANALYZE' | 'DRAFT' | 'WRITE';

export type CapabilityInputType = 'string' | 'integer' | 'number' | 'boolean' | 'object' | 'jsonString';

export interface WorkflowCapabilityInput {
  name: string;
  label: string;
  type: CapabilityInputType;
  required?: boolean;
  min?: number;
  max?: number;
  /** 字符串最小长度，对齐后端 action input JSON Schema 的 minLength（仅新能力声明） */
  minLength?: number;
  /** 字符串最大长度，对齐后端 action input JSON Schema 的 maxLength（仅新能力声明） */
  maxLength?: number;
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
  /** 后端计划步骤 ID（Model 适配层回传；确定性运行时可缺省） */
  stepId?: string;
  /** 后端确认单 / 审批单号（approval.required 的 approvalId，Model 适配层回传） */
  approvalId?: string;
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

/** 步骤级 LLM 参与状态（PLAN §1.2.3）；字段缺失时前端必须安全降级为“无模型参与信息”。 */
export interface LlmAdvisoryState {
  status: 'USED' | 'DEGRADED' | 'SKIPPED' | string;
  code?: string | null;
  notice?: string;
}

/** LLM 评审意见（仅建议，advisory=true，不得改写确定性结论）。 */
export interface LlmReview {
  advisory?: boolean;
  summary?: string;
  riskPoints?: Array<string | { title?: string; detail?: string; level?: string }>;
  suggestions?: string[];
  model?: string;
  latencyMs?: number;
  [key: string]: unknown;
}

/** LLM 抽取建议（origin=MODEL、confidence 0–1、advisory=true；不覆盖确定性抽取）。 */
export interface ModelSuggestion {
  field?: string;
  label?: string;
  suggestedValue?: unknown;
  value?: unknown;
  origin?: string;
  confidence?: number;
  advisory?: boolean;
  reason?: string;
  [key: string]: unknown;
}

export interface CapabilityResult {
  blocks: WorkflowBlock[];
  sourceRefs: WorkflowObjectRef[];
  dataReady: boolean;
  notice?: string;
  actionProposal?: ActionProposal | null;
  traceId?: string;
  demo: boolean;
  /** 动作 result 原始载荷（链式占位符取值根；执行器在投影前保留，不参与块渲染）。 */
  rawResult?: Record<string, unknown>;
  /** 步骤结果携带的 LLM 参与/降级状态（防御式可选）。 */
  llm?: LlmAdvisoryState;
  /** LLM 评审建议（独立建议区，不改变规则结论）。 */
  llmReview?: LlmReview;
  /** LLM 抽取建议列表（独立建议区，不覆盖确定性字段）。 */
  modelSuggestions?: ModelSuggestion[];
}
