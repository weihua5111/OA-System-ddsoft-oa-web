/**
 * STUDIO-FE-05：选区编辑桥接单测（请求/消费防重复、高亮、结果信号与重置）。
 * 20261228-chenweihua STUDIO-FE-05
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  SELECTION_EDIT_HINT_MAX_CHARS,
  clearPatchHighlight,
  consumeSelectionEdit,
  hasPendingSelectionEdit,
  isWorkbenchAttached,
  lastSelectionEditOutcome,
  markWorkbenchAttached,
  notifySelectionEditOutcome,
  patchHighlight,
  peekSelectionEdit,
  pendingSelectionEdit,
  requestSelectionEdit,
  resetSelectionEditBridge,
  selectionEditWorkbenchAttached,
  setPatchHighlight
} from '../../../core/ai/selectionEditBridge';

describe('selectionEditBridge 请求与消费', () => {
  beforeEach(() => {
    resetSelectionEditBridge();
  });

  it('请求做 id 去重/上限/空白裁剪并递增序号，空选区不写入', () => {
    expect(requestSelectionEdit({ nodeIds: [] })).toBeNull();
    expect(requestSelectionEdit({ nodeIds: ['  ', ''] })).toBeNull();
    expect(pendingSelectionEdit.value).toBeNull();

    const first = requestSelectionEdit({ nodeIds: [' a ', 'b', 'a', ''], hint: '  改成蓝色  ' });
    expect(first).toEqual({ seq: 1, nodeIds: ['a', 'b'], hint: '改成蓝色' });
    expect(pendingSelectionEdit.value?.seq).toBe(1);
    expect(hasPendingSelectionEdit()).toBe(true);
    expect(peekSelectionEdit()).toEqual(first);

    const many = Array.from({ length: 60 }, (_, i) => `n${i}`);
    const capped = requestSelectionEdit({ nodeIds: many });
    expect(capped?.seq).toBe(2);
    expect(capped?.nodeIds).toHaveLength(50);
    expect(capped?.nodeIds[49]).toBe('n49');

    const longHint = requestSelectionEdit({ nodeIds: ['a'], hint: '需'.repeat(400) });
    expect(longHint?.hint).toHaveLength(SELECTION_EDIT_HINT_MAX_CHARS);
  });

  it('消费同一请求只返回一次，返回副本不暴露内部数组', () => {
    const requested = requestSelectionEdit({ nodeIds: ['a', 'b'], hint: '改字体' });
    expect(requested).not.toBeNull();
    requested?.nodeIds.push('mutated');
    expect(peekSelectionEdit()?.nodeIds).toEqual(['a', 'b']);

    const consumed = consumeSelectionEdit();
    expect(consumed).toEqual({ seq: 1, nodeIds: ['a', 'b'], hint: '改字体' });
    expect(pendingSelectionEdit.value).toBeNull();
    expect(hasPendingSelectionEdit()).toBe(false);
    expect(consumeSelectionEdit()).toBeNull();
    expect(peekSelectionEdit()).toBeNull();

    const next = requestSelectionEdit({ nodeIds: ['c'] });
    expect(next?.seq).toBe(2);
    expect(consumeSelectionEdit()?.seq).toBe(2);
    expect(consumeSelectionEdit()).toBeNull();
  });

  it('工作台接线标记可切换', () => {
    expect(isWorkbenchAttached()).toBe(false);
    expect(selectionEditWorkbenchAttached.value).toBe(false);
    markWorkbenchAttached(true);
    expect(isWorkbenchAttached()).toBe(true);
    expect(selectionEditWorkbenchAttached.value).toBe(true);
    markWorkbenchAttached(false);
    expect(isWorkbenchAttached()).toBe(false);
  });
});

describe('selectionEditBridge patch 高亮与结果信号', () => {
  beforeEach(() => {
    resetSelectionEditBridge();
  });

  it('设置高亮去重并限制数量，空列表视为清除', () => {
    const first = setPatchHighlight(['b', 'b', 'missing'], 'generation');
    expect(first).toEqual({ seq: 1, nodeIds: ['b', 'missing'], source: 'generation' });
    expect(patchHighlight.value?.nodeIds).toEqual(['b', 'missing']);

    const custom = setPatchHighlight(['a'], '  partial  ');
    expect(custom?.seq).toBe(2);
    expect(custom?.source).toBe('partial');

    const many = Array.from({ length: 60 }, (_, i) => `n${i}`);
    const capped = setPatchHighlight(many);
    expect(capped?.nodeIds).toHaveLength(50);

    expect(setPatchHighlight([])).toBeNull();
    expect(patchHighlight.value).toBeNull();
  });

  it('清除高亮返回是否曾存在', () => {
    expect(clearPatchHighlight()).toBe(false);
    setPatchHighlight(['a']);
    expect(patchHighlight.value?.nodeIds).toEqual(['a']);
    expect(clearPatchHighlight()).toBe(true);
    expect(patchHighlight.value).toBeNull();
    expect(clearPatchHighlight()).toBe(false);
  });

  it('结果信号记录应用/撤销并清除高亮，不触碰请求态', () => {
    requestSelectionEdit({ nodeIds: ['a'] });
    setPatchHighlight(['a']);
    const applied = notifySelectionEditOutcome('applied', ['a', 'a']);
    expect(applied).toEqual({ seq: 1, kind: 'applied', nodeIds: ['a'] });
    expect(lastSelectionEditOutcome.value?.kind).toBe('applied');
    expect(patchHighlight.value).toBeNull();

    setPatchHighlight(['b']);
    const rolledBack = notifySelectionEditOutcome('rolled-back');
    expect(rolledBack).toEqual({ seq: 2, kind: 'rolled-back', nodeIds: [] });
    expect(lastSelectionEditOutcome.value?.kind).toBe('rolled-back');
    expect(patchHighlight.value).toBeNull();
    expect(consumeSelectionEdit()?.nodeIds).toEqual(['a']);
  });

  it('重置恢复初始状态与序号', () => {
    requestSelectionEdit({ nodeIds: ['a'] });
    setPatchHighlight(['a']);
    notifySelectionEditOutcome('applied', ['a']);
    markWorkbenchAttached(true);
    resetSelectionEditBridge();
    expect(pendingSelectionEdit.value).toBeNull();
    expect(patchHighlight.value).toBeNull();
    expect(lastSelectionEditOutcome.value).toBeNull();
    expect(isWorkbenchAttached()).toBe(false);
    expect(requestSelectionEdit({ nodeIds: ['x'] })?.seq).toBe(1);
  });
});
