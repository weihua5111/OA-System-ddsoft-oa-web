/**
 * 20260922-chenweihua
 * pasteNodeAttributes：一次撤销把 style/opacity/radius 盖到选中上。
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { extractAttributes } from '../core/styleClipboard';
import type { ComponentSchema, StudioDocument, StudioPage } from '../types';
import { useHistoryActions } from '../composables/useHistoryActions';
import { useDocumentStore } from './document';

function makeNode(id: string, extra: Partial<ComponentSchema> = {}): ComponentSchema {
  return {
    id,
    type: 'rect',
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

describe('document.pasteNodeAttributes', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('把源外观盖到目标，不改几何；可撤销', () => {
    const store = useDocumentStore();
    const history = useHistoryActions();
    const page: StudioPage = {
      id: 'pg1',
      name: 'p',
      canvasId: 'cv1',
      sortOrder: 0,
      background: null,
      components: [
        makeNode('src', {
          radius: 12,
          opacity: 0.5,
          style: { fill: { type: 'solid', color: '#ff0000', opacity: 1 } }
        }),
        makeNode('dst', {
          style: { fill: { type: 'solid', color: '#00ff00', opacity: 1 } }
        })
      ],
      comments: [],
      view: { x: 0, y: 0, zoom: 1 },
      guides: []
    };
    store.load({ document: makeDocument([page]) });
    const src = store.getComponentsByIds(['src'])[0];
    expect(src).toBeTruthy();
    const payload = extractAttributes(src);
    src.left = 999;

    store.pasteNodeAttributes(['dst'], payload);
    const dst = store.getComponentsByIds(['dst'])[0];
    expect(dst.style?.fill).toEqual({ type: 'solid', color: '#ff0000', opacity: 1 });
    expect(dst.opacity).toBe(0.5);
    expect(dst.radius).toBe(12);
    expect(dst.left).toBe(0);
    expect(dst.name).toBe('dst');

    history.undo();
    const undone = store.getComponentsByIds(['dst'])[0];
    expect(undone.style?.fill).toEqual({ type: 'solid', color: '#00ff00', opacity: 1 });
    expect(undone.opacity).toBe(1);
    expect(undone.radius).toBe(0);
  });
});
