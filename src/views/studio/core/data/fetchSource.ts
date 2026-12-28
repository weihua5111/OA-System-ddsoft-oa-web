/**
 * 预览/发布侧数据源取数（STUDIO-FE-08 受管代理改造）。
 *
 * 安全底线：
 *   1. 禁止浏览器直连外网：本模块不存在任何 `fetch(url)` / XHR 外链请求；
 *      仅允许 static / mock 本地确定性数据，其余一律经后端 `POST /studio/data-source/proxy`。
 *   2. 含 url / 无受管 Action 绑定的 http 数据源一律拒绝（DATASOURCE_FETCH_FORBIDDEN）。
 *   3. 凭证/密钥不进 URL、不进日志、不进运行时状态：代理请求体只含
 *      pageId / dataSourceId / args / confirmCode / requestKey；headers/body 不下发不上报。
 *   4. 超时 / 取消 / 错误均有结构化错误码；响应按敏感键脱敏后再交给绑定层。
 *   5. 兼容旧签名 `fetchDataSource(source)`：static/mock 行为不变；
 *      http/action 需通过 options.pageId 走受管代理，缺 pageId 直接拒绝。
 *
 * 后端契约：POST /studio/data-source/proxy（Action studio.data.source.resolve），
 * 返回体 data 形状见 StudioDataSourceProxyApplicationService。
 */

import { request } from '@/service/request';
import type { DataSource } from '../../types/datasource';
import { redactSensitiveText } from '../event/runtimeDiagnostics';
import { evalDataExpression } from './expression';

export const DATA_SOURCE_PROXY_ENDPOINT = '/studio/data-source/proxy';
export const DATA_SOURCE_DEFAULT_TIMEOUT_MS = 15_000;

export type ManagedFetchStatus = 'success' | 'pending_confirmation' | 'rejected' | 'error';

export interface DataSourceFetchOptions {
  /** 页面 id（后端按显式页面文档解析 dataSources 定义，必填） */
  pageId?: string;
  /** 追加调用参数（标量对象或 JSON 对象字符串）；会与文档内预置 args 合并 */
  args?: Record<string, string | number | boolean> | string;
  requestKey?: string;
  /** 受治理写 Action 的 HITL 确认码（仅确认回执后透传） */
  confirmCode?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** 单测可注入受管代理传输；缺省走 @/service/request */
  transport?: ManagedProxyTransport;
}

export interface ManagedProxyRequestPayload {
  pageId: string;
  dataSourceId: string;
  args?: string;
  confirmCode?: string;
  requestKey?: string;
}

export interface ManagedProxyTransportContext {
  signal?: AbortSignal;
  timeoutMs: number;
}

export type ManagedProxyTransport = (
  payload: ManagedProxyRequestPayload,
  ctx: ManagedProxyTransportContext
) => Promise<unknown>;

export interface ManagedFetchReceipt {
  dataSourceId?: string;
  type?: string;
  kind?: string;
  status?: string;
  actionCode?: string;
  invocationId?: string | number;
  hitlId?: string | number;
  confirmCode?: string;
  message?: string;
  confirmCard?: unknown;
  requiresHumanApproval?: boolean;
  eventsPublished?: string[];
}

export interface ManagedFetchResult {
  ok: boolean;
  status: ManagedFetchStatus;
  data?: unknown;
  code?: string;
  error?: string;
  receipt?: ManagedFetchReceipt;
}

/** 数据源取数结构化错误：code 区分拒绝 / 超时 / 取消 / HITL 待确认等 */
export class DataSourceFetchError extends Error {
  readonly code: string;
  readonly status?: string;
  readonly receipt?: ManagedFetchReceipt;

  constructor(message: string, code: string, options?: { status?: string; receipt?: ManagedFetchReceipt }) {
    super(message);
    this.name = 'DataSourceFetchError';
    this.code = code;
    this.status = options?.status;
    this.receipt = options?.receipt;
  }
}

/** @deprecated 仅保留旧导出兼容；受管取数不再用协议白名单直连任何 URL。 */
export function isSafeHttpUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

const SENSITIVE_KEY_RE = /(?:token|secret|password|passwd|pwd|authorization|cookie|api[_-]?key|private[_-]?key|credential|confirmCode)/i;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * 响应脱敏：按敏感键整值替换为 ***，保留自有键结构、防原型链与循环引用。
 * 不修改入参；非对象标量原样返回。
 */
