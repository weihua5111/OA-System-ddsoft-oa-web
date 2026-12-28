/**
 * 低代码动作执行器（STUDIO-FE-08）：fetchData / submitForm / validateForm / openDrawer / refreshComponent / toast。
 *
 * 设计：
 *   - 纯依赖注入（deps），便于单测成功 / 拒绝 / 错误 / HITL 待确认四类分支；
 *   - fetchData 只消费受管数据源结果（ManagedFetchResult），不直连外部 URL；
 *   - submitForm 一律经 Action Mesh（/action/invoke）执行，保留网关回执与 HITL 确认信息，
 *     绝不把 PENDING_CONFIRMATION 当成功；
 *   - openDrawer / refreshComponent 驱动真实运行时状态（由 deps 落到预览 runtime）。
 */

import type { EventAction } from '../../types/event';
import type { ManagedFetchResult } from '../data/fetchSource';
import { redactSensitiveText } from './runtimeDiagnostics';

export type LowcodeActionType =
  'fetchData' | 'submitForm' | 'validateForm' | 'toast' | 'openDrawer' | 'refreshComponent';

export type ActionExecutionStatus = 'success' | 'pending_confirmation' | 'rejected' | 'error' | 'skipped';

export interface ActionInvocationRequestLike {
  action: string;
  version?: string;
  args?: Record<string, unknown>;
  requestKey: string;
  caller?: string;
  agent?: boolean;
  confirmCode?: string;
  dryRun?: boolean;
}

export interface ActionInvocationReceiptLike {
  status?: string;
  action?: string;
  version?: string;
  risk?: string;
  invocationId?: number | string;
  hitlId?: number | string;
  confirmCode?: string;
  state?: string;
  requiresHumanApproval?: boolean;
  dualReviewRequired?: boolean;
  expireTime?: string;
  confirmCard?: unknown;
  result?: Record<string, unknown>;
  eventsPublished?: string[];
  code?: string;
  message?: string;
  maskedFields?: string[];
  [key: string]: unknown;
}

export type ActionInvokerLike = (body: ActionInvocationRequestLike) => Promise<ActionInvocationReceiptLike>;

export type ScalarArgs = Record<string, string | number | boolean>;

export interface LowcodeFailure {
  nodeId: string;
  message: string;
}

export interface LowcodeExecutionResult {
  ok: boolean;
  type: LowcodeActionType | string;
  status: ActionExecutionStatus;
  message?: string;
  code?: string;
  data?: unknown;
  failures?: LowcodeFailure[];
  receipt?: ActionExecutionReceipt;
}

export interface ActionExecutionReceipt {
  action?: string;
  requestKey?: string;
  dataSourceId?: string;
  invocationId?: number | string;
  hitlId?: number | string;
  confirmCode?: string;
  risk?: string;
  confirmCard?: unknown;
  requiresHumanApproval?: boolean;
  dualReviewRequired?: boolean;
  expireTime?: string;
  eventsPublished?: string[];
  status?: string;
}

export interface LowcodeExecutorDeps {
  /** 受管数据源取数（usePrototypeRuntime 会写入 runtime 并刷新绑定） */
  resolveDataSource?: (sourceId: string, args?: ScalarArgs) => Promise<ManagedFetchResult>;
  /** Action Mesh 调用（/action/invoke），返回网关原始回执 */
  invokeAction?: ActionInvokerLike;
  /** 生成幂等 requestKey（默认复用 ai-action 的 createActionRequestKey） */
  createRequestKey?: (action: string) => string;
  /** 校验表单子树，返回失败列表（空即通过） */
  validateForm?: (rootId: string) => { ok: boolean; failures: LowcodeFailure[] };
  /** 打开抽屉/浮层：返回 false 表示未打开（已打开 / 超上限） */
  openDrawer?: (targetId: string) => boolean;
  /** 刷新组件绑定：返回 false 表示拒绝 */
  refreshComponent?: (targetId: string) => boolean | undefined;
  toast?: (message: string) => void;
  warn?: (message: string) => void;
}

