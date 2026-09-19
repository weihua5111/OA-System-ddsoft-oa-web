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

self.onmessage = (event: MessageEvent<Request>) => {
  const msg = event.data;
  try {
    const result = booleanOperate(msg.nodes, msg.op, { tol: msg.tol });
    const res: Response = { id: msg.id, result };
    self.postMessage(res);
  } catch (err) {
    const res: Response = { id: msg.id, result: null, error: err instanceof Error ? err.message : 'bool worker' };
    self.postMessage(res);
  }
};
