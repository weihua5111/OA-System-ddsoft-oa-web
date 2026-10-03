/**
 * 预览纯函数 + 快照缓存单测（P1-T27-01）。
 * 20260922-chenweihua
 */

import { beforeEach, describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../types/schema';
import {
  clearPreviewSnapshots,
  getPreviewSnapshot,
  previewSnapshotSize,
  putPreviewSnapshot
} from '../core/previewCache';
import {
  PREVIEW_BUDGET,
  clampSlideIndex,
  listFrameSlides,
  studioPreviewHref,
  studioPreviewPath
} from '../utils/preview';

function node(id: string, extra: Partial<ComponentSchema> = {}): ComponentSchema {
  return {
    id,
    type: 'rect',
    left: 0,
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
    props: {},
    ...extra
  };
}

describe('utils/preview', () => {
  it('studioPreviewPath 拼地址（项目 / 永久页链）', () => {
    expect(studioPreviewPath('abc')).toBe('/studio/preview/abc');
    expect(studioPreviewPath('abc', 'page-1')).toBe('/studio/preview/abc/page-1');
    expect(studioPreviewHref('abc', 'page-1', 'http://localhost:9527')).toBe(
      'http://localhost:9527/studio/preview/abc/page-1'
    );
  });

  it('预算常量对齐文档 12 L9/L0', () => {
    expect(PREVIEW_BUDGET.firstInteractiveMs).toBe(1500);
    expect(PREVIEW_BUDGET.slideChangeMs).toBe(16);
  });

  it('listFrameSlides：仅可见 frame/frameBoard，按 zIndex', () => {
    const list = listFrameSlides([
      node('a', { type: 'frame', zIndex: 2 }),
      node('b', { type: 'rect', zIndex: 9 }),
      node('c', { type: 'frameBoard', zIndex: 1 }),
      node('d', { type: 'frame', hidden: true, zIndex: 0 })
    ]);
    expect(list.map(n => n.id)).toEqual(['c', 'a']);
  });

  it('clampSlideIndex', () => {
    expect(clampSlideIndex(0, 0)).toBe(-1);
    expect(clampSlideIndex(5, 3)).toBe(2);
    expect(clampSlideIndex(-1, 3)).toBe(0);
  });
});

describe('previewCache', () => {
  beforeEach(() => {
    clearPreviewSnapshots();
  });

  it('深拷贝隔离：改出参不影响缓存', () => {
    const doc = {
      id: '1',
      docNo: 'ST',
      name: 't',
      mode: 'design' as const,
      width: 100,
      height: 100,
      background: { type: 'solid' as const, color: '#fff' },
      canvases: [],
      folders: [],
      componentDefs: [],
      componentSets: [],
      tokenCollections: [],
      currentCanvasId: '',
      pages: [],
      currentPageId: '',
      thumbnail: '',
      starred: false,
      ownerId: null,
      pageCount: 0,
      componentCount: 0,
      createdAt: 0,
      updatedAt: 0
    };
    putPreviewSnapshot('p1', {
      document: doc,
      pageRevisions: {},
      canvasRevisions: {},
      projectRevision: 3
    });
    expect(previewSnapshotSize()).toBe(1);
    const hit = getPreviewSnapshot('p1', 3)!;
    hit.document.name = 'mutated';
    expect(getPreviewSnapshot('p1', 3)!.document.name).toBe('t');
  });
});
