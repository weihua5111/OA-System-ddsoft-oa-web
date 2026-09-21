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

export function emitCollab(kind: string, pageId: string, payload: Record<string, unknown>) {
  if (applying > 0 || !sink) return;
  sink({
    clientOpId: nextId('op'),
    baseSeq: knownSeq,
    pageId,
    kind,
    payload
  });
}

export function emitPresence(x: number, y: number) {
  presenceSink?.(x, y);
}

export function emitView(x: number, y: number, zoom: number, pageId: string) {
  viewSink?.(x, y, zoom, pageId);
}