const LOWCODE_TYPES: ReadonlySet<string> = new Set<LowcodeActionType>([
  'fetchData',
  'submitForm',
  'validateForm',
  'toast',
  'openDrawer',
  'refreshComponent'
]);

export function isLowcodeActionType(type: string): type is LowcodeActionType {
  return LOWCODE_TYPES.has(type);
}

function paramString(action: EventAction, key: string): string | undefined {
  const value = action.params?.[key];
  return typeof value === 'string' ? value : undefined;
}

function generateRequestKey(action: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `ui-${action}-${random}`;
}

function sanitizeMessage(raw: unknown, fallback: string): string {
  const text = typeof raw === 'string' ? raw : '';
  const clean = redactSensitiveText(text, 300);
  return clean || fallback;
}

function failureResult(
  type: LowcodeActionType,
  status: ActionExecutionStatus,
  message: string,
  code: string,
  extra?: Partial<LowcodeExecutionResult>
): LowcodeExecutionResult {
  return { ok: false, type, status, message, code, ...extra };
}

function parseScalarObject(raw: string): { ok: true; value: ScalarArgs } | { ok: false; message: string } {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, message: 'args 必须是 JSON 对象' };
    }
    const out: ScalarArgs = {};
    for (const key of Object.keys(parsed as Record<string, unknown>)) {
      if (key === '__proto__' || key === 'prototype' || key === 'constructor') continue;
      const value = (parsed as Record<string, unknown>)[key];
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        out[key] = value;
      } else {
        return { ok: false, message: `args 只允许标量值（${key}）` };
      }
    }
    return { ok: true, value: out };
  } catch {
    return { ok: false, message: 'args 不是合法 JSON 对象' };
  }
}

function readArgsParam(action: EventAction): { ok: true; value?: ScalarArgs } | { ok: false; message: string } {
  const raw = paramString(action, 'args');
  if (raw == null || !raw.trim()) return { ok: true };
  const parsed = parseScalarObject(raw.trim());
  if (!parsed.ok) return parsed;
  return { ok: true, value: parsed.value };
}

/**
 * fetchData：按数据源 id 经受管取数；HITL / 拒绝 / 错误都如实回传，不产生假数据。
 */
export async function executeFetchData(
  action: EventAction,
  deps: LowcodeExecutorDeps
): Promise<LowcodeExecutionResult> {
  const sourceId = (action.targetId?.trim() || paramString(action, 'sourceId')?.trim() || '').trim();
  if (!sourceId) {
    const message = 'fetchData 缺少数据源 id';
    deps.warn?.(message);
    return failureResult('fetchData', 'skipped', message, 'FETCH_SOURCE_MISSING');
  }
  if (!deps.resolveDataSource) {
    const message = 'fetchData 未接入受管数据源解析器';
    deps.warn?.(message);
    return failureResult('fetchData', 'error', message, 'FETCH_RESOLVER_MISSING');
  }
  const argsParsed = readArgsParam(action);
  if (!argsParsed.ok) {
    deps.warn?.(argsParsed.message);
    return failureResult('fetchData', 'rejected', argsParsed.message, 'DATA_SOURCE_ARGS_INVALID');
  }
  let result: ManagedFetchResult;
  try {
    result = await deps.resolveDataSource(sourceId, argsParsed.value);
  } catch (err) {
    const message = sanitizeMessage(err instanceof Error ? err.message : err, '数据源取数失败');
    deps.warn?.(message);
    return failureResult('fetchData', 'error', message, 'DATA_SOURCE_FETCH_ERROR');
  }
  if (!result || typeof result !== 'object') {
    return failureResult('fetchData', 'error', '数据源取数结果为空', 'DATA_SOURCE_BAD_RESPONSE');
  }
  if (result.ok) {
    return {
      ok: true,
      type: 'fetchData',
      status: 'success',
      data: result.data,
      ...(result.receipt ? { receipt: { dataSourceId: sourceId } } : {})
    };
  }
  const message = sanitizeMessage(result.error, '数据源取数失败');
  const receipt = result.receipt
    ? {
        dataSourceId: sourceId,
        hitlId: result.receipt.hitlId,
        confirmCode: result.receipt.confirmCode,
        invocationId: result.receipt.invocationId,
        confirmCard: result.receipt.confirmCard,
        status: result.receipt.status,
        action: result.receipt.actionCode
      }
    : { dataSourceId: sourceId };
  if (result.status === 'pending_confirmation') {
    deps.warn?.(message);
    return failureResult('fetchData', 'pending_confirmation', message, result.code || 'HITL_PENDING', { receipt });
  }
  if (result.status === 'rejected') {
    deps.warn?.(message);
    return failureResult('fetchData', 'rejected', message, result.code || 'DATA_SOURCE_REJECTED', { receipt });
  }
  deps.warn?.(message);
  return failureResult('fetchData', 'error', message, result.code || 'DATA_SOURCE_ERROR', { receipt });
}

