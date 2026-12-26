/**
 * 工作流编辑历史：防抖记录、撤销/重做。20261223-chenweihua
 */
import { ref } from 'vue';

export interface WorkflowHistoryState {
  name: string;
  description: string;
  modelId: string | null;
  nodes: unknown[];
  notes: unknown[];
  env?: Record<string, string>;
  conversationVariables?: unknown[];
}

export function useWorkflowHistory(
  read: () => WorkflowHistoryState,
  apply: (state: WorkflowHistoryState) => void
) {
  const past = ref<string[]>([]);
  const future = ref<string[]>([]);
  const current = ref('');
  let timer: ReturnType<typeof setTimeout> | null = null;

  const snapshot = (): string => JSON.stringify(read());

  const clearTimer = (): void => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const reset = (): void => {
    clearTimer();
    current.value = snapshot();
    past.value = [];
    future.value = [];
  };

  const commit = (): void => {
    clearTimer();
    const next = snapshot();
    if (next === current.value) return;
    past.value = [...past.value.slice(-49), current.value];
    current.value = next;
    future.value = [];
  };

  const scheduleCommit = (delay = 260): void => {
    clearTimer();
    timer = setTimeout(() => {
      timer = null;
      commit();
    }, delay);
  };

  const undo = (): boolean => {
    if (!past.value.length) return false;
    clearTimer();
    const previous = past.value[past.value.length - 1];
    past.value = past.value.slice(0, -1);
    future.value = [current.value, ...future.value].slice(0, 50);
    current.value = previous;
    apply(JSON.parse(previous) as WorkflowHistoryState);
    return true;
  };

  const redo = (): boolean => {
    if (!future.value.length) return false;
    clearTimer();
    const next = future.value[0];
    future.value = future.value.slice(1);
    past.value = [...past.value, current.value].slice(-50);
    current.value = next;
    apply(JSON.parse(next) as WorkflowHistoryState);
    return true;
  };

  return {
    past,
    future,
    reset,
    commit,
    scheduleCommit,
    undo,
    redo
  };
}