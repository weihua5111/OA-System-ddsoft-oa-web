/**
 * WorkAi 运行实例远端客户端（PLAN §1.1.6 / T-09）。
 *
 * 仅覆盖 run 详情/重试/取消三个端点，使用 fetch + AbortSignal，
 * 鉴权与 baseURL 复用 @/service/request 同一套口径；不扩散到 /action/invoke 等无关模块。
 * 后端 C 包 run 引擎并行开发中，字段全部防御式读取，缺失不抛“字段不存在”。
 */
import { getAuthorization } from '@/service/request/shared';
import { getServiceBaseURL } from '@/utils/service';

export const WORKAI_RUN_ERROR_CODE = {
  notRetryable: 'AI_RUN_NOT_RETRYABLE',
  aborted: 'AI_ABORTED',
  network: 'AI_RUN_NETWORK_ERROR',
  http: 'AI_RUN_HTTP_ERROR'
} as const;

export class WorkflowRunApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'WorkflowRunApiError';
    this.status = status;
    this.code = code;
  }
}

export interface RetryRunOptions {
  signal?: AbortSignal;
}

export interface RetryRunResult {
  runCode?: string;
  status?: string;
  /** 后端指定的重试起始步骤下标（PLAN §1.1.6）。 */
  startIndex?: number;
  retryOf?: string;
  raw?: unknown;
}

export interface AssistantRunDetail {
  runCode?: string;
  status?: string;
  meta?: Record<string, unknown>;
  plan?: unknown;
  raw?: unknown;
}

export interface WorkflowRunApi {
  retryRun(runCode: string, options?: RetryRunOptions): Promise<RetryRunResult>;
  getRun(runCode: string, options?: RetryRunOptions): Promise<AssistantRunDetail>;
  cancelRun(runCode: string, options?: RetryRunOptions): Promise<{ cancelled: boolean; raw?: unknown }>;
}

function resolveRunUrl(path: string): string {
  const { baseURL } = getServiceBaseURL(import.meta.env as unknown as Parameters<typeof getServiceBaseURL>[0]);
  const root = baseURL.endsWith('/') ? baseURL.slice(0, -1) : baseURL;
  return `${root}${path.startsWith('/') ? path : `/${path}`}`;
}

function buildHeaders(withJson: boolean): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const authorization = getAuthorization();
  if (authorization) headers.Authorization = authorization;
  if (withJson) headers['Content-Type'] = 'application/json';
  return headers;
}

function safeCode(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

async function readJsonBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function errorMessageOf(record: Record<string, unknown>, response: Response): string {
  const fromBody =
    (typeof record.msg === 'string' && record.msg) || (typeof record.message === 'string' && record.message);
  if (fromBody) return fromBody;
  return response.status === 409
    ? '当前运行状态不允许重试（HTTP 409），请刷新运行详情后确认步骤状态。'
    : `运行接口请求失败（HTTP ${response.status}），请稍后重试。`;
}

function buildHttpError(response: Response, body: unknown): WorkflowRunApiError {
  const record = (body ?? {}) as Record<string, unknown>;
  const fallbackCode = response.status === 409 ? WORKAI_RUN_ERROR_CODE.notRetryable : WORKAI_RUN_ERROR_CODE.http;
  return new WorkflowRunApiError(
    response.status,
    safeCode(record.code, fallbackCode),
    errorMessageOf(record, response)
  );
}

function isEnvelope(record: Record<string, unknown>): boolean {
  return 'data' in record && ('code' in record || 'success' in record);
}

function isEnvelopeSuccess(record: Record<string, unknown>): boolean {
  const codeOk = record.code === undefined || record.code === 0 || record.code === '0' || record.code === 200;
  return record.success !== false && codeOk;
}

/** 从 R<T> 信封或裸响应中取 data；后端错误体优先读 msg/message。 */
async function parseResponse<T>(response: Response): Promise<T> {
  const body = await readJsonBody(response);
  if (!response.ok) throw buildHttpError(response, body);
  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;
    if (isEnvelope(record)) {
      if (!isEnvelopeSuccess(record)) {
        throw new WorkflowRunApiError(
          response.status,
          safeCode(record.code, WORKAI_RUN_ERROR_CODE.http),
          (typeof record.msg === 'string' && record.msg) || '运行接口返回业务失败。'
        );
      }
      return record.data as T;
    }
  }
  return body as T;
}

async function requestJson<T>(path: string, init: RequestInit, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(resolveRunUrl(path), { ...init, signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new WorkflowRunApiError(0, WORKAI_RUN_ERROR_CODE.aborted, '已取消运行请求。');
    }
    throw new WorkflowRunApiError(
      0,
      WORKAI_RUN_ERROR_CODE.network,
      error instanceof Error ? `无法连接运行服务：${error.message}` : '无法连接运行服务。'
    );
  }
  return parseResponse<T>(response);
}

function runPath(runCode: string): string {
  const encoded = encodeURIComponent(runCode);
  return `/workai/assistant/runs/${encoded}`;
}

export const workaiRunClient: WorkflowRunApi = {
  async retryRun(runCode, options) {
    const data = await requestJson<Record<string, unknown> | null>(
      `${runPath(runCode)}/retry`,
      { method: 'POST', headers: buildHeaders(true), body: JSON.stringify({}) },
      options?.signal
    );
    return {
      runCode: typeof data?.runCode === 'string' ? data.runCode : runCode,
      status: typeof data?.status === 'string' ? data.status : undefined,
      startIndex: typeof data?.startIndex === 'number' ? data.startIndex : undefined,
      retryOf: typeof data?.retryOf === 'string' ? data.retryOf : undefined,
      raw: data
    };
  },

  async getRun(runCode, options) {
    const data = await requestJson<Record<string, unknown> | null>(
      runPath(runCode),
      { method: 'GET', headers: buildHeaders(false) },
      options?.signal
    );
    return {
      runCode: typeof data?.runCode === 'string' ? data.runCode : runCode,
      status: typeof data?.status === 'string' ? data.status : undefined,
      meta: (data?.meta as Record<string, unknown>) ?? undefined,
      plan: data?.plan,
      raw: data
    };
  },

  async cancelRun(runCode, options) {
    const data = await requestJson<Record<string, unknown> | null>(
      `${runPath(runCode)}/cancel`,
      { method: 'POST', headers: buildHeaders(true), body: JSON.stringify({}) },
      options?.signal
    );
    return { cancelled: data?.cancelled !== false, raw: data };
  }
};
