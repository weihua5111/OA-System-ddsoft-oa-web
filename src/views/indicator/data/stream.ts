/**
 * 指标在线动态监测 — 实时推送通道
 *
 * 依赖：浏览器原生 fetch / ReadableStream（不引第三方库）
 * 被依赖：data/service.ts（DS.stream）
 * 约束：① 优先 SSE（服务端推送，需求书 FR-REFRESH-01），不可用时自动降级轮询，
 *       再不行降级演示推送，三档都对外暴露当前 transport，界面必须显性告知；
 *       ② SSE 用 fetch + ReadableStream 而不是 EventSource，因为 EventSource 不能带
 *          Authorization 头，而本系统的令牌在内存里（utils/auth/tokenStore）；
 *       ③ 组件卸载必须 close()，本模块内部统一登记定时器与 AbortController。
 */

export type StreamTransport = 'sse' | 'poll' | 'demo';

export interface StreamEvent {
  /** 事件类型：value=数值推送 / status=通道状态 */
  type: string;
  /** 订阅键 */
  key: string;
  /** 载荷 */
  payload: unknown;
  /** 推送时刻 */
  at: string;
}

export type StreamHandler = (event: StreamEvent) => void;

export interface StreamOptions {
  key: string;
  /** SSE 地址（完整 URL） */
  url: string;
  /** 鉴权令牌（SSE 请求头） */
  token?: string;
  handler: StreamHandler;
  /** 轮询兜底取数 */
  poll?: () => Promise<unknown>;
  /** 演示态模拟推送 */
  demo?: () => unknown;
  /** 轮询间隔（毫秒），默认 5000 */
  pollInterval?: number;
  /** 演示推送间隔（毫秒），默认 3000 */
  demoInterval?: number;
  /** 通道变化回调 */
  onTransport?: (transport: StreamTransport) => void;
}

export interface StreamHandle {
  close(): void;
  transport(): StreamTransport;
}

function stamp() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** 解析一段 SSE 报文，取出 data 字段并反序列化 */
function parseFrame(frame: string): unknown {
  const dataLines = frame
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.startsWith('data:'))
    .map(line => line.slice(5).trim());
  if (!dataLines.length) return null;
  const raw = dataLines.join('');
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

/** SSE 报文分隔符：规范允许 \n\n 与 \r\n\r\n，两种都要能断帧 */
function splitFrames(buffer: string) {
  const parts = buffer.split(/\r\n\r\n|\n\n|\r\r/);
  const rest = parts.pop() ?? '';
  return { frames: parts, rest };
}

/**
 * 打开一条实时通道。
 * api 模式：SSE → 轮询 → 关闭（无可用通道时交由界面提示）。
 * demo 模式：模拟推送。
 */
export function openStream(options: StreamOptions): StreamHandle {
  const { key, handler, onTransport } = options;
  let transport: StreamTransport = 'demo';
  let closed = false;
  let timer: number | undefined;
  let controller: AbortController | undefined;

  const emit = (type: string, payload: unknown) => {
    if (closed) return;
    handler({ type, key, payload, at: stamp() });
  };

  const setTransport = (t: StreamTransport) => {
    if (closed || transport === t) return;
    transport = t;
    onTransport?.(t);
  };

  const startPolling = () => {
    if (closed || !options.poll) return;
    setTransport('poll');
    const interval = options.pollInterval ?? 5000;
    let inFlight = false;
    const tick = async () => {
      // 上一轮还没回来就不再发一次，避免接口慢时请求堆叠
      if (closed || inFlight) return;
      inFlight = true;
      try {
        const data = await options.poll?.();
        emit('value', data);
      } catch {
        emit('status', { ok: false, message: '轮询取数失败' });
      } finally {
        inFlight = false;
      }
    };
    tick().catch(() => undefined);
    timer = window.setInterval(() => tick().catch(() => undefined), interval);
  };

  const startDemo = () => {
    if (closed || !options.demo) return;
    setTransport('demo');
    const interval = options.demoInterval ?? 3000;
    timer = window.setInterval(() => emit('value', options.demo?.()), interval);
  };

  const connectSse = async () => {
    controller = new AbortController();
    try {
      const res = await fetch(options.url, {
        method: 'GET',
        headers: {
          Accept: 'text/event-stream',
          ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
        },
        signal: controller.signal
      });
      if (!res.ok || !res.body) {
        startPolling();
        return;
      }
      setTransport('sse');
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      // eslint-disable-next-line no-constant-condition
      while (true) {
        // eslint-disable-next-line no-await-in-loop
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const { frames, rest } = splitFrames(buffer);
        buffer = rest;
        frames.forEach(frame => {
          const payload = parseFrame(frame);
          if (payload !== null) emit('value', payload);
        });
      }
      // 服务端正常结束：降级轮询，界面不中断
      startPolling();
    } catch {
      startPolling();
    }
  };

  if (options.demo) {
    startDemo();
  } else {
    connectSse().catch(() => undefined);
  }

  return {
    close() {
      closed = true;
      if (timer) window.clearInterval(timer);
      controller?.abort();
    },
    transport: () => transport
  };
}
