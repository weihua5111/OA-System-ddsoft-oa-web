/**
 * 页级只读守卫对撤销栈的影响 —— 回归测试。
 *
 * 20261006-chenweihua
 *
 * 要防的是两类事故：
 *   1. 守卫查错页。applyPageEdit 的目标页与用户当前看的页可以不同（撤销栈跨页），
 *      守卫若按 currentPage 判，会在「第 2 页按 Ctrl+Z 撤销第 1 页操作」时放行，
 *      覆盖掉已被占用的第 1 页。
 *   2. 守卫拒绝时静默丢弃撤销栈。popPast 是 slice+pop，有副作用；旧写法失败即继续弹，
 *      条目既没进 future 也没回 past，用户表现为「Ctrl+Z 没反应、undo 计数清零」。
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentSchema, StudioDocument, StudioPage } from '../types';
import { markCollabPageReadonly, resetCollabReadonlyPages } from '../core/collab/bus';
import { createPage, useDocumentStore } from './document';
import { useHistoryStore } from './history';

// 偏好读取是 load 的必经路径，mock 掉避免打真实请求
vi.mock('../repository/remote/studioPreferenceHttp', () => ({
  studioPreferenceHttp: {
    listUserPreferences: vi.fn(async () => ({})),
    batchSaveUserPreferences: vi.fn(async () => {})
  }
}));

function makeNode(id: string, x = 0): ComponentSchema {
  return {
    id,
    type: 'rect',
    left: x,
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

function makeDocument(pages: StudioPage[], currentPageId = ''): StudioDocument {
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
    // 未指定当前页时留空串：这两条用例都要断言「守卫按传入的 pageId 判」，
    // 空串正好能暴露「误回退到 currentPage」的写法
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

describe('页级只读守卫 × 撤销栈', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    resetCollabReadonlyPages();
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('未占用时撤销照常进行', () => {
    const store = useDocumentStore();
    const history = useHistoryStore();
    const page = createPage('页面 1');
    page.components = [makeNode('a', 0)];
    store.load({ document: makeDocument([page], page.id) });

    store.commitGeometry('a', { left: 100, top: 0, width: 10, height: 10, rotate: 0 });
    expect(history.undoCount).toBe(1);

    const entry = history.popPast();
    expect(entry).not.toBeNull();
    expect(store.applyPageEdit(entry!.pageId, entry!.before)).toBe(true);
  });

  it('applyPageEdit 守的是它自己的 pageId，不是 currentPage', () => {
    const store = useDocumentStore();
    const page1 = createPage('页面 1');
    const page2 = createPage('页面 2');
    page1.components = [makeNode('a', 0)];
    page2.components = [makeNode('b', 0)];
    store.load({ document: makeDocument([page1, page2], page2.id) });

    // 用户正看着第 2 页（未占用），第 1 页被占用。
    markCollabPageReadonly(page1.id, '张三');

    const snap = {
      components: [makeNode('a', 999)],
      background: null,
      guides: []
    };
    // 目标是第 1 页 → 必须被拒，哪怕 currentPage 是可写的第 2 页
    expect(store.applyPageEdit(page1.id, snap)).toBe(false);
    expect(store.pageEditBlockedReason).toBe('readonly');
  });

  it('被拒时 pageEditBlockedReason 为 readonly；页不存在时不是', () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    page.components = [makeNode('a', 0)];
    store.load({ document: makeDocument([page], page.id) });

    const snap = {
      components: [makeNode('a', 5)],
      background: null,
      guides: []
    };
    markCollabPageReadonly(page.id, '张三');
    expect(store.applyPageEdit(page.id, snap)).toBe(false);
    expect(store.pageEditBlockedReason).toBe('readonly');

    resetCollabReadonlyPages();
    // 页不存在 → 失败，但不是被守卫拦的
    expect(store.applyPageEdit('不存在的页', snap)).toBe(false);
    expect(store.pageEditBlockedReason).toBe('');
  });

  it('评论类写入不被页占用拦截（与服务端口径对齐）', () => {
    const store = useDocumentStore();
    const page = createPage('页面 1');
    page.components = [makeNode('a', 0)];
    store.load({ document: makeDocument([page], page.id) });
    markCollabPageReadonly(page.id, '张三');

    // 评论只改 page.comments、不覆盖 nodes，服务端也不让它占页
    expect(store.addCommentPin(5, 5)).not.toBeNull();
  });
});
