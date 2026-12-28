/**
 * Studio AI 生成协议 SSE v2 客户端（STUDIO-FE-04）。
 * 职责：12 类事件解析/容错、abort、401 刷新重试（HTTP 层）、MODEL_TRUNCATED 输出预算自动升档一次、
 * 错误映射与历史查询封装。不打印/不存储 token 与密钥；非法 JSON 与未知事件只记录诊断，不抛错。
 * 契约：ddsoft-oa-service/spec/studio/generation-protocol/v2.json
 * 20261228-chenweihua STUDIO-FE-04
 */

import {
  cancelStudioAiGenerationRun,
  fetchStudioAiGenerationRun,
  fetchStudioAiGenerationRuns,
  postStudioAiGenerationStream
} from '../../repository/remote/studioAiHttp';
import {
  GENERATION_EVENT_NAMES,
  GENERATION_INTENTS,
  GENERATION_STATUSES,
  GENERATION_TARGET_TYPES,
  type GenerationCancelResult,
  type GenerationDiagnostic,
  type GenerationDiffPayload,
  type GenerationDonePayload,
  type GenerationDraftPayload,
  type GenerationError,
  type GenerationErrorCategory,
  type GenerationErrorPayload,
  type GenerationEventName,
  type GenerationIntent,
  type GenerationOutcome,
  type GenerationPlanPayload,
  type GenerationRepairPayload,
  type GenerationRequest,
  type GenerationRunQuery,
  type GenerationRunStartedPayload,
  type GenerationRunView,
  type GenerationSectionPayload,
  type GenerationSirPayload,
  type GenerationTargetType,
  type GenerationUsage,
  type GenerationV2Event,
  type GenerationValidationIssue,
  type GenerationValidationPayload,
  type GenerationVisualDiffPayload,
  MAX_OUTPUT_TOKENS,
  normalizeMaxOutputTokens
} from './generationTypes';

export interface GenerationSseBlock {
  eventName: string;
  data: string;
}

export interface GenerationDecodeResult {
  event?: GenerationV2Event;
  diagnostic?: GenerationDiagnostic;
}

export interface GenerationStreamHandlers {
  onEvent?: (event: GenerationV2Event) => void;
  onDiagnostic?: (diagnostic: GenerationDiagnostic) => void;
  onAttemptStart?: (attempt: number, request: GenerationRequest) => void;
  onBudgetUpgrade?: (from: number, to: number) => void;
  /** 测试或调用方可关闭自动升档（默认开启） */
  allowBudgetUpgrade?: boolean;
}

export interface GenerationStreamHandle {
  abort: () => void;
  done: Promise<GenerationOutcome>;
}

const EVENT_NAME_SET = new Set<string>(GENERATION_EVENT_NAMES);
const INTENT_SET = new Set<string>(GENERATION_INTENTS);
const TARGET_SET = new Set<string>(GENERATION_TARGET_TYPES);
const STATUS_SET = new Set<string>(GENERATION_STATUSES);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isObjectArray(value: unknown): value is Record<string, unknown>[] {
  return Array.isArray(value) && value.every(item => isPlainObject(item));
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === 'string');
}

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function readIssueList(value: unknown): GenerationValidationIssue[] | null {
  if (!Array.isArray(value)) return null;
  const issues: GenerationValidationIssue[] = [];
  for (const raw of value) {
    if (!isPlainObject(raw)) return null;
    if (typeof raw.path !== 'string' || typeof raw.code !== 'string' || typeof raw.message !== 'string') return null;
    if (raw.hint !== undefined && raw.hint !== null && typeof raw.hint !== 'string') return null;
    issues.push({
      path: raw.path,
      code: raw.code,
      message: raw.message,
      hint: typeof raw.hint === 'string' ? raw.hint : null
    });
  }
  return issues;
}

/** 解析单个 SSE 块（event: / data: 行；忽略注释与空行） */
export function parseGenerationSseBlock(block: string): GenerationSseBlock | null {
  let eventName = '';
  const dataLines: string[] = [];
  for (const line of block.split(/\r?\n/)) {
    if (!line || line.startsWith(':')) continue;
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      const raw = line.slice(5);
      dataLines.push(raw.startsWith(' ') ? raw.slice(1) : raw);
    }
  }
  if (dataLines.length === 0) return null;
  return { eventName, data: dataLines.join('\n') };
}

