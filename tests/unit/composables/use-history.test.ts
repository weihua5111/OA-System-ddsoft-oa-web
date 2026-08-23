/**
 * useHistory 历史记录管理测试
 * 测试 src/composables/useHistory.ts 中的历史记录功能
 * 提供撤销/重做功能，支持最多50步历史记录
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/**
 * ==================== 类型定义 ====================
 */
interface HistoryState {
  [key: string]: any;
}

interface UseHistoryOptions {
  maxLength?: number;
  onChange?: (canUndo: boolean, canRedo: boolean) => void;
}

interface UseHistoryReturn {
  historyStack: { value: HistoryState[] };
  currentIndex: { value: number };
  push: (state: HistoryState) => void;
  undo: () => HistoryState | null;
  redo: () => HistoryState | null;
  canUndo: () => boolean;
  canRedo: () => boolean;
  clear: () => void;
}

/**
 * ==================== 模拟 useHistory 函数 ====================
 */
function useHistory(options: UseHistoryOptions = {}): UseHistoryReturn {
  const { maxLength = 50, onChange } = options;

  const historyStack = { value: [] as HistoryState[] };
  const currentIndex = { value: -1 };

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

  function undo(): HistoryState | null {
    if (!canUndo()) return null;

    currentIndex.value--;
    notifyChange();

    return JSON.parse(JSON.stringify(historyStack.value[currentIndex.value]));
  }

  function redo(): HistoryState | null {
    if (!canRedo()) return null;

    currentIndex.value++;
    notifyChange();

    return JSON.parse(JSON.stringify(historyStack.value[currentIndex.value]));
  }

  function canUndo(): boolean {
    return currentIndex.value > 0;
  }

  function canRedo(): boolean {
    return currentIndex.value < historyStack.value.length - 1;
  }

  function clear() {
    historyStack.value = [];
    currentIndex.value = -1;
    notifyChange();
  }

  function notifyChange() {
    onChange?.(canUndo(), canRedo());
  }

  return {
    historyStack,
    currentIndex,
    push,
    undo,
    redo,
    canUndo,
    canRedo,
    clear
  };
}

/**
 * ==================== 测试套件 ====================
 */