export function sanitizeDataSourcePayload(value: unknown, depth = 0, seen?: WeakSet<object>): unknown {
  if (value == null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (typeof value !== 'object') return undefined;
  if (depth > 12) return undefined;
  const visited = seen ?? new WeakSet<object>();
  if (visited.has(value)) return undefined;
  visited.add(value);
  if (Array.isArray(value)) {
    return value.map(item => sanitizeDataSourcePayload(item, depth + 1, visited));
  }
  const out: Record<string, unknown> = {};
  const keys = Object.keys(value as object);
  for (const key of keys) {
    if (key === '__proto__' || key === 'prototype' || key === 'constructor') continue;
    if (SENSITIVE_KEY_RE.test(key)) {
      out[key] = '***';
      continue;
    }
    try {
      out[key] = sanitizeDataSourcePayload((value as Record<string, unknown>)[key], depth + 1, visited);
    } catch {
      out[key] = undefined;
    }
  }
  return out;
}

function normalizeArgs(args: DataSourceFetchOptions['args']): string | undefined {
  if (args === undefined || args === null) return undefined;
  let record: Record<string, unknown> | null = null;
  if (typeof args === 'string') {
    const text = args.trim();
    if (!text) return undefined;
    try {
      const parsed: unknown = JSON.parse(text);
      if (!isPlainObject(parsed)) throw new Error('not-object');
      record = parsed;
    } catch {
      throw new DataSourceFetchError('数据源 args 必须是 JSON 对象', 'DATA_SOURCE_ARGS_INVALID');
    }
  } else if (isPlainObject(args)) {
    record = args;
  }
  if (!record) throw new DataSourceFetchError('数据源 args 类型非法', 'DATA_SOURCE_ARGS_INVALID');
  const clean: Record<string, string | number | boolean> = {};
  for (const key of Object.keys(record)) {
    if (key === '__proto__' || key === 'prototype' || key === 'constructor') continue;
    const value = record[key];
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      clean[key] = value;
    } else {
      throw new DataSourceFetchError(`数据源 args 只允许标量值（${key}）`, 'DATA_SOURCE_ARGS_INVALID');
    }
  }
  return JSON.stringify(clean);
}

function generateRequestKey(sourceId: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `ds-${sourceId}-${random}`;
}

function errorMessageOf(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return '数据源请求失败';
}

function extractBackendFailure(err: unknown): unknown | null {
  if (!err || typeof err !== 'object') return null;
  const response = (err as { response?: { data?: unknown } }).response;
  const body = response?.data;
  if (!isPlainObject(body)) return null;
  if (isPlainObject(body.data)) return body.data;
  if (typeof body.msg === 'string' && body.msg.trim()) {
    throw new DataSourceFetchError(redactSensitiveText(body.msg, 300), 'DATA_SOURCE_PROXY_ERROR');
  }
  return null;
}

async function defaultProxyTransport(
  payload: ManagedProxyRequestPayload,
  ctx: ManagedProxyTransportContext
): Promise<unknown> {
  try {
    const res = await request<unknown>({
      url: DATA_SOURCE_PROXY_ENDPOINT,
      method: 'post',
      data: payload,
      signal: ctx.signal,
      timeout: ctx.timeoutMs
    });
    if (res.error) {
      const nested = extractBackendFailure(res.error);
      if (nested) return nested;
      throw new DataSourceFetchError(redactSensitiveText(errorMessageOf(res.error), 300), 'DATA_SOURCE_PROXY_ERROR');
    }
    return res.data;
  } catch (err) {
    if (err instanceof DataSourceFetchError) throw err;
    const nested = extractBackendFailure(err);
    if (nested) return nested;
    throw new DataSourceFetchError(redactSensitiveText(errorMessageOf(err), 300), 'DATA_SOURCE_PROXY_ERROR');
  }
}

/** 统一超时 + 外部取消：即使底层传输不响应 abort，也保证按错误码及时返回。 */
async function runWithCancellation<T>(
  task: (signal: AbortSignal) => Promise<T>,
  opts: { signal?: AbortSignal; timeoutMs?: number }
): Promise<T> {
  const timeoutMs = opts.timeoutMs && opts.timeoutMs > 0 ? opts.timeoutMs : DATA_SOURCE_DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  let timedOut = false;

  const failWith = (): never => {
    if (timedOut) {
      throw new DataSourceFetchError(`数据源请求超时（${timeoutMs}ms）`, 'DATA_SOURCE_TIMEOUT');
    }
    throw new DataSourceFetchError('数据源请求已取消', 'DATA_SOURCE_CANCELLED');
  };

  if (opts.signal?.aborted) {
    throw new DataSourceFetchError('数据源请求已取消', 'DATA_SOURCE_CANCELLED');
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onExternalAbort = () => {
    controller.abort();
  };
  opts.signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    return await Promise.race([
      task(controller.signal),
      new Promise<never>((_, reject) => {
        controller.signal.addEventListener(
          'abort',
          () => {
            try {
              failWith();
            } catch (err) {
              reject(err);
            }
          },
          { once: true }
        );
      })
    ]);
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onExternalAbort);
  }
}

