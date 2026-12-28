/**
 * Studio AI 生成协议 SSE v2 类型与常量（与 spec/studio/generation-protocol/v2.json 对齐）。
 * 只声明前端消费所需的载荷与状态；不改动既有 v1 类型（core/ai/types.ts）。
 * 20261228-chenweihua STUDIO-FE-04
 */

export const GENERATION_EVENT_NAMES = [
  'run_started',
  'plan',
  'delta',
  'sir',
  'section',
  'visual_diff',
  'validation',
  'repair',
  'diff',
  'draft',
  'error',
  'done'
] as const;

export type GenerationEventName = (typeof GENERATION_EVENT_NAMES)[number];

/** 与 v2.json events.*.order 逐项一致（仅用于阶段步排序展示） */
export const GENERATION_EVENT_ORDER: Record<GenerationEventName, number> = {
  run_started: 1,
  plan: 2,
  delta: 3,
  sir: 4,
  section: 5,
  visual_diff: 6,
  validation: 7,
  repair: 8,
  diff: 9,
  draft: 10,
  error: 11,
  done: 12
};

export const GENERATION_INTENTS = [
  'CREATE_PROJECT',
  'CREATE_PAGE',
  'EDIT_PAGE',
  'REPAIR',
  'CLONE_IMAGE',
  'CLONE_URL'
] as const;
export type GenerationIntent = (typeof GENERATION_INTENTS)[number];

export const GENERATION_TARGET_TYPES = ['PAGE_PATCH', 'NEW_PAGE', 'NEW_PROJECT'] as const;
export type GenerationTargetType = (typeof GENERATION_TARGET_TYPES)[number];

export const GENERATION_STATUSES = ['RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED'] as const;
export type GenerationStatus = (typeof GENERATION_STATUSES)[number];

export const GENERATION_ERROR_CODES = [
  'CANCELLED',
  'MODEL_TIMEOUT',
  'MODEL_TRUNCATED',
  'MODEL_EMPTY_OUTPUT',
  'MODEL_RATE_LIMITED',
  'MODEL_UPSTREAM_ERROR',
  'MODEL_GATEWAY_UNAVAILABLE',
  'MODEL_SECRET_RESOLVE_FAILED',
  'MODEL_BASE_URL_MISSING',
  'MODEL_CONFIG_ERROR',
  'MODEL_REQUEST_INVALID',
  'VALIDATION_FAILED',
  'UNSAFE_OUTPUT',
  'DRAFT_CREATE_FAILED',
  'PAGE_UNAVAILABLE',
  'GENERATION_FAILED',
  'AI_BUSY',
  'REVISION_CONFLICT',
  'PATCH_REWRITE_REJECTED',
  'PATCH_OUT_OF_SELECTION',
  'PATCH_TARGET_NOT_FOUND',
  'PATCH_OP_UNSUPPORTED',
  'PATCH_ID_CONFLICT',
  'PATCH_INVALID',
  'SESSION_INVALID',
  'COST_BUDGET_EXCEEDED'
] as const;

export type GenerationErrorCode = (typeof GENERATION_ERROR_CODES)[number];

/** 工作台默认输出预算（P2 发现 F-TOKEN-BUDGET：推理模型 4096 会截断，默认 32768 且可配置） */
export const WORKBENCH_MAX_OUTPUT_TOKENS = 32768;
export const MIN_OUTPUT_TOKENS = 128;
export const MAX_OUTPUT_TOKENS = 32768;
export const MAX_PROMPT_LENGTH = 20000;

/** 归一化输出预算：整数、clamp 到 128..32768，缺省取工作台默认值 */
export function normalizeMaxOutputTokens(value: unknown, fallback: number = WORKBENCH_MAX_OUTPUT_TOKENS): number {
  const raw = typeof value === 'number' ? value : Number(value);
  const base = Number.isFinite(raw) && raw > 0 ? Math.trunc(raw) : fallback;
  return Math.min(MAX_OUTPUT_TOKENS, Math.max(MIN_OUTPUT_TOKENS, base));
}

/** POST /studio/ai/generation/run 请求体（字段与 StudioAiGenerationController.RunRequest 对齐） */
export interface GenerationRequest {
  prompt: string;
  intent?: GenerationIntent;
  pageId?: string;
  baseRevision?: number;
  projectId?: string;
  targetType?: GenerationTargetType;
  projectName?: string;
  projectType?: string;
  templateId?: string;
  blockId?: string;
  modelKey?: string;
  sessionId?: string;
  pageContext?: string;
  selectionContext?: string;
  maxOutputTokens?: number;
  referenceType?: string;
  referenceRef?: string;
  timeoutMs?: number;
  protocol?: 'v2' | 'v1';
}

export interface GenerationPlanPayload {
  archetype: string;
  sections: string[];
  components: string[];
  dataNeeds: string[];
  assumptions: string[];
  questions: string[];
}

export interface GenerationRunStartedPayload {
  runId: string;
  sessionId: string | null;
  intent: GenerationIntent;
}