function invalidPayload(name: string, message: string): GenerationDecodeResult {
  return {
    diagnostic: { kind: 'invalid_payload', event: name, message: `事件 ${name} 载荷不符合协议：${message}，已忽略` }
  };
}

/**
 * 按 v2.json 校验并解码事件。非法 JSON / 未知事件 / 缺字段 / 类型不符均返回诊断且不抛错。
 */
export function decodeGenerationEvent(eventName: string, rawData: string): GenerationDecodeResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawData);
  } catch {
    return {
      diagnostic: {
        kind: 'invalid_json',
        event: eventName || '(none)',
        message: 'SSE data 不是合法 JSON，已忽略该事件'
      }
    };
  }
  if (!isPlainObject(parsed)) {
    return invalidPayload(eventName || '(none)', 'data 必须是 JSON 对象');
  }
  const headerName = eventName && eventName !== 'message' ? eventName : '';
  const payloadType = typeof parsed.type === 'string' ? parsed.type : '';
  const name = headerName || payloadType;
  if (!name) {
    return { diagnostic: { kind: 'missing_event', message: 'SSE 帧缺少 event 名称，已忽略' } };
  }
  if (!EVENT_NAME_SET.has(name)) {
    return { diagnostic: { kind: 'unknown_event', event: name, message: `未知事件 ${name}，已忽略` } };
  }
  const p = parsed;
  switch (name as GenerationEventName) {
    case 'run_started': {
      if (typeof p.runId !== 'string' || !p.runId.trim()) return invalidPayload(name, 'runId 必须是非空字符串');
      if (p.sessionId !== null && typeof p.sessionId !== 'string')
        return invalidPayload(name, 'sessionId 必须是字符串或 null');
      if (typeof p.intent !== 'string' || !INTENT_SET.has(p.intent)) return invalidPayload(name, 'intent 不在枚举内');
      const payload: GenerationRunStartedPayload = {
        runId: p.runId,
        sessionId: p.sessionId as string | null,
        intent: p.intent as GenerationIntent
      };
      return { event: { type: 'run_started', payload, raw: p } };
    }
    case 'plan': {
      if (typeof p.archetype !== 'string') return invalidPayload(name, 'archetype 必须是字符串');
      if (
        !isStringArray(p.sections) ||
        !isStringArray(p.components) ||
        !isStringArray(p.dataNeeds) ||
        !isStringArray(p.assumptions) ||
        !isStringArray(p.questions)
      ) {
        return invalidPayload(name, 'sections/components/dataNeeds/assumptions/questions 必须是字符串数组');
      }
      const payload: GenerationPlanPayload = {
        archetype: p.archetype,
        sections: p.sections,
        components: p.components,
        dataNeeds: p.dataNeeds,
        assumptions: p.assumptions,
        questions: p.questions
      };
      return { event: { type: 'plan', payload, raw: p } };
    }
    case 'delta': {
      if (!isInteger(p.sectionIndex) || typeof p.text !== 'string')
        return invalidPayload(name, 'sectionIndex 需为整数且 text 为字符串');
      return { event: { type: 'delta', payload: { sectionIndex: p.sectionIndex, text: p.text }, raw: p } };
    }
    case 'sir': {
      if (p.source !== 'IMAGE' && p.source !== 'URL') return invalidPayload(name, 'source 必须是 IMAGE/URL');
      if (typeof p.viewport !== 'string' || !isObjectArray(p.sections) || !isObjectArray(p.charts)) {
        return invalidPayload(name, 'viewport/sections/charts 类型不符');
      }
      if (!isPlainObject(p.tokens) || !isFiniteNumber(p.confidence))
        return invalidPayload(name, 'tokens 需为对象且 confidence 为数值');
      const payload: GenerationSirPayload = {
        source: p.source,
        viewport: p.viewport,
        sections: p.sections,
        charts: p.charts,
        tokens: p.tokens,
        confidence: p.confidence
      };
      return { event: { type: 'sir', payload, raw: p } };
    }
    case 'section': {
      if (!isInteger(p.sectionIndex) || !isObjectArray(p.nodes))
        return invalidPayload(name, 'sectionIndex 需为整数且 nodes 为对象数组');
      const payload: GenerationSectionPayload = { sectionIndex: p.sectionIndex, nodes: p.nodes };
      return { event: { type: 'section', payload, raw: p } };
    }
    case 'visual_diff': {
      if (
        !isInteger(p.round) ||
        !isFiniteNumber(p.ssim) ||
        !isFiniteNumber(p.blockConsistency) ||
        !isFiniteNumber(p.textAccuracy) ||
        !isObjectArray(p.diffs)
      ) {
        return invalidPayload(name, 'round/ssim/blockConsistency/textAccuracy/diffs 类型不符');
      }
      const payload: GenerationVisualDiffPayload = {
        round: p.round,
        ssim: p.ssim,
        blockConsistency: p.blockConsistency,
        textAccuracy: p.textAccuracy,
        diffs: p.diffs
      };
      return { event: { type: 'visual_diff', payload, raw: p } };
    }
    case 'validation': {
      const errors = readIssueList(p.errors);
      if (typeof p.ok !== 'boolean' || !errors) return invalidPayload(name, 'ok 需为布尔且 errors 需为问题列表');
      const payload: GenerationValidationPayload = { ok: p.ok, errors };
      return { event: { type: 'validation', payload, raw: p } };
    }
    case 'repair': {
      const errors = readIssueList(p.errors);
      if (!isInteger(p.round) || p.round < 1 || p.round > 2 || !errors) {
        return invalidPayload(name, 'round 需为 1..2 整数且 errors 需为问题列表');
      }
      const payload: GenerationRepairPayload = { round: p.round, errors };
      return { event: { type: 'repair', payload, raw: p } };
    }
    case 'diff': {
      if (!isStringArray(p.added) || !isStringArray(p.updated) || !isStringArray(p.removed)) {
        return invalidPayload(name, 'added/updated/removed 必须是字符串数组');
      }
      if (!isPlainObject(p.summary)) return invalidPayload(name, 'summary 必须为对象');
      const s = p.summary;
      if (
        !isInteger(s.added) ||
        !isInteger(s.updated) ||
        !isInteger(s.removed) ||
        !isInteger(s.nodeCount) ||
        !isInteger(s.existingNodeCount) ||
        (s.mode !== 'replace' && s.mode !== 'patch')
      ) {
        return invalidPayload(name, 'summary 字段类型或 mode 不符合契约');
      }
      const payload: GenerationDiffPayload = {
        added: p.added,
        updated: p.updated,
        removed: p.removed,
        summary: {
          added: s.added,
          updated: s.updated,
          removed: s.removed,
          nodeCount: s.nodeCount,
          existingNodeCount: s.existingNodeCount,
          mode: s.mode
        }
      };
      return { event: { type: 'diff', payload, raw: p } };
    }
    case 'draft': {
      if (!isInteger(p.draftId)) return invalidPayload(name, 'draftId 需为整数');
      if (typeof p.targetType !== 'string' || !TARGET_SET.has(p.targetType))
        return invalidPayload(name, 'targetType 不在枚举内');
      if (p.baseRevision !== null && !isInteger(p.baseRevision))
        return invalidPayload(name, 'baseRevision 需为整数或 null');
      if (!isPlainObject(p.preview)) return invalidPayload(name, 'preview 需为对象');
      const payload: GenerationDraftPayload = {
        draftId: p.draftId,
        targetType: p.targetType as GenerationTargetType,
        baseRevision: p.baseRevision as number | null,
        preview: p.preview
      };
      return { event: { type: 'draft', payload, raw: p } };
    }
    case 'error': {
      if (typeof p.code !== 'string' || typeof p.message !== 'string' || typeof p.retryable !== 'boolean') {
        return invalidPayload(name, 'code/message 需为字符串且 retryable 为布尔');
      }
      const payload: GenerationErrorPayload = { code: p.code, message: p.message, retryable: p.retryable };
      return { event: { type: 'error', payload, raw: p } };
    }
    case 'done': {
      if (typeof p.runId !== 'string' || typeof p.status !== 'string' || !STATUS_SET.has(p.status)) {
        return invalidPayload(name, 'runId/status 不符合契约');
      }
      if (!isPlainObject(p.usage)) return invalidPayload(name, 'usage 需为对象');
      const u = p.usage;
      if (!isInteger(u.promptTokens) || !isInteger(u.completionTokens) || !isInteger(u.latencyMs)) {
        return invalidPayload(name, 'usage 计数字段需为整数');
      }
      const payload: GenerationDonePayload = {
        runId: p.runId,
        status: p.status as 'SUCCEEDED' | 'FAILED' | 'CANCELLED',
        usage: { promptTokens: u.promptTokens, completionTokens: u.completionTokens, latencyMs: u.latencyMs }
      };
      return { event: { type: 'done', payload, raw: p } };
    }
    default:
      return { diagnostic: { kind: 'unknown_event', event: name, message: `未知事件 ${name}，已忽略` } };
  }
}

