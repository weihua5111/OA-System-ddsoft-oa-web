/**
 * 后端 Agent Runtime `/workai/assistant/runs` wire 协议与传输接口（只读契约映射，不复制业务规则）。
 * 字段与 `AiRunController` / `AiRunAppService` / `AiRunBlockComposer` 对齐，全部防御式读取。
 */

export interface WirePlanStep {
  stepId?: string;
  capabilityId?: string;
  args?: Record<string, unknown>;
  reason?: string;
  dependsOn?: string[];
  [key: string]: unknown;
}

export interface WireProposal {
  id?: string;
  stepId?: string;
  approvalId?: string | number;
  hitlId?: string | number;
  capabilityId?: string;
  actionLabel?: string;
  params?: Record<string, unknown>;
  paramsPreview?: Record<string, unknown>;
  riskLevel?: string;
  approvalRoute?: string;
  idempotencyKey?: string;
  sourceRefs?: unknown[];
  reason?: string;
  state?: string;
  [key: string]: unknown;
}

export interface WireResultPayload {
  blocks?: unknown[];
  sourceRefs?: unknown[];
  dataReady?: boolean;
  notice?: string | null;
  data?: unknown;
  actionProposal?: WireProposal | null;
  traceId?: string | null;
  demo?: boolean;
  llm?: unknown;
  llmReview?: unknown;
  modelSuggestions?: unknown[];
  [key: string]: unknown;
}

export interface WireApproval {
  id?: string;
  approvalId?: string;
  proposalId?: string;
  stepId?: string;
  toolCode?: string;
  toolName?: string;
  status?: string;
  risk?: string;
  requiredApprovals?: number;
  reviewRound?: number;
  approverIds?: string;
  approverId?: string | null;
  params?: Record<string, unknown>;
  summary?: string;
  rejectReason?: string | null;
  resultText?: string | null;
  errorMessage?: string | null;
  resultActionTraceId?: string | null;
  [key: string]: unknown;
}

export interface WireError {
  code?: string;
  message?: string;
  retryable?: boolean;
}

export interface WireRunView {
  runId?: string;
  conversationId?: number | string | null;
  agent?: string;
  status?: string;
  prompt?: string;
  plan?: unknown;
  summary?: string | null;
  error?: WireError | null;
  pendingProposal?: WireProposal | null;
  approvals?: WireApproval[];
  meta?: Record<string, unknown> | null;
  createdAt?: string;
  updatedAt?: string;
  eventsUrl?: string;
  demo?: boolean;
  [key: string]: unknown;
}

export interface WireRunEvent {
  type?: string;
  runId?: string;
  at?: string;
  [key: string]: unknown;
}

export interface CreateRunBody {
  prompt: string;
  mode?: string;
  agent?: string;
  client?: string;
  context?: Record<string, unknown>;
  clientRequestId?: string;
  conversationId?: string | number;
}

export interface ConfirmRunBody {
  stepId: string;
  proposalId: string;
  idempotencyKey: string;
  decision: 'CONFIRM' | 'REJECT';
  comment?: string;
}

export interface CancelRunBody {
  reason?: string;
}

export interface SseCallbackFrame {
  id?: string;
  event?: string;
  data: string;
}

export interface StreamRunOptions {
  lastEventId?: string;
  signal?: AbortSignal;
  onEvent: (frame: SseCallbackFrame, parsed: unknown) => void;
}

export interface RunRequestOptions {
  signal?: AbortSignal;
}

/** `/workai/assistant/runs` + 审批桥接的传输层接口（运行时可注入 fake 供单测与真机探针）。 */
export interface WorkflowRunsTransport {
  createRun(body: CreateRunBody, options?: RunRequestOptions): Promise<WireRunView>;
  getRun(runCode: string, options?: RunRequestOptions): Promise<WireRunView>;
  confirmRun(runCode: string, body: ConfirmRunBody, options?: RunRequestOptions): Promise<WireRunView>;
  cancelRun(runCode: string, body: CancelRunBody, options?: RunRequestOptions): Promise<WireRunView>;
  retryRun(runCode: string, options?: RunRequestOptions): Promise<WireRunView>;
  approveApproval(approvalId: string, options?: RunRequestOptions): Promise<Record<string, unknown>>;
  rejectApproval(approvalId: string, reason: string, options?: RunRequestOptions): Promise<Record<string, unknown>>;
  streamRun(runCode: string, options: StreamRunOptions): Promise<void>;
}

export class WorkflowRunsError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'WorkflowRunsError';
    this.status = status;
    this.code = code;
  }
}

export const RUNS_ERROR_CODE = {
  network: 'AI_RUN_NETWORK_ERROR',
  http: 'AI_RUN_HTTP_ERROR',
  streamClosed: 'AI_RUN_STREAM_CLOSED',
  streamFailed: 'AI_RUN_STREAM_FAILED',
  aborted: 'AI_ABORTED'
} as const;
