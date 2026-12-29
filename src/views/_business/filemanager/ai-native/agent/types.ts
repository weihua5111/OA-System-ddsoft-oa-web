/**
 * 文件域 Agent Runtime 协议（20261228-chenweihua）。
 * 对齐前端 4.0 §5.1 状态机与 §2.3 事件契约；状态机与事件流不依赖 Vue/DOM。
 */
import type { FilemanagerBlock } from '../blocks/types';
import type { ActionProposal } from '../capabilities/types';
import type { FileObjectRef } from '../semantic/objects';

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

export interface AgentEvent {
  type:
    | 'run.started'
    | 'plan.created'
    | 'tool.started'
    | 'tool.completed'
    | 'block.upsert'
    | 'approval.required'
    | 'run.completed'
    | 'run.failed'
    | 'run.cancelled';
  runId: string;
  at: string;
  stepId?: string;
  capabilityId?: string;
  proposal?: ActionProposal;
  blocks?: FilemanagerBlock[];
  message?: string;
  code?: string;
}

export interface AgentRunError {
  code: string;
  message: string;
  retryable: boolean;
}

export interface AgentRun {
  id: string;
  prompt: string;
  status: AgentRunStatus;
  plannerId: string;
  plan: AgentPlanStep[];
  events: AgentEvent[];
  blocks: FilemanagerBlock[];
  sourceRefs: FileObjectRef[];
  approvals: ActionProposal[];
  pendingProposal?: ActionProposal;
  error?: AgentRunError;
  summary: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlannerInput {
  prompt: string;
  routePath?: string;
}

export interface AgentPlanner {
  id: string;
  plan(input: PlannerInput): AgentPlanStep[];
}

export interface PlannerResult {
  ok: boolean;
  plan?: AgentPlanStep[];
  errors: string[];
  code?: 'PLAN_INVALID' | 'PLAN_TOO_LONG';
}

export interface AgentRuntimeOptions {
  planner?: AgentPlanner;
  nowFn?: () => string;
  idFn?: () => string;
}
