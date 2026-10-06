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

  /**
   * 双预算裁剪：先按条数裁到上限，再按字节裁到上限。
   *
   * 字节这一段改为「先求一次总量，再边裁边减」，而不是每裁一条就重新 reduce 全栈。
   * 原写法在栈满时会重复求和 80 次（80×80 次加法 + 80 次数组分配），而这是每次
   * 用户操作都会走到的同步路径。
   *
   * 为什么不用累加器字段：mergeIntoTop 会重算栈顶的 bytes，push/popPast/pushPast
   * 又各自改栈，任何跨调用的增量记账都必须在这四处同步维护，漏一处就静默算错并误裁
   * 用户的历史。单次遍历求和虽然多一遍O(n)，但 n≤80，且永远不会与实际字节不一致。
   * 20261006-chenweihua
   */
  function trimPastList(list: HistoryEntry[]): HistoryEntry[] {
    let next = list;
    while (next.length > HISTORY_MAX_STEPS) next = next.slice(1);
    if (next.length === 0) return next;
    let bytes = totalBytes(next);
    while (next.length > 0 && bytes > HISTORY_MAX_BYTES) {
      bytes -= next[0]!.bytes;
      next = next.slice(1);
    }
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
