/**
 * 选择历史栈（文档 11 §7.1 2.26）。
 *
 * 意图：Ctrl+Shift+←/→ 在最近选区快照间切换；新选区截断「前进」分支。
 * 20260924-chenweihua
 */

export const SELECTION_HISTORY_MAX = 50;

export function sameSelectionIds(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export interface SelectionHistoryState {
  stack: string[][];
  cursor: number;
}

/** 推入新选区；与当前相同则不动；超出上限从头部丢弃 */
export function pushSelectionHistory(
  state: SelectionHistoryState,
  ids: readonly string[],
  max: number = SELECTION_HISTORY_MAX
): SelectionHistoryState {
  const snapshot = [...ids];
  const trimmed = state.stack.slice(0, Math.max(0, state.cursor + 1));
  const top = trimmed[trimmed.length - 1];
  if (top && sameSelectionIds(top, snapshot)) {
    return { stack: trimmed, cursor: trimmed.length - 1 };
  }
  trimmed.push(snapshot);
  while (trimmed.length > max) trimmed.shift();
  return { stack: trimmed, cursor: trimmed.length - 1 };
}

/**
 * 沿历史步进。dir=-1 更早，+1 更新。
 * 越界返回 null。
 */
export function stepSelectionHistory(
  state: SelectionHistoryState,
  dir: -1 | 1
): { state: SelectionHistoryState; ids: string[] } | null {
  const next = state.cursor + dir;
  if (next < 0 || next >= state.stack.length) return null;
  const ids = state.stack[next];
  if (!ids) return null;
  return { state: { stack: state.stack, cursor: next }, ids: [...ids] };
}
