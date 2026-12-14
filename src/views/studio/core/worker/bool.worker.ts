/**
 * 布尔 Worker（文档 07 §1.4.5）。只做 flatten→clipper→simplify，不碰 Vue。
 * 20260918-chenweihua
 */

import { booleanOperate } from '../geom/bool';
import type { BoolOp, ComponentSchema, VectorNode } from '../../types/schema';

interface Request {
  id: number;
  nodes: ComponentSchema[];
  op: BoolOp;
  tol?: number;
}

interface Response {
  id: number;
  result: VectorNode | null;
  error?: string;
}

// Worker 全局：用显式形状收窄 globalThis（worker 里 globalThis 就是 self），
// 既避开 no-restricted-globals 的 'self'，也不依赖 tsconfig 是否引入 WebWorker lib
const workerCtx = globalThis as unknown as {
  onmessage: ((event: MessageEvent<Request>) => void) | null;
  postMessage: (message: Response) => void;
};

workerCtx.onmessage = (event: MessageEvent<Request>) => {
  const msg = event.data;
  try {
    const result = booleanOperate(msg.nodes, msg.op, { tol: msg.tol });
    const res: Response = { id: msg.id, result };
    workerCtx.postMessage(res);
  } catch (err) {
    const res: Response = { id: msg.id, result: null, error: err instanceof Error ? err.message : 'bool worker' };
    workerCtx.postMessage(res);
  }
};
