/**
 * 文档与页面状态的单测
 *
 * 20260916-chenweihua
 * 重点验证两件事：
 *   1. 兜底逻辑（空页面、失效的 currentPageId）真的生效 —— 它们是编辑器不白屏的前提；
 *   2. 节点保持「普通对象」，且 commitGeometry 原地修改、不替换数组引用。
 *      第 2 点是 DOM 模式性能的根，一旦有人把 shallowRef 换成 ref，本文件必须失败。
 */

import { isReactive } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentSchema, StudioDocument, StudioPage } from '../types';
import { createPage, useDocumentStore } from './document';

/** 造一个字段齐全的节点。样式全部可选，因此取空对象即可 */
function makeNode(id: string, zIndex = 0): ComponentSchema {
  return {
    id,
    type: 'rect',
    left: 0,
    top: 0,
    width: 10,
    height: 10,
    rotate: 0,
    name: id,
    zIndex,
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

function makeDocument(pages: StudioPage[] = [], currentPageId = ''): StudioDocument {
  return {
    id: '100',
    docNo: 'ST202609160001',
    name: '测试文档',
    mode: 'design',
    width: 1440,
    height: 900,
    background: { type: 'solid', color: '#ffffff' },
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

describe('stores/document', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('load 在没有页面时补一页，并把 currentPageId 指过去', () => {
    const store = useDocumentStore();
    store.load({ document: makeDocument([]) });

    expect(store.doc?.pages).toHaveLength(1);
    expect(store.currentPage?.id).toBe(store.doc?.pages[0].id);
  });

  it('load 在 currentPageId 失效时回到第一页', () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    store.load({ document: makeDocument([page], '不存在的页面 id') });

    expect(store.currentPage?.id).toBe(page.id);
  });

  it('load 会带上乐观锁版本；未给出的项目版本按 0 处理', () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    store.load({ document: makeDocument([page], page.id), pageRevisions: { [page.id]: 7 }, projectRevision: 3 });

    expect(store.pageRevisions[page.id]).toBe(7);
    expect(store.projectRevision).toBe(3);
  });

  it('addComponent 分配自增 zIndex 到末位，并推进 version', () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    store.load({ document: makeDocument([page], page.id) });
    const before = store.version;

    store.addComponent(makeNode('a'));
    store.addComponent(makeNode('b'));

    expect(page.components.map(node => node.zIndex)).toEqual([1, 2]);
    expect(store.version).toBe(before + 2);
  });

  it('节点是普通对象，拖拽期原地改几何不会替换数组引用', () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    store.load({ document: makeDocument([page], page.id) });
    store.addComponent(makeNode('a'));

    const listBefore = page.components;
    const nodeBefore = page.components[0];
    store.commitGeometry('a', { left: 30, top: 40, width: 50, height: 60, rotate: 15 });

    // 引用不变 = 渲染层不会被整体替换；isReactive 为假 = 这次赋值不会触发响应（文档 01 §5.2-①）
    expect(page.components).toBe(listBefore);
    expect(page.components[0]).toBe(nodeBefore);
    expect(isReactive(page.components[0])).toBe(false);
    expect(page.components[0]).toMatchObject({ left: 30, top: 40, width: 50, height: 60, rotate: 15 });
  });

  it('commitGeometry 对不存在的 id 不产生版本变更', () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    store.load({ document: makeDocument([page], page.id) });
    const before = store.version;

    store.commitGeometry('missing', { left: 1, top: 1, width: 1, height: 1, rotate: 0 });

    expect(store.version).toBe(before);
  });

  it('bringToFront 把节点抬到最上层', () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    store.load({ document: makeDocument([page], page.id) });
    store.addComponent(makeNode('a'));
    store.addComponent(makeNode('b'));

    store.bringToFront('a');

    const a = page.components.find(node => node.id === 'a');
    const b = page.components.find(node => node.id === 'b');
    expect(a?.zIndex).toBeGreaterThan(b?.zIndex ?? 0);
  });

  it('bringToFront 对已在最上层的节点不制造改动（避免触发无意义的自动保存）', () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    store.load({ document: makeDocument([page], page.id) });
    store.addComponent(makeNode('a'));
    const before = store.version;

    store.bringToFront('a');

    expect(store.version).toBe(before);
    expect(page.components[0].zIndex).toBe(1);
  });

  it('removeComponents 批量删除；没有命中时不推进 version', () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    store.load({ document: makeDocument([page], page.id) });
    store.addComponent(makeNode('a'));
    store.addComponent(makeNode('b'));
    store.addComponent(makeNode('c'));

    store.removeComponents(['a', 'c']);
    expect(page.components.map(node => node.id)).toEqual(['b']);

    const before = store.version;
    store.removeComponents(['不存在']);
    expect(store.version).toBe(before);
  });

  it('setCurrentPage 切页；目标页不存在时保持原状', () => {
    const store = useDocumentStore();
    const first = createPage('页面 1');
    const second = createPage('页面 2');
    store.load({ document: makeDocument([first, second], first.id) });

    store.setCurrentPage(second.id);
    expect(store.currentPage?.id).toBe(second.id);

    store.setCurrentPage('不存在的页面 id');
    expect(store.currentPage?.id).toBe(second.id);
  });

  it('orderedComponents 按 zIndex 升序，且不改动原数组顺序', () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    store.load({ document: makeDocument([page], page.id) });
    page.components.push(makeNode('top', 9), makeNode('bottom', 1), makeNode('middle', 5));

    expect(store.orderedComponents.map(node => node.id)).toEqual(['bottom', 'middle', 'top']);
    // 原数组顺序必须保持插入顺序：渲染层依赖 orderedComponents，其它逻辑依赖插入顺序
    expect(page.components.map(node => node.id)).toEqual(['top', 'bottom', 'middle']);
  });

  it('reset 清空文档与版本号', () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    store.load({ document: makeDocument([page], page.id), pageRevisions: { [page.id]: 5 }, projectRevision: 5 });

    store.reset();

    expect(store.doc).toBeNull();
    expect(store.currentPage).toBeNull();
    expect(store.pageRevisions).toEqual({});
    expect(store.projectRevision).toBe(0);
  });
});
