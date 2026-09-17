/**
 * 文档与页面状态的单测
 *
 * 20260916-chenweihua
 * 重点验证三件事：
 *   1. 兜底逻辑（空页面、失效的 currentPageId）真的生效 —— 它们是编辑器不白屏的前提；
 *   2. 节点保持「普通对象」，且 commitGeometry 原地修改、不替换数组引用。
 *      第 2 点是 DOM 模式性能的根，一旦有人把 shallowRef 换成 ref，本文件必须失败。
 *   3. markStruct 必须让 doc 换成新对象（shallowRef 的响应式补偿），
 *      否则「数据加了但界面不渲染」，而且不报错。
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

  it('markStruct 之后 doc 换成新对象，orderedComponents 立刻反映新增组件', () => {
    // 20260917-chenweihua 守的是 shallowRef 那条坑：
    // doc 是 shallowRef，只改它内部字段不会触发响应。若 markStruct 退回「只自增 version」，
    // 或 orderedComponents 退回「经 currentPage 取数」，本用例就会失败 ——
    // 症状是「组件已经进了数组，画布上一个都不渲染，而且全程不报错」，从界面上极难定位。
    const store = useDocumentStore();
    const page = createPage('页面 1');
    store.load({ document: makeDocument([page], page.id) });
    const docBefore = store.doc;
    expect(store.orderedComponents).toHaveLength(0);

    store.addComponent(makeNode('a'));

    expect(store.doc).not.toBe(docBefore);
    expect(store.orderedComponents).toHaveLength(1);
    expect(store.orderedComponents[0].id).toBe('a');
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

  /** 建一页并放入若干节点，zIndex 依次为 1..n */
  function pageWith(ids: string[]) {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    store.load({ document: makeDocument([page], page.id) });
    ids.forEach(id => store.addComponent(makeNode(id)));
    return { store, page };
  }

  /** id → zIndex 映射，便于整体断言层级 */
  function layers(page: StudioPage): Record<string, number> {
    return Object.fromEntries(page.components.map(node => [node.id, node.zIndex]));
  }

  it('moveLayer up/down 让单选组件与相邻对象换位', () => {
    const { store, page } = pageWith(['a', 'b', 'c']);

    store.moveLayer(['b'], 'up');
    expect(layers(page)).toEqual({ a: 1, c: 2, b: 3 });

    store.moveLayer(['b'], 'down');
    expect(layers(page)).toEqual({ a: 1, b: 2, c: 3 });
  });

  it('moveLayer 对连续多选按段整体移位，段内相对顺序不变', () => {
    // 「逐项与相邻对象交换」的写法在这里会失效：段内两项互为邻居，交换时被跳过，
    // 表现为「选中两个连着的组件按 Ctrl+] 毫无反应」。本用例就是为守住这条而设。
    const { store, page } = pageWith(['a', 'b', 'c']);

    store.moveLayer(['a', 'b'], 'up');

    expect(layers(page)).toEqual({ c: 1, a: 2, b: 3 });
  });

  it('moveLayer front/back 置顶置底，且保持选中项的相对顺序', () => {
    const { store, page } = pageWith(['a', 'b', 'c']);

    store.moveLayer(['a', 'b'], 'front');
    const front = layers(page);
    expect(front.a).toBeGreaterThan(front.c);
    expect(front.b).toBeGreaterThan(front.c);
    expect(front.b).toBeGreaterThan(front.a);

    store.moveLayer(['a', 'b'], 'back');
    const back = layers(page);
    expect(back.a).toBeLessThan(back.c);
    expect(back.b).toBeLessThan(back.c);
    expect(back.a).toBeLessThan(back.b);
  });

  it('moveLayer 在已处于顶端时上移不推进 version', () => {
    const { store } = pageWith(['a', 'b']);
    const before = store.version;

    store.moveLayer(['b'], 'up');

    expect(store.version).toBe(before);
  });

  it('setLocked / setHidden 批量生效，值未变时不推进 version', () => {
    const { store, page } = pageWith(['a', 'b']);

    store.setLocked(['a', 'b'], true);
    store.setHidden(['a'], true);
    expect(page.components.every(node => node.locked)).toBe(true);
    expect(page.components.find(node => node.id === 'a')?.hidden).toBe(true);

    const before = store.version;
    store.setLocked(['a'], true);
    store.setHidden(['a'], true);
    expect(store.version).toBe(before);
  });

  it('commitGeometries 批量提交多个成员，只推进一次版本', () => {
    // 「整组移动只压一条历史」的实现基础：逐个 commitGeometry 会推进 N 次版本
    const { store, page } = pageWith(['a', 'b']);
    const before = store.version;

    store.commitGeometries([
      { id: 'a', geometry: { left: 10, top: 10, width: 5, height: 5, rotate: 0 } },
      { id: 'b', geometry: { left: 20, top: 20, width: 5, height: 5, rotate: 0 } }
    ]);

    expect(page.components.find(node => node.id === 'a')?.left).toBe(10);
    expect(page.components.find(node => node.id === 'b')?.left).toBe(20);
    expect(store.version).toBe(before + 1);
  });

  it('groupSelected 给选中项打同一个 groupId；少于两个对象不编组', () => {
    const { store, page } = pageWith(['a', 'b', 'c']);

    store.groupSelected(['a']);
    expect(page.components.every(node => node.groupId === null)).toBe(true);

    store.groupSelected(['a', 'b']);
    const groupId = page.components.find(node => node.id === 'a')?.groupId;
    expect(groupId).toBeTruthy();
    expect(page.components.find(node => node.id === 'b')?.groupId).toBe(groupId);
    expect(page.components.find(node => node.id === 'c')?.groupId).toBeNull();
  });

  it('expandToGroups 点组内任一成员即返回整组，未分组的原样返回', () => {
    const { store } = pageWith(['a', 'b', 'c']);
    store.groupSelected(['a', 'b']);

    expect(store.expandToGroups(['a']).sort()).toEqual(['a', 'b']);
    expect(store.expandToGroups(['c'])).toEqual(['c']);
  });

  it('ungroupSelected 解开整个组，而不是只解开传入的那个成员', () => {
    // 只解开一半会留下不完整的组，之后点组内成员仍会被扩展成整组，行为无从解释
    const { store, page } = pageWith(['a', 'b', 'c']);
    store.groupSelected(['a', 'b']);

    store.ungroupSelected(['a']);

    expect(page.components.every(node => node.groupId === null)).toBe(true);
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
