/**
 * 20260918-chenweihua
 * useZoomControl??????????????? viewport?
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createPage, useDocumentStore } from '../stores';
import { useViewportStore } from '../stores/viewport';
import type { StudioDocument, StudioPage } from '../types';
import { useZoomControl } from './useZoomControl';

function makeDocument(pages: StudioPage[]): StudioDocument {
  return {
    id: '100',
    docNo: '',
    name: '?',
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

/** viewport.apply ? rAF ?? markStruct???????? */
async function flushViewportMark() {
  await new Promise<void>(resolve => {
    requestAnimationFrame(() => resolve());
  });
}

describe('useZoomControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const document = useDocumentStore();
    const page = createPage('?? 1');
    document.load({ document: makeDocument([page]), pageRevisions: { [page.id]: 1 } });
    useViewportStore().setSize({ width: 800, height: 600 });
  });

  it('commit ??????? viewport', async () => {
    const { draft, onFocus, onBlur, zoomPercent } = useZoomControl({ menuId: 't' });
    onFocus();
    draft.value = '150';
    onBlur();
    await flushViewportMark();
    expect(zoomPercent.value).toBe(150);
  });

  it('?????????', () => {
    const viewport = useViewportStore();
    viewport.setZoomPercent(100);
    const { draft, onFocus, onBlur, zoomPercent } = useZoomControl({ menuId: 't' });
    onFocus();
    draft.value = 'abc';
    onBlur();
    expect(zoomPercent.value).toBe(100);
    expect(draft.value).toBe('100');
  });

  it('runItem ???????', async () => {
    const { runItem, menuOpen, zoomPercent } = useZoomControl({ menuId: 't' });
    menuOpen.value = true;
    runItem({ id: '50', label: '50%', percent: 50 });
    await flushViewportMark();
    expect(zoomPercent.value).toBe(50);
    expect(menuOpen.value).toBe(false);
  });
});
