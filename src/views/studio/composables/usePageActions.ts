/**
 * 20260917-chenweihua
 * 页面动作：切页清选中、HTTP 新建/重命名/排序/删除（文档 17 N2 = U2–U5）。
 *
 * 依赖：stores/document|selection|guides、repository、documentMapper、core/message
 * 被依赖：PageSwitcher、navigator/PageNavigator
 * 约束：
 *   1. 列表只含当前画布下的页；
 *   2. 切页必须清选中与参考线态；
 *   3. 新建须带 revision；删到画布内最后一页时拒绝；
 *   4. repository 可注入。
 */

import { computed, ref } from 'vue';
import type { Ref } from 'vue';
import { findCanvas } from '../core/canvas';
import { toMessage } from '../core/message';
import { studioRepository } from '../repository';
import type { StudioRepository } from '../repository';
import { useDocumentStore, useGuidesStore, useSelectionStore } from '../stores';
import { toPageContent } from './documentMapper';

export interface UsePageActionsOptions {
  repository?: Pick<StudioRepository, 'createPage' | 'getPage' | 'savePage' | 'updatePageOrder' | 'deletePages'>;
}

export interface UsePageActionsReturn {
  pages: Ref<{ id: string; name: string; sortOrder: number }[]>;
  currentPageId: Ref<string>;
  currentPageName: Ref<string>;
  creating: Ref<boolean>;
  errorText: Ref<string>;
  switchPage: (pageId: string) => void;
  createAndSwitchPage: () => Promise<boolean>;
  renamePage: (pageId: string, name: string) => Promise<boolean>;
  reorderPages: (orderedIds: string[]) => Promise<boolean>;
  deletePage: (pageId: string) => Promise<boolean>;
}

export function usePageActions(options: UsePageActionsOptions = {}): UsePageActionsReturn {
  const document = useDocumentStore();
  const selection = useSelectionStore();
  const guides = useGuidesStore();
  const repository = options.repository ?? studioRepository;
  const creating = ref(false);
  const errorText = ref('');

  const pages = computed(() => {
    const doc = document.doc;
    if (!doc) return [];
    const canvas = findCanvas(doc, doc.currentCanvasId);
    const list = (canvas?.pages ?? doc.pages.filter(p => p.canvasId === doc.currentCanvasId)).filter(
<<<<<<< Updated upstream
      p => p.deletedAt === null || p.deletedAt === undefined
=======
      p => p.deletedAt == null
>>>>>>> Stashed changes
    );
    return [...list]
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map(page => ({ id: page.id, name: page.name, sortOrder: page.sortOrder ?? 0 }));
  });
  const currentPageId = computed(() => document.doc?.currentPageId ?? '');
  const currentPageName = computed(() => {
    const id = currentPageId.value;
    return pages.value.find(page => page.id === id)?.name ?? '页面';
  });

  function clearUiState() {
    selection.clear();
    selection.clearDepth();
    guides.clearSelection();
    guides.setTransient(null);
  }

  function switchPage(pageId: string) {
    const doc = document.doc;
    if (!doc || doc.currentPageId === pageId) return;
    document.setCurrentPage(pageId);
    clearUiState();
  }

  async function createAndSwitchPage(): Promise<boolean> {
    const doc = document.doc;
    if (!doc || creating.value) return false;
    if (!doc.currentCanvasId) {
      errorText.value = '当前无画布，无法新建页面';
      return false;
    }

    creating.value = true;
    errorText.value = '';
    try {
      const pageName = `页面 ${pages.value.length + 1}`;
      const id = await repository.createPage({
        projectId: doc.id,
        pageName,
        canvasId: doc.currentCanvasId,
        width: doc.width,
        height: doc.height
      });
      const record = await repository.getPage(id);
      const content = toPageContent(record.content);
      const canvasId = record.canvasId || doc.currentCanvasId;
      if (!canvasId) {
        errorText.value = '新建页面未返回归属画布';
        return false;
      }
      document.addPage(
        {
          id: record.id,
          canvasId,
          name: record.pageName,
          sortOrder: record.sortOrder,
          components: content.nodes,
          comments: content.comments,
          view: content.view,
          background: content.background,
          guides: content.guides ?? []
        },
        record.revision
      );
      clearUiState();
      document.setCurrentPage(record.id);
      return true;
    } catch (error) {
      errorText.value = toMessage(error, '新建页面失败');
      return false;
    } finally {
      creating.value = false;
    }
  }

  async function renamePage(pageId: string, name: string): Promise<boolean> {
    const doc = document.doc;
    const next = name.trim();
    if (!doc || !next) return false;
    const page = doc.pages.find(item => item.id === pageId);
    if (!page || page.name === next) return false;

    const revision = document.pageRevisions[pageId];
    if (revision === undefined) {
      errorText.value = '缺少页面版本号，请刷新后重试';
      return false;
    }

    const prev = page.name;
    if (!document.renamePage(pageId, next)) return false;

    try {
      const nextRevision = await repository.savePage({
        id: pageId,
        revision,
        pageName: next
      });
      document.setPageRevision(pageId, nextRevision);
      return true;
    } catch (error) {
      document.renamePage(pageId, prev);
      errorText.value = toMessage(error, '重命名页面失败');
      return false;
    }
  }

  async function reorderPages(orderedIds: string[]): Promise<boolean> {
    const doc = document.doc;
    if (!doc || orderedIds.length === 0) return false;
    const canvasId = doc.currentCanvasId;
    const prevOrder = pages.value.map(p => p.id);
    if (!document.reorderPages(canvasId, orderedIds)) return false;

    try {
      await repository.updatePageOrder(orderedIds.map((id, sortOrder) => ({ id, sortOrder })));
      return true;
    } catch (error) {
      document.reorderPages(canvasId, prevOrder);
      errorText.value = toMessage(error, '页面排序失败');
      return false;
    }
  }

  async function deletePage(pageId: string): Promise<boolean> {
    const doc = document.doc;
    if (!doc) return false;
    if (pages.value.length <= 1) {
      errorText.value = '画布内至少保留一页';
      return false;
    }

    if (!document.softDeletePages([pageId])) {
      errorText.value = '无法移入回收站';
      return false;
    }

    try {
      await repository.deletePages([pageId]);
      clearUiState();
      return true;
    } catch (error) {
      errorText.value = toMessage(error, '移入回收站失败');
      // 远端失败时本地已软删：提示刷新
      return false;
    }
  }

  return {
    pages,
    currentPageId,
    currentPageName,
    creating,
    errorText,
    switchPage,
    createAndSwitchPage,
    renamePage,
    reorderPages,
    deletePage
  };
}
