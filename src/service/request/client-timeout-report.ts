/**
 * 客户端超时上报。
 *
 * 全局提示做了节流：一轮故障里多条请求超时只弹一条提示，但排查需要每一条超时都有记录。
 * 上报因此与提示解耦——判定为超时的请求逐条落库，提示仍然只弹一次。
 *
 * 上报走原生 fetch + keepalive，不经 axios：否则上报失败会再次进入 onError，
 * 形成「超时 -> 上报超时 -> 再上报」的放大链。上报失败时暂存本地，
 * 后端恢复（backend:ready / online / 下一次成功请求）后补报，避免后端重启窗口内的证据丢失。
 */

import { getAuthorization } from '@/service/request/shared';
import { getServiceBaseURL } from '@/utils/service';

const REPORT_PATH = '/monitor/slow/timeout/report';
const PENDING_KEY = 'oa_client_timeout_pending';
const MAX_PENDING = 50;

const isHttpProxy = import.meta.env.DEV && import.meta.env.VITE_HTTP_PROXY === 'Y';
const { baseURL } = getServiceBaseURL(
  import.meta.env as unknown as Parameters<typeof getServiceBaseURL>[0],
  isHttpProxy
);

/** 客户端证据的事件类型：普通超时与「后台未响应/等待重启」分开，便于管控台按根因区分 */
export type ClientTimeoutEventType = 'TIMEOUT' | 'BACKEND_DOWN' | 'BACKEND_RECOVERED' | 'BACKEND_STILL_DOWN';

export interface ClientTimeoutReport {
  /** 与原始请求 X-Trace-Id 同源，后端慢日志/应用日志可用它关联同一次请求 */
  traceId: string;
  uri: string;
  httpMethod: string;
  /** 默认 TIMEOUT；后台等待类事件由 backend-watch 显式指定 */
  eventType?: ClientTimeoutEventType;
  /** 事件补充证据：探活次数、等待时长、恢复结论等 */
  detail?: string;
  waitedMs?: number;
  timeoutMs?: number;
  elapsedMs?: number;
  errorCode?: string;
  message?: string;
  pagePath?: string;
  pageTitle?: string;
  /** Resource Timing 拆分结果：排队 / 等待 / 下载 */
  breakdown?: string | null;
  device?: string;
  viewport?: string;
  clientTime?: string;
  /** 待上报批次里的时间，补报时保留原始发生时刻 */
  reportedAt?: string;
}

let recoveryListenerBound = false;
let pendingHintChecked = false;
let hasPending = false;

/** 32 位无横线 ID，与后端 TraceContext 的 traceId 格式保持一致 */
export function newClientTraceId(): string {
  try {
    const native = globalThis.crypto?.randomUUID?.();
    if (native) return native.replace(/-/g, '');
  } catch {
    // 非安全上下文下 crypto 可能不可用，走下面的兜底
  }
  return `${Date.now().toString(16).padStart(12, '0')}${Math.random().toString(16).slice(2, 20)}`.slice(0, 32);
}

/** 请求失败与后台等待事件共用的浏览器上下文，避免两处各自拼一套字段 */
export function browserEvidenceBase() {
  const width = window.innerWidth;
  let device = 'desktop';
  if (width <= 768) {
    device = 'mobile';
  } else if (width <= 1024) {
    device = 'tablet';
  }
  return {
    pagePath: window.location.pathname,
    pageTitle: document.title,
    device,
    viewport: `${width}x${window.innerHeight}`,
    clientTime: new Date().toISOString()
  };
}

/** 只保留路径和少量分页参数，避免把 token / 业务标识写进日志 */
export function safeUri(raw: string | undefined): string {
  if (!raw) return '';
  try {
    const url = new URL(raw, window.location.origin);
    const keys = ['pageNum', 'pageSize', 'current', 'size', 'id'];
    const picked: string[] = [];
    keys.forEach(key => {
      const value = url.searchParams.get(key);
      if (value && /^\d{1,12}$/.test(value)) picked.push(`${key}=${value}`);
    });
    return `${url.pathname}${picked.length ? `?${picked.join('&')}` : ''}`.slice(0, 500);
  } catch {
    return raw.split('?')[0].slice(0, 500);
  }
}

