/**
 * `/workai/assistant/runs` + `/workai/my/approvals` 默认 HTTP/SSE 传输实现。
 * - JSON 接口经 fetch + 统一鉴权头（复用 getAuthorization / getServiceBaseURL），401 刷新 token 后重试一次；
 * - SSE 经 fetch + ReadableStream 解析（EventSource 不支持自定义头与 Last-Event-ID 续传）；
 * - 错误统一归一为 WorkflowRunsError(status/code/message)，不吞错、不伪装成功。
 */
import { getAuthorization } from '@/service/request/shared';
import { refreshSessionToken } from '@/utils/auth/tokenStore';
import { getServiceBaseURL } from '@/utils/service';
import { createSseParser } from './runs-sse';
import {
  type CancelRunBody,
  type ConfirmRunBody,
  type CreateRunBody,
  RUNS_ERROR_CODE,
  type RunRequestOptions,
  type StreamRunOptions,
  type WireRunView,
  WorkflowRunsError,
  type WorkflowRunsTransport
} from './runs-types';

export interface RunsTransportDeps {
  fetchImpl?: typeof fetch;
  authorization?: () => string | null;
  baseURL?: () => string;
  refresh?: () => Promise<'ok' | 'unavailable' | 'unauthorized'>;
  clientId?: string;
}

type RefreshResult = 'ok' | 'unavailable' | 'unauthorized';

function resolveUrl(baseURL: string, path: string): string {
  const root = baseURL.endsWith('/') ? baseURL.slice(0, -1) : baseURL;
  return `${root}${path.startsWith('/') ? path : `/${path}`}`;
}

function defaultBaseURL(): string {
  const { baseURL } = getServiceBaseURL(import.meta.env);
  return baseURL;
}

function defaultRefresh(): Promise<RefreshResult> {
  return refreshSessionToken();
}

function runPath(runCode: string, suffix = ''): string {
  return `/workai/assistant/runs/${encodeURIComponent(runCode)}${suffix}`;
}

function readString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function errorFromBody(status: number, body: unknown, fallback: string): WorkflowRunsError {
  const record = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const nested =
    record.error && typeof record.error === 'object' ? (record.error as Record<string, unknown>) : undefined;
  const code =
    readString(record.code) || readString(nested?.code) || (status === 409 ? 'AI_RUN_CONFLICT' : RUNS_ERROR_CODE.http);
  const message = readString(record.msg) || readString(record.message) || readString(nested?.message) || fallback;
  return new WorkflowRunsError(status, code, message);
}

function unwrapEnvelope(body: unknown): unknown {
  if (!body || typeof body !== 'object') return body;
  const record = body as Record<string, unknown>;
  if (!('data' in record) || !('code' in record || 'success' in record)) return body;
  const codeOk = [undefined, 0, '0', 200, '200'].includes(record.code as string | number | undefined);
  if (record.success === false || !codeOk) {
    const code = readString(record.code) || RUNS_ERROR_CODE.http;
    const message = readString(record.msg) || readString(record.message) || '运行接口返回业务失败。';
    throw new WorkflowRunsError(200, code, message);
  }
  return record.data;
}

function parseJsonLoose(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function safeRefresh(refresh: () => Promise<RefreshResult>): Promise<RefreshResult> {
  try {
    return await refresh();
  } catch {
    return 'unavailable';
  }
}

async function fetchWithAuthRetry(
  fetchOnce: () => Promise<Response>,
  refresh: () => Promise<RefreshResult>
): Promise<Response> {
  const first = await fetchOnce();
  if (first.status !== 401) return first;
  const refreshed = await safeRefresh(refresh);
  return refreshed === 'ok' ? fetchOnce() : first;
}

function networkError(error: unknown, prefix: string): WorkflowRunsError {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return new WorkflowRunsError(0, RUNS_ERROR_CODE.aborted, `${prefix}已取消。`);
  }
  const detail = error instanceof Error ? error.message : String(error);
  return new WorkflowRunsError(0, RUNS_ERROR_CODE.network, `无法连接${prefix}：${detail}`);
}

async function throwStreamFailure(response: Response): Promise<never> {
  let body: unknown = null;
  try {
    body = parseJsonLoose(await response.text());
  } catch {
    body = null;
  }
  throw errorFromBody(response.status || 0, body, `事件流请求失败（HTTP ${response.status}）。`);
}

async function consumeEventStream(response: Response, options: StreamRunOptions): Promise<void> {
  const reader = (response.body as ReadableStream<Uint8Array>).getReader();
  const decoder = new TextDecoder('utf-8');
  const parser = createSseParser();
  let finished = false;

  const handleFrames = (frames: ReturnType<typeof parser.push>): void => {
    for (const frame of frames) {
      let parsed: unknown = null;
      try {
        parsed = frame.data ? JSON.parse(frame.data) : null;
      } catch {
        parsed = null;
      }
      options.onEvent({ id: frame.id, event: frame.event, data: frame.data }, parsed);
    }
  };

  try {
    for (;;) {
      // eslint-disable-next-line no-await-in-loop
      const { done, value } = await reader.read();
      if (done) break;
      if (value) handleFrames(parser.push(decoder.decode(value, { stream: true })));
      if (options.signal?.aborted) {
        finished = true;
        break;
      }
    }
    if (!finished) {
      const tail = decoder.decode();
      if (tail) handleFrames(parser.push(tail));
      handleFrames(parser.flush());
    }
  } catch (error) {
    if (options.signal?.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
      throw new WorkflowRunsError(0, RUNS_ERROR_CODE.aborted, '事件流已取消。');
    }
    const detail = error instanceof Error ? error.message : String(error);
    throw new WorkflowRunsError(0, RUNS_ERROR_CODE.streamFailed, `事件流中断：${detail}`);
  } finally {
    try {
      await reader.cancel();
    } catch {
      // 流已关闭/已取消时忽略
    }
  }
}

