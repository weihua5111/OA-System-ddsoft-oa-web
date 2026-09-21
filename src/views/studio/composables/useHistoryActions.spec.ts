/**
 * 20260918-chenweihua
 * 撤销/重做端到端：document 写操作入栈，undo/redo 恢复组件。
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createPage, useDocumentStore, useHistoryStore } from '../stores';
import type { ComponentSchema, StudioDocument, StudioPage } from '../types';
import { useHistoryActions } from './useHistoryActions';

function makeNode(id: string): ComponentSchema {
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
    props: {}
  };
}

function makeDocument(pages: StudioPage[], currentPageId: string): StudioDocument {
  return {
    id: '100',
    docNo: 'ST',
    name: '测试',
    mode: 'design',
    width: 1440,
    height: 900,
    background: { type: 'solid', color: '#ffffff' },
    canvases: [],
    folders: [],
    componentDefs: [],
    componentSets: [],
    tokenCollections: [],
    currentCanvasId: '',
    pages,
    currentPageId,
    thumbnail: '',
    starred: false,
    ownerId: null,
    pageCount: pages.length,
    componentCount: 0,
    createdAt: 0,
    updatedAt: 0
  };
}

describe('composables/useHistoryActions', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('添加后撤销再重做', () => {
    const document = useDocumentStore();
    const page = createPage('页面 1');
    document.load({ document: makeDocument([page], page.id) });
    const actions = useHistoryActions();

    document.addComponent(makeNode('a'));
    expect(document.orderedComponents).toHaveLength(1);
    expect(useHistoryStore().canUndo).toBe(true);

    expect(actions.undo()).toBe(true);
    expect(document.orderedComponents).toHaveLength(0);
    expect(actions.redo()).toBe(true);
    expect(document.orderedComponents.map(n => n.id)).toEqual(['a']);
  });

  it('删除可撤销恢复', () => {
    const document = useDocumentStore();
    const page = createPage('页面 1');
    page.components.push(makeNode('a'), makeNode('b'));
    document.load({ document: makeDocument([page], page.id) });
    const actions = useHistoryActions();

    document.removeComponents(['a']);
    expect(document.orderedComponents.map(n => n.id)).toEqual(['b']);
    actions.undo();
    expect(document.orderedComponents.map(n => n.id).sort()).toEqual(['a', 'b']);
  });

  it('load 清空历史栈', () => {
    const document = useDocumentStore();
    const page = createPage('页面 1');
    document.load({ document: makeDocument([page], page.id) });
    document.addComponent(makeNode('a'));
    expect(useHistoryStore().undoCount).toBe(1);

    document.load({ document: makeDocument([createPage('页面 2')], 'x') });
    expect(useHistoryStore().undoCount).toBe(0);
  });
});