/** 从 Resource Timing 里找这条请求的分段；被 abort 的请求 responseStart 常为 0 */
export function breakdownOf(rawUrl: string | undefined): string | null {
  if (!rawUrl || typeof performance === 'undefined') return null;
  try {
    const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    const target = entries
      .filter(entry => entry.name.includes(rawUrl) && entry.startTime > performance.now() - 60000)
      .sort((a, b) => b.startTime - a.startTime)[0];
    if (!target) return null;
    const queue = target.requestStart > 0 ? Math.max(0, target.requestStart - target.startTime) : 0;
    const ttfb = target.responseStart > 0 ? Math.max(0, target.responseStart - target.requestStart) : target.duration;
    const download = target.responseStart > 0 ? Math.max(0, target.responseEnd - target.responseStart) : 0;
    return `排队 ${Math.round(queue)}ms / 等待 ${Math.round(ttfb)}ms / 下载 ${Math.round(download)}ms`;
  } catch {
    return null;
  }
}

function readPending(): ClientTimeoutReport[] {
  pendingHintChecked = true;
  try {
    const raw = window.localStorage.getItem(PENDING_KEY);
    if (!raw) {
      hasPending = false;
      return [];
    }
    const parsed = JSON.parse(raw) as ClientTimeoutReport[];
    hasPending = Array.isArray(parsed) && parsed.length > 0;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    hasPending = false;
    return [];
  }
}

function writePending(list: ClientTimeoutReport[]) {
  hasPending = list.length > 0;
  pendingHintChecked = true;
  try {
    if (list.length) {
      window.localStorage.setItem(PENDING_KEY, JSON.stringify(list.slice(-MAX_PENDING)));
    } else {
      window.localStorage.removeItem(PENDING_KEY);
    }
  } catch {
    // 隐私模式 / 存储配额满：放弃暂存，绝不影响用户操作
  }
}

async function send(record: ClientTimeoutReport): Promise<boolean> {
  const authorization = getAuthorization();
  // 20261122-chenweihua：token 未就绪（自动登录完成前/未登录）时不发请求——
  // 该接口需要鉴权，裸发必然 401 徒增控制台报错；返回 false 走暂存，登录后补报。
  if (!authorization) return false;
  try {
    const response = await fetch(`${baseURL}${REPORT_PATH}`, {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        ...(authorization ? { Authorization: authorization } : {})
      },
      body: JSON.stringify(record)
    });
    return response.ok;
  } catch {
    return false;
  }
}

function bindRecovery() {
  if (recoveryListenerBound || typeof window === 'undefined') return;
  recoveryListenerBound = true;
  window.addEventListener('backend:ready', () => {
    flushPendingClientTimeouts().catch(() => {});
  });
  window.addEventListener('online', () => {
    flushPendingClientTimeouts().catch(() => {});
  });
}

/** 上报一条超时；发不出去就暂存，等后端恢复后补报 */
export function reportClientTimeout(record: ClientTimeoutReport) {
  bindRecovery();
  const payload = { ...record, reportedAt: record.reportedAt || new Date().toISOString() };
  const keepForRetry = () => writePending([...readPending(), payload]);

  send(payload)
    .then(ok => {
      if (!ok) keepForRetry();
    })
    .catch(keepForRetry);
}

/** 补报本地暂存的超时记录；成功的出队，失败的继续留着 */
export async function flushPendingClientTimeouts() {
  if (pendingHintChecked && !hasPending) return;
  // 20261122-chenweihua：未登录不补报（登录前的成功响应也会触发本函数），
  // 记录保留在本地，等登录后下一次成功请求再触发补报，避免整批 401。
  if (!getAuthorization()) return;
  const pending = readPending();
  if (!pending.length) return;

  const failed: ClientTimeoutReport[] = [];
  for (const record of pending) {
    // 补报刻意串行：后端刚恢复时不能一次性并发打满，否则又把恢复窗口冲垮
    // eslint-disable-next-line no-await-in-loop
    const ok = await send(record);
    if (!ok) failed.push(record);
  }
  writePending(failed);
}
