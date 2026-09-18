/**
 * 20260917-chenweihua
 * 页面切换与新建：把「切页清选中」和「HTTP 建页 → 本地落库」收成可单测动作。
 *
 * 依赖：stores/document、stores/selection、repository、documentMapper、core/message
 * 被依赖：components/PageSwitcher.vue
 * 约束：
 *   1. 切页必须 selection.clear()——旧页选中 id 在新页无意义，会幽灵命中无关节点；
 *   2. 新建页走 repository.createPage，再 getPage 拿 revision，再 addPage；
 *      缺 revision 会导致自动保存因缺乐观锁版本号拒绝落库；
 *   3. repository 可注入，单测不必打真 HTTP。
 */

import { computed, ref } from 'vue';
import type { Ref } from 'vue';
import { toMessage } from '../core/message';
import { studioRepository } from '../repository';
import type { StudioRepository } from '../repository';
import { useDocumentStore, useGuidesStore, useSelectionStore } from '../stores';
import { toPageContent } from './documentMapper';

export interface UsePageActionsOptions {
  /** 默认走全局 HTTP 实现；单测传入 mock */
  repository?: Pick<StudioRepository, 'createPage' | 'getPage'>;
}

export interface UsePageActionsReturn {
  pages: Ref<{ id: string; name: string }[]>;
  currentPageId: Ref<string>;
  currentPageName: Ref<string>;
  creating: Ref<boolean>;
  errorText: Ref<string>;
  switchPage: (pageId: string) => void;
  createAndSwitchPage: () => Promise<boolean>;
}

export function usePageActions(options: UsePageActionsOptions = {}): UsePageActionsReturn {
  const document = useDocumentStore();
  const selection = useSelectionStore();
  const guides = useGuidesStore();
  const repository = options.repository ?? studioRepository;
  const creating = ref(false);
  const errorText = ref('');

  const pages = computed(() => document.doc?.pages.map(page => ({ id: page.id, name: page.name })) ?? []);
  const currentPageId = computed(() => document.doc?.currentPageId ?? '');
  const currentPageName = computed(() => {
    const id = currentPageId.value;
    return pages.value.find(page => page.id === id)?.name ?? '页面';
  });

  /** 切页并清空选中。同页点击为 no-op，避免无意义 markStruct */
  function switchPage(pageId: string) {
    const doc = document.doc;
    if (!doc || doc.currentPageId === pageId) return;
    document.setCurrentPage(pageId);
    selection.clear();
    // 参考线选中/拖中态是跨页残留：不清理会误删或幽灵高亮
    guides.clearSelection();
    guides.setTransient(null);
  }

  /**
   * 新建一页并切过去。
   * @returns 是否成功（失败时 errorText 已写好）
   */
  async function createAndSwitchPage(): Promise<boolean> {
    const doc = document.doc;
    if (!doc || creating.value) return false;

    creating.value = true;
    errorText.value = '';
    try {
      const pageName = `页面 ${doc.pages.length + 1}`;
      const id = await repository.createPage({
        projectId: doc.id,
        pageName,
        width: doc.width,
        height: doc.height
      });
      const record = await repository.getPage(id);
      const content = toPageContent(record.content);
      document.addPage(
        {
          id: record.id,
          canvasId: record.canvasId || doc.currentCanvasId,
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
      selection.clear();
      guides.clearSelection();
      guides.setTransient(null);
      document.setCurrentPage(record.id);
      return true;
    } catch (error) {
      errorText.value = toMessage(error, '新建页面失败');
      return false;
    } finally {
      creating.value = false;
    }
  }

  return {
    pages,
    currentPageId,
    currentPageName,
    creating,
    errorText,
    switchPage,
    createAndSwitchPage
  };
}
