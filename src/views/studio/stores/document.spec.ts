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

import { computed, isReactive } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setSessionToken } from '@/utils/auth/tokenStore';
import type { ComponentSchema, StudioDocument, StudioPage } from '../types';
import { defaultAutoLayout } from '../types/layout';
import { studioPreferenceHttp } from '../repository/remote/studioPreferenceHttp';
import { bindCollabSink } from '../core/collab/bus';
import { createPage, resetTokenModeForTest, useDocumentStore } from './document';
import { useHistoryStore } from './history';

vi.mock('../repository/remote/studioPreferenceHttp', () => ({
  studioPreferenceHttp: {
    listUserPreferences: vi.fn(async () => ({})),
    batchSaveUserPreferences: vi.fn(async () => {})
  }
}));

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

describe('stores/document', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    resetTokenModeForTest();
    localStorage.clear();
    vi.clearAllMocks();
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
    store.load({
      document: makeDocument([page], page.id),
      pageRevisions: { [page.id]: 7 },
      projectRevision: 3
    });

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
    store.commitGeometry('a', {
      left: 30,
      top: 40,
      width: 50,
      height: 60,
      rotate: 15
    });

    // 引用不变 = 渲染层不会被整体替换；isReactive 为假 = 这次赋值不会触发响应（文档 01 §5.2-①）
    expect(page.components).toBe(listBefore);
    expect(page.components[0]).toBe(nodeBefore);
    expect(isReactive(page.components[0])).toBe(false);
    expect(page.components[0]).toMatchObject({
      left: 30,
      top: 40,
      width: 50,
      height: 60,
      rotate: 15
    });
  });

  it('commitGeometry 对不存在的 id 不产生版本变更', () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    store.load({ document: makeDocument([page], page.id) });
    const before = store.version;

    store.commitGeometry('missing', {
      left: 1,
      top: 1,
      width: 1,
      height: 1,
      rotate: 0
    });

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

  it('componentById / getComponentsByIds：O(1) 回查且顺序跟 ids', () => {
    const { store } = pageWith(['a', 'b', 'c']);
    expect(store.findComponent('b')?.id).toBe('b');
    expect(store.findComponent('missing')).toBeNull();
    expect(store.getComponentsByIds(['c', 'a']).map(n => n.id)).toEqual(['c', 'a']);
    expect(store.componentById.size).toBe(3);

    store.removeComponents(['b']);
    expect(store.findComponent('b')).toBeNull();
    expect(store.componentById.has('b')).toBe(false);
    expect(store.componentById.size).toBe(2);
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

  it('setNodeMask：可转曲节点用作/释放；text 拒绝', () => {
    const { store, page } = pageWith(['a', 'b']);
    const text = page.components.find(n => n.id === 'b')!;
    text.type = 'text';

    expect(store.setNodeMask(['a'], true)).toBe(true);
    expect(page.components.find(n => n.id === 'a')?.isMask).toBe(true);
    expect(store.setNodeMask(['b'], true)).toBe(false);
    expect(page.components.find(n => n.id === 'b')?.isMask).toBeUndefined();

    expect(store.setNodeMask(['a'], false)).toBe(true);
    expect(page.components.find(n => n.id === 'a')?.isMask).toBeUndefined();
  });

  it('commitGeometries 批量提交多个成员，只推进一次版本', () => {
    // 「整组移动只压一条历史」的实现基础：逐个 commitGeometry 会推进 N 次版本
    const { store, page } = pageWith(['a', 'b']);
    const before = store.version;

    store.commitGeometries([
      {
        id: 'a',
        geometry: { left: 10, top: 10, width: 5, height: 5, rotate: 0 }
      },
      {
        id: 'b',
        geometry: { left: 20, top: 20, width: 5, height: 5, rotate: 0 }
      }
    ]);

    expect(page.components.find(node => node.id === 'a')?.left).toBe(10);
    expect(page.components.find(node => node.id === 'b')?.left).toBe(20);
    expect(store.version).toBe(before + 1);
  });

  it('commitGeometries：dragMove=true 保留拖拽落点，默认入口仍由自动布局重新发牌', () => {
    // 多选/带子孙的移动是刚体平移，落点就是最终位置；
    // 对齐 / 面板改坐标这类入口不传 dragMove，流内子节点继续由布局接管（行为不变）。
    const store = useDocumentStore();
    const page = createPage('p1');
    const box = makeNode('box');
    box.type = 'frame';
    box.left = 100;
    box.top = 100;
    box.width = 400;
    box.height = 120;
    box.autoLayout = defaultAutoLayout('horizontal');
    const child = makeNode('c1');
    child.parentId = 'box';
    child.left = 120;
    child.top = 120;
    child.width = 40;
    child.height = 40;
    page.components.push(box, child);
    store.load({ document: makeDocument([page], page.id) });

    const moved = { left: 500, top: 500, width: 40, height: 40, rotate: 0 };
    store.commitGeometries([{ id: 'c1', geometry: moved }]);
    expect(page.components.find(node => node.id === 'c1')?.left).not.toBe(500);

    store.commitGeometries([{ id: 'c1', geometry: moved }], true);
    const after = page.components.find(node => node.id === 'c1')!;
    expect(after.left).toBe(500);
    expect(after.top).toBe(500);
    // 父级没跟着走 → 相对槽位偏移已变 → 自动转绝对定位，位置才是持久的
    expect(after.absolute).toBe(true);
  });

  it('commitGeometries：拖出槽位才转绝对定位', () => {
    const store = useDocumentStore();
    const page = createPage('p1');
    const box = makeNode('box');
    box.type = 'frame';
    box.left = 100;
    box.top = 100;
    box.width = 400;
    box.height = 120;
    box.autoLayout = defaultAutoLayout('horizontal');
    const c1 = makeNode('c1');
    c1.parentId = 'box';
    c1.left = 120;
    c1.top = 120;
    c1.width = 40;
    c1.height = 40;
    const c2 = makeNode('c2');
    c2.parentId = 'box';
    c2.left = 170;
    c2.top = 120;
    c2.width = 40;
    c2.height = 40;
    page.components.push(box, c1, c2);
    store.load({ document: makeDocument([page], page.id) });

    // 只拖两个兄弟（父级不动）：相对父级偏了，各自逃逸为绝对定位，落点不被吸回
    store.commitGeometries(
      [
        { id: 'c1', geometry: { left: 300, top: 260, width: 40, height: 40, rotate: 0 } },
        { id: 'c2', geometry: { left: 360, top: 260, width: 40, height: 40, rotate: 0 } }
      ],
      true
    );
    const escaped = page.components.find(node => node.id === 'c1')!;
    expect(escaped.absolute).toBe(true);
    expect(escaped.left).toBe(300);
    expect(escaped.top).toBe(260);
    expect(page.components.find(node => node.id === 'c2')?.absolute).toBe(true);
  });

  /**
   * Alt 拖出布局 = 逃逸为绝对定位，逃逸的容器得把自己的自由子孙一起带走：
   * 这批子孙不参与布局发牌，reflow 的容器跟随够不着它们，漏了就是「框出去了、框里的东西没动」。
   * 20261216-chenweihua
   */
  it('escapeAutoLayout：逃逸的节点带走不受布局发牌的子孙', () => {
    const store = useDocumentStore();
    const page = createPage('p1');
    const box = makeNode('box');
    box.type = 'frame';
    box.left = 100;
    box.top = 100;
    box.width = 400;
    box.height = 120;
    box.autoLayout = defaultAutoLayout('horizontal');
    const c1 = makeNode('c1');
    c1.parentId = 'box';
    c1.left = 120;
    c1.top = 120;
    c1.width = 80;
    c1.height = 40;
    const grand = makeNode('g');
    grand.parentId = 'c1';
    grand.left = 130;
    grand.top = 130;
    page.components.push(box, c1, grand);
    store.load({ document: makeDocument([page], page.id) });

    const ok = store.escapeAutoLayout({
      id: 'c1',
      geometry: { left: 300, top: 260, width: 80, height: 40, rotate: 0 }
    });
    expect(ok).toBe(true);
    expect(page.components.find(node => node.id === 'c1')?.absolute).toBe(true);
    expect(page.components.find(node => node.id === 'g')?.left).toBe(310);
    expect(page.components.find(node => node.id === 'g')?.top).toBe(270);
  });

  it('commitGeometries：整组同位移时子节点不逃逸，仍由父级布局发牌', () => {
    const store = useDocumentStore();
    const page = createPage('p1');
    const box = makeNode('box');
    box.type = 'frame';
    box.left = 100;
    box.top = 100;
    box.width = 400;
    box.height = 120;
    box.autoLayout = defaultAutoLayout('horizontal');
    const child = makeNode('c1');
    child.parentId = 'box';
    child.left = 120;
    child.top = 120;
    child.width = 40;
    child.height = 40;
    page.components.push(box, child);
    store.load({ document: makeDocument([page], page.id) });

    // 容器带着子孙一起平移（刚体批次）：相对父级的偏移没变，不该改写布局语义
    store.commitGeometries(
      [
        { id: 'box', geometry: { left: 160, top: 100, width: 400, height: 120, rotate: 0 } },
        { id: 'c1', geometry: { left: 180, top: 120, width: 40, height: 40, rotate: 0 } }
      ],
      true
    );
    expect(page.components.find(node => node.id === 'c1')?.absolute).toBeFalsy();
    expect(page.components.find(node => node.id === 'box')?.left).toBe(160);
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

  it('wrapInFrame 包进画框并挂 parentId，一条历史', () => {
    const { store, page } = pageWith(['a', 'b']);
    const a = page.components.find(n => n.id === 'a')!;
    const b = page.components.find(n => n.id === 'b')!;
    a.left = 10;
    a.top = 10;
    a.width = 40;
    a.height = 40;
    b.left = 70;
    b.top = 30;
    b.width = 40;
    b.height = 40;
    const before = store.version;

    const frameId = store.wrapInFrame(['a', 'b']);
    expect(frameId).toBeTruthy();
    const frame = page.components.find(n => n.id === frameId);
    expect(frame?.type).toBe('frame');
    expect(frame?.left).toBe(10);
    expect(frame?.top).toBe(10);
    expect(frame?.width).toBe(100);
    expect(frame?.height).toBe(60);
    expect(a.parentId).toBe(frameId);
    expect(b.parentId).toBe(frameId);
    expect(store.version).toBe(before + 1);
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

  it('removeComponents 级联删除挂在节点上的连线', () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    const a = makeNode('a');
    const b = makeNode('b');
    b.left = 200;
    const edge: ComponentSchema = {
      ...makeNode('cn'),
      type: 'connector',
      from: { id: 'a', port: 'right' },
      to: { id: 'b', port: 'left' },
      props: { route: 'elbow' }
    };
    store.load({ document: makeDocument([page], page.id) });
    page.components = [a, b, edge];
    store.removeComponents(['a']);
    expect(page.components.map(n => n.id)).toEqual(['b']);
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

  it('renameProject changes project name; empty or same name returns false', () => {
    const store = useDocumentStore();
    const page = createPage('page-1');
    store.load({ document: makeDocument([page], page.id), projectRevision: 1 });
    expect(store.renameProject('New Project')).toBe(true);
    expect(store.doc?.name).toBe('New Project');
    expect(store.renameProject('New Project')).toBe(false);
    expect(store.renameProject('   ')).toBe(false);
  });

  it('addPage 追加页面并写入 revision；同 id 不重复', () => {
    const store = useDocumentStore();
    const first = createPage('页面 1');
    store.load({
      document: makeDocument([first], first.id),
      pageRevisions: { [first.id]: 1 }
    });

    const second = createPage('页面 2');
    store.addPage(second, 3);
    expect(store.doc?.pages.map(page => page.id)).toEqual([first.id, second.id]);
    expect(store.doc?.pageCount).toBe(2);
    expect(store.pageRevisions[second.id]).toBe(3);

    const before = store.version;
    store.addPage(second, 9);
    expect(store.doc?.pages).toHaveLength(2);
    expect(store.pageRevisions[second.id]).toBe(3);
    expect(store.version).toBe(before);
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
    store.load({
      document: makeDocument([page], page.id),
      pageRevisions: { [page.id]: 5 },
      projectRevision: 5
    });

    store.reset();

    expect(store.doc).toBeNull();
    expect(store.currentPage).toBeNull();
    expect(store.pageRevisions).toEqual({});
    expect(store.projectRevision).toBe(0);
  });

  describe('背景（M6）', () => {
    it('页级为 null 时继承文档背景，设了覆盖就优先用覆盖', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      store.load({ document: makeDocument([page], page.id) });

      // 出厂文档背景是白色纯色
      expect(store.effectiveBackground).toEqual({
        type: 'solid',
        color: '#ffffff'
      });

      store.setBackground({ type: 'grid', size: 40, color: '#ccc', bg: '#fff' }, 'page');
      expect(store.effectiveBackground.type).toBe('grid');

      // 传 null = 恢复继承，与「设成 none」是两件事
      store.setBackground(null, 'page');
      expect(store.effectiveBackground).toEqual({
        type: 'solid',
        color: '#ffffff'
      });
    });

    it('「全部页」写文档背景，本页覆盖仍在时本页优先', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      store.load({ document: makeDocument([page], page.id) });
      store.setBackground({ type: 'solid', color: '#ff0000' }, 'page');

      store.setBackground({ type: 'solid', color: '#00ff00' }, 'document');

      expect(store.effectiveBackground).toEqual({
        type: 'solid',
        color: '#ff0000'
      });
      store.setBackground(null, 'page');
      expect(store.effectiveBackground).toEqual({
        type: 'solid',
        color: '#00ff00'
      });
    });

    it('applyBackgroundToAllPages：写入文档并清本页覆盖', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      store.load({ document: makeDocument([page], page.id) });
      store.setBackground({ type: 'solid', color: '#ff0000' }, 'page');

      store.applyBackgroundToAllPages({ type: 'solid', color: '#00ff00' });

      expect(store.currentPage?.background ?? null).toBeNull();
      expect(store.doc?.background).toEqual({
        type: 'solid',
        color: '#00ff00'
      });
      expect(store.effectiveBackground).toEqual({
        type: 'solid',
        color: '#00ff00'
      });
    });

    it('本页写入 clone，不与文档背景共享引用', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      store.load({ document: makeDocument([page], page.id) });
      store.setBackground({ type: 'solid', color: '#ff0000' }, 'document');
      store.setBackground(store.effectiveBackground, 'page');
      const pageBg = store.currentPage?.background;
      expect(pageBg).toBeTruthy();
      expect(pageBg).not.toBe(store.doc?.background);
      if (pageBg && pageBg.type === 'solid') pageBg.color = '#111111';
      expect(store.doc?.background).toEqual({
        type: 'solid',
        color: '#ff0000'
      });
    });

    it('文档背景不接受 null，避免画布失去兜底', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      store.load({ document: makeDocument([page], page.id) });

      store.setBackground(null, 'document');

      expect(store.doc?.background).toEqual({
        type: 'solid',
        color: '#ffffff'
      });
    });

    it('改背景会推进 version 并换掉 doc 引用（否则界面不变色）', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      store.load({ document: makeDocument([page], page.id) });
      const before = store.doc;
      const version = store.version;

      store.setBackground({ type: 'none' }, 'page');

      expect(store.version).toBe(version + 1);
      expect(store.doc).not.toBe(before);
    });
  });

  describe('非画布区域底色（三级生效）', () => {
    it('默认仅本页；同画布/同项目另页可继承，页覆盖优先', () => {
      const store = useDocumentStore();
      const first = createPage('页面 1');
      const second = createPage('页面 2');
      store.load({ document: makeDocument([first, second], first.id) });
      const canvasId = store.doc!.currentCanvasId;

      store.setWorkspaceBackground('#111111', 'page');
      expect(store.effectiveWorkspaceBackground).toBe('#111111');
      expect(store.doc?.pages.find(p => p.id === first.id)?.workspaceBackground).toBe('#111111');
      expect(store.doc?.workspaceBackground).toBeUndefined();

      store.setCurrentPage(second.id);
      expect(store.effectiveWorkspaceBackground).toBeUndefined();

      store.setWorkspaceBackground('#222222', 'canvas');
      expect(store.effectiveWorkspaceBackground).toBe('#222222');
      expect(store.doc?.canvases.find(c => c.id === canvasId)?.workspaceBackground).toBe('#222222');

      store.setCurrentPage(first.id);
      // 写同画布会清掉页级覆盖，本页也走画布色
      expect(store.effectiveWorkspaceBackground).toBe('#222222');
      expect(store.doc?.pages.find(p => p.id === first.id)?.workspaceBackground).toBeUndefined();

      store.setWorkspaceBackground('#333333', 'project');
      expect(store.doc?.canvases.find(c => c.id === canvasId)?.workspaceBackground).toBeUndefined();
      store.setCurrentPage(second.id);
      expect(store.effectiveWorkspaceBackground).toBe('#333333');
      expect(JSON.parse(store.exportLibraryJson()).workspaceBackground).toBe('#333333');
    });

    it('页级色提升到同画布后，同画布其他页立刻生效', () => {
      const store = useDocumentStore();
      const first = createPage('页面 1');
      const second = createPage('页面 2');
      store.load({ document: makeDocument([first, second], first.id) });

      store.setWorkspaceBackground('#aa0000', 'page');
      store.setWorkspaceBackground('#aa0000', 'canvas');
      expect(store.doc?.pages.find(p => p.id === first.id)?.workspaceBackground).toBeUndefined();

      store.setCurrentPage(second.id);
      expect(store.effectiveWorkspaceBackground).toBe('#aa0000');
    });

    it('canvas 级写入进 libraryJson map', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      store.load({ document: makeDocument([page], page.id) });
      const canvasId = store.doc!.currentCanvasId;
      store.setWorkspaceBackground('#abcdef', 'canvas');
      const lib = JSON.parse(store.exportLibraryJson());
      expect(lib.canvasWorkspaceBackground[canvasId]).toBe('#abcdef');
      expect(lib.workspaceBackground).toBeUndefined();
    });
  });

  describe('外观写入（M6）', () => {
    /** 装配一个含单节点的文档，返回该节点便于断言 */
    function withNode(store: ReturnType<typeof useDocumentStore>, node: ComponentSchema) {
      const page = createPage('页面 1');
      store.load({ document: makeDocument([page], page.id) });
      page.components.push(node);
      return node;
    }

    it('setNodeStyle 是合并而不是覆盖：改填充不会清掉描边', () => {
      const store = useDocumentStore();
      const node = withNode(store, makeNode('a'));
      node.style = { stroke: { color: '#123456', width: 2 } };

      store.setNodeStyle(['a'], { fill: { type: 'solid', color: '#ff0000' } });

      expect(node.style.fill).toEqual({ type: 'solid', color: '#ff0000' });
      expect(node.style.stroke).toEqual({ color: '#123456', width: 2 });
    });

    it('setNodeStyle 丢掉 undefined 的键（它存不进后端，允许生效会「存回去就丢」）', () => {
      const store = useDocumentStore();
      const node = withNode(store, makeNode('a'));
      const before = store.version;

      store.setNodeStyle(['a'], { color: undefined });

      // 全部键都是 undefined = 没有实际修改，不该留下一条脏记录
      expect(store.version).toBe(before);
      expect(node.style.color).toBeUndefined();
    });

    it('setNodeField 同时改圆角与透明度，并作用于整批选中对象', () => {
      const store = useDocumentStore();
      const first = withNode(store, makeNode('a'));
      const second = makeNode('b');
      store.currentPage?.components.push(second);

      store.setNodeField(['a', 'b'], { radius: 12, opacity: 0.5 });

      expect(first.radius).toBe(12);
      expect(second.opacity).toBe(0.5);
    });

    it('aspectLock 时只改宽则按节点自身比例补高', () => {
      const store = useDocumentStore();
      const node = withNode(store, {
        ...makeNode('a'),
        width: 200,
        height: 100,
        aspectLock: true
      });

      store.setNodeField(['a'], { width: 300 });

      expect(node.width).toBe(300);
      expect(node.height).toBe(150);
    });

    it('未锁定时只改宽不改高', () => {
      const store = useDocumentStore();
      const node = withNode(store, {
        ...makeNode('a'),
        width: 200,
        height: 100
      });

      store.setNodeField(['a'], { width: 300 });

      expect(node.width).toBe(300);
      expect(node.height).toBe(100);
    });

    it('aspectLock 开关可写入并可关闭', () => {
      const store = useDocumentStore();
      const node = withNode(store, makeNode('a'));

      store.setNodeField(['a'], { aspectLock: true });
      expect(node.aspectLock).toBe(true);

      store.setNodeField(['a'], { aspectLock: false });
      expect(node.aspectLock).toBe(false);
    });

    it('未命中任何 id 时不推进 version，避免无意义的自动保存', () => {
      const store = useDocumentStore();
      withNode(store, makeNode('a'));
      const before = store.version;

      store.setNodeField(['不存在'], { opacity: 0.2 });

      expect(store.version).toBe(before);
    });

    /**
     * 这条守的是「属性面板为什么必须把派生值挂到 version 上」。
     *
     * 节点是就地改写的，`nodes -> base -> 具体字段` 这条链在 `base` 那一层拿到的
     * 永远是同一个节点对象，Vue 的 `hasChanged` 判定「值没变」就不再往下传播。
     * 后果是画布变了、面板不动：点「无描边」后画布立刻出现边框，面板却仍写着
     * 「无描边」、「虚线」按钮一直禁用（M6 浏览器实测抓到的问题）。
     */
    it('节点就地改写时派生链必须挂 version，否则停在旧值', () => {
      const store = useDocumentStore();
      const node = withNode(store, makeNode('a'));

      // 复刻面板的取数结构：一层「按选中过滤」，再往下取字段
      const nodes = computed(() => store.orderedComponents.filter(item => item.id === 'a'));
      const base = computed(() => nodes.value[0] ?? null);
      const stale = computed(() => (base.value?.style.stroke?.width ?? 0) > 0);

      // 面板的修法：让中间层产出新对象（把版本号一起装进快照），依赖链就不会断
      const revision = computed(() => store.version);
      const freshNodes = computed(() => ({
        revision: revision.value,
        node: nodes.value[0] ?? null
      }));
      const fresh = computed(() => (freshNodes.value.node?.style.stroke?.width ?? 0) > 0);

      expect(stale.value).toBe(false);
      expect(fresh.value).toBe(false);

      store.setNodeStyle(['a'], { stroke: { color: '#d9d9d9', width: 1 } });

      // 数据确实写进去了，但节点对象引用没变 —— 就是这一条让下游 computed 不再重算
      expect(node.style.stroke?.width).toBe(1);
      expect(base.value).toBe(node);

      expect(stale.value).toBe(false);
      expect(fresh.value).toBe(true);
    });
  });

  describe('参考线 setGuides', () => {
    it('连续两次写入各占一条历史，Undo 可逐步回退', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      store.load({ document: makeDocument([page], page.id) });
      const history = useHistoryStore();

      store.setGuides([{ id: 'g1', axis: 'x', position: 10 }], '添加参考线');
      store.setGuides(
        [
          { id: 'g1', axis: 'x', position: 10 },
          { id: 'g2', axis: 'y', position: 20 }
        ],
        '添加参考线'
      );
      expect(history.past).toHaveLength(2);
      expect(store.currentPage?.guides).toHaveLength(2);

      const last = history.popPast();
      expect(last).not.toBeNull();
      if (last) store.applyPageEdit(last.pageId, last.before);
      expect(store.currentPage?.guides).toHaveLength(1);
      expect(store.currentPage?.guides?.[0].id).toBe('g1');
    });
  });

  describe('评论钉', () => {
    it('添加后撤销回到空列表', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      store.load({ document: makeDocument([page], page.id) });
      const history = useHistoryStore();

      const id = store.addCommentPin(12, 34, '看这里');
      expect(id).toBeTruthy();
      expect(store.currentPage?.comments).toHaveLength(1);
      expect(history.past).toHaveLength(1);

      const last = history.popPast();
      expect(last).not.toBeNull();
      if (last) store.applyPageEdit(last.pageId, last.before);
      expect(store.currentPage?.comments).toEqual([]);
    });
  });

  describe('恢复版本切片', () => {
    it('按页 id 写回组件并可撤销', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      store.load({ document: makeDocument([page], page.id) });
      store.addComponent(makeNode('a'));
      expect(store.currentPage?.components).toHaveLength(1);

      const ok = store.restorePageSlices([
        {
          id: page.id,
          components: [],
          comments: [],
          guides: [],
          background: null,
          view: { x: 0, y: 0, zoom: 1 }
        }
      ]);
      expect(ok).toBe(true);
      expect(store.currentPage?.components).toHaveLength(0);

      const history = useHistoryStore();
      const last = history.popPast();
      expect(last?.label).toBe('恢复版本');
      if (last) store.applyPageEdit(last.pageId, last.before);
      expect(store.currentPage?.components).toHaveLength(1);
    });

    it('协作态恢复后把整页 page.patch 补进房间（20261227-chenweihua）', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      store.load({ document: makeDocument([page], page.id) });
      store.addComponent(makeNode('a', 0));
      store.addComponent(makeNode('b', 1));

      const ops: Array<{ kind: string; pageId: string; payload: Record<string, unknown> }> = [];
      bindCollabSink(op => ops.push(op));
      try {
        const ok = store.restorePageSlices([
          {
            id: page.id,
            components: [makeNode('a', 0)],
            comments: [],
            guides: [],
            background: null,
            view: { x: 0, y: 0, zoom: 1 }
          }
        ]);
        expect(ok).toBe(true);
        const patch = ops.find(op => op.kind === 'page.patch' && op.pageId === page.id);
        expect(patch).toBeTruthy();
        const fields = patch?.payload.fields as { components?: ComponentSchema[] } | undefined;
        expect(fields?.components?.map(item => item.id)).toEqual(['a']);
      } finally {
        bindCollabSink(null);
      }
    });
  });

  describe('远程操作', () => {
    it('applyCollabSnapshot 覆盖同 id 页，不切当前页，并清空撤销', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      const other = createPage('页面 2');
      store.load({ document: makeDocument([page, other], page.id) });
      store.addComponent(makeNode('local'));
      const history = useHistoryStore();
      expect(history.undoCount).toBeGreaterThan(0);

      const currentId = store.doc?.currentPageId ?? '';
      const first = store.doc?.pages[0];
      expect(first).toBeTruthy();
      if (!first) return;
      const ok = store.applyCollabSnapshot([
        {
          ...first,
          name: '改名',
          background: { type: 'solid', color: '#112233' },
          components: [makeNode('remote')]
        },
        other
      ]);
      expect(ok).toBe(true);
      expect(store.doc?.currentPageId).toBe(currentId);
      expect(store.doc?.pages[0].name).toBe('改名');
      expect(store.doc?.pages[0].background).toEqual({
        type: 'solid',
        color: '#112233'
      });
      expect(store.doc?.pages[0].components[0]?.id).toBe('remote');
      expect(store.doc?.pages[1].components).toHaveLength(0);
      expect(history.undoCount).toBe(0);
    });

    /**
     * 20261029-chenweihua：断线期间的编辑只活在内存里，重连时服务端先推快照。
     * keepLocal 命中的页必须以本机为准，否则那次编辑被房间旧内容抹掉，
     * 用户点保存重放上去的是已被抹掉的旧内容 —— 不报错、不提示，改动却静默丢失。
     */
    it('applyCollabSnapshot 对 keepLocal 里的页保留本机内容，名单外的页照常对齐', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      const other = createPage('页面 2');
      store.load({ document: makeDocument([page, other], page.id) });
      store.addComponent(makeNode('local'));

      const first = store.doc?.pages[0];
      expect(first).toBeTruthy();
      if (!first) return;
      const ok = store.applyCollabSnapshot(
        [{ ...first, name: '改名', components: [makeNode('remote')] }, other],
        new Set([first.id])
      );
      expect(ok).toBe(true);
      expect(store.doc?.pages[0].components.map(node => node.id)).toEqual(['local']);
      expect(store.doc?.pages[1].components).toHaveLength(0);
    });

    /**
     * 20261214-chenweihua（P0-9）：快照里「内容未就绪」的页（懒加载页壳）绝不能覆盖本机。
     *
     * 旧实现无条件 `page.components = cloneValue(next.components ?? [])`：
     * 服务端房间里的页壳是空数组，一覆盖本机这一页就被洗空，随后压实把空内容写回库 ——
     * 表现是「打开项目什么都没干，页面内容没了」，且不报错、不提示。
     * 判定口径与服务端 isPageContentNotReady 一致：显式 contentReady=false，或 components 不是数组。
     */
    it('applyCollabSnapshot 遇到未就绪页壳（contentReady=false）时不覆盖本机内容', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      const other = createPage('页面 2');
      store.load({ document: makeDocument([page, other], page.id) });
      store.addComponent(makeNode('local'));

      const first = store.doc?.pages[0];
      expect(first).toBeTruthy();
      if (!first) return;

      const ok = store.applyCollabSnapshot([{ ...first, contentReady: false, components: [] }, other]);
      expect(ok).toBe(true);
      expect(store.doc?.pages[0].components.map(node => node.id)).toEqual(['local']);
    });

    it('applyCollabSnapshot 遇到 components 缺失的页时不覆盖本机内容', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      const other = createPage('页面 2');
      store.load({ document: makeDocument([page, other], page.id) });
      store.addComponent(makeNode('local'));

      const first = store.doc?.pages[0];
      expect(first).toBeTruthy();
      if (!first) return;

      const ok = store.applyCollabSnapshot([{ ...first, components: undefined as never }, other]);
      expect(ok).toBe(true);
      expect(store.doc?.pages[0].components.map(node => node.id)).toEqual(['local']);
    });

    it('applyCollabSnapshot 对已就绪的空页照常覆盖（用户真的清空了这一页）', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      const other = createPage('页面 2');
      store.load({ document: makeDocument([page, other], page.id) });
      store.addComponent(makeNode('local'));

      const first = store.doc?.pages[0];
      expect(first).toBeTruthy();
      if (!first) return;

      const ok = store.applyCollabSnapshot([{ ...first, contentReady: true, components: [] }, other]);
      expect(ok).toBe(true);
      expect(store.doc?.pages[0].components).toHaveLength(0);
    });

    /**
     * 20261214-chenweihua（P0-9 续）：快照里没有的页不能当「已被删除」。
     *
     * 房间可能是残缺的 —— 客户端 baseline 因页壳未水合被推迟、或被服务端整批拒绝时房间为空，
     * 之后任意一条 op 只会让 healRoom 从库补进「被触及的那一页」，压实出来的快照就只有这一页。
     * 旧实现按快照裁剪本机页列表（filter keep.has），其余页会从界面上消失，不报错、不提示。
     */
    it('applyCollabSnapshot 不删除快照里没有的本机页', () => {
      const store = useDocumentStore();
      const page = createPage('页面 1');
      const other = createPage('页面 2');
      store.load({ document: makeDocument([page, other], page.id) });
      store.addComponent(makeNode('local'));

      const first = store.doc?.pages[0];
      expect(first).toBeTruthy();
      if (!first) return;

      // 残缺快照：只带第一页
      const ok = store.applyCollabSnapshot([{ ...first, components: [makeNode('remote')] }]);
      expect(ok).toBe(true);
      expect(store.doc?.pages).toHaveLength(2);
      expect(store.doc?.pages.map(item => item.id).sort()).toEqual([page.id, other.id].sort());
      expect(store.doc?.pages[0].components[0]?.id).toBe('remote');
    });
  });

  describe('表格 setNodeCells / setNodeColWidths（文档 25）', () => {
    function makeTable(id: string): ComponentSchema {
      return {
        ...makeNode(id),
        type: 'table',
        width: 480,
        height: 240,
        cells: [
          ['表头 1', '表头 2', '表头 3', '表头 4'],
          ['', '', '', ''],
          ['', '', '', ''],
          ['', '', '', '']
        ],
        props: { header: true, colWidths: [0.25, 0.25, 0.25, 0.25] }
      };
    }

    it('加行放大包围盒高度，列宽份数仍归一', () => {
      const store = useDocumentStore();
      const page = createPage('p1');
      store.load({ document: makeDocument([page], page.id) });
      store.addComponent(makeTable('t1'));
      const before = store.findComponent('t1')!;
      expect(before.height).toBe(240);
      const next = [...before.cells!, ['', '', '', '']];
      store.setNodeCells(['t1'], next);
      const after = store.findComponent('t1')!;
      expect(after.cells).toHaveLength(5);
      expect(after.height).toBe(300);
      expect(after.width).toBe(480);
      const widths = after.props?.colWidths as number[];
      expect(widths).toHaveLength(4);
      expect(widths.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
    });

    it('加列放大宽度并同步列宽份数', () => {
      const store = useDocumentStore();
      const page = createPage('p1');
      store.load({ document: makeDocument([page], page.id) });
      store.addComponent(makeTable('t1'));
      const cells = store.findComponent('t1')!.cells!.map(row => [...row, '']);
      store.setNodeCells(['t1'], cells);
      const after = store.findComponent('t1')!;
      expect(after.cells![0]).toHaveLength(5);
      expect(after.width).toBe(600);
      expect((after.props?.colWidths as number[]).length).toBe(5);
    });

    it('setNodeColWidths 只改比例不改 cells', () => {
      const store = useDocumentStore();
      const page = createPage('p1');
      store.load({ document: makeDocument([page], page.id) });
      store.addComponent(makeTable('t1'));
      const beforeCells = JSON.stringify(store.findComponent('t1')!.cells);
      store.setNodeColWidths(['t1'], [0.4, 0.2, 0.2, 0.2]);
      const after = store.findComponent('t1')!;
      expect(JSON.stringify(after.cells)).toBe(beforeCells);
      expect(after.props?.colWidths).toEqual([0.4, 0.2, 0.2, 0.2]);
    });

    it('合并区经 setNodeProps 写入且可撤销标签为外观', () => {
      const store = useDocumentStore();
      const history = useHistoryStore();
      const page = createPage('p1');
      store.load({ document: makeDocument([page], page.id) });
      store.addComponent(makeTable('t1'));
      const undoBefore = history.undoCount;
      store.setNodeProps(['t1'], { merges: [{ r: 1, c: 0, rs: 2, cs: 2 }] });
      expect(store.findComponent('t1')!.props?.merges).toEqual([{ r: 1, c: 0, rs: 2, cs: 2 }]);
      expect(history.undoCount).toBeGreaterThan(undoBefore);
    });
  });

  describe('页面事件/变量撤销', () => {
    it('setPageVariables 后 undo 能还原', () => {
      const store = useDocumentStore();
      const history = useHistoryStore();
      const page = createPage('p1');
      store.load({ document: makeDocument([page], page.id) });
      expect(store.currentPage?.variables).toBeUndefined();
      store.setPageVariables(
        [
          {
            id: 'v1',
            name: 'score',
            type: 'number',
            scope: 'page',
            defaultValue: 1
          }
        ],
        '添加页面变量'
      );
      expect(store.currentPage?.variables).toHaveLength(1);
      const entry = history.popPast();
      expect(entry?.label).toBe('添加页面变量');
      expect(entry?.before.variables).toEqual([]);
      if (entry) store.applyPageEdit(entry.pageId, entry.before);
      expect(store.currentPage?.variables).toBeUndefined();
    });

    it('setPageEvents 后 undo 能还原', () => {
      const store = useDocumentStore();
      const history = useHistoryStore();
      const page = createPage('p1');
      store.load({ document: makeDocument([page], page.id) });
      store.setPageEvents([{ id: 'e1', trigger: 'pageLoad', actions: [{ type: 'back' }] }], '添加页面事件');
      expect(store.currentPage?.events).toHaveLength(1);
      const entry = history.popPast();
      expect(entry?.label).toBe('添加页面事件');
      if (entry) store.applyPageEdit(entry.pageId, entry.before);
      expect(store.currentPage?.events).toBeUndefined();
    });
  });

  describe('P2-T32-03 命名联动与循环', () => {
    it('renameComponentDef 联动同名实例与主节点，不改自定义名', () => {
      const store = useDocumentStore();
      const page = createPage('p1');
      const main = makeNode('main1');
      main.name = 'Button';
      page.components.push(main);
      store.load({ document: makeDocument([page], page.id) });
      expect(store.createMainComponent(['main1'])).toBe(true);
      const def = store.doc!.componentDefs![0]!;
      expect(def.name).toBe('Button');
      const instId = store.createInstance(['main1']);
      expect(instId).toBeTruthy();
      const inst = store.currentPage!.components.find(c => c.id === instId)!;
      expect(inst.name).toBe('Button');

      expect(store.renameComponentDef(def.id, 'Primary')).toBe(true);
      expect(def.name).toBe('Primary');
      expect(main.name).toBe('Primary');
      expect(inst.name).toBe('Primary');

      inst.name = 'My Button';
      expect(store.renameComponentDef(def.id, 'Secondary')).toBe(true);
      expect(def.name).toBe('Secondary');
      expect(main.name).toBe('Secondary');
      expect(inst.name).toBe('My Button');
      expect(store.renameComponentDef(def.id, '   ')).toBe(false);
    });

    it('自嵌套实例进主树被拦截并写入 componentNotice', () => {
      const store = useDocumentStore();
      const page = createPage('p1');
      const main = makeNode('mainA');
      main.type = 'frame';
      main.name = 'A';
      main.autoLayout = defaultAutoLayout('horizontal');
      page.components.push(main);
      store.load({ document: makeDocument([page], page.id) });
      expect(store.createMainComponent(['mainA'])).toBe(true);
      const instId = store.createInstance(['mainA']);
      expect(instId).toBeTruthy();
      expect(store.joinAutoLayout(instId!, 'mainA', 0)).toBe(false);
      expect(store.componentNotice).toMatch(/循环引用/);
      const inst = store.currentPage!.components.find(c => c.id === instId)!;
      expect(inst.parentId).toBeNull();
    });
  });

  describe('P2-T33-01 数据源与绑定', () => {
    it('setDocumentDataSources / setNodeBinding 可撤销', () => {
      const store = useDocumentStore();
      const history = useHistoryStore();
      const page = createPage('p1');
      const text = makeNode('t1');
      text.type = 'text';
      text.props = { text: 'raw' };
      page.components.push(text);
      store.load({ document: makeDocument([page], page.id) });

      store.setDocumentDataSources([
        {
          id: 'ds1',
          name: 'demo',
          type: 'static',
          staticData: { title: 'Hi' },
          mock: { title: 'Hi' }
        }
      ]);
      expect(store.doc?.dataSources).toHaveLength(1);

      expect(
        store.setNodeBinding(['t1'], {
          bindings: [{ target: 'content', key: 'text', expression: '{{ demo.title }}' }],
          condition: { expression: 'true', fallback: 'hide' }
        })
      ).toBe(true);
      expect(store.currentPage!.components.find(c => c.id === 't1')!.bindings?.[0]?.expression).toContain('demo.title');
      expect(store.currentPage!.components.find(c => c.id === 't1')!.condition?.fallback).toBe('hide');

      const entry = history.popPast();
      expect(entry?.label).toBe('数据绑定');
      if (entry) store.applyPageEdit(entry.pageId, entry.before);
      expect(store.currentPage!.components.find(c => c.id === 't1')!.bindings).toBeUndefined();
    });
  });

  describe('P3-T39-02 区间样式与文本样式库', () => {
    it('setNodeTextRunStyle 可撤销；create/apply 文本样式', () => {
      const store = useDocumentStore();
      const history = useHistoryStore();
      const page = createPage('p1');
      const text = makeNode('t1');
      text.type = 'text';
      text.props = { text: 'hello' };
      text.style = { fontSize: 16, fontWeight: 400, color: '#111' };
      page.components.push(text);
      store.load({ document: makeDocument([page], page.id) });

      expect(store.setNodeTextRunStyle(['t1'], { start: 0, end: 2 }, { fontWeight: 700 })).toBe(true);
      expect(store.currentPage!.components[0]!.props.runs).toEqual([{ start: 0, end: 2, style: { fontWeight: 700 } }]);
      const runEntry = history.popPast();
      expect(runEntry?.label).toBe('区间样式');
      if (runEntry) store.applyPageEdit(runEntry.pageId, runEntry.before);
      expect(store.currentPage!.components[0]!.props.runs).toBeUndefined();

      const id = store.createTextStyleFromNodes(['t1'], '标题');
      expect(id).toBeTruthy();
      expect(store.textStyles().some(s => s.name === '标题')).toBe(true);
      expect(store.currentPage!.components[0]!.props.textStyleId).toBe(id);

      const t2 = makeNode('t2');
      t2.type = 'text';
      t2.props = { text: 'world' };
      store.currentPage!.components.push(t2);
      expect(store.applyTextStyle(['t2'], id!)).toBe(true);
      expect(store.currentPage!.components.find(c => c.id === 't2')!.props.textStyleId).toBe(id);
      expect(store.currentPage!.components.find(c => c.id === 't2')!.style.fontSize).toBe(16);
    });
  });

  describe('TOKEN_MODE 后台优先（文档 35 §7）', () => {
    const preferKey = 'variableMode';
    const lsKey = 'studio.variableMode';

    /** 等一个真实防抖周期（500ms），让上推真正发出 */
    function waitFlush(): Promise<void> {
      return new Promise<void>(resolve => {
        setTimeout(resolve, 520);
      });
    }

    it('后台通切换模式：只防抖写后台，不落本地副本', async () => {
      const store = useDocumentStore();
      store.load({ document: makeDocument([createPage('p1')], 'p1') });

      store.setTokenMode('dark');
      expect(store.tokenMode).toBe('dark');
      // 本地不留任何副本：同步角度读不到东西，也就不可能反过来覆盖后台
      expect(localStorage.getItem(lsKey)).toBeNull();
      expect(studioPreferenceHttp.batchSaveUserPreferences).not.toHaveBeenCalled();

      await waitFlush();
      expect(studioPreferenceHttp.batchSaveUserPreferences).toHaveBeenCalledWith({ [preferKey]: 'dark' });
      expect(localStorage.getItem(lsKey)).toBeNull();
    });

    it('后台写失败：本机值保留在内存，但不落本地副本', async () => {
      const store = useDocumentStore();
      store.load({ document: makeDocument([createPage('p1')], 'p1') });

      vi.mocked(studioPreferenceHttp.batchSaveUserPreferences).mockRejectedValueOnce(new Error('down'));
      store.setTokenMode('dark');

      await waitFlush();
      expect(store.tokenMode).toBe('dark');
      expect(localStorage.getItem(lsKey)).toBeNull();
    });

    it('后台偏好恢复：值一律以后台为准，历史本地副本不得反向覆盖', async () => {
      vi.mocked(studioPreferenceHttp.listUserPreferences).mockResolvedValueOnce({
        [preferKey]: 'dark'
      } as Record<string, unknown>);
      // 模拟旧版本遗留在本机的副本：它无权决定这次渲染成什么
      localStorage.setItem(lsKey, 'light');
      // 20261029-chenweihua：本用例恒失败的真实原因是 setup 那道登录门槛 ——
      // document.ts 只在 `getToken()` 有值时才 loadRemoteTokenMode()（20261013 为避开未登录 401 加的），
      // 而单测里内存没有 access token，恢复逻辑压根没跑，值自然停在默认 'light'。
      // 补一张内存令牌把「已登录」这一前提坐实，断言才测到它想测的东西。
      setSessionToken('token-for-test');

      const store = useDocumentStore();
      store.load({ document: makeDocument([createPage('p1')], 'p1') });
      // loadRemoteTokenMode 是 setup 里 fire-and-forget 的异步，等一个宏任务把微任务队列排空
      // （await Promise.resolve() 次数依赖具体实现层数，不稳健）
      await new Promise<void>(resolve => {
        setTimeout(resolve, 0);
      });

      expect(store.tokenMode).toBe('dark');
      expect(studioPreferenceHttp.batchSaveUserPreferences).not.toHaveBeenCalled();
      // 用完即清：别把「已登录」留给后面的用例（它们默认无令牌）
      setSessionToken(null);
    });
  });

  describe('页级标记：隐藏 / 锁定 / 访问口令（20261216-chenweihua）', () => {
    /** createPage 的第一个参数是页名，id 由 nextId 生成；用例统一从 store 回读真实 id */
    function loadOnePage() {
      const store = useDocumentStore();
      store.load({ document: makeDocument([createPage('p1')]) });
      const pageId = store.doc?.pages[0].id ?? '';
      store.setCurrentPage(pageId);
      return { store, pageId };
    }

    it('setPageAccessFlags 逐键生效：只传 hidden 不会顺手抹掉锁定与口令', () => {
      const { store, pageId } = loadOnePage();
      expect(store.setPageAccessFlags(pageId, { locked: true, accessHash: 'a'.repeat(64) })).toBe(true);

      const page = () => store.doc?.pages[0];
      expect(page()?.locked).toBe(true);
      expect(page()?.hidden).toBeUndefined();
      // 只改隐藏：另两键必须原地不动
      expect(store.setPageAccessFlags(pageId, { hidden: true })).toBe(true);
      expect(page()?.hidden).toBe(true);
      expect(page()?.locked).toBe(true);
      expect(page()?.accessHash).toBe('a'.repeat(64));
    });

    it('关掉标记是删键不是写 false；无变化返回 false 不标脏', () => {
      const { store, pageId } = loadOnePage();
      expect(store.setPageAccessFlags(pageId, { hidden: true })).toBe(true);
      expect(store.doc?.pages[0].hidden).toBe(true);

      expect(store.setPageAccessFlags(pageId, { hidden: false })).toBe(true);
      expect('hidden' in (store.doc?.pages[0] ?? {})).toBe(false);
      store.takeLibraryDirty();
      // 已经是 undefined 再关一次：没有变化，不该把库标脏触发一次无谓的 PUT
      expect(store.setPageAccessFlags(pageId, { hidden: false })).toBe(false);
      expect(store.isLibraryDirty()).toBe(false);
    });

    it('口令传空串等价清除；标记改动会标库脏并随 libraryJson 导出', () => {
      const { store, pageId } = loadOnePage();
      store.setPageAccessFlags(pageId, { accessHash: 'b'.repeat(64) });
      expect(store.isLibraryDirty()).toBe(true);
      expect(JSON.parse(store.exportLibraryJson()).pageFlags).toEqual({ [pageId]: { accessHash: 'b'.repeat(64) } });

      store.setPageAccessFlags(pageId, { accessHash: '' });
      expect(store.doc?.pages[0].accessHash).toBeUndefined();
      expect(JSON.parse(store.exportLibraryJson()).pageFlags).toBeUndefined();
    });

    it('锁定页拒绝可撤销写入，也不让撤销回滚覆盖内容', () => {
      const { store, pageId } = loadOnePage();
      store.addComponent(makeNode('n_base'));
      const before = store.doc?.pages[0].components.length ?? 0;

      store.setPageAccessFlags(pageId, { locked: true });
      // addComponent 走 runUndoable：锁定后整条写入早退
      store.addComponent(makeNode('n_locked_skip'));
      expect(store.doc?.pages[0].components.map(item => item.id)).toEqual(['n_base'].slice(0, before));

      // applyPageEdit 绕过 runUndoable，必须单独拦下并给出可区分的失败原因
      const applied = store.applyPageEdit(pageId, {
        components: [makeNode('n_undo')],
        background: null,
        guides: []
      });
      expect(applied).toBe(false);
      expect(store.pageEditBlockedReason).toBe('readonly');
      expect(store.doc?.pages[0].components.some(item => item.id === 'n_undo')).toBe(false);
    });

    it('currentPageReadonly 随锁定翻转，锁定页的 bringToFront 直写也被拦下', () => {
      // 只读结论要能被 UI 直接取用（画布禁用、保存置灰都读它），
      // 且不能只有 runUndoable 一条路被守 —— bringToFront 是拖拽回调里的直写，不走 runUndoable。
      const { store, pageId } = loadOnePage();
      store.addComponent(makeNode('a'));
      store.addComponent(makeNode('b'));
      const page = () => store.doc?.pages[0];
      const layerOf = () => Object.fromEntries((page()?.components ?? []).map(item => [item.id, item.zIndex]));
      expect(store.currentPageReadonly).toBe(false);
      expect(layerOf()).toEqual({ a: 1, b: 2 });

      store.setPageAccessFlags(pageId, { locked: true });
      expect(store.currentPageReadonly).toBe(true);

      const before = store.version;
      store.bringToFront('a');
      expect(layerOf()).toEqual({ a: 1, b: 2 });
      // 版本不推进 = 不会因此标脏，自动保存不会被一次无效拖拽唤起
      expect(store.version).toBe(before);

      store.setPageAccessFlags(pageId, { locked: false });
      expect(store.currentPageReadonly).toBe(false);
    });

    it('解锁后恢复可写', () => {
      const { store, pageId } = loadOnePage();
      store.setPageAccessFlags(pageId, { locked: true });
      store.setPageAccessFlags(pageId, { locked: false });
      store.addComponent(makeNode('n_after_unlock'));
      expect(store.doc?.pages[0].components.some(item => item.id === 'n_after_unlock')).toBe(true);
    });
  });
});
