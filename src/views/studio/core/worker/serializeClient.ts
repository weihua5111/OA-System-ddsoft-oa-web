/**
 * 序列化 Worker 单例客户端（文档 11 D19.15 / P2-T38-01）。
 * 与 boolClient 同口径：常驻单例、按 id 回包。
 * 20260923-chenweihua
 */

interface Response {
  id: number;
  result?: string;
  error?: string;
}

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (v: string) => void; reject: (e: Error) => void }>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./serialize.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event: MessageEvent<Response>) => {
    const slot = pending.get(event.data.id);
    if (!slot) return;
    pending.delete(event.data.id);
    if (event.data.error) slot.reject(new Error(event.data.error));
    else if (typeof event.data.result === 'string') slot.resolve(event.data.result);
    else slot.reject(new Error('serialize worker: empty result'));
  };
  worker.onerror = event => {
    const err = new Error(event.message || 'serialize worker error');
    for (const slot of pending.values()) slot.reject(err);
    pending.clear();
  };
  return worker;
}

/** 在 Worker 内 JSON.stringify；失败抛错。 */
export function stringifyOffthread(value: unknown): Promise<string> {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ id, value });
  });
}
