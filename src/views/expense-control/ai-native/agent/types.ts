// 20261229-chenweihua：费控 Agent Runtime 协议（纯 TS，不依赖 Vue/DOM）。
// 状态机：idle → planning → calling → streaming → awaiting_confirm → awaiting_approval → executing → completed/failed/cancelled。
import type { ExpenseBlock } from '../blocks/types';
import type { ActionProposal } from '../capabilities/types';
import type { ExpenseObjectRef } from '../semantic/objects';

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
    | 'proposal.confirmed'
    | 'run.completed'
    | 'run.failed'
    | 'run.cancelled';
  runId: string;
  at: string;
  stepId?: string;
  capabilityId?: string;
  proposal?: ActionProposal;
  blocks?: ExpenseBlock[];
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
  routePath?: string;
  status: AgentRunStatus;
  plannerId: string;
  engineLabel: string;
  demo: boolean;
  plan: AgentPlanStep[];
  stepIndex: number;
  events: AgentEvent[];
  blocks: ExpenseBlock[];
  sourceRefs: ExpenseObjectRef[];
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

/** Provider 只替换「意图 → 计划」这一层，不改块协议、能力层与工作台。 */
export interface PlannerProvider {
  id: string;
  mode: 'demo' | 'model';
  engineLabel: string;
  plan(input: PlannerInput): AgentPlanStep[];
}

export interface PlannerResult {
  ok: boolean;
  plan?: AgentPlanStep[];
  errors: string[];
  code?: 'PLAN_INVALID' | 'PLAN_TOO_LONG';
}
