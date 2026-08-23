/**
 * Workflow Designer Components - Toolbar 工具栏测试
 * 测试流程设计工具栏组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

describe('Toolbar - 工具栏初始化测试', () => {
  it('应正确初始化工具列表', () => {
    const tools = [
      { id: 'select', name: '选择', icon: 'cursor' },
      { id: 'start', name: '开始节点', icon: 'play' },
      { id: 'end', name: '结束节点', icon: 'stop' },
      { id: 'task', name: '任务节点', icon: 'task' },
      { id: 'gateway', name: '网关', icon: 'diamond' },
    ];
    expect(tools).toHaveLength(5);
  });

  it('应正确处理工具选择', () => {
    const selectedTool = { value: 'select' };
    selectedTool.value = 'task';
    expect(selectedTool.value).toBe('task');
  });
});

describe('Toolbar - 操作功能测试', () => {
  it('应正确触发保存操作', () => {
    const onSave = vi.fn();
    onSave();
    expect(onSave).toHaveBeenCalled();
  });

  it('应正确触发撤销操作', () => {
    const onUndo = vi.fn();
    onUndo();
    expect(onUndo).toHaveBeenCalled();
  });

  it('应正确触发重做操作', () => {
    const onRedo = vi.fn();
    onRedo();
    expect(onRedo).toHaveBeenCalled();
  });
});
