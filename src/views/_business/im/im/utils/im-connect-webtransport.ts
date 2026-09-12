/**
 * IM WebTransport 建连 + 入站流泵
 */
import { consumeWtTextFrames, encodeWtPayload } from '@/views/_business/im/im/utils/im-wt-frame';

export type ImWebTransportConnectHooks = {
  getBaseUrl: () => string | undefined;
  getToken: () => string;
  beforeCreate?: () => void;
  onTransport: (transport: any | null, writer: WritableStreamDefaultWriter<Uint8Array> | null) => void;
  onMessage: (data: unknown) => void;
  onOpen: () => void;
  onClosed: () => void;
  onFailure: () => void;
  log?: (...args: unknown[]) => void;
  warn?: (...args: unknown[]) => void;
};

export function isWebTransportAvailable(baseUrl?: string): boolean {
  return Boolean(baseUrl?.trim()) && typeof (globalThis as any).WebTransport !== 'undefined';
}

export function buildWebTransportUrl(base: string, token: string): string {
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}token=${encodeURIComponent(token)}`;
}

/** 读取一条 readable，按行 JSON 拆包并回调 */
export async function pumpWtReadableStream(
  readable: ReadableStream<Uint8Array>,
  onMessage: (data: unknown) => void,
  onEnd?: (err?: unknown) => void
): Promise<void> {
  const reader = readable.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const { nextBuffer, messages } = consumeWtTextFrames(buf, decoder.decode(value, { stream: true }));
      buf = nextBuffer;
      for (const msg of messages) {
        onMessage(msg);
      }
    }
  } catch (e) {
    onEnd?.(e);
  }
}

export async function pumpWtIncomingUniStreams(
  transport: any,
  onMessage: (data: unknown) => void,
  onEnd?: (err?: unknown) => void
): Promise<void> {
  try {
    const reader = transport.incomingUnidirectionalStreams.getReader();
    while (true) {
      const { value: stream, done } = await reader.read();
      if (done) break;
      if (stream) {
        void pumpWtReadableStream(stream, onMessage, onEnd);
      }
    }
  } catch (e) {
    onEnd?.(e);
  }
}

export async function pumpWtIncomingBidiStreams(
  transport: any,
  onMessage: (data: unknown) => void,
  onEnd?: (err?: unknown) => void
): Promise<void> {
  try {
    const reader = transport.incomingBidirectionalStreams.getReader();
    while (true) {
      const { value: stream, done } = await reader.read();
      if (done) break;
      if (stream?.readable) {
        void pumpWtReadableStream(stream.readable, onMessage, onEnd);
      }
    }
  } catch (e) {
    onEnd?.(e);
  }
}

export async function writeWtPayload(
  writer: WritableStreamDefaultWriter<Uint8Array> | null | undefined,
  payload: string
): Promise<boolean> {
  if (!writer) return false;
  try {
    await writer.write(encodeWtPayload(payload));
    return true;
  } catch {
    return false;
  }
}

/** 建立 WebTransport；成功返回 true */
export async function connectImWebTransport(hooks: ImWebTransportConnectHooks): Promise<boolean> {
  const base = hooks.getBaseUrl()?.trim();
  if (!isWebTransportAvailable(base)) {
    return false;
  }
  const token = hooks.getToken();
  if (!token) {
    hooks.warn?.('[IM WT] 无 token，跳过 WebTransport');
    return false;
  }

  hooks.beforeCreate?.();
  try {
    const url = buildWebTransportUrl(base!, token);
    const transport = new (globalThis as any).WebTransport(url);
    await transport.ready;

    let writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
    try {
      const stream = await transport.createBidirectionalStream();
      writer = stream.writable.getWriter();
      void pumpWtReadableStream(stream.readable, hooks.onMessage, e => hooks.log?.('[IM WT] stream end:', e));
    } catch (e) {
      hooks.warn?.('[IM WT] 双向流创建失败，仍尝试收包:', e);
    }

    hooks.onTransport(transport, writer);
    void pumpWtIncomingUniStreams(transport, hooks.onMessage, e => hooks.log?.('[IM WT] stream end:', e));
    void pumpWtIncomingBidiStreams(transport, hooks.onMessage, e => hooks.log?.('[IM WT] stream end:', e));

    transport.closed
      .then(() => {
        hooks.warn?.('[IM WT] 连接关闭');
        hooks.onClosed();
      })
      .catch(() => {});

    hooks.onOpen();
    hooks.log?.('[IM WT] WebTransport 已连接');
    return true;
  } catch (e) {
    hooks.warn?.('[IM WT] 连接失败，将降级 WebSocket:', e);
    hooks.onTransport(null, null);
    hooks.onFailure();
    return false;
  }
}
