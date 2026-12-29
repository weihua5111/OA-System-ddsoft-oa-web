/**
 * `/workai/assistant/runs` wire → 前端 AgentEvent / CapabilityResult / WorkflowBlock / ActionProposal 映射。
 * 只做字段映射与白名单校验：不重算业务指标、不改写业务数据；不合法块按规范降级为提示块（fallback）。
 */
import {
  type ApprovalCardData,
  WORKFLOW_BLOCK_TYPES,
  type WorkflowBlock,
  type WorkflowBlockAction,
  isWorkflowBlockType
} from '../blocks/types';
import type { ActionProposal, CapabilityResult, LlmReview, ModelSuggestion } from '../capabilities/types';
import { WORKFLOW_DEFAULT_CLASSIC_ROUTE, type WorkflowObjectRef, type WorkflowObjectType } from '../semantic/objects';
import type { AgentEvent, AgentPlanStep, AgentRunMeta, AgentRunStatus, ApprovalRecord } from './types';
import type { WireApproval, WireResultPayload, WireRunView } from './runs-types';

const FRONT_OBJECT_TYPES: WorkflowObjectType[] = ['workflowTask', 'workflowInstance', 'workflowModel', 'aiOrchDraft'];

/** 后端能力返回的数据来源类 sourceRefs.type（非语义对象 ID，如 query/action/table/route/policy/rule/text）。 */
const PROVENANCE_SOURCE_TYPES: string[] = ['query', 'action', 'table', 'route', 'policy', 'rule', 'text'];

const TERMINAL_STATUSES: AgentRunStatus[] = ['completed', 'failed', 'cancelled'];
const KNOWN_STATUSES: AgentRunStatus[] = [
  'idle',
  'planning',
  'calling',
  'streaming',
  'awaiting_confirm',
  'awaiting_approval',
  'executing',
  'completed',
  'failed',
  'cancelled'
];

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function asBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

function inferRoute(kind: WorkflowObjectType, rawRoute: string): string | undefined {
  if (rawRoute.startsWith('/') && !rawRoute.startsWith('//')) return rawRoute;
  if (kind === 'workflowTask') return '/workflow/workflow/task';
  if (kind === 'workflowInstance') return '/workflow/workflow/mine';
  if (kind === 'workflowModel') return '/workflow/workflow/definition';
  return undefined;
}

const WIRE_TYPE_ALIASES: Record<string, WorkflowObjectType> = {
  task: 'workflowTask',
  workflow_task: 'workflowTask',
  instance: 'workflowInstance',
  workflow_instance: 'workflowInstance',
  model: 'workflowModel',
  workflow_model: 'workflowModel',
  ai_orch_draft: 'aiOrchDraft'
};

/** 数据来源类引用按 route 归类到前端 4 类语义对象；无法归类（无 route 或非流程路由）返回 null。 */
function kindFromRoute(route: string): WorkflowObjectType | null {
  if (!route.startsWith('/')) return null;
  if (route.includes('/task') || route.includes('/approval')) return 'workflowTask';
  if (route.includes('/definition') || route.includes('/designer')) return 'workflowModel';
  if (route.includes('/ai/workflow')) return 'aiOrchDraft';
  if (route.includes('/mine') || route.includes('/start') || route.includes('/monitor')) return 'workflowInstance';
  return null;
}

function resolveWireKind(wireType: string, route: string): WorkflowObjectType | null {
  if ((FRONT_OBJECT_TYPES as string[]).includes(wireType)) return wireType as WorkflowObjectType;
  if (wireType === 'D3WorkflowInstance') return 'workflowInstance';
  if (WIRE_TYPE_ALIASES[wireType]) return WIRE_TYPE_ALIASES[wireType];
  if (wireType === 'workflowObject') {
    if (route.includes('/task')) return 'workflowTask';
    if (route.includes('/definition')) return 'workflowModel';
    return 'workflowInstance';
  }
  if (PROVENANCE_SOURCE_TYPES.includes(wireType)) return kindFromRoute(route);
  return null;
}