interface ErrorMeta {
  hint: string;
  category: GenerationErrorCategory;
  retryable: boolean;
}

const ERROR_META: Record<string, ErrorMeta> = {
  CANCELLED: { hint: '生成已取消', category: 'cancelled', retryable: true },
  MODEL_TIMEOUT: { hint: '模型调用超时', category: 'model', retryable: true },
  MODEL_TRUNCATED: { hint: '模型输出被截断（输出预算不足）', category: 'model', retryable: true },
  MODEL_EMPTY_OUTPUT: { hint: '模型返回空输出', category: 'model', retryable: true },
  MODEL_RATE_LIMITED: { hint: '模型调用被限流，请稍后重试', category: 'model', retryable: true },
  MODEL_UPSTREAM_ERROR: { hint: '模型上游服务异常', category: 'model', retryable: true },
  MODEL_GATEWAY_UNAVAILABLE: { hint: '模型网关不可用', category: 'model', retryable: true },
  MODEL_SECRET_RESOLVE_FAILED: {
    hint: '模型密钥解析失败，请联系管理员检查模型配置',
    category: 'model',
    retryable: false
  },
  MODEL_BASE_URL_MISSING: { hint: '模型网关地址未配置', category: 'model', retryable: false },
  MODEL_CONFIG_ERROR: { hint: '模型配置错误，请联系管理员检查模型配置', category: 'model', retryable: false },
  MODEL_REQUEST_INVALID: { hint: '模型请求参数不合法', category: 'model', retryable: false },
  VALIDATION_FAILED: { hint: '生成结果未通过严格校验（自动修复轮已耗尽）', category: 'validation', retryable: true },
  UNSAFE_OUTPUT: { hint: '生成内容未通过安全校验', category: 'validation', retryable: false },
  DRAFT_CREATE_FAILED: { hint: '草稿创建失败', category: 'other', retryable: true },
  PAGE_UNAVAILABLE: { hint: '目标页面不可用，请刷新后重试', category: 'conflict', retryable: true },
  GENERATION_FAILED: { hint: '生成失败', category: 'other', retryable: true },
  AI_BUSY: { hint: 'AI 服务繁忙，请稍后重试', category: 'busy', retryable: true },
  REVISION_CONFLICT: {
    hint: '页面已被其他会话修改，请刷新页面获取最新 revision 后重试',
    category: 'conflict',
    retryable: true
  },
  PATCH_REWRITE_REJECTED: {
    hint: '多轮编辑只允许输出元素级补丁，禁止整页重写',
    category: 'validation',
    retryable: false
  },
  PATCH_OUT_OF_SELECTION: { hint: '补丁超出选区作用域', category: 'validation', retryable: false },
  PATCH_TARGET_NOT_FOUND: { hint: '补丁目标节点不存在', category: 'validation', retryable: false },
  PATCH_OP_UNSUPPORTED: { hint: '补丁包含不支持的操作', category: 'validation', retryable: false },
  PATCH_ID_CONFLICT: { hint: '补丁节点 id 冲突', category: 'validation', retryable: false },
  PATCH_INVALID: { hint: '补丁格式不合法', category: 'validation', retryable: false },
  SESSION_INVALID: { hint: '会话无效或已过期，请新建会话后重试', category: 'other', retryable: true },
  COST_BUDGET_EXCEEDED: { hint: '已超过今日 AI 成本预算，本次生成已被降级拒绝', category: 'budget', retryable: false },
  NETWORK_ERROR: { hint: '网络或服务异常，请检查网络后重试', category: 'transport', retryable: true }
};

