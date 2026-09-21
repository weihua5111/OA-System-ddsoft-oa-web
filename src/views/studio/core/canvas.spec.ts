/**
 * 20260918-chenweihua
 * core/canvas：旧文档升格与拍平。
 */

import { describe, expect, it } from 'vitest';
import type { StudioDocument, StudioPage } from '../types';
import { createCanvas, ensureDocumentCanvasTree, flattenPages } from './canvas';

function barePage(id: string, name: string): StudioPage {
  return {
    id,
    canvasId: '',
    name,
    components: [],
    comments: [],
    view: { x: 0, y: 0, zoom: 1 },
    background: null,
    guides: []
  };
}

function bareDoc(pages: StudioPage[]): StudioDocument {
  return {
    id: '1',
    docNo: '',
    name: 'd',
    mode: 'design',
    width: 100,
    height: 100,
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

describe('core/canvas', () => {
  it('ensureDocumentCanvasTree 把旧 pages 包进默认画布', () => {
    const page = barePage('pg1', '页面 1');
    const doc = ensureDocumentCanvasTree(bareDoc([page]));
    expect(doc.canvases).toHaveLength(1);
    expect(doc.canvases[0].name).toBe('画布');
    expect(doc.canvases[0].pages[0].id).toBe('pg1');
    expect(doc.canvases[0].pages[0].canvasId).toBe(doc.canvases[0].id);
    expect(doc.currentCanvasId).toBe(doc.canvases[0].id);
    expect(doc.pages).toHaveLength(1);
  });

  it('已有 canvases 时不重复包一层', () => {
    const canvas = createCanvas(
      'A',
      { width: 10, height: 10 },
      {
        pages: [barePage('pg1', 'p')]
      }
    );
    canvas.pages[0].canvasId = canvas.id;
    const doc = bareDoc([]);
    doc.canvases = [canvas];
    doc.currentCanvasId = canvas.id;
    doc.pages = canvas.pages;
    doc.currentPageId = 'pg1';
    const next = ensureDocumentCanvasTree(doc);
    expect(next.canvases).toHaveLength(1);
    expect(next.canvases[0].id).toBe(canvas.id);
  });

  it('flattenPages 跳过已软删画布', () => {
    const live = createCanvas(
      'live',
      { width: 1, height: 1 },
      {
        pages: [barePage('a', 'a')]
      }
    );
    live.pages[0].canvasId = live.id;
    const dead = createCanvas(
      'dead',
      { width: 1, height: 1 },
      {
        pages: [barePage('b', 'b')]
      }
    );
    dead.pages[0].canvasId = dead.id;
    dead.deletedAt = Date.now();
    expect(flattenPages([live, dead]).map(p => p.id)).toEqual(['a']);
  });
});
