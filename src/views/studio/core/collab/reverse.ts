/**
 * 撤销/重做：由页面快照差分生成字段级协作操作，禁止整页 components。
 * 20260920-chenweihua
 */

import type { CommentPin, ComponentSchema } from '../../types';
import { type PageEditSnapshot, cloneValue } from '../historySnapshot';

export interface CollabEmitOp {
  kind: string;
  payload: Record<string, unknown>;
}

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * 从 from 态切到 to 态要发的操作。
 * 节点有改动时用删后插：style/props 合并语义无法可靠回退已删键。
 */
export function reverseCollabOps(from: PageEditSnapshot, to: PageEditSnapshot): CollabEmitOp[] {
  const ops: CollabEmitOp[] = [];
  const fromMap = new Map(from.components.map(node => [node.id, node]));
  const toMap = new Map(to.components.map(node => [node.id, node]));

  const removed: string[] = [];
  for (const id of fromMap.keys()) {
    if (!toMap.has(id)) removed.push(id);
  }
  if (removed.length > 0) ops.push({ kind: 'node.delete', payload: { ids: removed } });

  for (const [id, node] of toMap) {
    const prev = fromMap.get(id);
    if (!prev) {
      ops.push({ kind: 'node.upsert', payload: { node: cloneValue(node) } });
      continue;
    }
    if (sameJson(prev, node)) continue;
    ops.push({ kind: 'node.delete', payload: { ids: [id] } });
    ops.push({ kind: 'node.upsert', payload: { node: cloneValue(node) as ComponentSchema } });
  }

  if (!sameJson(from.guides ?? [], to.guides ?? [])) {
    ops.push({ kind: 'page.patch', payload: { fields: { guides: cloneValue(to.guides ?? []) } } });
  }
  if (!sameJson(from.background, to.background)) {
    ops.push({ kind: 'page.patch', payload: { fields: { background: cloneValue(to.background) } } });
  }

  // 页面事件 / 变量：旧快照缺字段时不发（与 comments 同约定）。
  // 清空要发 null 而不是 undefined —— JSON 序列化会丢掉 undefined 键，对端收不到「删」，
  // 服务端也只会当这条 op 没提过该字段。20260923-chenweihua / 20260929-chenweihua
  if (from.events !== undefined && to.events !== undefined && !sameJson(from.events, to.events)) {
    ops.push({
      kind: 'page.patch',
      payload: { fields: { events: to.events.length ? cloneValue(to.events) : null } }
    });
  }
  if (from.variables !== undefined && to.variables !== undefined && !sameJson(from.variables, to.variables)) {
    ops.push({
      kind: 'page.patch',
      payload: { fields: { variables: to.variables.length ? cloneValue(to.variables) : null } }
    });
  }

  // 旧快照无 comments 时不碰评论，与 history 约定一致
  if (from.comments !== undefined && to.comments !== undefined) {
    const fromPins = new Map((from.comments as CommentPin[]).map(pin => [pin.id, pin]));
    const toPins = new Map((to.comments as CommentPin[]).map(pin => [pin.id, pin]));
    for (const id of fromPins.keys()) {
      if (!toPins.has(id)) ops.push({ kind: 'comment.delete', payload: { id } });
    }
    for (const [id, pin] of toPins) {
      const prev = fromPins.get(id);
      if (!prev || !sameJson(prev, pin)) {
        ops.push({ kind: 'comment.upsert', payload: { pin: cloneValue(pin) } });
      }
    }
  }

  return ops;
}