/** 映射单个来源引用；不可表达的引用（如 ActionInvocation）返回 null 并由调用方过滤。 */
export function mapWireSourceRef(raw: unknown): WorkflowObjectRef | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const id = asString(record.id);
  if (!id) return null;
  const route = asString(record.route);
  const kind = resolveWireKind(asString(record.type), route);
  if (!kind) return null;
  const ref: WorkflowObjectRef = { type: kind, id };
  const title = asString(record.title) || asString(record.name) || asString(record.label);
  if (title) ref.title = title;
  const resolvedRoute = inferRoute(kind, route);
  if (resolvedRoute) ref.route = resolvedRoute;
  const metricKey = asString(record.metricKey);
  if (metricKey) ref.metricKey = metricKey;
  return ref;
}

export function mapWireSourceRefs(raw: unknown): WorkflowObjectRef[] {
  if (!Array.isArray(raw)) return [];
  const out: WorkflowObjectRef[] = [];
  for (const item of raw) {
    const ref = mapWireSourceRef(item);
    if (ref && !out.some(existing => existing.type === ref.type && existing.id === ref.id)) out.push(ref);
  }
  return out;
}

function mapWireAction(raw: unknown): WorkflowBlockAction | null {
  const record = asRecord(raw);
  if (!record) return null;
  const id = asString(record.id);
  const label = asString(record.label);
  const kind = asString(record.kind).toUpperCase();
  if (!id || !label) return null;
  if (kind === 'ROUTE') {
    const route = asString(record.route);
    if (!route.startsWith('/') || route.startsWith('//')) return null;
    return { id, label, kind: 'ROUTE', route };
  }
  if (kind === 'CAPABILITY') {
    const capabilityId = asString(record.capabilityId);
    if (!capabilityId) return null;
    return { id, label, kind: 'CAPABILITY', capabilityId };
  }
  if (kind === 'ASK') {
    const prompt = asString(record.prompt);
    if (!prompt) return null;
    return { id, label, kind: 'ASK', prompt };
  }
  if (kind === 'RETRY') return { id, label, kind: 'RETRY' };
  return null;
}

export interface BlockNormalizeResult {
  block: WorkflowBlock;
  /** true=后端原始块不合法，已按规范降级为提示块。 */
  fallback: boolean;
}

function fallbackNoticeBlock(index: number, raw: unknown, reason: string): BlockNormalizeResult {
  const record = asRecord(raw) || {};
  const rawId = asString(record.id) || `#${index + 1}`;
  const rawType = asString(record.type) || 'unknown';
  const text = `后端返回的块（id=${rawId}, type=${rawType}）不符合受控块协议，已降级提示：${reason}`;
  return {
    fallback: true,
    block: {
      id: `blk-wf-invalid-${rawId}`,
      type: 'notice',
      version: '1',
      title: '块数据不合法',
      dataReady: false,
      notice: text,
      sourceRefs: [],
      fallbackRoute: WORKFLOW_DEFAULT_CLASSIC_ROUTE,
      data: { level: 'warn', text }
    }
  };
}

/** 校验并规范化后端块：id/type 白名单/dataReady/sourceRefs/fallbackRoute/data；不合法块降级为提示块。 */
export function normalizeWireBlock(raw: unknown, index = 0): BlockNormalizeResult {
  const record = asRecord(raw);
  if (!record) return fallbackNoticeBlock(index, raw, '块不是对象');
  const id = asString(record.id);
  if (!id) return fallbackNoticeBlock(index, record, '缺少块 id');
  const type = record.type;
  if (!isWorkflowBlockType(type)) {
    const shown = asString(type) || String(type ?? '');
    const allowed = WORKFLOW_BLOCK_TYPES.join('/');
    const extra = allowed ? `（允许类型：${allowed}）` : '';
    return fallbackNoticeBlock(index, record, `未知块类型 ${shown}${extra}`);
  }
  const data = asRecord(record.data);
  if (!data) return fallbackNoticeBlock(index, record, 'data 不是对象');
  const dataReady = asBoolean(record.dataReady);
  if (dataReady === undefined) return fallbackNoticeBlock(index, record, '缺少 dataReady 布尔值');
  const notice = asString(record.notice);
  const sourceRefs = mapWireSourceRefs(record.sourceRefs);
  const fallbackRouteRaw = asString(record.fallbackRoute);
  const fallbackRoute =
    fallbackRouteRaw.startsWith('/') && !fallbackRouteRaw.startsWith('//')
      ? fallbackRouteRaw
      : WORKFLOW_DEFAULT_CLASSIC_ROUTE;
  const actions = Array.isArray(record.actions)
    ? record.actions.map(mapWireAction).filter((action): action is WorkflowBlockAction => action !== null)
    : undefined;
  const title = asString(record.title);
  const block: WorkflowBlock = {
    id,
    type,
    version: '1',
    ...(title ? { title } : {}),
    dataReady,
    ...(notice ? { notice } : {}),
    sourceRefs,
    ...(actions && actions.length ? { actions } : {}),
    fallbackRoute,
    data
  };
  if (type === 'approvalCard') {
    const normalized = normalizeApprovalCardData(data);
    if (!normalized) return fallbackNoticeBlock(index, record, 'approvalCard 缺少必填字段');
    block.data = normalized as unknown as Record<string, unknown>;
  }
  return { block, fallback: false };
}

