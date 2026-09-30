/**
 * 平移要跟手，不能每帧抬高文档版本；松手必须立刻标脏与本地缓存。
 * 20260921-chenweihua / 20260922 立刻 markStruct + localStorage
 * 20260930-chenweihua：mock 三个后台客户端 —— document store 启动
 * 会拉后台变量模式与同步版本积压，viewport 平移停止会防抖写视口，
 * 单测只验证本地行为，不碰真实网络。
 */

import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudioDocument, StudioPage } from '../types';
import { readViewSession } from '../core/viewSession';
import { createPage, useDocumentStore } from './document';
import { useViewportStore } from './viewport';

vi.mock('../repository/remote/studioPreferenceHttp', () => ({
  studioPreferenceHttp: {
    listUserPreferences: vi.fn(async () => ({})),
    batchSaveUserPreferences: vi.fn(async () => {})
  }
}));

vi.mock('../repository/remote/studioViewSessionHttp', () => ({
  studioViewSessionHttp: {
    getViewSession: vi.fn(async () => null),
    saveViewSession: vi.fn(async () => {})
  }
}));

vi.mock('../repository/remote/studioVersionHttp', () => ({
  studioVersionHttp: {
    listStudioVersions: vi.fn(async () => []),
    createStudioVersion: vi.fn(async () => 'mock-version-id')
  }
}));

function makeDocument(pages: StudioPage[]): StudioDocument {
  return {
    id: '100',
    docNo: '',
    name: '视口',
    mode: 'design',
    width: 1440,
    height: 900,
    background: { type: 'none' },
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

function nextFrame(): Promise<void> {
  return new Promise(resolve => {
    requestAnimationFrame(() => resolve());
  });
}

describe('viewport pan', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    const document = useDocumentStore();
    const page = createPage('页 1');
    document.load({ document: makeDocument([page]), pageRevisions: { [page.id]: 1 } });
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('同一帧多次平移要累加；落帧后写 page.view 并标脏', async () => {
    const document = useDocumentStore();
    const viewport = useViewportStore();
    const version = document.version;

    viewport.panBy(30, 40);
    viewport.panBy(10, 5);
    expect(document.version).toBe(version);

    await nextFrame();
    expect(viewport.view.x).toBe(40);
    expect(viewport.view.y).toBe(45);
    expect(document.currentPage?.view).toEqual({ x: 40, y: 45, zoom: 1 });
    expect(document.version).toBeGreaterThan(version);
    expect(readViewSession('100', document.currentPage!.id)).toEqual({ x: 40, y: 45, zoom: 1 });
  });

  it('拖动中的预览不改 view；松手一次写入并立刻 markStruct', () => {
    const document = useDocumentStore();
    const viewport = useViewportStore();
    const version = document.version;

    viewport.preview({ x: 12, y: 8, zoom: 1 });
    viewport.preview({ x: 20, y: 9, zoom: 1 });
    expect(viewport.peek()).toEqual({ x: 20, y: 9, zoom: 1 });
    expect(viewport.view).toEqual({ x: 0, y: 0, zoom: 1 });
    expect(document.version).toBe(version);

    viewport.commitPreview();
    expect(viewport.view).toEqual({ x: 20, y: 9, zoom: 1 });
    expect(document.currentPage?.view).toEqual({ x: 20, y: 9, zoom: 1 });
    expect(document.version).toBeGreaterThan(version);
    expect(viewport.isPreviewing()).toBe(false);
    expect(readViewSession('100', document.currentPage!.id)).toEqual({ x: 20, y: 9, zoom: 1 });
  });

  it('hydrateFromDocument 把 page.view 抄进 live', () => {
    const document = useDocumentStore();
    const viewport = useViewportStore();
    const page = document.currentPage!;
    page.view = { x: 80, y: 90, zoom: 1.25 };
    viewport.hydrateFromDocument();
    expect(viewport.view).toEqual({ x: 80, y: 90, zoom: 1.25 });
  });
});
