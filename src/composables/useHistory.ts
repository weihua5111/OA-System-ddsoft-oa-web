/**
 * useHistory - 表单设计器历史记录管理

 * 提供撤销/重做功能，支持最大50步历史记录
 */
import { ref } from 'vue';

interface HistoryState {
  [key: string]: any;
}

interface UseHistoryOptions {
  /** 最大历史记录数 */
  maxLength?: number;
  /** 状态变化回调 */
  onChange?: (canUndo: boolean, canRedo: boolean) => void;
}

export function useHistory(options: UseHistoryOptions = {}) {
  const { maxLength = 50, onChange } = options;

  /** 历史记录栈 */
  const historyStack = ref<HistoryState[]>([]);

  /** 当前历史索引 */
  const currentIndex = ref(-1);

  /**
   * 添加历史记录
   */
  function push(state: HistoryState) {
    if (currentIndex.value < historyStack.value.length - 1) {
      historyStack.value = historyStack.value.slice(0, currentIndex.value + 1);
    }

    historyStack.value.push(JSON.parse(JSON.stringify(state)));

    if (historyStack.value.length > maxLength) {
      historyStack.value.shift();
    } else {
      currentIndex.value++;
    }

    notifyChange();
  }

  /**
   * 撤销
   */
  function undo(): HistoryState | null {
    if (!canUndo()) {
      return null;
    }

    currentIndex.value--;
    notifyChange();
    return JSON.parse(JSON.stringify(historyStack.value[currentIndex.value]));
  }

  /**
   * 重做
   */
  function redo(): HistoryState | null {
    if (!canRedo()) {
      return null;
    }

    currentIndex.value++;
    notifyChange();
    return JSON.parse(JSON.stringify(historyStack.value[currentIndex.value]));
  }

  /**
   * 是否可以撤销
   */
  function canUndo(): boolean {
    return currentIndex.value > 0;
  }

  /**
   * 是否可以重做
   */
  function canRedo(): boolean {
    return currentIndex.value < historyStack.value.length - 1;
  }

  /**
   * 清空历史
   */
  function clear() {
    historyStack.value = [];
    currentIndex.value = -1;
    notifyChange();
  }

  /**
   * 通知状态变化
   */
  function notifyChange() {
    onChange?.(canUndo(), canRedo());
  }

  return {
    push,
    undo,
    redo,
    canUndo,
    canRedo,
    clear,
    currentIndex,
    historyStack
  };
}
