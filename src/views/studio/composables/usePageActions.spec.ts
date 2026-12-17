/**
 * 20260917-chenweihua
 * usePageActions：切页清选中、新建页落本地。
 * 20260918-chenweihua: 新建须带 currentCanvasId（页→画布从属）。
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudioPageRecord } from '../repository/types';
import { createPage, useDocumentStore, useGuidesStore, useSelectionStore } from '../stores';
import type { StudioDocument, StudioPage } from '../types';
import { usePageActions } from './usePageActions';

function makeDocument(pages: StudioPage[], currentPageId: string): StudioDocument {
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

function makePageRecord(id: string, pageName: string, canvasId: string, revision = 1): StudioPageRecord {
  return {
    id,
    projectId: '100',
    canvasId,
    pageName,
    sortOrder: 0,
    width: 1440,
    height: 900,
    background: null,
    content: null,
    revision,
    deletedAt: null,
    createBy: '',
    createTime: '',
    updateBy: '',
    updateTime: ''
  };
}

describe('composables/usePageActions', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('switchPage 切页并清空选中；同页点击不改选中', () => {
    const document = useDocumentStore();
    const selection = useSelectionStore();
    const guides = useGuidesStore();
    const first = createPage('页面 1');
    const second = createPage('页面 2');
    document.load({ document: makeDocument([first, second], first.id) });
    selection.set(['node-a', 'node-b']);
    guides.select(['gd-old']);
    guides.setTransient({ axis: 'x', position: 10, id: 'gd-old', copying: false });

    const actions = usePageActions();
    actions.switchPage(second.id);

    expect(document.currentPage?.id).toBe(second.id);
    expect(selection.selectedIds).toEqual([]);
    expect(guides.selectedIds).toEqual([]);
    expect(guides.transient).toBeNull();

    selection.set(['keep']);
    actions.switchPage(second.id);
    expect(selection.selectedIds).toEqual(['keep']);
  });

  it('createAndSwitchPage 调仓库建页后落本地并切过去', async () => {
    const document = useDocumentStore();
    const selection = useSelectionStore();
    const first = createPage('页面 1');
    document.load({
      document: makeDocument([first], first.id),
      pageRevisions: { [first.id]: 1 }
    });
    const canvasId = document.doc!.currentCanvasId;
    expect(canvasId).toBeTruthy();
    selection.set(['stale']);

    const createPageFn = vi.fn(async () => 'pg-new');
    const getPageFn = vi.fn(async () => makePageRecord('pg-new', '页面 2', canvasId, 2));
    const actions = usePageActions({
      repository: {
        createPage: createPageFn,
        getPage: getPageFn,
        savePage: vi.fn(),
        updatePageOrder: vi.fn(),
        deletePages: vi.fn()
      }
    });

    const ok = await actions.createAndSwitchPage();

    expect(ok).toBe(true);
    expect(createPageFn).toHaveBeenCalledWith({
      projectId: '100',
      pageName: '页面 2',
      canvasId,
      width: 1440,
      height: 900
    });
    expect(document.doc?.pages.map(page => page.id)).toEqual([first.id, 'pg-new']);
    expect(document.doc?.pages.find(p => p.id === 'pg-new')?.canvasId).toBe(canvasId);
    expect(document.currentPage?.id).toBe('pg-new');
    expect(document.pageRevisions['pg-new']).toBe(2);
    expect(selection.selectedIds).toEqual([]);
    expect(actions.errorText.value).toBe('');
  });

  it('createAndSwitchPage 无当前画布时拒绝新建', async () => {
    const document = useDocumentStore();
    const first = createPage('页面 1');
    document.load({ document: makeDocument([first], first.id), pageRevisions: { [first.id]: 1 } });
    // 造悬空态：清空画布指针（正常路径不会出现）
    if (document.doc) document.doc.currentCanvasId = '';

    const createPageFn = vi.fn();
    const actions = usePageActions({
      repository: {
        createPage: createPageFn,
        getPage: vi.fn(),
        savePage: vi.fn(),
        updatePageOrder: vi.fn(),
        deletePages: vi.fn()
      }
    });

    const ok = await actions.createAndSwitchPage();

    expect(ok).toBe(false);
    expect(createPageFn).not.toHaveBeenCalled();
    expect(actions.errorText.value).toBe('当前无画布，无法新建页面');
  });

  it('createAndSwitchPage 失败时写 errorText 且不改当前页', async () => {
    const document = useDocumentStore();
    const first = createPage('页面 1');
    document.load({ document: makeDocument([first], first.id), pageRevisions: { [first.id]: 1 } });

    const actions = usePageActions({
      repository: {
        createPage: vi.fn(async () => {
          throw new Error('后端拒绝');
        }),
        getPage: vi.fn(),
        savePage: vi.fn(),
        updatePageOrder: vi.fn(),
        deletePages: vi.fn()
      }
    });

    const ok = await actions.createAndSwitchPage();

    expect(ok).toBe(false);
    expect(actions.errorText.value).toBe('后端拒绝');
    expect(document.currentPage?.id).toBe(first.id);
    expect(document.doc?.pages).toHaveLength(1);
  });
});