const APPROVAL_CARD_STATES: ApprovalCardData['state'][] = [
  'pending_confirmation',
  'pending_approval',
  'confirmed',
  'approved',
  'rejected',
  'cancelled',
  'executed',
  'failed',
  'handoff'
];

function normalizeParamsPreview(raw: unknown): Record<string, string | number | boolean> {
  const previewRaw = asRecord(raw) || {};
  const paramsPreview: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(previewRaw)) {
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      paramsPreview[key] = value;
    } else if (value !== undefined && value !== null) {
      paramsPreview[key] = stringifyPreviewValue(value);
    }
  }
  return paramsPreview;
}

function stringifyPreviewValue(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function normalizeRoute(raw: unknown): string {
  const route = asString(raw);
  if (route.startsWith('/') && !route.startsWith('//')) return route;
  return WORKFLOW_DEFAULT_CLASSIC_ROUTE;
}

function pickEnum<T extends string>(raw: string, allowed: T[], fallback: T): T {
  return allowed.includes(raw as T) ? (raw as T) : fallback;
}

function assignOptionalCardField(card: ApprovalCardData, data: Record<string, unknown>, key: string): void {
  const value = asString(data[key]);
  if (value) (card as unknown as Record<string, unknown>)[key] = value;
}

function normalizeApprovalCardData(data: Record<string, unknown>): ApprovalCardData | null {
  const capabilityId = asString(data.capabilityId);
  const actionLabel = asString(data.actionLabel);
  const idempotencyKey = asString(data.idempotencyKey);
  if (!capabilityId || !actionLabel || !idempotencyKey) return null;
  const state = pickEnum(asString(data.state), APPROVAL_CARD_STATES, 'pending_confirmation');
  const riskLevel = pickEnum(asString(data.riskLevel), ['LOW', 'MID', 'HIGH', 'UNKNOWN'], 'UNKNOWN');
  const card: ApprovalCardData = {
    capabilityId,
    actionLabel,
    paramsPreview: normalizeParamsPreview(data.paramsPreview),
    riskLevel,
    approvalRoute: normalizeRoute(data.approvalRoute),
    idempotencyKey,
    state
  };
  assignOptionalCardField(card, data, 'riskLevelLabel');
  assignOptionalCardField(card, data, 'reason');
  assignOptionalCardField(card, data, 'confirmCode');
  assignOptionalCardField(card, data, 'expireTime');
  assignOptionalCardField(card, data, 'handoffReason');
  const hitlId = data.hitlId ?? data.approvalId;
  if (typeof hitlId === 'string' || typeof hitlId === 'number') card.hitlId = hitlId;
  if (data.dualReviewRequired === true) card.dualReviewRequired = true;
  if (data.handoff === true) card.handoff = true;
  return card;
}

export function mapWirePlan(raw: unknown): AgentPlanStep[] {
  if (!Array.isArray(raw)) return [];
  const steps: AgentPlanStep[] = [];
  raw.forEach((item, index) => {
    const record = asRecord(item);
    if (!record) return;
    const capabilityId = asString(record.capabilityId);
    const stepId = asString(record.stepId) || `s${index + 1}`;
    if (!capabilityId) return;
    const args = asRecord(record.args) || {};
    const step: AgentPlanStep = {
      stepId,
      capabilityId,
      args,
      reason: asString(record.reason)
    };
    if (Array.isArray(record.dependsOn)) {
      const dependsOn = record.dependsOn.map(asString).filter(Boolean);
      if (dependsOn.length) step.dependsOn = dependsOn;
    }
    steps.push(step);
  });
  return steps;
}

const RISK_LEVELS: ActionProposal['riskLevel'][] = ['LOW', 'MID', 'HIGH'];

export function mapWireProposal(raw: unknown): ActionProposal | null {
  const record = asRecord(raw);
  if (!record) return null;
  const capabilityId = asString(record.capabilityId);
  if (!capabilityId) return null;
  const rawId = asString(record.id);
  const rawStepId = asString(record.stepId);
  const stepId = rawStepId || (rawId.startsWith('prop-') ? rawId.slice(5) : '');
  const id = rawId || (stepId ? `prop-${stepId}` : `prop-${capabilityId}`);
  const approvalId = readProposalApprovalId(record);
  const proposal: ActionProposal = {
    id,
    capabilityId,
    actionLabel: asString(record.actionLabel) || capabilityId,
    params: asRecord(record.params) || {},
    paramsPreview: normalizeParamsPreview(record.paramsPreview),
    riskLevel: pickEnum(asString(record.riskLevel), RISK_LEVELS, 'MID'),
    approvalRoute: normalizeRoute(record.approvalRoute),
    idempotencyKey: asString(record.idempotencyKey),
    state: asString(record.state) === 'pending_approval' ? 'pending_approval' : 'pending_confirmation',
    sourceRefs: mapWireSourceRefs(record.sourceRefs)
  };
  if (stepId) proposal.stepId = stepId;
  const reason = asString(record.reason);
  if (reason) proposal.reason = reason;
  if (approvalId !== undefined) {
    proposal.approvalId = approvalId;
    proposal.hitlId = approvalId;
  }
  return proposal;
}

function readProposalApprovalId(record: Record<string, unknown>): string | undefined {
  const raw = record.approvalId ?? record.hitlId;
  if (typeof raw === 'string' || typeof raw === 'number') return String(raw);
  return undefined;
}

function mapWireLlmReview(raw: unknown): LlmReview | undefined {
  const record = asRecord(raw);
  if (!record) return undefined;
  return record as LlmReview;
}

function mapWireModelSuggestions(raw: unknown): ModelSuggestion[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const items = raw.filter((item): item is ModelSuggestion => asRecord(item) !== null);
  return items.length ? items : undefined;
}

export interface MappedResult extends CapabilityResult {
  /** 块校验降级产生的提示块（与正常块同序排列）。 */
  fallbackCount: number;
}

export function mapWireResult(raw: unknown): MappedResult {
  const record = (asRecord(raw) || {}) as WireResultPayload;
  const rawBlocks = Array.isArray(record.blocks) ? record.blocks : [];
  const blocks: WorkflowBlock[] = [];
  let fallbackCount = 0;
  rawBlocks.forEach((item, index) => {
    const normalized = normalizeWireBlock(item, index);
    if (normalized.fallback) fallbackCount += 1;
    blocks.push(normalized.block);
  });
  const data = asRecord(record.data);
  const result: MappedResult = {
    blocks,
    sourceRefs: mapWireSourceRefs(record.sourceRefs),
    dataReady: record.dataReady !== false,
    actionProposal: record.actionProposal ? mapWireProposal(record.actionProposal) : null,
    demo: record.demo === true,
    fallbackCount
  };
  const notice = asString(record.notice);
  if (notice) result.notice = notice;
  const traceId = asString(record.traceId);
  if (traceId) result.traceId = traceId;
  if (data) result.rawResult = data;
  const llm = asRecord(record.llm);
  if (llm && asString(llm.status)) {
    result.llm = {
      status: asString(llm.status),
      code: asString(llm.code) || null,
      notice: asString(llm.notice) || undefined
    };
  }
  const review = mapWireLlmReview(record.llmReview);
  if (review) result.llmReview = review;
  const suggestions = mapWireModelSuggestions(record.modelSuggestions);
  if (suggestions) result.modelSuggestions = suggestions;
  return result;
}

const APPROVAL_STATE_MAP: Record<string, ApprovalRecord['state']> = {
  PENDING: 'awaiting_approval',
  CONFIRMED: 'confirmed',
  APPROVED: 'approved',
  EXECUTED: 'executed',
  EXECUTION_FAILED: 'failed',
  FAILED: 'failed',
  EXPIRED: 'failed',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
  CANCELED: 'cancelled'
};

export function mapWireApproval(raw: unknown): ApprovalRecord | null {
  const record = asRecord(raw) as WireApproval | null;
  if (!record) return null;
  const proposalId = asString(record.proposalId) || asString(record.stepId);
  const capabilityId = asString(record.toolCode);
  if (!proposalId || !capabilityId) return null;
  const statusKey = asString(record.status).toUpperCase();
  const state = APPROVAL_STATE_MAP[statusKey] || 'pending';
  const approvalId = asString(record.approvalId) || asString(record.id);
  const rejectedAtRaw = record.status && String(record.status).toUpperCase() === 'REJECTED';
  const recordOut: ApprovalRecord = {
    proposalId,
    capabilityId,
    state
  };
  if (approvalId) recordOut.hitlId = approvalId;
  const approver = asString(record.approverId);
  if (approver) recordOut.approver = approver;
  const errorMessage = asString(record.errorMessage) || asString(record.rejectReason);
  if (errorMessage) recordOut.error = errorMessage;
  const approveTime = asString(record.approveTime);
  if (approveTime) {
    if (rejectedAtRaw || state === 'rejected') recordOut.rejectedAt = approveTime;
    else if (state === 'executed' || state === 'approved') recordOut.approvedAt = approveTime;
  }
  return recordOut;
}

export function mapWireApprovals(raw: unknown): ApprovalRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: ApprovalRecord[] = [];
  for (const item of raw) {
    const mapped = mapWireApproval(item);
    if (mapped) out.push(mapped);
  }
  return out;
}

