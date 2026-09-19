/**
 * 布尔点数预估与是否降级 Worker（文档 07 §1.4.5）。
 * 20260918-chenweihua
 */

import { BOOL_WORKER_POINT_LIMIT } from '../constants';
import type { ComponentSchema, VectorNode } from '../../types/schema';

/** 预估展平点数：锚点数 × 8；非 vector 按椭圆上界 64 */
export function estimateBoolPoints(nodes: ComponentSchema[]): number {
  let n = 0;
  for (const node of nodes) {
    if (node.type === 'vector') {
      const subs = (node as VectorNode).subPaths ?? [];
      for (const sub of subs) n += sub.anchors.length * 8;
    } else {
      n += 64;
    }
  }
  return n;
}

export function shouldOffloadBool(estimate: number): boolean {
  return estimate > BOOL_WORKER_POINT_LIMIT;
}