/** 错误映射：保留后端原始 code/message/retryable，并补充面向用户的说明与分类 */
export function mapGenerationError(code: string, message?: string | null, retryable?: boolean): GenerationError {
  const normalizedCode = String(code || 'GENERATION_FAILED').trim() || 'GENERATION_FAILED';
  const meta: ErrorMeta = ERROR_META[normalizedCode] ?? { hint: 'AI 生成失败', category: 'other', retryable: true };
  const rawMessage = String(message ?? '').trim();
  const computedRetryable = typeof retryable === 'boolean' ? retryable : meta.retryable;
  const userMessage = rawMessage && rawMessage !== meta.hint ? `${meta.hint}：${rawMessage}` : meta.hint;
  return {
    code: normalizedCode,
    message: rawMessage,
    retryable: computedRetryable,
    userMessage,
    category: meta.category
  };
}

function buildOutcome(params: {
  status: GenerationOutcome['status'];
  runId?: string;
  sessionId?: string | null;
  events?: GenerationEventName[];
  draft?: GenerationDraftPayload | null;
  error?: GenerationError | null;
  usage?: GenerationUsage | null;
  diagnostics?: GenerationDiagnostic[];
  maxOutputTokens?: number;
  attempts?: number;
  budgetUpgraded?: boolean;
}): GenerationOutcome {
  return {
    status: params.status,
    runId: params.runId ?? '',
    sessionId: params.sessionId ?? null,
    events: params.events ?? [],
    draft: params.draft ?? null,
    error: params.error ?? null,
    usage: params.usage ?? null,
    diagnostics: params.diagnostics ?? [],
    attempts: params.attempts ?? 1,
    budgetUpgraded: params.budgetUpgraded ?? false,
    maxOutputTokens: params.maxOutputTokens ?? normalizeMaxOutputTokens(undefined)
  };
}

