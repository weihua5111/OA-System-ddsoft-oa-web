/**
 * WorkAi 对话接口客户端。
 *
 * 设计要点：
 * - 普通接口（模型目录）走统一 request 层，沿用鉴权与错误归一化；
 * - 流式对话走 POST + fetch 读流。**不能用 EventSource**：EventSource 只支持 GET
 *   且不能自定义 Header，无法带 Authorization，也传不了历史消息这样的长请求体。
 * - 密钥永远不进前端：这里只传 providerKey / modelKey，凭证在后端环境变量里。
 */
import { request } from '@/service/request';
import { getAuthorization } from '@/service/request/shared';
import { getServiceBaseURL } from '@/utils/service';

/** 后端下发的可用模型（不含任何凭证字段） */
export interface WorkAiModel {
  /** 「供应商键:模型名」，回传给后端用于精确选模型 */
  key: string;
  /** 展示名 */
  label: string;
  /** 供应商键 */
  providerKey: string;
  /** 供应商展示名 */
  providerName: string;
  /** 说明（当前放的是真实模型名） */
  description: string;
  /** 是否可用 */
  available: boolean;
}

/** 一条历史消息 */
export interface WorkAiHistoryMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

/** 对话请求体 */
export interface WorkAiChatBody {
  conversationId?: string;
  providerKey?: string;
  modelKey?: string;
  content: string;
  history: WorkAiHistoryMessage[];
  skillLabel?: string;
}

/** SSE 事件回调；每个事件都对应后端一类事件名 */
export interface WorkAiStreamHandlers {
  onMeta?: (meta: { conversationId?: string; providerKey?: string; modelKey?: string; requestId?: string }) => void;
  onDelta: (text: string) => void;
  onReasoning?: (text: string) => void;
  onUsage?: (usage: { promptTokens: number; completionTokens: number; totalTokens: number; known: boolean }) => void;
  /** 后端明确给出错误码与文案（未配置、繁忙、上游失败等） */
  onError?: (error: { code: string; message: string; retryable: boolean }) => void;
  onDone?: (finishReason: string) => void;
}

/** 后端业务错误码（与 WbErrorCode 对齐，前端据此给不同引导） */
export const WORKAI_ERROR_CODE = {
  providerUnconfigured: 'AI_PROVIDER_UNCONFIGURED',
  busy: 'AI_BUSY',
  timeout: 'AI_TIMEOUT',
  upstream: 'AI_UPSTREAM_ERROR',
  invalidRequest: 'AI_INVALID_REQUEST',
  aborted: 'AI_ABORTED',
  internal: 'AI_INTERNAL_ERROR'
} as const;

/** 拉取可用模型列表 */
export async function fetchWorkAiModels(): Promise<WorkAiModel[]> {
  const { data, error } = await request<WorkAiModel[]>({ url: '/workai/models', method: 'get' });
  if (error) throw error instanceof Error ? error : new Error(String(error));
  return data ?? [];
}

/** 拼出后端绝对地址（与 request 层用同一套 base 解析，避免 dev 代理与生产部署两套口径） */
function resolveUrl(path: string): string {
  // 入参断言成 getServiceBaseURL 自己的形参类型，与 request / page-metric 层同一写法，
  // 避免和全局 Env 命名空间声明打架（本仓 ImportMetaEnv 与 Env.ImportMeta 是两个类型）。
  const { baseURL } = getServiceBaseURL(import.meta.env as unknown as Parameters<typeof getServiceBaseURL>[0]);
  const root = baseURL.endsWith('/') ? baseURL.slice(0, -1) : baseURL;
  return `${root}${path.startsWith('/') ? path : `/${path}`}`;
}

