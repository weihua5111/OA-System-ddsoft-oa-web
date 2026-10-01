/**
 * 20260918-chenweihua
 * useFolderActions：建夹 / 删夹回根 / 画布归属。
 */

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudioFolderRecord } from '../repository/types';
import { createPage, useDocumentStore } from '../stores';
import type { StudioDocument, StudioPage } from '../types';
import { useFolderActions } from './useFolderActions';

function makeDocument(pages: StudioPage[]): StudioDocument {
  return {
    id: '100',
    docNo: '',
    name: '测',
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

function makeFolderRecord(id: string, name: string, sortOrder = 0): StudioFolderRecord {
  return {
    id,
    projectId: '100',
    folderName: name,
    sortOrder,
    createBy: '',
    createTime: '',
    updateBy: '',
    updateTime: ''
  };
}

describe('useFolderActions', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const document = useDocumentStore();
    const page = createPage('页面 1');
    document.load({ document: makeDocument([page]), pageRevisions: { [page.id]: 1 } });
  });

  it('createFolder 挂本地 folders', async () => {
    const repository = {
      createFolder: vi.fn().mockResolvedValue('fd1'),
      getFolder: vi.fn().mockResolvedValue(makeFolderRecord('fd1', '分组 A', 0)),
      updateFolder: vi.fn(),
      deleteFolders: vi.fn(),
      assignCanvasFolder: vi.fn()
    };
    const { createFolder, folders } = useFolderActions({ repository });
    const id = await createFolder('分组 A');
    expect(id).toBe('fd1');
    expect(folders.value).toHaveLength(1);
    expect(folders.value[0]?.name).toBe('分组 A');
  });

  it('deleteFolder 夹内有画布时拒绝', async () => {
    const document = useDocumentStore();
    document.addFolder({ id: 'fd1', name: '夹', sortOrder: 0 });
    const canvasId = document.doc?.canvases[0]?.id;
    expect(canvasId).toBeTruthy();
    if (canvasId) document.setCanvasFolder(canvasId, 'fd1');

    const repository = {
      createFolder: vi.fn(),
      getFolder: vi.fn(),
      updateFolder: vi.fn(),
      deleteFolders: vi.fn().mockResolvedValue(undefined),
      assignCanvasFolder: vi.fn()
    };
    const { deleteFolder, errorText } = useFolderActions({ repository });
    const ok = await deleteFolder('fd1');
    expect(ok).toBe(false);
    expect(errorText.value).toContain('画布');
    expect(repository.deleteFolders).not.toHaveBeenCalled();
    expect(document.folderList).toHaveLength(1);
  });

  it('deleteFolder 空夹可删', async () => {
    const document = useDocumentStore();
    document.addFolder({ id: 'fd-empty', name: '空夹', sortOrder: 0 });

    const repository = {
      createFolder: vi.fn(),
      getFolder: vi.fn(),
      updateFolder: vi.fn(),
      deleteFolders: vi.fn().mockResolvedValue(undefined),
      assignCanvasFolder: vi.fn()
    };
    const { deleteFolder } = useFolderActions({ repository });
    const ok = await deleteFolder('fd-empty');
    expect(ok).toBe(true);
    expect(repository.deleteFolders).toHaveBeenCalledWith(['fd-empty']);
    expect(document.folderList.find(f => f.id === 'fd-empty')).toBeUndefined();
  });
});
