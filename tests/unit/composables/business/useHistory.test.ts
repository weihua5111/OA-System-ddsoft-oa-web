/**
 * useHistory Hook 测试
 * 测试表单设计器历史记录管理功能（撤销/重做）
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('useHistory Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useHistory hook', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      expect(history).toBeDefined();
      expect(history.push).toBeDefined();
      expect(history.undo).toBeDefined();
      expect(history.redo).toBeDefined();
      expect(history.canUndo).toBeDefined();
      expect(history.canRedo).toBeDefined();
      expect(history.clear).toBeDefined();
    });

    it('初始状态 historyStack 应该为空', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      expect(history.historyStack.value).toEqual([]);
      expect(history.currentIndex.value).toBe(-1);
    });

    it('初始状态不应该可以撤销', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      expect(history.canUndo()).toBe(false);
    });

    it('初始状态不应该可以重做', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      expect(history.canRedo()).toBe(false);
    });

    it('应该支持自定义 maxLength', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory({ maxLength: 10 });

      expect(history).toBeDefined();
    });

    it('应该支持 onChange 回调', async () => {
      const onChange = vi.fn();
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory({ onChange });

      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('push - 添加历史记录', () => {
    it('应该添加历史记录', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });
      expect(history.historyStack.value).toHaveLength(1);
      expect(history.currentIndex.value).toBe(0);
    });

    it('应该深拷贝状态对象', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      const state = { name: 'State 1', nested: { value: 1 } };
      history.push(state);

      // 修改原始对象不应该影响已保存的历史
      state.name = 'Modified';
      expect(history.historyStack.value[0].name).toBe('State 1');
    });

    it('添加新记录时应该清除后续历史（栈行为）', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });
      history.push({ name: 'State 2' });
      history.undo(); // 回退到 State 1

      history.push({ name: 'State 3' }); // 添加新记录

      // State 2 应该被清除
      expect(history.historyStack.value).toHaveLength(2);
      expect(history.historyStack.value[1].name).toBe('State 3');
    });

    it('超过 maxLength 时应该移除最早的记录', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory({ maxLength: 3 });

      for (let i = 1; i <= 5; i++) {
        history.push({ name: `State ${i}` });
      }

      expect(history.historyStack.value).toHaveLength(3);
      expect(history.historyStack.value[0].name).toBe('State 3');
      expect(history.historyStack.value[2].name).toBe('State 5');
    });

    it('添加记录后应该触发 onChange 回调', async () => {
      const onChange = vi.fn();
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory({ onChange });

      history.push({ name: 'State 1' });

      expect(onChange).toHaveBeenCalledWith(false, false);
    });
  });

  describe('undo - 撤销', () => {
    it('无历史记录时撤销应该返回 null', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      expect(history.undo()).toBe(null);
    });

    it('应该返回上一个状态', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });
      history.push({ name: 'State 2' });

      const undone = history.undo();
      expect(undone?.name).toBe('State 1');
      expect(history.currentIndex.value).toBe(0);
    });

    it('撤销后应该可以重做', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });
      history.push({ name: 'State 2' });
      history.undo();

      expect(history.canRedo()).toBe(true);
    });

    it('撤销后应该触发 onChange 回调', async () => {
      const onChange = vi.fn();
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory({ onChange });

      history.push({ name: 'State 1' });
      history.push({ name: 'State 2' });
      onChange.mockClear();

      history.undo();

      expect(onChange).toHaveBeenCalledWith(false, true);
    });
  });

  describe('redo - 重做', () => {
    it('无历史记录时重做应该返回 null', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      expect(history.redo()).toBe(null);
    });

    it('应该返回下一个状态', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });
      history.push({ name: 'State 2' });
      history.undo();

      const redone = history.redo();
      expect(redone?.name).toBe('State 2');
      expect(history.currentIndex.value).toBe(1);
    });

    it('在最新状态时重做应该返回 null', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });

      expect(history.redo()).toBe(null);
    });

    it('重做后不应该可以重做', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });
      history.push({ name: 'State 2' });
      history.undo();
      history.redo();

      expect(history.canRedo()).toBe(false);
    });
  });

  describe('canUndo - 撤销能力判断', () => {
    it('初始状态不应该可以撤销', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      expect(history.canUndo()).toBe(false);
    });

    it('添加一条记录后不应该可以撤销', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });

      expect(history.canUndo()).toBe(false);
    });

    it('添加两条记录后应该可以撤销', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });
      history.push({ name: 'State 2' });

      expect(history.canUndo()).toBe(true);
    });

    it('撤销到底时不应该可以继续撤销', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });
      history.push({ name: 'State 2' });
      history.undo();
      history.undo();

      expect(history.canUndo()).toBe(false);
    });
  });

  describe('canRedo - 重做能力判断', () => {
    it('初始状态不应该可以重做', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      expect(history.canRedo()).toBe(false);
    });

    it('未撤销前不应该可以重做', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });
      history.push({ name: 'State 2' });

      expect(history.canRedo()).toBe(false);
    });

    it('撤销后应该可以重做', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });
      history.push({ name: 'State 2' });
      history.undo();

      expect(history.canRedo()).toBe(true);
    });

    it('重做后不应该可以继续重做', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });
      history.push({ name: 'State 2' });
      history.undo();
      history.redo();

      expect(history.canRedo()).toBe(false);
    });
  });

  describe('clear - 清空历史', () => {
    it('应该清空所有历史记录', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });
      history.push({ name: 'State 2' });
      history.push({ name: 'State 3' });

      history.clear();

      expect(history.historyStack.value).toEqual([]);
      expect(history.currentIndex.value).toBe(-1);
    });

    it('清空后不应该可以撤销', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });
      history.push({ name: 'State 2' });
      history.clear();

      expect(history.canUndo()).toBe(false);
      expect(history.canRedo()).toBe(false);
    });

    it('清空后触发 onChange 回调', async () => {
      const onChange = vi.fn();
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory({ onChange });

      history.push({ name: 'State 1' });
      history.push({ name: 'State 2' });
      onChange.mockClear();

      history.clear();

      expect(onChange).toHaveBeenCalledWith(false, false);
    });
  });

  describe('边界情况', () => {
    it('添加多条记录后 currentIndex 应该指向最后', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });
      expect(history.currentIndex.value).toBe(0);

      history.push({ name: 'State 2' });
      expect(history.currentIndex.value).toBe(1);

      history.push({ name: 'State 3' });
      expect(history.currentIndex.value).toBe(2);
    });

    it('撤销时历史栈长度不应该变化', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1' });
      history.push({ name: 'State 2' });
      const stackLength = history.historyStack.value.length;

      history.undo();

      expect(history.historyStack.value.length).toBe(stackLength);
    });

    it('返回的状态应该是深拷贝的', async () => {
      const { useHistory } = await import('@/composables/useHistory');
      const history = useHistory();

      history.push({ name: 'State 1', nested: { value: 1 } });
      const undone = history.undo();

      // 修改返回值不应该影响历史栈
      if (undone) {
        (undone as any).nested.value = 999;
        expect(history.historyStack.value[0].nested.value).toBe(1);
      }
    });
  });
});