function submitArgsOf(
  action: EventAction
): { ok: true; value: Record<string, unknown> } | { ok: false; message: string } {
  const args: Record<string, unknown> = {};
  const reserved = new Set(['action', 'args', 'requestKey', 'confirmCode', 'requiresConfirmation']);
  const rawArgs = paramString(action, 'args');
  if (rawArgs && rawArgs.trim()) {
    const parsed = parseScalarObject(rawArgs.trim());
    if (!parsed.ok) return parsed;
    Object.assign(args, parsed.value);
  }
  for (const key of Object.keys(action.params ?? {})) {
    if (reserved.has(key) || key === '__proto__' || key === 'prototype' || key === 'constructor') continue;
    const value = action.params?.[key];
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      args[key] = value;
    }
  }
  return { ok: true, value: args };
}

function submitReceipt(
  actionCode: string,
  requestKey: string,
  res: ActionInvocationReceiptLike
): ActionExecutionReceipt {
  return {
    action: typeof res.action === 'string' ? res.action : actionCode,
    requestKey,
    invocationId: res.invocationId,
    hitlId: res.hitlId,
    confirmCode: res.confirmCode,
    risk: res.risk,
    confirmCard: res.confirmCard,
    requiresHumanApproval: res.requiresHumanApproval,
    dualReviewRequired: res.dualReviewRequired,
    expireTime: res.expireTime,
    eventsPublished: res.eventsPublished,
    status: res.status
  };
}

/**
 * submitForm：经 Action Mesh 执行受治理写操作。
 * - 必须提供 params.action；requestKey 幂等键随回执保留，HITL 确认后用 confirmCode + 同一 requestKey 重放；
 * - 返回 PENDING_CONFIRMATION 时 ok=false 且保留 hitlId/confirmCode/confirmCard，绝不伪造成功。
 */
