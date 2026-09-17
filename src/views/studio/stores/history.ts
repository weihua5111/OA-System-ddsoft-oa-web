/**
 * 20260918-chenweihua
 * 撤销/重做栈：双预算裁剪 + 事务合并。
 *
 * 依赖：core/historySnapshot、core/constants
 * 被依赖：stores/document.ts（push）、composables/useHistoryActions.ts（弹栈应用）
 * 约束：
 *   1. 本 store **只管理 past/future**，不调用 document —— 避免与 document 循环依赖；
 *   2. past/future 用 shallowRef + markRaw：深 reactive 会把快照变成 Proxy，
 *      撤销时 structuredClone 直接 DataCloneError；
 *   3. 新用户操作入栈清空 future。
 */

import { computed, markRaw, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import { HISTORY_MAX_BYTES, HISTORY_MAX_STEPS } from '../core/constants';
import {
  type HistoryEntry,
  type HistoryEntryInput,
  buildHistoryEntry,
  canMergeEntries,
  mergeIntoTop
} from '../core/historySnapshot';

export const useHistoryStore = defineStore('studio-history', () => {
  const past = shallowRef<HistoryEntry[]>([]);
  const future = shallowRef<HistoryEntry[]>([]);

  const canUndo = computed(() => past.value.length > 0);
  const canRedo = computed(() => future.value.length > 0);
  const undoCount = computed(() => past.value.length);
  const redoCount = computed(() => future.value.length);

  function totalBytes(entries: HistoryEntry[]): number {
    return entries.reduce((sum, entry) => sum + entry.bytes, 0);
  }

  function trimPastList(list: HistoryEntry[]): HistoryEntry[] {
    let next = list;
    while (next.length > HISTORY_MAX_STEPS) next = next.slice(1);
    while (next.length > 0 && totalBytes(next) > HISTORY_MAX_BYTES) next = next.slice(1);
    return next;
  }

  function clear() {
    past.value = [];
    future.value = [];
  }

  function push(input: HistoryEntryInput, options?: { merge?: boolean }) {
    const entry = markRaw(buildHistoryEntry(input));
    const allowMerge = options?.merge !== false;
    const list = past.value;
    const top = list[list.length - 1];
    let next: HistoryEntry[];
    if (allowMerge && canMergeEntries(top, entry)) {
      mergeIntoTop(top, entry);
      next = list.slice();
    } else {
      next = [...list, entry];
    }
    past.value = trimPastList(next);
    future.value = [];
  }

  function popPast(): HistoryEntry | null {
    if (past.value.length === 0) return null;
    const list = past.value.slice();
    const entry = list.pop() ?? null;
    past.value = list;
    return entry;
  }

  function pushFuture(entry: HistoryEntry) {
    future.value = [...future.value, markRaw(entry)];
  }

  function popFuture(): HistoryEntry | null {
    if (future.value.length === 0) return null;
    const list = future.value.slice();
    const entry = list.pop() ?? null;
    future.value = list;
    return entry;
  }

  function pushPast(entry: HistoryEntry) {
    past.value = trimPastList([...past.value, markRaw(entry)]);
  }

  return {
    past,
    future,
    canUndo,
    canRedo,
    undoCount,
    redoCount,
    clear,
    push,
    popPast,
    pushFuture,
    popFuture,
    pushPast
  };
});