export function mapWireStatus(raw: unknown): AgentRunStatus | null {
  const value = asString(raw).toLowerCase();
  if (!value) return null;
  if ((KNOWN_STATUSES as string[]).includes(value)) return value as AgentRunStatus;
  const legacy: Record<string, AgentRunStatus> = {
    running: 'executing',
    queued: 'planning',
    pending: 'planning',
    success: 'completed',
    succeeded: 'completed',
    error: 'failed',
    canceled: 'cancelled'
  };
  return legacy[value] || null;
}

export function isTerminalStatus(status: AgentRunStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

const META_STRING_FIELDS = [
  'planner',
  'provider',
  'model',
  'promptVersion',
  'startedAt',
  'completedAt',
  'requestedMode',
  'llmSkipped',
  'retryOf'
] as const;

const META_NUMBER_FIELDS = ['elapsedMs', 'stepCount', 'startIndex'] as const;

const META_BOOLEAN_FIELDS = ['repairedPlan', 'llmDegraded'] as const;

function assignIfPresent(next: AgentRunMeta, key: string, value: unknown): void {
  if (value !== undefined) (next as unknown as Record<string, unknown>)[key] = value;
}

/** 合并后端 meta 到前端 AgentRunMeta（只覆盖后端明确给出的字段）。 */
export function mergeWireMeta(base: AgentRunMeta, raw: unknown): AgentRunMeta {
  const record = asRecord(raw);
  if (!record) return base;
  const next: AgentRunMeta = { ...base };
  const mode = asString(record.mode);
  if (mode === 'demo') next.mode = 'deterministic';
  else if (mode) next.mode = pickEnum(mode, ['auto', 'model', 'hybrid', 'deterministic'], next.mode);
  for (const field of META_STRING_FIELDS) {
    const value = asString(record[field]);
    if (value) assignIfPresent(next, field, value);
  }
  for (const field of META_NUMBER_FIELDS) assignIfPresent(next, field, asNumber(record[field]));
  for (const field of META_BOOLEAN_FIELDS) assignIfPresent(next, field, asBoolean(record[field]));
  const llmError = asRecord(record.llmError);
  if (llmError) {
    next.llmError = { code: asString(llmError.code) || undefined, message: asString(llmError.message) || undefined };
  }
  return next;
}

/** 后端视图错误字段映射。 */
export function mapWireError(raw: unknown): { code: string; message: string; retryable: boolean } | null {
  const record = asRecord(raw);
  if (!record) return null;
  const code = asString(record.code) || 'AI_RUN_FAILED';
  const message = asString(record.message) || '运行失败';
  return { code, message, retryable: record.retryable === true };
}

function mapToolCompletedEvent(record: Record<string, unknown>, runId: string, at: string): AgentEvent {
  const result = mapWireResult(record.result);
  const fallbackCount = result.fallbackCount;
  const capResult: CapabilityResult = { ...result };
  delete (capResult as Partial<MappedResult>).fallbackCount;
  if (fallbackCount > 0) {
    // 保留降级计数供运行时观测（不进入块协议）
    (capResult as CapabilityResult & { fallbackBlockCount?: number }).fallbackBlockCount = fallbackCount;
  }
  return {
    type: 'tool.completed',
    runId,
    stepId: asString(record.stepId) || 's1',
    capabilityId: asString(record.capabilityId),
    result: capResult,
    at
  };
}

interface EventMapContext {
  type: string;
  runId: string;
  at: string;
}

function mapPlanToolEvent(record: Record<string, unknown>, ctx: EventMapContext): AgentEvent | null {
  const { type, runId, at } = ctx;
  switch (type) {
    case 'run.started':
      return { type: 'run.started', runId, prompt: asString(record.prompt), at };
    case 'plan.created':
      return { type: 'plan.created', runId, plan: mapWirePlan(record.plan), at };
    case 'tool.started':
      return {
        type: 'tool.started',
        runId,
        stepId: asString(record.stepId) || 's1',
        capabilityId: asString(record.capabilityId),
        at
      };
    case 'tool.completed':
      return mapToolCompletedEvent(record, runId, at);
    case 'block.upsert':
      return { type: 'block.upsert', runId, block: normalizeWireBlock(record.block, 0).block, at };
    case 'approval.required': {
      const proposal = mapWireProposal(record.proposal);
      return proposal ? { type: 'approval.required', runId, proposal, at } : null;
    }
    default:
      return null;
  }
}

function mapChainResolvedEvent(record: Record<string, unknown>, runId: string, at: string): AgentEvent {
  const refsRaw = Array.isArray(record.resolved) ? record.resolved : record.refs;
  const refs: Array<{ stepId: string; path: string }> = [];
  if (Array.isArray(refsRaw)) {
    refsRaw.forEach(item => {
      const ref = asRecord(item);
      if (ref) refs.push({ stepId: asString(ref.stepId), path: asString(ref.path) });
    });
  }
  return { type: 'chain.resolved', runId, stepId: asString(record.stepId), refs, at };
}

function mapControlEvent(record: Record<string, unknown>, ctx: EventMapContext): AgentEvent | null {
  const { type, runId, at } = ctx;
  switch (type) {
    case 'chain.resolved':
      return mapChainResolvedEvent(record, runId, at);
    case 'plan.degraded':
      return {
        type: 'plan.degraded',
        runId,
        code: asString(record.code) || 'AI_MODEL_DEGRADED',
        message: asString(record.message) || '模型规划不可用，已降级为确定性规划',
        at
      };
    case 'run.retry':
      return {
        type: 'run.retry.requested',
        runId,
        runCode: asString(record.retryOf) || asString(record.runId) || runId,
        at
      };
    default:
      return null;
  }
}

function mapTerminalEvent(record: Record<string, unknown>, ctx: EventMapContext): AgentEvent | null {
  const { type, runId, at } = ctx;
  if (type === 'run.completed') {
    const outcome = asString(record.outcome);
    return { type: 'run.completed', runId, summary: asString(record.summary), ...(outcome ? { outcome } : {}), at };
  }
  if (type === 'run.failed') {
    return {
      type: 'run.failed',
      runId,
      code: asString(record.code) || 'AI_RUN_FAILED',
      message: asString(record.message) || '运行失败',
      retryable: record.retryable === true,
      at
    };
  }
  if (type === 'run.cancelled') {
    const reason = asString(record.reason);
    return { type: 'run.cancelled', runId, ...(reason ? { reason } : {}), at };
  }
  return null;
}

/** SSE 事件 JSON → 前端 AgentEvent（纯字段映射；运行态副作用由 WorkflowModelRuntime 处理）。 */
export function mapWireEvent(raw: unknown, runId: string, fallbackAt: string): AgentEvent | null {
  const record = asRecord(raw);
  if (!record) return null;
  const type = asString(record.type);
  const at = asString(record.at) || fallbackAt;
  const ctx: EventMapContext = { type, runId, at };
  return mapPlanToolEvent(record, ctx) ?? mapControlEvent(record, ctx) ?? mapTerminalEvent(record, ctx);
}

/** 从视图映射待确认提案（写入 run.pendingProposal）。 */
export function mapViewPendingProposal(view: WireRunView | null | undefined): ActionProposal | null {
  if (!view) return null;
  return mapWireProposal(view.pendingProposal);
}