export async function executeSubmitForm(
  action: EventAction,
  deps: LowcodeExecutorDeps
): Promise<LowcodeExecutionResult> {
  const actionCode = (paramString(action, 'action') ?? '').trim();
  if (!actionCode) {
    const message = 'submitForm 缺少 params.action';
    deps.warn?.(message);
    return failureResult('submitForm', 'rejected', message, 'SUBMIT_ACTION_MISSING');
  }
  if (!deps.invokeAction) {
    const message = 'submitForm 未接入 Action Mesh 调用器';
    deps.warn?.(message);
    return failureResult('submitForm', 'error', message, 'ACTION_INVOKER_MISSING');
  }
  const argsParsed = submitArgsOf(action);
  if (!argsParsed.ok) {
    deps.warn?.(argsParsed.message);
    return failureResult('submitForm', 'rejected', argsParsed.message, 'SUBMIT_ARGS_INVALID');
  }
  const requestKey =
    paramString(action, 'requestKey')?.trim() ||
    (deps.createRequestKey?.(actionCode) ?? generateRequestKey(actionCode));
  const confirmCode = paramString(action, 'confirmCode')?.trim();
  let res: ActionInvocationReceiptLike;
  try {
    res = await deps.invokeAction({
      action: actionCode,
      args: argsParsed.value,
      requestKey,
      caller: 'classic',
      ...(confirmCode ? { confirmCode } : {})
    });
  } catch (err) {
    const message = sanitizeMessage(err instanceof Error ? err.message : err, '提交失败');
    deps.warn?.(message);
    return failureResult('submitForm', 'error', message, 'ACTION_INVOKE_ERROR', {
      receipt: { action: actionCode, requestKey }
    });
  }
  if (!res || typeof res !== 'object') {
    return failureResult('submitForm', 'error', 'Action 网关无返回结果', 'ACTION_NO_RESULT', {
      receipt: { action: actionCode, requestKey }
    });
  }
  const statusRaw = String(res.status ?? '')
    .trim()
    .toUpperCase();
  const receipt = submitReceipt(actionCode, requestKey, res);
  if (statusRaw === 'SUCCESS' || statusRaw === 'DRY_RUN') {
    return {
      ok: true,
      type: 'submitForm',
      status: 'success',
      message: sanitizeMessage(res.message, statusRaw === 'DRY_RUN' ? '演练完成' : '提交成功'),
      data: res.result,
      receipt
    };
  }
  if (statusRaw === 'PENDING_CONFIRMATION' || statusRaw === 'PENDING') {
    const message = sanitizeMessage(res.message, '需要人工确认后执行');
    deps.warn?.(message);
    return failureResult('submitForm', 'pending_confirmation', message, 'HITL_PENDING', { receipt });
  }
  const codeRaw = typeof res.code === 'string' ? res.code : '';
  const message = sanitizeMessage(res.message, '提交未完成');
  const rejected =
    statusRaw === 'REJECTED' ||
    statusRaw === 'DENIED' ||
    /FORBIDDEN|DENIED|REJECTED|REFUSED|POLICY|VALIDATION/i.test(codeRaw) ||
    /无权|拒绝|禁止|不允许|不合法|校验/.test(message);
  deps.warn?.(message);
  return failureResult(
    'submitForm',
    rejected ? 'rejected' : 'error',
    message,
    codeRaw || statusRaw || 'ACTION_FAILED',
    { receipt }
  );
}

/** validateForm：校验表单子树，失败返回首个失败文案与全部失败项。 */
export function executeValidateForm(action: EventAction, deps: LowcodeExecutorDeps): LowcodeExecutionResult {
  const rootId = (action.targetId ?? '').trim();
  if (!rootId) {
    const message = 'validateForm 缺少表单容器 id';
    deps.warn?.(message);
    return failureResult('validateForm', 'skipped', message, 'VALIDATE_TARGET_MISSING');
  }
  if (!deps.validateForm) {
    const message = 'validateForm 未接入校验器';
    deps.warn?.(message);
    return failureResult('validateForm', 'error', message, 'VALIDATE_HANDLER_MISSING');
  }
  try {
    const result = deps.validateForm(rootId);
    if (result.ok) return { ok: true, type: 'validateForm', status: 'success', message: '校验通过' };
    const first = result.failures[0];
    return failureResult('validateForm', 'rejected', first?.message || '校验失败', 'FORM_VALIDATION_FAILED', {
      failures: result.failures
    });
  } catch (err) {
    const message = sanitizeMessage(err instanceof Error ? err.message : err, '表单校验失败');
    deps.warn?.(message);
    return failureResult('validateForm', 'error', message, 'VALIDATE_ERROR');
  }
}