export interface GenerationDeltaPayload {
  sectionIndex: number;
  text: string;
}

export interface GenerationSirPayload {
  source: 'IMAGE' | 'URL';
  viewport: string;
  sections: Record<string, unknown>[];
  charts: Record<string, unknown>[];
  tokens: Record<string, unknown>;
  confidence: number;
}

export interface GenerationSectionPayload {
  sectionIndex: number;
  nodes: Record<string, unknown>[];
}

export interface GenerationVisualDiffPayload {
  round: number;
  ssim: number;
  blockConsistency: number;
  textAccuracy: number;
  diffs: Record<string, unknown>[];
}

export interface GenerationValidationIssue {
  path: string;
  code: string;
  message: string;
  hint: string | null;
}

export interface GenerationValidationPayload {
  ok: boolean;
  errors: GenerationValidationIssue[];
}

export interface GenerationRepairPayload {
  round: number;
  errors: GenerationValidationIssue[];
}

export interface GenerationDiffSummary {
  added: number;
  updated: number;
  removed: number;
  nodeCount: number;
  existingNodeCount: number;
  mode: 'replace' | 'patch';
}

export interface GenerationDiffPayload {
  added: string[];
  updated: string[];
  removed: string[];
  summary: GenerationDiffSummary;
}

export interface GenerationDraftPayload {
  draftId: number;
  targetType: GenerationTargetType;
  baseRevision: number | null;
  preview: Record<string, unknown>;
}

export interface GenerationErrorPayload {
  code: string;
  message: string;
  retryable: boolean;
}

export interface GenerationUsage {
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
}

export interface GenerationDonePayload {
  runId: string;
  status: 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
  usage: GenerationUsage;
}

export type GenerationV2Event =
  | { type: 'run_started'; payload: GenerationRunStartedPayload; raw: Record<string, unknown> }
  | { type: 'plan'; payload: GenerationPlanPayload; raw: Record<string, unknown> }
  | { type: 'delta'; payload: GenerationDeltaPayload; raw: Record<string, unknown> }
  | { type: 'sir'; payload: GenerationSirPayload; raw: Record<string, unknown> }
  | { type: 'section'; payload: GenerationSectionPayload; raw: Record<string, unknown> }
  | { type: 'visual_diff'; payload: GenerationVisualDiffPayload; raw: Record<string, unknown> }
  | { type: 'validation'; payload: GenerationValidationPayload; raw: Record<string, unknown> }
  | { type: 'repair'; payload: GenerationRepairPayload; raw: Record<string, unknown> }
  | { type: 'diff'; payload: GenerationDiffPayload; raw: Record<string, unknown> }
  | { type: 'draft'; payload: GenerationDraftPayload; raw: Record<string, unknown> }
  | { type: 'error'; payload: GenerationErrorPayload; raw: Record<string, unknown> }
  | { type: 'done'; payload: GenerationDonePayload; raw: Record<string, unknown> };

export type GenerationErrorCategory =
  'busy' | 'conflict' | 'budget' | 'model' | 'validation' | 'cancelled' | 'transport' | 'other';

export interface GenerationError {
  code: string;
  /** 后端原始 message（如实回显） */
  message: string;
  retryable: boolean;
  /** 面向用户的说明（不替代原始 message） */
  userMessage: string;
  category: GenerationErrorCategory;
}

export type GenerationDiagnosticKind =
  | 'invalid_json'
  | 'unknown_event'
  | 'missing_event'
  | 'invalid_payload'
  | 'stream_error'
  | 'aborted'
  | 'missing_done'
  | 'budget_upgrade';

export interface GenerationDiagnostic {
  kind: GenerationDiagnosticKind;
  event?: string;
  message: string;
}

export type GenerationOutcomeStatus = GenerationStatus | 'ABORTED';

export interface GenerationOutcome {
  status: GenerationOutcomeStatus;
  runId: string;
  sessionId: string | null;
  events: GenerationEventName[];
  draft: GenerationDraftPayload | null;
  error: GenerationError | null;
  usage: GenerationUsage | null;
  diagnostics: GenerationDiagnostic[];
  attempts: number;
  budgetUpgraded: boolean;
  maxOutputTokens: number;
}

/** GET /studio/ai/generation/runs 查询参数（limit ≤ 50） */
export interface GenerationRunQuery {
  projectId?: string;
  pageId?: string;
  status?: string;
  limit?: number;
}

/** 生成历史行（后端 toRunView 归一化后的只读视图） */
export interface GenerationRunView {
  runId: string;
  projectId: string | null;
  pageId: string | null;
  draftId: string | null;
  sessionId: string | null;
  userId: string | null;
  intent: string | null;
  status: string | null;
  modelKey: string | null;
  promptTokens: number | null;
  completionTokens: number | null;
  latencyMs: number | null;
  repairCount: number | null;
  errorCode: string | null;
  requestSummary: Record<string, unknown> | null;
  resultSummary: Record<string, unknown> | null;
  createTime: string | null;
  updateTime: string | null;
}

export interface GenerationCancelResult {
  runId: string;
  cancelled: boolean;
}