/** 解析一段 SSE 文本块：可能是 `event:xxx\ndata:{...}`，也可能只有 data */
function parseFrame(block: string): { event: string; data: string } | null {
  let event = 'message';
  const dataLines: string[] = [];
  for (const rawLine of block.split('\n')) {
    const line = rawLine.trimEnd();
    // 空行与 `:` 注释行不携带数据，直接跳过（不能用 continue 之外的写法绕开 ESLint no-continue）
    if (line && !line.startsWith(':')) {
      if (line.startsWith('event:')) {
        event = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }
  }
  if (!dataLines.length) return null;
  return { event, data: dataLines.join('\n') };
}

/**
 * 发起流式对话。
 *
 * 返回 Promise 在流正常结束（收到 done）或出错时 resolve/reject；
 * 调用方用 AbortSignal 实现「停止生成」——abort 会让后端在下一帧检测到断开并停止上游推理。
 */
export async function streamWorkAiChat(
  body: WorkAiChatBody,
  handlers: WorkAiStreamHandlers,
  signal: AbortSignal
): Promise<void> {
  // 鉴权头复用 request 层的 getAuthorization（Bearer + 会话 token），
  // 不自己拼——token 存储方式一改，这里不会漏改
  const authorization = getAuthorization();
  const headers: Record<string, string> = {
    Accept: 'text/event-stream',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-cache'
  };
  if (authorization) headers.Authorization = authorization;

  const response = await fetch(resolveUrl('/workai/chat/stream'), {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal
  });

  // 后端把业务失败也放进 SSE 的 error 事件；这里只兜住「连流都没建立」的情况
  if (!response.ok || !response.body) {
    throw new Error(`对话请求失败 (${response.status})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let finished = false;

  /**
   * 找下一个事件块边界。
   *
   * 兼容 LF 与 CRLF：Spring 自己写的是 `\n`，但经过某些网关/代理后可能被改写成 `\r\n\r\n`，
   * 只认 `\n\n` 会让整条流到结束时被当成一帧，JSON 解析失败后一个字都渲染不出来。
   */
  const findBoundary = () => {
    const lf = buffer.indexOf('\n\n');
    const crlf = buffer.indexOf('\r\n\r\n');
    if (lf < 0 && crlf < 0) return null;
    if (crlf >= 0 && (lf < 0 || crlf < lf)) return { index: crlf, length: 4 };
    return { index: lf, length: 2 };
  };

  /** 处理已收到的缓冲区：按空行切事件块，派发并返回是否应结束流 */
  const drainBuffer = () => {
    let boundary = findBoundary();
    while (boundary) {
      const block = buffer.slice(0, boundary.index);
      buffer = buffer.slice(boundary.index + boundary.length);
      const frame = parseFrame(block);
      if (frame && dispatchFrame(frame, handlers) === 'done') {
        finished = true;
        return;
      }
      boundary = findBoundary();
    }
  };

  /**
   * 递归读取下一块（而不是 while + await）：
   * 仓库 ESLint 禁止循环内 await（no-await-in-loop），读流的天然写法会踩到，
   * 用「读完一块再递归下一块」表达同样的顺序语义。
   */
  const pump = async (): Promise<void> => {
    const { done, value } = await reader.read();
    if (done || finished) return;
    buffer += decoder.decode(value, { stream: true });
    drainBuffer();
    if (finished) return;
    await pump();
  };

  await pump();

  // 收尾：处理没有以空行结束的最后一块
  const tail = parseFrame(buffer);
  if (tail && !finished) dispatchFrame(tail, handlers);

  // 收到 done 就主动释放读取端：不必等上游把连接关掉，也避免连接在浏览器里挂到下个页面
  if (finished) {
    try {
      await reader.cancel();
    } catch {
      // 连接已关闭属正常，无需处理
    }
  }
}

/** 分发单个 SSE 事件；返回 done 表示流可以结束 */
function dispatchFrame(frame: { event: string; data: string }, handlers: WorkAiStreamHandlers): 'done' | undefined {
  let payload: any;
  try {
    payload = frame.data ? JSON.parse(frame.data) : {};
  } catch {
    // 单帧坏掉不中断整轮：跳过即可，后续帧仍可继续渲染
    return undefined;
  }
  switch (frame.event) {
    case 'meta':
      handlers.onMeta?.(payload);
      return undefined;
    case 'delta':
      handlers.onDelta(payload.text ?? '');
      return undefined;
    case 'reasoning':
      handlers.onReasoning?.(payload.text ?? '');
      return undefined;
    case 'usage':
      handlers.onUsage?.(payload);
      return undefined;
    case 'error':
      handlers.onError?.({
        code: payload.code ?? WORKAI_ERROR_CODE.internal,
        message: payload.message ?? '对话失败',
        retryable: Boolean(payload.retryable)
      });
      return 'done';
    case 'done':
      handlers.onDone?.(payload.finishReason ?? '');
      return 'done';
    default:
      return undefined;
  }
}