/** openDrawer：驱动真实浮层栈；已打开 / 达上限返回 rejected。 */
export function executeOpenDrawer(action: EventAction, deps: LowcodeExecutorDeps): LowcodeExecutionResult {
  const targetId = (action.targetId ?? '').trim();
  if (!targetId) {
    const message = 'openDrawer 缺少目标节点 id';
    deps.warn?.(message);
    return failureResult('openDrawer', 'skipped', message, 'OPEN_DRAWER_TARGET_MISSING');
  }
  if (!deps.openDrawer) {
    const message = 'openDrawer 未接入预览壳';
    deps.warn?.(message);
    return failureResult('openDrawer', 'error', message, 'OPEN_DRAWER_HANDLER_MISSING');
  }
  try {
    const opened = deps.openDrawer(targetId);
    if (opened === false) {
      return failureResult('openDrawer', 'rejected', '抽屉无法打开（已打开或浮层已达上限）', 'OPEN_DRAWER_REJECTED');
    }
    return { ok: true, type: 'openDrawer', status: 'success' };
  } catch (err) {
    const message = sanitizeMessage(err instanceof Error ? err.message : err, '打开抽屉失败');
    deps.warn?.(message);
    return failureResult('openDrawer', 'error', message, 'OPEN_DRAWER_ERROR');
  }
}

/** refreshComponent：重新求值绑定 / 条件并刷新运行时覆写。 */
export function executeRefreshComponent(action: EventAction, deps: LowcodeExecutorDeps): LowcodeExecutionResult {
  const targetId = (action.targetId ?? '').trim();
  if (!targetId) {
    const message = 'refreshComponent 缺少目标节点 id';
    deps.warn?.(message);
    return failureResult('refreshComponent', 'skipped', message, 'REFRESH_TARGET_MISSING');
  }
  if (!deps.refreshComponent) {
    const message = 'refreshComponent 未接入运行时';
    deps.warn?.(message);
    return failureResult('refreshComponent', 'error', message, 'REFRESH_HANDLER_MISSING');
  }
  try {
    const accepted = deps.refreshComponent(targetId);
    if (accepted === false) {
      return failureResult('refreshComponent', 'rejected', '组件刷新被拒绝', 'REFRESH_REJECTED');
    }
    return { ok: true, type: 'refreshComponent', status: 'success' };
  } catch (err) {
    const message = sanitizeMessage(err instanceof Error ? err.message : err, '刷新组件失败');
    deps.warn?.(message);
    return failureResult('refreshComponent', 'error', message, 'REFRESH_ERROR');
  }
}

export function executeToast(action: EventAction, deps: LowcodeExecutorDeps): LowcodeExecutionResult {
  const message = (paramString(action, 'message') ?? '').trim();
  if (!message) {
    deps.warn?.('toast 缺少提示文案，已跳过');
    return failureResult('toast', 'skipped', 'toast 缺少提示文案', 'TOAST_MESSAGE_MISSING');
  }
  if (!deps.toast) {
    deps.warn?.('toast 未接入提示通道，已跳过');
    return failureResult('toast', 'skipped', '提示通道未接入', 'TOAST_HANDLER_MISSING');
  }
  deps.toast(message);
  return { ok: true, type: 'toast', status: 'success', message };
}

/** 统一低代码动作分发。未知类型返回 skipped，不抛异常。 */
export async function executeLowcodeAction(
  action: EventAction,
  deps: LowcodeExecutorDeps
): Promise<LowcodeExecutionResult> {
  switch (action.type) {
    case 'fetchData':
      return executeFetchData(action, deps);
    case 'submitForm':
      return executeSubmitForm(action, deps);
    case 'validateForm':
      return executeValidateForm(action, deps);
    case 'openDrawer':
      return executeOpenDrawer(action, deps);
    case 'refreshComponent':
      return executeRefreshComponent(action, deps);
    case 'toast':
      return executeToast(action, deps);
    default:
      return {
        ok: false,
        type: action.type,
        status: 'skipped',
        message: `未知低代码动作 ${action.type}`,
        code: 'LOWCODE_ACTION_UNKNOWN'
      };
  }
}

export function createLowcodeExecutor(
  deps: LowcodeExecutorDeps
): (action: EventAction) => Promise<LowcodeExecutionResult> {
  return action => executeLowcodeAction(action, deps);
}