/**
 * 发起一次 SSE v2 生成流（不做自动升档；401 刷新重试在 HTTP 层完成）。
 * 调用方负责在组件卸载时 abort；token 不落日志、不出现在事件与错误里。
 */
export function createGenerationStream(
  request: GenerationRequest,
  handlers: GenerationStreamHandlers = {}
): GenerationStreamHandle {
  const controller = new AbortController();
  const diagnostics: GenerationDiagnostic[] = [];
  const events: GenerationEventName[] = [];
  let abortedByUser = false;
  let runId = '';
  let sessionId: string | null = null;
  let draft: GenerationDraftPayload | null = null;
  let errorPayload: GenerationErrorPayload | null = null;
  let donePayload: GenerationDonePayload | null = null;

  const pushDiagnostic = (diagnostic: GenerationDiagnostic) => {
    diagnostics.push(diagnostic);
    handlers.onDiagnostic?.(diagnostic);
  };

  const dispatch = (event: GenerationV2Event) => {
    events.push(event.type);
    if (event.type === 'run_started') {
      runId = event.payload.runId;
      sessionId = event.payload.sessionId;
    } else if (event.type === 'draft') {
      draft = event.payload;
    } else if (event.type === 'error') {
      errorPayload = event.payload;
    } else if (event.type === 'done') {
      donePayload = event.payload;
      if (!runId) runId = event.payload.runId;
    }
    handlers.onEvent?.(event);
  };

  // 20261228-chenweihua：事件载荷在 dispatch 闭包内赋值，TypeScript 控制流收窄会误判为 null；
  // 通过读取函数拿到声明的联合类型，避免收尾分支出现 never 访问。
  const readErrorPayload = (): GenerationErrorPayload | null => errorPayload;
  const readDonePayload = (): GenerationDonePayload | null => donePayload;

  const body: GenerationRequest = {
    ...request,
    maxOutputTokens: normalizeMaxOutputTokens(request.maxOutputTokens),
    protocol: request.protocol ?? 'v2'
  };

  const abort = () => {
    if (abortedByUser) return;
    abortedByUser = true;
    controller.abort();
  };

  const done = (async (): Promise<GenerationOutcome> => {
    let transportError: GenerationError | null = null;
    try {
      const response = await postStudioAiGenerationStream(body, controller.signal);
      const reader = response.body!.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      const flushBlock = (block: string) => {
        const parsedBlock = parseGenerationSseBlock(block);
        if (!parsedBlock) return;
        const decoded = decodeGenerationEvent(parsedBlock.eventName, parsedBlock.data);
        if (decoded.diagnostic) {
          pushDiagnostic(decoded.diagnostic);
          return;
        }
        if (decoded.event) dispatch(decoded.event);
      };
      // SSE 流必须逐块读取，无法在循环外批量 await
      while (true) {
        // eslint-disable-next-line no-await-in-loop
        const { done: eof, value } = await reader.read();
        if (abortedByUser) break;
        buffer += decoder.decode(value || new Uint8Array(), { stream: !eof });
        let sep: number;
        while ((sep = buffer.search(/\r?\n\r?\n/)) >= 0) {
          const block = buffer.slice(0, sep);
          buffer = buffer.slice(sep).replace(/^\r?\n\r?\n/, '');
          if (block.trim()) flushBlock(block);
        }
        if (eof) break;
      }
      if (!abortedByUser && buffer.trim()) flushBlock(buffer);
    } catch (error) {
      const err = error as { name?: string; message?: string } | null;
      if (abortedByUser || err?.name === 'AbortError') {
        abortedByUser = true;
        pushDiagnostic({ kind: 'aborted', message: '用户已停止生成' });
      } else {
        const message = error instanceof Error ? error.message : '生成请求失败';
        transportError = mapGenerationError('NETWORK_ERROR', message, true);
        pushDiagnostic({ kind: 'stream_error', message });
      }
    }

    let status: GenerationOutcome['status'];
    let mappedError: GenerationError | null = null;
    const finalDone = readDonePayload();
    const finalError = readErrorPayload();
    if (transportError) {
      status = 'FAILED';
      mappedError = transportError;
    } else if (finalDone) {
      status = finalDone.status;
      if (status === 'FAILED') {
        mappedError = finalError
          ? mapGenerationError(finalError.code, finalError.message, finalError.retryable)
          : mapGenerationError('GENERATION_FAILED', '生成失败（未返回错误详情）', true);
      } else if (status === 'CANCELLED') {
        mappedError = finalError
          ? mapGenerationError(finalError.code, finalError.message, finalError.retryable)
          : mapGenerationError('CANCELLED', '', true);
      } else if (finalError) {
        mappedError = mapGenerationError(finalError.code, finalError.message, finalError.retryable);
      }
    } else if (abortedByUser) {
      status = 'ABORTED';
      mappedError = mapGenerationError('CANCELLED', '已停止生成', true);
    } else if (finalError) {
      status = finalError.code === 'CANCELLED' ? 'CANCELLED' : 'FAILED';
      mappedError = mapGenerationError(finalError.code, finalError.message, finalError.retryable);
    } else {
      status = 'FAILED';
      pushDiagnostic({ kind: 'missing_done', message: '生成流结束时未收到 done 事件' });
      mappedError = mapGenerationError('GENERATION_FAILED', '生成流意外结束（未收到终止事件）', true);
    }

    return buildOutcome({
      status,
      runId: finalDone?.runId || runId,
      sessionId,
      events,
      draft,
      error: mappedError,
      usage: finalDone?.usage ?? null,
      diagnostics,
      maxOutputTokens: body.maxOutputTokens,
      attempts: 1,
      budgetUpgraded: false
    });
  })();

  return { abort, done };
}

