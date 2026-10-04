/**
 * 20260918-chenweihua
 * 画布动作：切画布清选中、HTTP 新建/重命名/重排/软删/恢复/彻底删（文档 17 N1+N3）。
 *
 * 依赖：stores/document|selection|guides、repository、documentMapper、core/message|canvas
 * 被依赖：StructureNavigator、CanvasRecycleBin
 */

import { computed, ref } from 'vue';
import type { Ref } from 'vue';
import { createCanvas as createCanvasModel } from '../core/canvas';
import { toMessage } from '../core/message';
import { studioRepository } from '../repository';
import type { StudioRepository } from '../repository';
import { useDocumentStore, useGuidesStore, useSelectionStore } from '../stores';
import type { StudioCanvas } from '../types';
import { toPageContent } from './documentMapper';

export interface UseCanvasActionsOptions {
  repository?: Pick<
    StudioRepository,
    | 'createCanvas'
    | 'getCanvas'
    | 'createPage'
    | 'getPage'
    | 'listPages'
    | 'updateCanvas'
    | 'updateCanvasOrder'
    | 'deleteCanvases'
    | 'restoreCanvases'
    | 'purgeCanvases'
    | 'listTrashCanvases'
  >;
}

export interface UseCanvasActionsReturn {
  canvases: Ref<StudioCanvas[]>;
  currentCanvasId: Ref<string>;
  creating: Ref<boolean>;
  errorText: Ref<string>;
  switchCanvas: (canvasId: string) => void;
  createCanvas: (name?: string) => Promise<string | null>;
  renameCanvas: (canvasId: string, name: string) => Promise<boolean>;
  reorderCanvases: (orderedIds: string[]) => Promise<boolean>;
  softDeleteCanvases: (ids: string[]) => Promise<boolean>;
  restoreCanvases: (ids: string[]) => Promise<boolean>;
  purgeCanvases: (ids: string[]) => Promise<boolean>;
  listTrash: () => Promise<StudioCanvas[]>;
}

