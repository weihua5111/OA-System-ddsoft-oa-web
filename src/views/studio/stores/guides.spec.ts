/**
 * 参考线 store：全页锁定（P1-T22-08）。
 * 20260923-chenweihua
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createPage, useDocumentStore, useGuidesStore } from './index';
import type { StudioDocument, StudioPage } from '../types';

function makeDocument(pages: StudioPage[], currentPageId: string): StudioDocument {
  return {
    id: '100',
    docNo: 'ST202609230001',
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

describe('stores/guides toggleAllLocked', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const doc = useDocumentStore();
    const page = createPage('页');
    page.guides = [
      { id: 'g1', axis: 'x', position: 10 },
      { id: 'g2', axis: 'y', position: 20, locked: true }
    ];
    doc.load({ document: makeDocument([page], page.id) });
    useGuidesStore();
  });

  it('有未锁 → 全锁；再调 → 全开', () => {
    const guides = useGuidesStore();
    expect(guides.pageGuides.some(g => !g.locked)).toBe(true);
    guides.toggleAllLocked();
    expect(guides.pageGuides.every(g => g.locked)).toBe(true);
    guides.toggleAllLocked();
    expect(guides.pageGuides.every(g => !g.locked)).toBe(true);
  });

  it('无线时 no-op', () => {
    const doc = useDocumentStore();
    doc.setGuides([], '清');
    const guides = useGuidesStore();
    const ver = doc.version;
    guides.toggleAllLocked();
    expect(doc.version).toBe(ver);
  });
});
