/**
 * 单页素材组件上限在 store 层的验收（20261214-chenweihua）
 *
 * 重点验证「超限就整批拒绝」这件事真的没有漏：
 *   1. 不写入节点、不推进 version（= 没进撤销栈、没发协同）；
 *   2. 批量整批拒绝，不是加一半；
 *   3. 不占额度的类型在满页时仍然放行；
 *   4. 存量已超限的页面能正常打开，只是不能再加。
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentSchema, ComponentType, StudioDocument, StudioPage } from '../types';
import { MAX_MATERIAL_NODES_PER_PAGE } from '../core/constants';
import { createPage, resetTokenModeForTest, useDocumentStore } from './document';

vi.mock('../repository/remote/studioPreferenceHttp', () => ({
  studioPreferenceHttp: {
    listUserPreferences: vi.fn(async () => ({})),
    batchSaveUserPreferences: vi.fn(async () => {})
  }
}));

function makeNode(id: string, type: ComponentType = 'rect'): ComponentSchema {
  return {
    id,
    type,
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
    docNo: 'ST202612140001',
    name: '测试文档',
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

/** 载入一个已带 count 个组件的页面 */
function loadWith(count: number) {
  const store = useDocumentStore();
  const page = createPage('页面 1');
  page.components = Array.from({ length: count }, (_, i) => makeNode(`n${i}`));
  store.load({ document: makeDocument([page], page.id) });
  return { store, page };
}

describe('stores/document 单页素材组件上限', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    resetTokenModeForTest();
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('上限为 60', () => {
    expect(MAX_MATERIAL_NODES_PER_PAGE).toBe(60);
  });

  it('加满 60 个后，第 61 个被拒：不写入、不推进 version', () => {
    const { store, page } = loadWith(59);
    expect(store.addComponent(makeNode('last'))).toBe(true);
    expect(page.components).toHaveLength(60);

    const version = store.version;
    expect(store.addComponent(makeNode('over'))).toBe(false);
    expect(page.components).toHaveLength(60);
    expect(page.components.some(n => n.id === 'over')).toBe(false);
    expect(store.version).toBe(version);
    expect(store.materialNodeCount).toBe(60);
  });

  it('批量整批拒绝：只剩 2 个名额时加 3 个，一个都不加', () => {
    const { store, page } = loadWith(58);
    const version = store.version;

    expect(store.addComponents([makeNode('a'), makeNode('b'), makeNode('c')], '粘贴')).toBe(false);
    expect(page.components).toHaveLength(58);
    expect(store.version).toBe(version);

    expect(store.addComponents([makeNode('a'), makeNode('b')], '粘贴')).toBe(true);
    expect(page.components).toHaveLength(60);
  });

  it('不占额度的类型在满页时仍然放行', () => {
    const { store, page } = loadWith(60);
    expect(store.addComponent(makeNode('line', 'connector'))).toBe(true);
    expect(store.addComponent(makeNode('board', 'frame'))).toBe(true);
    expect(page.components).toHaveLength(62);
    expect(store.materialNodeCount).toBe(60);
  });

  it('批量里混着不占额度的节点时，只按实际占用判定', () => {
    const { store } = loadWith(59);
    expect(store.addComponents([makeNode('a'), makeNode('l', 'connector')], '粘贴')).toBe(true);
    expect(store.materialNodeCount).toBe(60);
    expect(store.addComponents([makeNode('b'), makeNode('l2', 'connector')], '粘贴')).toBe(false);
  });

  it('存量已超限的页面能正常打开并读数，只是不再加', () => {
    const { store, page } = loadWith(75);
    expect(store.materialNodeCount).toBe(75);
    expect(store.addComponent(makeNode('x'))).toBe(false);
    expect(store.addComponents([makeNode('y')], '粘贴')).toBe(false);
    expect(page.components).toHaveLength(75);
  });

  it('materialNodeCount 只数组件类节点', () => {
    const { store } = loadWith(0);
    store.addComponent(makeNode('a'));
    store.addComponent(makeNode('l', 'connector'));
    store.addComponent(makeNode('p', 'pen'));
    store.addComponent(makeNode('f', 'frame'));
    expect(store.materialNodeCount).toBe(1);
  });

  it('读数不会停在旧值：先读一次缓存，再新增组件触发 markStruct', () => {
    const { store } = loadWith(10);
    expect(store.materialNodeCount).toBe(10); // 预热 computed 缓存
    store.addComponent(makeNode('extra')); // 原地 push + markStruct（currentPage 仍是同一页面对象）
    expect(store.materialNodeCount).toBe(11);
  });
});