export function createWorkflowRunsTransport(deps: RunsTransportDeps = {}): WorkflowRunsTransport {
  const fetchImpl = deps.fetchImpl ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));
  const authorization = deps.authorization ?? getAuthorization;
  const baseURL = deps.baseURL ?? defaultBaseURL;
  const refresh = deps.refresh ?? defaultRefresh;
  const clientId = deps.clientId ?? String(import.meta.env.VITE_APP_CLIENT_ID || '');

  function buildHeaders(accept: string, withJson: boolean, lastEventId?: string): Record<string, string> {
    const headers: Record<string, string> = { Accept: accept };
    if (withJson) headers['Content-Type'] = 'application/json';
    const auth = authorization();
    if (auth) headers.Authorization = auth;
    if (clientId) headers.clientid = clientId;
    if (lastEventId) headers['Last-Event-ID'] = lastEventId;
    return headers;
  }

  async function send(path: string, init: RequestInit, signal?: AbortSignal): Promise<Response> {
    if (!signal) return fetchImpl(resolveUrl(baseURL(), path), init);
    return fetchImpl(resolveUrl(baseURL(), path), { ...init, signal });
  }

  async function requestJson<T>(path: string, init: RequestInit, options?: RunRequestOptions): Promise<T> {
    const doFetch = async (): Promise<Response> => {
      try {
        const headers = buildHeaders('application/json', init.body !== undefined);
        return await send(path, { ...init, headers }, options?.signal);
      } catch (error) {
        throw networkError(error, '运行服务');
      }
    };
    const response = await fetchWithAuthRetry(doFetch, refresh);
    const body = parseJsonLoose(await response.text());
    if (!response.ok) {
      throw errorFromBody(response.status, body, `运行接口请求失败（HTTP ${response.status}）。`);
    }
    return unwrapEnvelope(body) as T;
  }

  async function streamRun(runCode: string, options: StreamRunOptions): Promise<void> {
    const query = options.lastEventId ? `?lastEventId=${encodeURIComponent(options.lastEventId)}` : '';
    const path = `${runPath(runCode, '/events')}${query}`;
    const doFetch = async (): Promise<Response> => {
      try {
        return await send(
          path,
          { method: 'GET', headers: buildHeaders('text/event-stream', false, options.lastEventId), cache: 'no-store' },
          options.signal
        );
      } catch (error) {
        throw networkError(error, '事件流');
      }
    };
    const response = await fetchWithAuthRetry(doFetch, refresh);
    const contentType = response.headers?.get?.('content-type') || '';
    if (!response.ok || !response.body || !contentType.includes('text/event-stream')) {
      await throwStreamFailure(response);
    }
    await consumeEventStream(response, options);
  }

  return {
    async createRun(body: CreateRunBody, options?: RunRequestOptions): Promise<WireRunView> {
      return requestJson<WireRunView>(
        '/workai/assistant/runs',
        { method: 'POST', body: JSON.stringify(body) },
        options
      );
    },

    async getRun(runCode: string, options?: RunRequestOptions): Promise<WireRunView> {
      return requestJson<WireRunView>(runPath(runCode), { method: 'GET' }, options);
    },

    async confirmRun(runCode: string, body: ConfirmRunBody, options?: RunRequestOptions): Promise<WireRunView> {
      return requestJson<WireRunView>(
        runPath(runCode, '/confirm'),
        { method: 'POST', body: JSON.stringify(body) },
        options
      );
    },

    async cancelRun(runCode: string, body: CancelRunBody, options?: RunRequestOptions): Promise<WireRunView> {
      return requestJson<WireRunView>(
        runPath(runCode, '/cancel'),
        { method: 'POST', body: JSON.stringify(body) },
        options
      );
    },

    async retryRun(runCode: string, options?: RunRequestOptions): Promise<WireRunView> {
      return requestJson<WireRunView>(runPath(runCode, '/retry'), { method: 'POST', body: '{}' }, options);
    },

    async approveApproval(approvalId: string, options?: RunRequestOptions): Promise<Record<string, unknown>> {
      return requestJson<Record<string, unknown>>(
        `/workai/my/approvals/${encodeURIComponent(approvalId)}/approve`,
        { method: 'POST' },
        options
      );
    },

    async rejectApproval(
      approvalId: string,
      reason: string,
      options?: RunRequestOptions
    ): Promise<Record<string, unknown>> {
      return requestJson<Record<string, unknown>>(
        `/workai/my/approvals/${encodeURIComponent(approvalId)}/reject`,
        { method: 'POST', body: JSON.stringify({ reason: reason ?? '' }) },
        options
      );
    },

    streamRun
  };
}

export const workflowRunsTransport: WorkflowRunsTransport = createWorkflowRunsTransport();
