/**
 * STUDIO-FE-05：选区 AI 编辑组合式测试（请求带入选区、切 AI 页签、反馈、摘要、高亮与消费）。
 * 20261228-chenweihua STUDIO-FE-05
 */
import { nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentSchema, StudioDocument, StudioPage } from '../types';
import {
  consumeSelectionEdit,
  markWorkbenchAttached,
  notifySelectionEditOutcome,
  peekSelectionEdit,
  resetSelectionEditBridge
} from '../core/ai/selectionEditBridge';
import { useDocumentStore, useSelectionStore, useUiStore } from '../stores';
import { useSelectionAiEdit } from './useSelectionAiEdit';

function makeNode(id: string, extra: Partial<ComponentSchema> = {}): ComponentSchema {
  return {
    id,
    type: 'rect',
    left: 0,
    top: 0,
    width: 10,
    height: 10,
    rotate: 0,
    name: id,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {},
    ...extra
  };
}

function makePage(components: ComponentSchema[]): StudioPage {
  return {
    id: 'pg1',
    name: 'p',
    canvasId: 'cv1',
    sortOrder: 0,
    background: null,
    components,
    comments: [],
    view: { x: 0, y: 0, zoom: 1 },
    guides: []
  };
}

function makeDocument(pages: StudioPage[]): StudioDocument {
  return {
    id: '1',
    docNo: 'ST',
    name: 't',
    mode: 'design',
    width: 1440,
    height: 900,
    background: { type: 'solid', color: '#fff' },
    canvases: [],
    folders: [],
    componentDefs: [],
    componentSets: [],
    tokenCollections: [],
    currentCanvasId: '',
    pages,
    currentPageId: pages[0]?.id ?? '',
    thumbnail: '',
    starred: false,
    ownerId: null,
    pageCount: pages.length,
    componentCount: 0,
    createdAt: 0,
    updatedAt: 0
  };
}

function setupDocument() {
  const page = makePage([
    makeNode('a', { type: 'frame', left: 0, top: 0, width: 100, height: 50 }),
    makeNode('b', { left: 120, top: 0, width: 80, height: 30, parentId: 'a' }),
    makeNode('c', { left: 220, top: 0, width: 60, height: 30, parentId: 'a' })
  ]);
  useDocumentStore().load({ document: makeDocument([page]) });
  return {
    selection: useSelectionStore(),
    ui: useUiStore()
  };
}

describe('STUDIO-FE-05 useSelectionAiEdit', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    resetSelectionEditBridge();
  });

  it('带入选区请求、切换 AI 页签并给出激活反馈与只读摘要', () => {
    const { selection, ui } = setupDocument();
    ui.setLeftTab('structure');
    selection.set(['a', 'b']);
    const edit = useSelectionAiEdit();
    const request = edit.requestForSelection('改成绿色');

    expect(request).toMatchObject({ seq: 1, nodeIds: ['a', 'b'], hint: '改成绿色' });
    expect(ui.leftTab).toBe('ai');
    expect(edit.activationFeedback.value).toContain('已切换到「AI 助手」');
    expect(edit.activationFeedback.value).toContain('2 个节点');
    expect(edit.activationFeedback.value).toContain('等待工作台就绪');
    expect(edit.selectedCount.value).toBe(2);
    expect(edit.pendingSelectionEdit.value?.seq).toBe(1);
    const summary = edit.selectionSummary.value;
    expect(summary.count).toBe(2);
    expect(summary.nodes.find(node => node.id === 'a')?.childCount).toBe(2);
    expect(summary.nodes.find(node => node.id === 'b')?.parentId).toBe('a');

    const consumed = consumeSelectionEdit();
    expect(consumed?.seq).toBe(1);
    expect(edit.pendingSelectionEdit.value).toBeNull();
  });

  it('空选区不发请求也不切换页签；工作台已接线时反馈不同', () => {
    const { selection, ui } = setupDocument();
    ui.setLeftTab('structure');
    const edit = useSelectionAiEdit();
    selection.clear();
    expect(edit.requestForSelection('x')).toBeNull();
    expect(edit.activationFeedback.value).toContain('请先选中');
    expect(ui.leftTab).toBe('structure');
    expect(peekSelectionEdit()).toBeNull();

    markWorkbenchAttached(true);
    selection.set(['a']);
    const request = edit.requestForSelection();
    expect(request?.hint).toBe('');
    expect(edit.activationFeedback.value).toContain('请输入修改要求');
    expect(edit.activationFeedback.value).not.toContain('等待工作台就绪');
  });

  it('工作台未就绪时提示等待，挂载后反馈更新为可输入修改要求', async () => {
    const { selection } = setupDocument();
    selection.set(['a', 'b']);
    const edit = useSelectionAiEdit();
    const request = edit.requestForSelection('改成蓝色');
    expect(request?.seq).toBe(1);
    expect(edit.activationFeedback.value).toContain('等待工作台就绪');
    expect(edit.activationFeedback.value).not.toContain('请输入修改要求');

    markWorkbenchAttached(true);
    await nextTick();
    expect(edit.activationFeedback.value).toContain('已切换到「AI 助手」');
    expect(edit.activationFeedback.value).toContain('2 个节点');
    expect(edit.activationFeedback.value).toContain('请输入修改要求');
    expect(edit.activationFeedback.value).not.toContain('等待工作台就绪');
  });

  it('选区超过 50 个节点时按上限传递；关闭反馈清空文案', () => {
    const { selection } = setupDocument();
    selection.set(Array.from({ length: 55 }, (_, i) => `node-${i}`));
    const edit = useSelectionAiEdit();
    const request = edit.requestForSelection();
    expect(request?.nodeIds).toHaveLength(50);
    expect(edit.activationFeedback.value).not.toBe('');
    edit.dismissFeedback();
    expect(edit.activationFeedback.value).toBe('');
  });

  it('patch 高亮投影仅包含当前页面节点，清除后为空并可由结果信号清理', () => {
    const { selection } = setupDocument();
    selection.set(['a']);
    const edit = useSelectionAiEdit();
    const highlight = edit.requestPatchHighlight(['a', 'missing']);
    expect(highlight).toMatchObject({ seq: 1, nodeIds: ['a', 'missing'], source: 'selection-edit' });
    expect(edit.activeHighlight.value?.seq).toBe(1);
    expect(edit.highlightRects.value).toEqual([{ id: 'a', left: 0, top: 0, width: 100, height: 50 }]);

    const outcome = notifySelectionEditOutcome('rolled-back', ['a']);
    expect(outcome.kind).toBe('rolled-back');
    expect(edit.lastSelectionEditOutcome.value?.kind).toBe('rolled-back');
    expect(edit.activeHighlight.value).toBeNull();
    expect(edit.highlightRects.value).toEqual([]);

    edit.requestPatchHighlight(['b']);
    expect(edit.highlightRects.value).toHaveLength(1);
    expect(edit.clearPatchPreview()).toBe(true);
    expect(edit.clearPatchPreview()).toBe(false);
  });
});
