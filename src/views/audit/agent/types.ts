/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 Agent Runtime 协议（契约文件，由 Organizer 冻结，W3 负责实现与扩展）。
 * 边界：agent/** 不依赖 Vue 组件；只依赖 capabilities/**、semantic/** 类型与纯工具。
 */
import type { ActionProposal, CapabilityResult } from '../capabilities/types';
import type { AuditBlock } from '../blocks/types';
import type { AuditObjectRef } from '../semantic/objects';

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

/** 计划步骤（plan.created 的严格 JSON 元素） */
export interface AgentPlanStep {
  stepId: string;
  capabilityId: string;
  args: Record<string, unknown>;
  reason: string;
}

/** 运行上下文：由工作台注入（6 视角 / 路由 / 当前对象） */
export interface AgentRunContext {
  role?: 'all' | 'leader' | 'risk' | 'compliance' | 'audit' | 'admin';
  routePath?: string;
  objectRef?: AuditObjectRef;
  locale?: 'zh-CN' | 'en-US';
  actor?: { id: string; name: string; role?: string };
}

/** 运行时元数据：真实模型态必须记录 prompt 版本/模型/provider */
export interface AgentRunMeta {
  mode: 'demo' | 'model';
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

/** AgentEvent：规范要求的 9 种事件 + 扩展 state.changed（用于状态机可观测） */
export type AgentEvent =
  | { type: 'run.started'; runId: string; prompt: string; at: string }
  | { type: 'plan.created'; runId: string; plan: AgentPlanStep[]; at?: string }
  | { type: 'tool.started'; runId: string; stepId: string; capabilityId: string; at?: string }
  | { type: 'tool.completed'; runId: string; stepId: string; capabilityId: string; result: CapabilityResult; at?: string }
  | { type: 'block.upsert'; runId: string; block: AuditBlock; at?: string }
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

/** 审批记录（内存态，run 内留痕） */
export interface ApprovalRecord {
  proposal: ActionProposal;
  state: 'pending' | 'confirmed' | 'awaiting_approval' | 'approved' | 'rejected' | 'cancelled' | 'executed' | 'failed';
  applicant?: string;
  approver?: string;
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
  blocks: AuditBlock[];
  sourceRefs: AuditObjectRef[];
  createdAt: string;
  updatedAt: string;
  /** 本次运行的上下文与模式 */
  context?: AgentRunContext;
  meta?: AgentRunMeta;
  error?: AgentRunError;
  summary?: string;
  /** 待确认/待审批的写操作提案 */
  pendingProposal?: ActionProposal;
  /** 审批与写执行留痕 */
  approvals?: ApprovalRecord[];
  /** 失败重试所需的原始提示 */
  retryable?: boolean;
}

/** Planner 入参：由 runtime 传给 planner */
export interface PlannerInput {
  prompt: string;
  context?: AgentRunContext;
  /** 已注册能力摘要（id/title/description/kind） */
  capabilities: Array<{ id: string; title: string; description: string; kind: string }>;
  /** 之前轮次摘要（追问时使用） */
  history?: Array<{ prompt: string; summary?: string; capabilityIds?: string[] }>;
  /** 计划修复重试时的错误说明 */
  repairHint?: string[];
  signal?: AbortSignal;
}

export interface AgentPlanner {
  id: string;
  plan(input: PlannerInput): Promise<AgentPlanStep[]> | AgentPlanStep[];
}

/** 模型提供方协议：DemoProvider 与真实模型 provider 实现同一接口 */
export interface ModelRequest {
  prompt: string;
  system?: string;
  context?: Record<string, unknown>;
  promptVersion: string;
  signal?: AbortSignal;
}

export interface ModelResponse {
  content: string;
  provider: string;
  model: string;
  promptVersion: string;
}

export interface ModelProvider {
  id: string;
  name: string;
  model: string;
  available(): boolean;
  complete(request: ModelRequest): Promise<ModelResponse>;
}

export interface AgentRuntimeOptions {
  mode?: 'demo' | 'model';
  planner?: AgentPlanner;
  provider?: ModelProvider;
  /** 覆盖默认能力集合（单测/隔离验证用） */
  capabilities?: import('../capabilities/types').AuditCapability[];
  context?: AgentRunContext;
  maxSteps?: number;
  stepTimeoutMs?: number;
  /** 用于单测注入的时钟 */
  now?: () => string;
}

/**
 * W3 的 agent/runtime.ts 必须导出：
 * - class DemoAgentRuntime {
 *     subscribe(listener: (event: AgentEvent, run: AgentRun) => void): () => void;
 *     start(prompt: string, context?: AgentRunContext): Promise<AgentRun>;
 *     cancel(runId?: string): boolean;
 *     retry(runId: string): Promise<AgentRun>;
 *     confirmProposal(runId: string): void;           // awaiting_confirm → awaiting_approval
 *     approveProposal(runId: string, approver?: string): Promise<AgentRun>; // 只执行一次
 *     rejectProposal(runId: string, reason?: string): Promise<AgentRun>;    // 不执行写能力
 *     getRun(runId: string): AgentRun | undefined;
 *     getRuns(): AgentRun[];
 *     getActiveRun(): AgentRun | undefined;
 *     reset(): void;
 *     readonly mode: 'demo' | 'model';
 *   }
 * - createDemoAgentRuntime(options?: AgentRuntimeOptions): DemoAgentRuntime
 * - class ModelAgentRuntime extends DemoAgentRuntime（复用同一状态机，仅替换 planner/provider）
 * 状态机顺序：idle → planning → calling → streaming → (awaiting_confirm | awaiting_approval) → executing → completed | failed | cancelled。
 */