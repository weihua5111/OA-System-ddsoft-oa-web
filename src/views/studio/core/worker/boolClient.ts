/**
 * 布尔 Worker 单例客户端（文档 07 §1.4.5）。
 * 预估点数超阈值才走这里；创建一次后常驻。
 * 20260918-chenweihua
 */

import type { BoolOp, ComponentSchema, VectorNode } from '../../types/schema';

interface Response {
  id: number;
  result: VectorNode | null;
  error?: string;
}

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (v: VectorNode | null) => void; reject: (e: Error) => void }>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./bool.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event: MessageEvent<Response>) => {
    const slot = pending.get(event.data.id);
    if (!slot) return;
    pending.delete(event.data.id);
    if (event.data.error) slot.reject(new Error(event.data.error));
    else slot.resolve(event.data.result);
  };
  return worker;
}

export function booleanOperateOffthread(
  nodes: ComponentSchema[],
  op: BoolOp,
  tol?: number
): Promise<VectorNode | null> {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ id, nodes, op, tol });
  });
}
