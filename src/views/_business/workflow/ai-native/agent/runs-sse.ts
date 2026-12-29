/**
 * 纯 SSE 帧解析器（无 DOM/网络依赖）：供 /workai/assistant/runs/{id}/events 适配层复用。
 * 支持 `id:` / `event:` / `data:` 多行、注释心跳（`: ping`）、CRLF/LF/CR 与分块边界。
 */

export interface SseFrame {
  id?: string;
  event?: string;
  data: string;
}

export interface SseParser {
  push(chunk: string): SseFrame[];
  flush(): SseFrame[];
}

interface PendingFrame {
  id?: string;
  event?: string;
  dataLines: string[];
}

function createPending(): PendingFrame {
  return { dataLines: [] };
}

export function createSseParser(): SseParser {
  let buffer = '';
  let pending = createPending();

  function dispatch(out: SseFrame[]): void {
    const hasContent = pending.dataLines.length > 0 || pending.event !== undefined;
    if (hasContent) {
      const frame: SseFrame = { data: pending.dataLines.join('\n') };
      if (pending.id !== undefined) frame.id = pending.id;
      if (pending.event !== undefined) frame.event = pending.event;
      out.push(frame);
    }
    pending = createPending();
  }

  function processLine(line: string, out: SseFrame[]): void {
    if (line === '') {
      dispatch(out);
      return;
    }
    if (line.startsWith(':')) return;
    const colon = line.indexOf(':');
    const field = colon >= 0 ? line.slice(0, colon) : line;
    let value = colon >= 0 ? line.slice(colon + 1) : '';
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'data') pending.dataLines.push(value);
    else if (field === 'event') pending.event = value;
    else if (field === 'id' && !value.includes('\u0000')) pending.id = value;
    // retry 等其余字段忽略
  }

  function drain(final: boolean): SseFrame[] {
    const out: SseFrame[] = [];
    let index = 0;
    for (;;) {
      const lf = buffer.indexOf('\n', index);
      const cr = buffer.indexOf('\r', index);
      let at = -1;
      if (lf >= 0 && cr >= 0) at = Math.min(lf, cr);
      else if (lf >= 0) at = lf;
      else if (cr >= 0) at = cr;
      if (at < 0) break;
      // 末尾孤立的 CR 可能是 CRLF 被分块截断：非 final 时留待下一块
      if (buffer[at] === '\r' && at === buffer.length - 1 && !final) break;
      const line = buffer.slice(index, at);
      const step = buffer[at] === '\r' && buffer[at + 1] === '\n' ? 2 : 1;
      index = at + step;
      processLine(line, out);
    }
    buffer = buffer.slice(index);
    if (final && buffer.length > 0) {
      processLine(buffer, out);
      buffer = '';
    }
    if (final) {
      dispatch(out);
      buffer = '';
    }
    return out;
  }

  return {
    push(chunk: string): SseFrame[] {
      if (!chunk) return [];
      buffer += chunk;
      return drain(false);
    },
    flush(): SseFrame[] {
      return drain(true);
    }
  };
}