/** 解析后端代理返回（或网关失败回执）为统一结果；HITL 待确认绝不伪造成功。 */
export function interpretProxyPayload(raw: unknown): ManagedFetchResult {
  if (!isPlainObject(raw)) {
    return { ok: false, status: 'error', code: 'DATA_SOURCE_BAD_RESPONSE', error: '数据源代理返回格式非法' };
  }
  const statusRaw = typeof raw.status === 'string' ? raw.status.trim().toUpperCase() : '';
  const message = typeof raw.message === 'string' ? redactSensitiveText(raw.message, 300) : '';
  const receipt: ManagedFetchReceipt = {
    dataSourceId: typeof raw.dataSourceId === 'string' ? raw.dataSourceId : undefined,
    type: typeof raw.type === 'string' ? raw.type : undefined,
    kind: typeof raw.kind === 'string' ? raw.kind : undefined,
    status: statusRaw || undefined,
    actionCode: typeof raw.actionCode === 'string' ? raw.actionCode : undefined,
    invocationId:
      typeof raw.invocationId === 'string' || typeof raw.invocationId === 'number' ? raw.invocationId : undefined,
    hitlId: typeof raw.hitlId === 'string' || typeof raw.hitlId === 'number' ? raw.hitlId : undefined,
    confirmCode: typeof raw.confirmCode === 'string' ? raw.confirmCode : undefined,
    message: message || undefined,
    confirmCard: raw.confirmCard,
    requiresHumanApproval: typeof raw.requiresHumanApproval === 'boolean' ? raw.requiresHumanApproval : undefined,
    eventsPublished: Array.isArray(raw.eventsPublished)
      ? raw.eventsPublished.filter((item): item is string => typeof item === 'string')
      : undefined
  };

  if (statusRaw === 'SUCCESS' || statusRaw === 'OK' || statusRaw === '') {
    return {
      ok: true,
      status: 'success',
      data: sanitizeDataSourcePayload(raw.data),
      receipt
    };
  }
  if (statusRaw === 'PENDING_CONFIRMATION' || statusRaw === 'PENDING') {
    return {
      ok: false,
      status: 'pending_confirmation',
      code: 'HITL_PENDING',
      error: message || '需要人工确认后执行（写操作默认 HITL）',
      receipt
    };
  }
  const codeRaw = typeof raw.code === 'string' ? raw.code : '';
  const rejected =
    statusRaw === 'REJECTED' ||
    statusRaw === 'DENIED' ||
    /FORBIDDEN|DENIED|REJECTED|REFUSED/i.test(codeRaw) ||
    /无权|拒绝|禁止|不允许/.test(message);
  return {
    ok: false,
    status: rejected ? 'rejected' : 'error',
    code: codeRaw || statusRaw || 'DATA_SOURCE_FAILED',
    error: message || `数据源取数失败（${statusRaw || 'UNKNOWN'}）`,
    receipt
  };
}

function applyTransform(source: DataSource, payload: unknown): unknown {
  if (!source.transform?.trim()) return payload;
  try {
    const r = evalDataExpression(source.transform, { data: payload, res: payload });
    return r.ok ? r.value : payload;
  } catch {
    return payload;
  }
}

/**
 * 受管数据源取数主入口：经 POST /studio/data-source/proxy。
 * 任何 url / headers / body 都不会下发；错误不出栈，统一结构化返回。
 */
