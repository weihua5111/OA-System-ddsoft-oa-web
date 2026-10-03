/**
 * useHistory 单元测试
 * 测试表单设计器历史记录管理功能
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useHistory } from '@/composables/useHistory';

describe('useHistory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('初始化状态', () => {
    it('应该返回初始空状态', () => {
      const { historyStack, currentIndex } = useHistory();

      expect(historyStack.value).toEqual([]);
      expect(currentIndex.value).toBe(-1);
    });

    it('应该返回正确的默认值', () => {
      const { push, undo, redo, canUndo, canRedo, clear } = useHistory();

      expect(typeof push).toBe('function');
      expect(typeof undo).toBe('function');
      expect(typeof redo).toBe('function');
      expect(typeof canUndo).toBe('function');
      expect(typeof canRedo).toBe('function');
      expect(typeof clear).toBe('function');
    });
  });

  describe('push - 添加历史记录', () => {
    it('应该正确添加第一条历史记录', () => {
      const { push, historyStack, currentIndex } = useHistory();

      push({ name: 'state1' });

      expect(historyStack.value).toHaveLength(1);
      expect(currentIndex.value).toBe(0);
    });

    it('添加新记录时应该截断后续历史', () => {
      const { push, historyStack, currentIndex } = useHistory();

      push({ name: 'state1' });
      push({ name: 'state2' });
      push({ name: 'state3' });

      // 撤销一次
      const afterUndo = useHistory();
      afterUndo.push({ name: 'state1' });
      afterUndo.push({ name: 'state2' });
      afterUndo.push({ name: 'state3' });
      afterUndo.undo();

      afterUndo.push({ name: 'newState' });

      expect(afterUndo.historyStack.value).toHaveLength(2);
    });

    it('应该支持自定义最大历史记录数', () => {
      const { push, historyStack } = useHistory({ maxLength: 3 });

      push({ name: 'state1' });
      push({ name: 'state2' });
      push({ name: 'state3' });
      push({ name: 'state4' });
      push({ name: 'state5' });

      expect(historyStack.value).toHaveLength(3);
    });

    it('应该深拷贝状态对象', () => {
      const { push, historyStack } = useHistory();
      const originalState = { nested: { value: 1 } };

      push(originalState);
      originalState.nested.value = 999;

      expect(historyStack.value[0].nested.value).toBe(1);
    });
  });

  describe('undo - 撤销', () => {
    it('撤销时应该返回前一个状态', () => {
      const { push, undo, historyStack, currentIndex } = useHistory();

      push({ name: 'state1' });
      push({ name: 'state2' });

      const prevState = undo();

      expect(prevState).toEqual({ name: 'state1' });
      expect(currentIndex.value).toBe(0);
    });

    it('无法撤销时应该返回 null', () => {
      const { undo } = useHistory();

      const result = undo();

      expect(result).toBeNull();
    });

    it('撤销一次后应该还能继续撤销', () => {
      const { push, undo, canUndo } = useHistory();

      push({ name: 'state1' });
      push({ name: 'state2' });
      undo();

      expect(canUndo()).toBe(true);
    });

    it('撤销到初始状态后不应该再能撤销', () => {
      const { push, undo, canUndo } = useHistory();

      push({ name: 'state1' });
      undo();

      expect(canUndo()).toBe(false);
    });
  });

  describe('redo - 重做', () => {
    it('重做时应该返回下一个状态', () => {
      const { push, undo, redo } = useHistory();

      push({ name: 'state1' });
      push({ name: 'state2' });
      undo();

      const nextState = redo();

      expect(nextState).toEqual({ name: 'state2' });
    });

    it('无法重做时应该返回 null', () => {
      const { redo } = useHistory();

      const result = redo();

      expect(result).toBeNull();
    });

    it('添加新记录后不应该能重做', () => {
      const { push, undo, redo, canRedo } = useHistory();

      push({ name: 'state1' });
      push({ name: 'state2' });
      undo();
      push({ name: 'newState' });

      expect(canRedo()).toBe(false);
    });
  });

  describe('canUndo - 撤销能力判断', () => {
    it('初始状态不应该能撤销', () => {
      const { canUndo } = useHistory();

      expect(canUndo()).toBe(false);
    });

    it('添加记录后应该能撤销', () => {
      const { push, canUndo } = useHistory();

      push({ name: 'state1' });

      expect(canUndo()).toBe(true);
    });
  });

  describe('canRedo - 重做能力判断', () => {
    it('初始状态不应该能重做', () => {
      const { canRedo } = useHistory();

      expect(canRedo()).toBe(false);
    });

    it('撤销后应该能重做', () => {
      const { push, undo, canRedo } = useHistory();

      push({ name: 'state1' });
      undo();

      expect(canRedo()).toBe(true);
    });
  });

  describe('clear - 清空历史', () => {
    it('应该清空所有历史记录', () => {
      const { push, clear, historyStack, currentIndex } = useHistory();

      push({ name: 'state1' });
      push({ name: 'state2' });

      clear();

      expect(historyStack.value).toEqual([]);
      expect(currentIndex.value).toBe(-1);
    });

    it('清空后不应该能撤销', () => {
      const { push, clear, canUndo } = useHistory();

      push({ name: 'state1' });
      clear();

      expect(canUndo()).toBe(false);
    });
  });

  describe('onChange 回调', () => {
    it('添加记录时应该触发回调', () => {
      const onChange = vi.fn();
      const { push } = useHistory({ onChange });

      push({ name: 'state1' });

      expect(onChange).toHaveBeenCalledWith(true, false);
    });

    it('撤销时应该触发回调', () => {
      const onChange = vi.fn();
      const { push, undo } = useHistory({ onChange });

      push({ name: 'state1' });
      push({ name: 'state2' });
      onChange.mockClear();
      undo();

      expect(onChange).toHaveBeenCalledWith(false, true);
    });

    it('重做时应该触发回调', () => {
      const onChange = vi.fn();
      const { push, undo, redo } = useHistory({ onChange });

      push({ name: 'state1' });
      push({ name: 'state2' });
      undo();
      onChange.mockClear();
      redo();

      expect(onChange).toHaveBeenCalledWith(true, false);
    });

    it('清空时应该触发回调', () => {
      const onChange = vi.fn();
      const { push, clear } = useHistory({ onChange });

      push({ name: 'state1' });
      onChange.mockClear();
      clear();

      expect(onChange).toHaveBeenCalledWith(false, false);
    });
  });
});
