/**
 * 20260918-chenweihua
 * useCanvasActions: HTTP create canvas then attach local tree.
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudioCanvasRecord, StudioPageRecord } from '../repository/types';
import { createPage, useDocumentStore, useGuidesStore, useSelectionStore } from '../stores';
import type { StudioDocument, StudioPage } from '../types';
import { useCanvasActions } from './useCanvasActions';

function makeDocument(pages: StudioPage[], currentPageId: string): StudioDocument {
  return {
    id: '100',
    docNo: 'ST202609160001',
    name: 'doc',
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

function makeCanvasRecord(id: string, canvasName: string, revision = 0): StudioCanvasRecord {
  return {
    id,
    projectId: '100',
    canvasName,
    sortOrder: 1,
    folderId: null,
    width: 1440,
    height: 900,
    background: null,
    deletedAt: null,
    revision,
    createBy: '',
    createTime: '',
    updateBy: '',
    updateTime: ''
  };
}

function makePageRecord(id: string, canvasId: string, revision = 1): StudioPageRecord {
  return {
    id,
    projectId: '100',
    canvasId,
    pageName: 'page-1',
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

describe('useCanvasActions', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useSelectionStore();
    useGuidesStore();
  });

  it('createCanvas attaches canvas and page revision after HTTP ok', async () => {
    const document = useDocumentStore();
    const first = createPage('page-1');
    document.load({
      document: makeDocument([first], first.id),
      pageRevisions: { [first.id]: 1 }
    });
    const existingCanvasId = document.doc!.currentCanvasId;
    document.setCanvasRevision(existingCanvasId, 0);

    const repository = {
      createCanvas: vi.fn().mockResolvedValue('cv-new'),
      getCanvas: vi.fn().mockResolvedValue(makeCanvasRecord('cv-new', 'canvas-2', 0)),
      createPage: vi.fn().mockResolvedValue('pg-new'),
      getPage: vi.fn().mockResolvedValue(makePageRecord('pg-new', 'cv-new', 2)),
      listPages: vi.fn(),
      updateCanvas: vi.fn(),
      updateCanvasOrder: vi.fn(),
      deleteCanvases: vi.fn(),
      restoreCanvases: vi.fn(),
      purgeCanvases: vi.fn(),
      listTrashCanvases: vi.fn()
    };

    const { createCanvas } = useCanvasActions({ repository });
    const id = await createCanvas('canvas-B');

    expect(id).toBe('cv-new');
    expect(repository.createCanvas).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: '100', canvasName: 'canvas-B' })
    );
    expect(repository.createPage).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: '100', canvasId: 'cv-new' })
    );
    // 新画布的首个页面不带名：默认文案的唯一真相源在后端 DEFAULT_PAGE_NAME，
    // 前端若再传一个字面量就成了第二份定义，后端改动前端不会跟。
    const [pagePayload] = vi.mocked(repository.createPage).mock.calls[0];
    expect(pagePayload).not.toHaveProperty('pageName');
    expect(document.doc?.currentCanvasId).toBe('cv-new');
    expect(document.doc?.currentPageId).toBe('pg-new');
    expect(document.pageRevisions['pg-new']).toBe(2);
    expect(document.canvasRevisions['cv-new']).toBe(0);
    expect(document.canvasRevisions[existingCanvasId]).toBe(0);
  });

  it('createCanvas failure writes errorText and keeps canvas count', async () => {
    const document = useDocumentStore();
    const first = createPage('page-1');
    document.load({ document: makeDocument([first], first.id), pageRevisions: { [first.id]: 1 } });
    const before = document.canvasList.length;

    const repository = {
      createCanvas: vi.fn().mockRejectedValue(new Error('network-down')),
      getCanvas: vi.fn(),
      createPage: vi.fn(),
      getPage: vi.fn(),
      listPages: vi.fn(),
      updateCanvas: vi.fn(),
      updateCanvasOrder: vi.fn(),
      deleteCanvases: vi.fn(),
      restoreCanvases: vi.fn(),
      purgeCanvases: vi.fn(),
      listTrashCanvases: vi.fn()
    };

    const { createCanvas, errorText } = useCanvasActions({ repository });
    const id = await createCanvas();

    expect(id).toBeNull();
    expect(errorText.value).toContain('network-down');
    expect(document.canvasList).toHaveLength(before);
  });
});