export function useCanvasActions(options: UseCanvasActionsOptions = {}): UseCanvasActionsReturn {
  const document = useDocumentStore();
  const selection = useSelectionStore();
  const guides = useGuidesStore();
  const repository = options.repository ?? studioRepository;
  const creating = ref(false);
  const errorText = ref('');

  const canvases = computed(() => document.canvasList);
  const currentCanvasId = computed(() => document.doc?.currentCanvasId ?? '');

  function clearUiState() {
    selection.clear();
    selection.clearDepth();
    guides.clearSelection();
    guides.setTransient(null);
  }

  function switchCanvas(canvasId: string) {
    if (!document.doc || document.doc.currentCanvasId === canvasId) return;
    document.setCurrentCanvas(canvasId);
    clearUiState();
  }

  async function createCanvas(name?: string): Promise<string | null> {
    const doc = document.doc;
    if (!doc || creating.value) return null;

    creating.value = true;
    errorText.value = '';
    try {
      const canvasName = name?.trim() || `画布 ${document.canvasList.length + 1}`;
      const canvasId = await repository.createCanvas({
        projectId: doc.id,
        canvasName,
        width: doc.width,
        height: doc.height
      });
      const canvasRecord = await repository.getCanvas(canvasId);
      // 新画布的首个页面不带名：后端会按 DEFAULT_PAGE_NAME 兜底填，
      // 名称只从下面回读的记录里取，前端不再自己造一个字面量落库。
      const pageId = await repository.createPage({
        projectId: doc.id,
        canvasId,
        width: canvasRecord.width,
        height: canvasRecord.height
      });
      const pageRecord = await repository.getPage(pageId);
      const content = toPageContent(pageRecord.content);
      const id = document.addCanvasWithPage(
        {
          id: pageRecord.id,
          canvasId,
          name: pageRecord.pageName,
          sortOrder: pageRecord.sortOrder,
          components: content.nodes,
          comments: content.comments,
          view: content.view,
          background: content.background,
          guides: content.guides ?? []
        },
        pageRecord.revision,
        {
          name: canvasRecord.canvasName,
          id: canvasId,
          width: canvasRecord.width,
          height: canvasRecord.height,
          sortOrder: canvasRecord.sortOrder,
          canvasRevision: canvasRecord.revision
        }
      );
      if (id) clearUiState();
      return id;
    } catch (error) {
      errorText.value = toMessage(error, '新建画布失败');
      return null;
    } finally {
      creating.value = false;
    }
  }

  async function renameCanvas(canvasId: string, name: string): Promise<boolean> {
    const doc = document.doc;
    const next = name.trim();
    if (!doc || !next) return false;
    const canvas = doc.canvases.find(c => c.id === canvasId);
    if (!canvas || canvas.name === next) return false;

    const revision = document.canvasRevisions[canvasId];
    if (revision === undefined) {
      errorText.value = '缺少画布版本号，请刷新后重试';
      return false;
    }

    const prev = canvas.name;
    if (!document.renameCanvas(canvasId, next)) return false;

    try {
      const nextRevision = await repository.updateCanvas({
        id: canvasId,
        revision,
        canvasName: next
      });
      document.setCanvasRevision(canvasId, nextRevision);
      return true;
    } catch (error) {
      document.renameCanvas(canvasId, prev);
      errorText.value = toMessage(error, '重命名画布失败');
      return false;
    }
  }

  async function reorderCanvases(orderedIds: string[]): Promise<boolean> {
    const doc = document.doc;
    if (!doc || orderedIds.length === 0) return false;

    const prevOrder = document.canvasList
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(c => c.id);
    if (!document.reorderCanvases(orderedIds)) return false;

    try {
      await repository.updateCanvasOrder(orderedIds.map((id, sortOrder) => ({ id, sortOrder })));
      return true;
    } catch (error) {
      document.reorderCanvases(prevOrder);
      errorText.value = toMessage(error, '画布排序失败');
      return false;
    }
  }

  async function softDeleteCanvases(ids: string[]): Promise<boolean> {
    const doc = document.doc;
    if (!doc || ids.length === 0) return false;
    if (document.canvasList.length - ids.length < 1) {
      errorText.value = '至少保留一张画布';
      return false;
    }
    // 有活跃页面的画布禁止删（须先删页进回收站）。20260922-chenweihua
    const blocked = ids
      .map(id => document.canvasList.find(c => c.id === id))
      .filter((c): c is NonNullable<typeof c> =>
<<<<<<< Updated upstream
        Boolean(c && (c.pages ?? []).some(p => p.deletedAt === null || p.deletedAt === undefined))
=======
        Boolean(c && (c.pages ?? []).some(p => p.deletedAt == null))
>>>>>>> Stashed changes
      );
    if (blocked.length > 0) {
      errorText.value = `「${blocked[0]!.name}」下还有页面，无法删除`;
      return false;
    }
    if (!document.softDeleteCanvases(ids)) {
      errorText.value = '无法移入回收站';
      return false;
    }
    try {
      await repository.deleteCanvases(ids);
      clearUiState();
      return true;
    } catch (error) {
      // 远端失败：本地已软删，提示刷新；不擅自回滚（无完整快照）
      errorText.value = toMessage(error, '移入回收站失败');
      return false;
    }
  }

  /** 恢复：本地有则清 deletedAt；无则拉详情+页挂回 */
  async function restoreCanvases(ids: string[]): Promise<boolean> {
    const doc = document.doc;
    if (!doc || ids.length === 0) return false;
    try {
      await repository.restoreCanvases(ids);
      await restoreOne(ids, 0);
      return true;
    } catch (error) {
      errorText.value = toMessage(error, '恢复画布失败');
      return false;
    }

    async function restoreOne(list: string[], index: number): Promise<void> {
      const id = list[index];
      if (!id) return;
      const local = doc.canvases.find(c => c.id === id);
      if (local) {
        document.restoreCanvases([id]);
      } else {
        const record = await repository.getCanvas(id);
        const pageRecords = await repository.listPages(doc.id);
        const owned = pageRecords.filter(p => p.canvasId === id);
        const detailed = await Promise.all(owned.map(p => repository.getPage(p.id)));
        const pages = detailed.map((pageRecord, pageIndex) => {
          const content = toPageContent(pageRecord.content);
          return {
            id: pageRecord.id,
            canvasId: id,
            name: pageRecord.pageName,
            sortOrder: pageRecord.sortOrder ?? pageIndex,
            components: content.nodes,
            comments: content.comments,
            view: content.view,
            background: content.background,
            guides: content.guides ?? []
          };
        });
        for (const page of pages) {
          const rev = detailed.find(d => d.id === page.id)?.revision ?? 0;
          document.setPageRevision(page.id, rev);
        }
        document.upsertTrashCanvas(
          createCanvasModel(
            record.canvasName,
            { width: record.width, height: record.height },
            {
              id: record.id,
              sortOrder: record.sortOrder,
              folderId: record.folderId,
              pages
            }
          ),
          record.revision
        );
      }
      await restoreOne(list, index + 1);
    }
  }

  async function purgeCanvases(ids: string[]): Promise<boolean> {
    if (ids.length === 0) return false;
    try {
      await repository.purgeCanvases(ids);
      document.purgeCanvases(ids);
      clearUiState();
      return true;
    } catch (error) {
      errorText.value = toMessage(error, '彻底删除失败');
      return false;
    }
  }

  async function listTrash(): Promise<StudioCanvas[]> {
    const doc = document.doc;
    if (!doc) return [];
    try {
      const records = await repository.listTrashCanvases(doc.id);
      return records.map(record => {
        const local = doc.canvases.find(c => c.id === record.id);
        if (local) return local;
        const canvas = createCanvasModel(
          record.canvasName,
          { width: record.width, height: record.height },
          {
            id: record.id,
            sortOrder: record.sortOrder,
            folderId: record.folderId,
            pages: []
          }
        );
        canvas.deletedAt = record.deletedAt ? Date.parse(record.deletedAt) || Date.now() : Date.now();
        return canvas;
      });
    } catch (error) {
      errorText.value = toMessage(error, '加载回收站失败');
      return [];
    }
  }

  return {
    canvases,
    currentCanvasId,
    creating,
    errorText,
    switchCanvas,
    createCanvas,
    renameCanvas,
    reorderCanvases,
    softDeleteCanvases,
    restoreCanvases,
    purgeCanvases,
    listTrash
  };
}