export async function fetchManagedDataSource(
  sourceId: string,
  options: DataSourceFetchOptions = {}
): Promise<ManagedFetchResult> {
  const id = sourceId.trim();
  if (!id) {
    return { ok: false, status: 'rejected', code: 'DATA_SOURCE_ID_MISSING', error: '缺少数据源 id' };
  }
  const pageId = (options.pageId ?? '').trim();
  if (!pageId) {
    return {
      ok: false,
      status: 'rejected',
      code: 'DATA_SOURCE_PAGE_REQUIRED',
      error: '缺少 pageId，无法通过受管代理取数'
    };
  }
  let argsJson: string | undefined;
  try {
    argsJson = normalizeArgs(options.args);
  } catch (err) {
    if (err instanceof DataSourceFetchError) {
      return { ok: false, status: 'rejected', code: err.code, error: err.message };
    }
    return { ok: false, status: 'rejected', code: 'DATA_SOURCE_ARGS_INVALID', error: '数据源 args 非法' };
  }
  const payload: ManagedProxyRequestPayload = {
    pageId,
    dataSourceId: id,
    ...(argsJson !== undefined ? { args: argsJson } : {}),
    ...(options.requestKey ? { requestKey: options.requestKey } : { requestKey: generateRequestKey(id) }),
    ...(options.confirmCode ? { confirmCode: options.confirmCode } : {})
  };
  const transport = options.transport ?? defaultProxyTransport;
  const timeoutMs = options.timeoutMs && options.timeoutMs > 0 ? options.timeoutMs : DATA_SOURCE_DEFAULT_TIMEOUT_MS;
  try {
    const raw = await runWithCancellation(signal => transport(payload, { signal, timeoutMs }), {
      signal: options.signal,
      timeoutMs
    });
    return interpretProxyPayload(raw);
  } catch (err) {
    if (err instanceof DataSourceFetchError) {
      const rejected = err.code === 'DATA_SOURCE_ARGS_INVALID';
      return {
        ok: false,
        status: rejected ? 'rejected' : 'error',
        code: err.code,
        error: redactSensitiveText(err.message, 300)
      };
    }
    return {
      ok: false,
      status: 'error',
      code: 'DATA_SOURCE_PROXY_ERROR',
      error: redactSensitiveText(errorMessageOf(err), 300)
    };
  }
}

function isLocalSource(source: DataSource): boolean {
  return source.type === 'static' || source.type === 'mock';
}

/**
 * 结构化取数：static/mock 本地确定性返回；其余一律受管代理。
 * 返回结果含 HITL 回执；调用方可据此展示待确认信息而不伪造成功。
 */
export async function fetchDataSourceResult(
  source: DataSource,
  options: DataSourceFetchOptions = {}
): Promise<ManagedFetchResult> {
  if (!source || typeof source !== 'object') {
    return { ok: false, status: 'rejected', code: 'DATA_SOURCE_INVALID', error: '数据源定义非法' };
  }
  if (isLocalSource(source)) {
    const local = source.type === 'mock' ? (source.mock !== undefined ? source.mock : source.staticData) : source.staticData !== undefined ? source.staticData : source.mock;
    return { ok: true, status: 'success', data: local };
  }
  if (source.type === 'http') {
    // 受管约束：任何 url 直连一律拒绝；http 必须绑定受管 Action（params.action）
    if (typeof source.url === 'string' && source.url.trim()) {
      return {
        ok: false,
        status: 'rejected',
        code: 'DATASOURCE_FETCH_FORBIDDEN',
        error: '数据源禁止直连外部 URL，请改用受管 Action 数据源'
      };
    }
    const boundAction = typeof source.params?.action === 'string' ? source.params.action.trim() : '';
    if (!boundAction) {
      return {
        ok: false,
        status: 'rejected',
        code: 'DATASOURCE_FETCH_FORBIDDEN',
        error: '数据源未绑定受管 Action，禁止直连外部数据源'
      };
    }
  } else if (source.type === 'action') {
    if (!source.actionCode?.trim()) {
      return {
        ok: false,
        status: 'rejected',
        code: 'DATASOURCE_FETCH_FORBIDDEN',
        error: 'Action 数据源缺少 actionCode，已拒绝'
      };
    }
  } else {
    return {
      ok: false,
      status: 'rejected',
      code: 'DATA_SOURCE_TYPE_UNSUPPORTED',
      error: `不支持的数据源类型：${String((source as { type?: unknown }).type ?? '')}`
    };
  }

  const result = await fetchManagedDataSource(source.id, {
    ...options,
    args: options.args ?? source.args
  });
  if (!result.ok) return result;
  return { ...result, data: applyTransform(source, result.data) };
}

/**
 * 旧签名兼容入口：成功返回数据；失败抛出带 code/receipt 的 DataSourceFetchError。
 * http/action 若未传 pageId 会直接拒绝（不再允许浏览器直连）。
 */
export async function fetchDataSource(source: DataSource, options: DataSourceFetchOptions = {}): Promise<unknown> {
  const result = await fetchDataSourceResult(source, options);
  if (result.ok) return result.data;
  const message = result.error || '数据源取数失败';
  const status = result.status === 'pending_confirmation' ? 'pending_confirmation' : result.status;
  throw new DataSourceFetchError(message, result.code || 'DATA_SOURCE_FAILED', {
    status,
    receipt: result.receipt
  });
}
