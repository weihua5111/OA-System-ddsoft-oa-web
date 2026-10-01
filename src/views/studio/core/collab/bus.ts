/**
 * 协作发送口。远程写入期间不回声。
 * 20260920-chenweihua
 */

import { ref } from 'vue';
import { nextId } from '../id';
import type { CollabOp } from './apply';

type Sink = (op: CollabOp) => void;
type PresenceSink = (x: number, y: number) => void;
type ViewSink = (x: number, y: number, zoom: number, pageId: string) => void;

let sink: Sink | null = null;
let presenceSink: PresenceSink | null = null;
let viewSink: ViewSink | null = null;
let applying = 0;
let knownSeq = 0;

export const collabRole = ref('editor');

export function setCollabRole(role: string) {
  if (role === 'owner' || role === 'editor' || role === 'commenter' || role === 'viewer') {
    collabRole.value = role;
  }
}

export function bindCollabSink(next: Sink | null) {
  sink = next;
}

export function bindPresenceSink(next: PresenceSink | null) {
  presenceSink = next;
}

export function bindViewSink(next: ViewSink | null) {
  viewSink = next;
}

export function setCollabSeq(seq: number, force = false) {
  if (force || seq > knownSeq) knownSeq = seq;
}

/** 换项目或重连前清零，避免沿用旧序号。20260920-chenweihua */
export function resetCollabSeq(seq = 0) {
  knownSeq = Math.max(0, seq);
}

export function collabSeq(): number {
  return knownSeq;
}

export function isCollabApplying(): boolean {
  return applying > 0;
}

export function runCollabRemote<T>(fn: () => T): T {
  applying += 1;
  try {
    return fn();
  } finally {
    applying -= 1;
  }
}

/**
 * 发一条协作 op，返回本次的 clientOpId。
 *
 * 20261001-chenweihua：返回值是给「拒收回退」用的 —— 调用方（整页重放）要记下这批 id，
 * 万一重放本身又被拒，靠它对上号、不再反复重放，避免与服务端来回拉锯。
 * 远程写入期间 / 未连接时返回空串，表示这条 op 没有真正发出去。
 */
export function emitCollab(kind: string, pageId: string, payload: Record<string, unknown>): string {
  if (applying > 0 || !sink) return '';
  const clientOpId = nextId('op');
  sink({
    clientOpId,
    baseSeq: knownSeq,
    pageId,
    kind,
    payload
  });
  return clientOpId;
}

export function emitPresence(x: number, y: number) {
  presenceSink?.(x, y);
}

export function emitView(x: number, y: number, zoom: number, pageId: string) {
  viewSink?.(x, y, zoom, pageId);
}
