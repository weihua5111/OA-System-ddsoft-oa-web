/**
 * WebTransport 文本帧缓冲拆包（按行 JSON）
 */

/** 将 chunk 并入缓冲，返回剩余缓冲与已解析出的 JSON 对象 */
export function consumeWtTextFrames(buffer: string, chunk: string): { nextBuffer: string; messages: unknown[] } {
  let buf = buffer + chunk;
  const messages: unknown[] = [];
  const parts = buf.split('\n');
  buf = parts.pop() || '';

  for (const part of parts) {
    const text = part.trim();
    if (!text) continue;
    try {
      messages.push(JSON.parse(text));
    } catch {
      // 与历史行为一致：尝试与剩余缓冲拼接再解析
      try {
        messages.push(JSON.parse(buf ? text + buf : text));
      } catch {
        /* 非 JSON 忽略 */
      }
    }
  }

  const trimmed = buf.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      messages.push(JSON.parse(trimmed));
      buf = '';
    } catch {
      /* 继续缓冲 */
    }
  }

  return { nextBuffer: buf, messages };
}

export function encodeWtPayload(payload: string): Uint8Array {
  return new TextEncoder().encode(`${payload}\n`);
}
