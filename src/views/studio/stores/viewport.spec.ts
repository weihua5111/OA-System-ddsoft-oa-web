/**
 * 平移要跟手，不能每帧抬高文档版本。
 * 20260921-chenweihua
 */

import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { StudioDocument, StudioPage } from '../types';
import { createPage, useDocumentStore } from './document';
import { useViewportStore } from './viewport';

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
    const document = useDocumentStore();
    const page = createPage('页 1');
    document.load({ document: makeDocument([page]), pageRevisions: { [page.id]: 1 } });
  });

  afterEach(async () => {
    // 停手后的落库定时器不要漏到下一条
    await new Promise(resolve => {
      setTimeout(resolve, 320);
    });
  });

  it('同一帧多次平移要累加，且不抬高文档版本', async () => {
    const document = useDocumentStore();
    const viewport = useViewportStore();
    const version = document.version;

    viewport.panBy(30, 40);
    viewport.panBy(10, 5);
    expect(document.version).toBe(version);

    await nextFrame();
    expect(viewport.view.x).toBe(40);
    expect(viewport.view.y).toBe(45);
    expect(document.version).toBe(version);
    expect(document.currentPage?.view).toEqual({ x: 40, y: 45, zoom: 1 });
  });

  it('拖动中的预览不改 view，松手后一次写入', () => {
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
    expect(document.version).toBe(version);
    expect(viewport.isPreviewing()).toBe(false);
  });
});
