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
  /** 链式计划：声明依赖的前序步骤 id（可选，缺省即单步/顺序无显式依赖）。 */
  dependsOn?: string[];
}

/** 链式步骤运行状态（PLAN §1.1）。 */
export type AgentStepStatus = 'pending' | 'running' | 'done' | 'failed' | 'skipped';

export interface AgentStepState {
  stepId: string;
  status: AgentStepStatus;
  capabilityId?: string;
  startedAt?: string;
  finishedAt?: string;
  errorCode?: string;
  errorMessage?: string;
  /** chain.resolved 摘要：已解析的占位符引用（不含敏感值）。 */
  resolvedRefs?: string[];
  retryable?: boolean;
}

export interface AgentRunContext {
  routePath?: string;
  objectRef?: WorkflowObjectRef;
  locale?: 'zh-CN' | 'en-US';
  actor?: { id: string; name: string; role?: string };
}

export interface AgentRunMeta {
  // auto=默认确定性规划；deterministic=前端本地运行时口径（历史值，保留兼容）；
  // model=强制模型；hybrid=模型优先+确定性校验/降级（PLAN §1.2）。
  mode: 'deterministic' | 'auto' | 'model' | 'hybrid';
  planner: string;
  provider?: string;
  model?: string;
  promptVersion?: string;
  startedAt: string;
  completedAt?: string;
  elapsedMs?: number;
  stepCount?: number;
  repairedPlan?: boolean;
  /** hybrid 请求模式（降级时保留 requestedMode="hybrid"，meta.planner 仍为确定性 id）。 */
  requestedMode?: 'auto' | 'model' | 'hybrid' | string;
  /** 模型不可用/超时/输出不合法并降级为确定性规划时为 true。 */
  llmDegraded?: boolean;
  /** 未配置模型直接走确定性规划时的跳过码，如 AI_MODEL_UNAVAILABLE；不得假装模型参与。 */
  llmSkipped?: string;
  llmError?: { code?: string; message?: string };
  /** 远端 run 重试来源与起始步骤（PLAN §1.1.6）。 */
  retryOf?: string;
  startIndex?: number;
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
  | {
      type: 'chain.resolved';
      runId: string;
      stepId: string;
      /** 仅记录 stepId + 占位符路径摘要，禁止复制整段敏感数据。 */
      refs: Array<{ stepId: string; path: string }>;
      at?: string;
    }
  | { type: 'plan.degraded'; runId: string; code: string; message: string; at?: string }
  | { type: 'run.retry.requested'; runId: string; runCode: string; at?: string }
  | { type: 'run.completed'; runId: string; summary: string; outcome?: string; at?: string }
  | { type: 'run.failed'; runId: string; code: string; message: string; retryable: boolean; at?: string }
  | { type: 'run.cancelled'; runId: string; reason?: string; at?: string }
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
  /** 链式步骤状态（PLAN §1.1），key=stepId；缺失时按 plan 顺序视为 pending。 */
  stepStates?: Record<string, AgentStepState>;
  /** 已完成前序步骤的动作 result 载荷（占位符取值根，key=stepId）。 */
  stepResults?: Record<string, unknown>;
  /** 后端 /workai/assistant/runs 运行码；存在时“重试”走 POST .../runs/{runCode}/retry。 */
  runCode?: string;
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
  /** run mode（PLAN §1.2）；本地确定性运行时默认 deterministic，hybrid 仅做元数据与防御式渲染。 */
  mode?: AgentRunMeta['mode'];
  /** 远端 run 重试/查询客户端（测试可注入 mock；缺省动态加载 workaiRunClient）。 */
  runApi?: import('./workaiRunClient').WorkflowRunApi;
}

export type AgentRunListener = (event: AgentEvent, run: AgentRun) => void;