/**
 * 工作台使用的生成入口：默认 maxOutputTokens=32768；若首次失败且 error.code=MODEL_TRUNCATED 且当前预算 <32768，
 * 自动升档到 32768 并重试 1 次（同一 prompt，全新请求体）。仅重试一次。
 */
export function runGenerationWithBudgetUpgrade(
  request: GenerationRequest,
  handlers: GenerationStreamHandlers = {}
): GenerationStreamHandle {
  const controller = new AbortController();
  let active: GenerationStreamHandle | null = null;
  const abort = () => {
    controller.abort();
    active?.abort();
  };
  const done = (async (): Promise<GenerationOutcome> => {
    let budget = normalizeMaxOutputTokens(request.maxOutputTokens);
    const upgradeDiagnostics: GenerationDiagnostic[] = [];
    let attempts = 0;
    let outcome: GenerationOutcome | null = null;
    while (true) {
      attempts += 1;
      if (controller.signal.aborted) {
        if (outcome) return { ...outcome, status: 'ABORTED', attempts, maxOutputTokens: budget };
        return buildOutcome({
          status: 'ABORTED',
          error: mapGenerationError('CANCELLED', '已停止生成', true),
          diagnostics: [...upgradeDiagnostics],
          maxOutputTokens: budget,
          attempts
        });
      }
      handlers.onAttemptStart?.(attempts, { ...request, maxOutputTokens: budget, protocol: request.protocol ?? 'v2' });
      active = createGenerationStream(
        { ...request, maxOutputTokens: budget, protocol: request.protocol ?? 'v2' },
        handlers
      );
      if (controller.signal.aborted) active.abort();
      // eslint-disable-next-line no-await-in-loop
      outcome = await active.done;
      const canUpgrade =
        attempts === 1 &&
        handlers.allowBudgetUpgrade !== false &&
        !controller.signal.aborted &&
        outcome.status === 'FAILED' &&
        outcome.error?.code === 'MODEL_TRUNCATED' &&
        budget < MAX_OUTPUT_TOKENS;
      if (!canUpgrade) break;
      const from = budget;
      budget = MAX_OUTPUT_TOKENS;
      const diagnostic: GenerationDiagnostic = {
        kind: 'budget_upgrade',
        event: 'error',
        message: `输出被截断（MODEL_TRUNCATED），输出预算自动从 ${from} 提升到 ${budget} 并重试 1 次`
      };
      upgradeDiagnostics.push(diagnostic);
      handlers.onBudgetUpgrade?.(from, budget);
      handlers.onDiagnostic?.(diagnostic);
    }
    return {
      ...outcome,
      attempts,
      budgetUpgraded: attempts > 1,
      maxOutputTokens: budget,
      diagnostics: [...upgradeDiagnostics, ...outcome.diagnostics]
    };
  })();
  return { abort, done };
}

