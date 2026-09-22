/**
 * 事件调试日志（文档 34 §10.7 / E7-T14）。
 *
 * 意图：预览触发写环形缓冲；只用单调序号，不用 Date/random。
 * 20260923-chenweihua
 */

import type { EventAction, EventTrigger } from '../../types/event';

export interface EventLogEntry {
  /** 单调触发序号（全局，跨页递增） */
  seq: number;
  kind: 'page' | 'node';
  trigger: EventTrigger | string;
  nodeId?: string;
  actionTypes: string[];
  /** 触发后变量快照 */
  variables: Record<string, string | number | boolean>;
}

const CAP = 200;
let seqCursor = 0;
const buffer: EventLogEntry[] = [];
const listeners = new Set<() => void>();

function notify(): void {
  for (const fn of listeners) fn();
}

export function snapshotVariables(
  map: ReadonlyMap<string, string | number | boolean>
): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  map.forEach((v, k) => {
    out[k] = v;
  });
  return out;
}

export function actionTypeList(actions: readonly EventAction[]): string[] {
  return actions.map(a => a.type);
}

/**
 * 追加一条日志。返回序号。满则丢最早。
 */
export function pushEventLog(
  partial: Omit<EventLogEntry, 'seq'>
): number {
  seqCursor += 1;
  const entry: EventLogEntry = { seq: seqCursor, ...partial };
  buffer.push(entry);
  if (buffer.length > CAP) buffer.shift();
  notify();
  return seqCursor;
}

export function clearEventLog(): void {
  buffer.length = 0;
  notify();
}

export function listEventLog(): readonly EventLogEntry[] {
  return buffer;
}

export function eventLogSeq(): number {
  return seqCursor;
}

/** 面板订阅；返回取消函数 */
export function subscribeEventLog(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** 单测复位 */
export function resetEventLogForTest(): void {
  seqCursor = 0;
  buffer.length = 0;
  listeners.clear();
}
