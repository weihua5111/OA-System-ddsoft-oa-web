/**
 * usePresentMode：幻灯片下标与进出（不挂真实键盘）。
 * 20260922-chenweihua（P1-T27-01）
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentSchema, StudioDocument, StudioPage } from '../types';
import { useDocumentStore } from '../stores/document';
import { useViewportStore } from '../stores/viewport';
import { usePresentMode } from './usePresentMode';

function makeNode(id: string, extra: Partial<ComponentSchema> = {}): ComponentSchema {
  return {
    id,
    type: 'frame',
    left: 0,
    top: 0,
    width: 100,
    height: 80,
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
    props: {},
    ...extra
  };
}

function makeDocument(pages: StudioPage[]): StudioDocument {
  return {
    id: '1',
    docNo: 'ST',
    name: 't',
    mode: 'design',
    width: 1440,
    height: 900,
    background: { type: 'solid', color: '#fff' },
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

describe('usePresentMode', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const page: StudioPage = {
      id: 'pg1',
      name: 'p',
      canvasId: 'cv1',
      sortOrder: 0,
      background: null,
      components: [
        makeNode('f1', { zIndex: 0, left: 0, top: 0 }),
        makeNode('f2', { zIndex: 1, left: 200, top: 0 })
      ],
      comments: [],
      view: { x: 0, y: 0, zoom: 1 },
      guides: []
    };
    useDocumentStore().load({ document: makeDocument([page]) });
    useViewportStore().setSize({ width: 800, height: 600 });
  });

  it('enter 后 next/prev 循环且只改 viewport', () => {
    const present = usePresentMode();
    const viewport = useViewportStore();
    const beforeZoom = viewport.view.zoom;
    present.enter();
    expect(present.presenting.value).toBe(true);
    expect(present.slideIndex.value).toBe(0);
    expect(present.slideCount.value).toBe(2);
    present.next();
    expect(present.slideIndex.value).toBe(1);
    present.next();
    expect(present.slideIndex.value).toBe(0);
    present.prev();
    expect(present.slideIndex.value).toBe(1);
    // 有 fit，zoom 可能变，但 document.version 不应因演示而升
    const version = useDocumentStore().version;
    present.exit();
    expect(present.presenting.value).toBe(false);
    expect(useDocumentStore().version).toBe(version);
    void beforeZoom;
  });
});