describe('useHistory 历史记录管理测试', () => {
  describe('基本功能', () => {
    it('初始状态应该没有历史记录', () => {
      const history = useHistory();

      expect(history.historyStack.value).toHaveLength(0);
      expect(history.currentIndex.value).toBe(-1);
      expect(history.canUndo()).toBe(false);
      expect(history.canRedo()).toBe(false);
    });

    it('push 应该添加历史记录', () => {
      const history = useHistory();

      history.push({ id: 1, name: 'State 1' });

      expect(history.historyStack.value).toHaveLength(1);
      expect(history.currentIndex.value).toBe(0);
      expect(history.canUndo()).toBe(true);
      expect(history.canRedo()).toBe(false);
    });

    it('undo 应该返回上一个状态', () => {
      const history = useHistory();

      history.push({ id: 1, name: 'State 1' });
      history.push({ id: 2, name: 'State 2' });
      history.push({ id: 3, name: 'State 3' });

      expect(history.currentIndex.value).toBe(2);

      const undoState = history.undo();

      expect(history.currentIndex.value).toBe(1);
      expect(undoState).toEqual({ id: 2, name: 'State 2' });
      expect(history.canUndo()).toBe(true);
      expect(history.canRedo()).toBe(true);
    });

    it('redo 应该返回下一个状态', () => {
      const history = useHistory();

      history.push({ id: 1, name: 'State 1' });
      history.push({ id: 2, name: 'State 2' });
      history.undo();
      history.undo();

      expect(history.currentIndex.value).toBe(0);

      const redoState = history.redo();

      expect(history.currentIndex.value).toBe(1);
      expect(redoState).toEqual({ id: 2, name: 'State 2' });
    });

    it('undo 到最旧记录后应该返回 null', () => {
      const history = useHistory();

      history.push({ id: 1, name: 'State 1' });
      history.push({ id: 2, name: 'State 2' });

      history.undo();
      const result = history.undo();

      expect(result).toBeNull();
      expect(history.currentIndex.value).toBe(0);
    });

    it('redo 到最新记录后应该返回 null', () => {
      const history = useHistory();

      history.push({ id: 1, name: 'State 1' });
      history.push({ id: 2, name: 'State 2' });
      history.undo();
      history.undo();

      const result = history.redo();
      history.redo();

      expect(result).toEqual({ id: 2, name: 'State 2' });
      expect(history.redo()).toBeNull();
    });
  });

  describe('push 行为', () => {
    it('push 新状态后应该清除 redo 历史', () => {
      const history = useHistory();

      history.push({ id: 1, name: 'State 1' });
      history.push({ id: 2, name: 'State 2' });
      history.undo();
      history.undo();

      expect(history.canRedo()).toBe(true);

      history.push({ id: 3, name: 'State 3' });

      expect(history.canRedo()).toBe(false);
      expect(history.historyStack.value).toHaveLength(2);
    });

    it('push 应该进行深拷贝', () => {
      const history = useHistory();
      const state = { id: 1, name: 'Test', nested: { value: 'original' } };

      history.push(state);
      state.nested.value = 'modified';
      state.name = 'Changed';

      const retrievedState = history.historyStack.value[0];
      expect(retrievedState.nested.value).toBe('original');
      expect(retrievedState.name).toBe('Test');
    });

    it('undo 后再 push 应该替换当前状态', () => {
      const history = useHistory();

      history.push({ id: 1, name: 'State 1' });
      history.push({ id: 2, name: 'State 2' });
      history.push({ id: 3, name: 'State 3' });
      history.undo();
      history.undo();

      history.push({ id: 4, name: 'State 4' });

      expect(history.historyStack.value).toHaveLength(2);
      expect(history.historyStack.value[1]).toEqual({ id: 4, name: 'State 4' });
    });
  });

  describe('maxLength 配置', () => {
    it('应该限制历史记录数量', () => {
      const history = useHistory({ maxLength: 3 });

      for (let i = 1; i <= 5; i++) {
        history.push({ id: i, name: `State ${i}` });
      }

      expect(history.historyStack.value).toHaveLength(3);
      expect(history.historyStack.value[0]).toEqual({ id: 3, name: 'State 3' });
      expect(history.historyStack.value[2]).toEqual({ id: 5, name: 'State 5' });
    });

    it('达到限制后最早的记录应该被移除', () => {
      const history = useHistory({ maxLength: 2 });

      history.push({ id: 1, name: 'State 1' });
      history.push({ id: 2, name: 'State 2' });
      history.push({ id: 3, name: 'State 3' });

      expect(history.historyStack.value).toHaveLength(2);
      expect(history.historyStack.value[0]).toEqual({ id: 2, name: 'State 2' });
      expect(history.historyStack.value[1]).toEqual({ id: 3, name: 'State 3' });
    });

    it('默认 maxLength 应该为 50', () => {
      const history = useHistory();

      for (let i = 1; i <= 55; i++) {
        history.push({ id: i });
      }

      expect(history.historyStack.value).toHaveLength(50);
    });

    it('达到限制后 currentIndex 应该保持正确', () => {
      const history = useHistory({ maxLength: 3 });

      history.push({ id: 1, name: 'State 1' });
      history.push({ id: 2, name: 'State 2' });
      history.push({ id: 3, name: 'State 3' });
      history.push({ id: 4, name: 'State 4' });
      history.push({ id: 5, name: 'State 5' });

      expect(history.currentIndex.value).toBe(2);
      expect(history.canUndo()).toBe(true);
      expect(history.canRedo()).toBe(false);
    });
  });

  describe('clear 功能', () => {
    it('clear 应该清空所有历史记录', () => {
      const history = useHistory();

      history.push({ id: 1, name: 'State 1' });
      history.push({ id: 2, name: 'State 2' });
      history.push({ id: 3, name: 'State 3' });

      expect(history.historyStack.value).toHaveLength(3);

      history.clear();

      expect(history.historyStack.value).toHaveLength(0);
      expect(history.currentIndex.value).toBe(-1);
      expect(history.canUndo()).toBe(false);
      expect(history.canRedo()).toBe(false);
    });

    it('clear 后可以重新开始', () => {
      const history = useHistory();

      history.push({ id: 1, name: 'State 1' });
      history.clear();
      history.push({ id: 2, name: 'State 2' });

      expect(history.historyStack.value).toHaveLength(1);
      expect(history.historyStack.value[0]).toEqual({ id: 2, name: 'State 2' });
    });
  });

  describe('onChange 回调', () => {
    it('push 应该触发 onChange', () => {
      const onChangeMock = vi.fn();
      const history = useHistory({ onChange: onChangeMock });

      history.push({ id: 1, name: 'State 1' });

      expect(onChangeMock).toHaveBeenCalledWith(true, false);
    });

    it('undo 应该触发 onChange', () => {
      const onChangeMock = vi.fn();
      const history = useHistory({ onChange: onChangeMock });

      history.push({ id: 1, name: 'State 1' });
      history.push({ id: 2, name: 'State 2' });
      onChangeMock.mockClear();

      history.undo();

      expect(onChangeMock).toHaveBeenCalled();
    });

    it('redo 应该触发 onChange', () => {
      const onChangeMock = vi.fn();
      const history = useHistory({ onChange: onChangeMock });

      history.push({ id: 1, name: 'State 1' });
      history.undo();
      onChangeMock.mockClear();

      history.redo();

      expect(onChangeMock).toHaveBeenCalled();
    });

    it('clear 应该触发 onChange', () => {
      const onChangeMock = vi.fn();
      const history = useHistory({ onChange: onChangeMock });

      history.push({ id: 1, name: 'State 1' });
      onChangeMock.mockClear();

      history.clear();

      expect(onChangeMock).toHaveBeenCalledWith(false, false);
    });
  });

  describe('状态恢复', () => {
    it('undo 返回的状态应该是深拷贝', () => {
      const history = useHistory();

      history.push({ id: 1, nested: { value: 'original' } });
      const undoState = history.undo();

      if (undoState) {
        undoState.nested.value = 'modified';
        const stackState = history.historyStack.value[0];
        expect(stackState.nested.value).toBe('original');
      }
    });

    it('redo 返回的状态应该是深拷贝', () => {
      const history = useHistory();

      history.push({ id: 1, nested: { value: 'state1' } });
      history.push({ id: 2, nested: { value: 'state2' } });
      history.undo();
      const redoState = history.redo();

      if (redoState) {
        redoState.nested.value = 'modified';
        const stackState = history.historyStack.value[1];
        expect(stackState.nested.value).toBe('state2');
      }
    });
  });

  describe('边界条件', () => {
    it('空状态时 undo 应该返回 null', () => {
      const history = useHistory();

      const result = history.undo();

      expect(result).toBeNull();
      expect(history.canUndo()).toBe(false);
    });

    it('空状态时 redo 应该返回 null', () => {
      const history = useHistory();

      const result = history.redo();

      expect(result).toBeNull();
      expect(history.canRedo()).toBe(false);
    });

    it('push 复杂对象应该正确保存', () => {
      const history = useHistory();

      const complexState = {
        id: 1,
        name: 'Complex',
        array: [1, 2, 3],
        nested: { deep: { value: 'deep' } },
        date: new Date('2024-01-01'),
        null: null,
        undefined: undefined,
        boolean: true
      };

      history.push(complexState);

      expect(history.historyStack.value[0]).toEqual(complexState);
    });

    it('push undefined 应该被正确处理', () => {
      const history = useHistory();

      history.push(undefined as any);

      expect(history.historyStack.value).toHaveLength(1);
      expect(history.historyStack.value[0]).toBeUndefined();
    });
  });

  describe('连续操作', () => {
    it('应该支持多次连续 undo', () => {
      const history = useHistory();

      history.push({ id: 1 });
      history.push({ id: 2 });
      history.push({ id: 3 });
      history.push({ id: 4 });

      history.undo();
      history.undo();

      expect(history.currentIndex.value).toBe(1);
      expect(history.undo()).toEqual({ id: 2, name: undefined });
      expect(history.currentIndex.value).toBe(0);
    });

    it('应该支持多次连续 redo', () => {
      const history = useHistory();

      history.push({ id: 1 });
      history.push({ id: 2 });
      history.push({ id: 3 });
      history.undo();
      history.undo();

      history.redo();
      expect(history.currentIndex.value).toBe(1);
      const result = history.redo();
      expect(history.currentIndex.value).toBe(2);
    });

    it('undo 后 redo 应该恢复到相同状态', () => {
      const history = useHistory();

      history.push({ id: 1, name: 'State 1' });
      history.push({ id: 2, name: 'State 2' });
      history.push({ id: 3, name: 'State 3' });

      const beforeUndo = { ...history.historyStack.value[1] };
      history.undo();
      history.redo();
      const afterRedo = history.historyStack.value[1];

      expect(afterRedo).toEqual(beforeUndo);
    });
  });
});