function readText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text || null;
}

function readNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function readRecord(value: unknown): Record<string, unknown> | null {
  return isPlainObject(value) ? value : null;
}

/** 归一化后端 toRunView（写数字为字符串场景下统一转 number） */
export function normalizeGenerationRunView(raw: Record<string, unknown>): GenerationRunView {
  return {
    runId: String(raw.runId ?? raw.id ?? ''),
    projectId: readText(raw.projectId),
    pageId: readText(raw.pageId),
    draftId: readText(raw.draftId),
    sessionId: readText(raw.sessionId),
    userId: readText(raw.userId),
    intent: readText(raw.intent),
    status: readText(raw.status),
    modelKey: readText(raw.modelKey),
    promptTokens: readNumber(raw.promptTokens),
    completionTokens: readNumber(raw.completionTokens),
    latencyMs: readNumber(raw.latencyMs),
    repairCount: readNumber(raw.repairCount),
    errorCode: readText(raw.errorCode),
    requestSummary: readRecord(raw.requestSummary),
    resultSummary: readRecord(raw.resultSummary),
    createTime: readText(raw.createTime),
    updateTime: readText(raw.updateTime)
  };
}

/** 查询生成历史（只读 GET /studio/ai/generation/runs） */
export async function fetchGenerationRuns(query: GenerationRunQuery = {}): Promise<GenerationRunView[]> {
  const rows = await fetchStudioAiGenerationRuns(query);
  return rows.filter(isPlainObject).map(normalizeGenerationRunView);
}

/** 查询单次 run 详情（只读 GET /studio/ai/generation/runs/{runId}） */
export async function fetchGenerationRunDetail(runId: string): Promise<GenerationRunView> {
  const raw = await fetchStudioAiGenerationRun(runId);
  return normalizeGenerationRunView(isPlainObject(raw) ? raw : {});
}

/** 取消运行中的 run（幂等） */
export async function cancelGenerationRun(runId: string): Promise<GenerationCancelResult> {
  return cancelStudioAiGenerationRun(runId);
}

/** 从历史行推导失败原因（错误码说明 + 校验错误首条 + 冲突提示） */
export function runFailureReason(run: GenerationRunView): string {
  if (!run.errorCode || run.status === 'SUCCEEDED') return '';
  const info = mapGenerationError(run.errorCode, '', false);
  const summary = run.resultSummary ?? {};
  const validation = readRecord(summary.validation);
  const errors = Array.isArray(validation?.errors) ? validation.errors : [];
  const first = errors.find(isPlainObject);
  const firstMessage = first && typeof first.message === 'string' ? first.message.trim() : '';
  const hint = typeof summary.hint === 'string' ? summary.hint.trim() : '';
  const extra = [firstMessage, hint].filter(Boolean).join('；');
  return extra ? `${info.userMessage}（${extra}）` : info.userMessage;
}
