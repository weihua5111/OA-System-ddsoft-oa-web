/**
 * 流程域 AI 原生工作台 Agent Runtime 协议（前端 4.0 §2.3 / §5.1，允许扩展不得删字段）。
 * 边界：agent/** 不依赖 Vue 组件，只依赖 capabilities/blocks/semantic 类型与纯工具。
 */
import type { ActionProposal, CapabilityResult } from '../capabilities/types';
import type { WorkflowBlock } from '../blocks/types';
import type { WorkflowObjectRef } from '../semantic/objects';

export type AgentRunStatus =
  | 'idle'
  | 'planning'
  | 'calling'
  | 'streaming'
  | 'awaiting_confirm'
  | 'awaiting_approval'
  | 'executing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface AgentPlanStep {
  stepId: string;
  capabilityId: string;
  args: Record<string, unknown>;
  reason: string;
}

export interface AgentRunContext {
  routePath?: string;
  objectRef?: WorkflowObjectRef;
  locale?: 'zh-CN' | 'en-US';
  actor?: { id: string; name: string; role?: string };
}

export interface AgentRunMeta {
  mode: 'deterministic' | 'model';
  planner: string;
  provider?: string;
  model?: string;
  promptVersion?: string;
  startedAt: string;
  completedAt?: string;
  elapsedMs?: number;
  stepCount?: number;
  repairedPlan?: boolean;
}

export type AgentEvent =
  | { type: 'run.started'; runId: string; prompt: string; at: string }
  | { type: 'plan.created'; runId: string; plan: AgentPlanStep[]; at?: string }
  | { type: 'tool.started'; runId: string; stepId: string; capabilityId: string; at?: string }
  | {
      type: 'tool.completed';
      runId: string;
      stepId: string;
      capabilityId: string;
      result: CapabilityResult;
      at?: string;
    }
  | { type: 'block.upsert'; runId: string; block: WorkflowBlock; at?: string }
  | { type: 'approval.required'; runId: string; proposal: ActionProposal; at?: string }
  | { type: 'run.completed'; runId: string; summary: string; at?: string }
  | { type: 'run.failed'; runId: string; code: string; message: string; retryable: boolean; at?: string }
  | { type: 'run.cancelled'; runId: string; at?: string }
  | { type: 'state.changed'; runId: string; from: AgentRunStatus; to: AgentRunStatus; at: string };

export interface AgentRunError {
  code: string;
  message: string;
  retryable: boolean;
}

export interface ApprovalRecord {
  proposalId: string;
  capabilityId: string;
  state: 'pending' | 'confirmed' | 'awaiting_approval' | 'approved' | 'rejected' | 'cancelled' | 'executed' | 'failed';
  applicant?: string;
  approver?: string;
  hitlId?: number | string;
  confirmedAt?: string;
  approvedAt?: string;
  rejectedAt?: string;
  executedAt?: string;
  error?: string;
}

export interface AgentRun {
  id: string;
  prompt: string;
  status: AgentRunStatus;
  plan: AgentPlanStep[];
  events: AgentEvent[];
  blocks: WorkflowBlock[];
  sourceRefs: WorkflowObjectRef[];
  createdAt: string;
  updatedAt: string;
  context?: AgentRunContext;
  meta?: AgentRunMeta;
  error?: AgentRunError;
  summary?: string;
  pendingProposal?: ActionProposal;
  approvals?: ApprovalRecord[];
  retryable?: boolean;
}

export interface PlannerInput {
  prompt: string;
  context?: AgentRunContext;
  capabilities: Array<{ id: string; title: string; description: string; kind: string }>;
  history?: Array<{ prompt: string; summary?: string; capabilityIds?: string[] }>;
  repairHint?: string[];
  signal?: AbortSignal;
}

export interface AgentPlanner {
  id: string;
  plan(input: PlannerInput): Promise<AgentPlanStep[]> | AgentPlanStep[];
}

export interface AgentRuntimeOptions {
  planner?: AgentPlanner;
  capabilities?: import('../capabilities/types').WorkflowCapability[];
  context?: AgentRunContext;
  maxSteps?: number;
  stepTimeoutMs?: number;
  now?: () => string;
}

export type AgentRunListener = (event: AgentEvent, run: AgentRun) => void;
