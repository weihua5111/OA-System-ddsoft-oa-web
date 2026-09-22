/**
 * 预览只读会话：并行拉数 → 装入 document store；零写路径。
 *
 * 相对 useDocumentSession：
 *   - 无 autosave / 无草稿恢复 / 无协作写 / 无版本点
 *   - 命中 previewCache 则跳过二次全量拉（高并发多标签）
 *   - 可选 pageId：切到指定页（永久预览链）；换页不重拉项目
 *
 * 性能归属：L9 首屏；红线 R2（预览过程不写脏）。
 * 20260922-chenweihua（P1-T27-01）/ 20260923 页级永久链 + 并发世代号
 */

import { computed, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { toMessage } from '../core/message';
import { clearTextEditRequest } from '../core/text/intent';
import {
  clearPreviewSnapshots,
  getLatestPreviewSnapshot,
  getPreviewSnapshot,
  putPreviewSnapshot
} from '../core/previewCache';
import { studioRepository } from '../repository';
import type { StudioPageRecord } from '../repository/types';
import {
  useClipboardStore,
  useDocumentStore,
  useSelectionStore,
  useToolStore,
  useTransientStore,
  useVectorEditStore,
  useViewportStore
} from '../stores';
import type { CanvasRevisionMap, PageRevisionMap } from '../stores';
import { createEventPersistSession } from '../core/event/persistBridge';
import { isLocalDraftMode } from '../core/localDraftMode';
import { useContextMenu } from './useContextMenu';
import { createHealStats, toDocument } from './documentMapper';

export interface UsePreviewSessionReturn {
  loading: Ref<boolean>;
  errorText: Ref<string>;
  noticeText: Ref<string>;
  docName: Ref<string>;
  pageLabel: Ref<string>;
  /** 是否命中内存快照（可观测） */
  fromCache: Ref<boolean>;
  reload: () => void;
}

export function usePreviewSession(projectId: Ref<string>, pageId?: Ref<string>): UsePreviewSessionReturn {
  const documentStore = useDocumentStore();
  const viewport = useViewportStore();
  const loading = ref(false);
  const errorText = ref('');
  const noticeText = ref('');
  const fromCache = ref(false);
  /** 并发 load 世代号：慢请求不得覆盖新请求。20260923-chenweihua */
  let loadSeq = 0;

  /** 清空编辑态残留，避免同标签从编辑器切入预览时带脏选区/工具。20260923-chenweihua */
  function resetEditingState() {
    useSelectionStore().clear();
    useSelectionStore().clearDepth();
    useToolStore().reset();
    useVectorEditStore().exit();
    useTransientStore().endBatch();
    useClipboardStore().clear();
    useContextMenu().close();
    clearTextEditRequest();
  }

  /** 装入后落到 URL 指定页，并用该页 page.view 还原视口（与编辑态一致） */
  function applyTargetPage() {
    const doc = documentStore.doc;
    if (!doc) return;
    const target = pageId?.value?.trim();
    if (target && doc.pages.some(p => p.id === target)) {
      if (doc.currentPageId !== target) documentStore.setCurrentPage(target);
    }
    viewport.hydrateFromDocument();
  }

  /**
   * 预览也必须拉独立表：编辑器 omit 后 content 无 events，不 hydrate 则交互空跑。
   * 失败降级 content 内嵌；本地草稿跳过。20260923-chenweihua
   */
  async function hydrateRuntimeEvents(): Promise<void> {
    if (isLocalDraftMode() || !documentStore.doc) return;
    try {
      const eventPersist = createEventPersistSession();
      const migrated = await eventPersist.hydrateDocument(documentStore.doc);
      if (migrated) documentStore.markStruct();
    } catch (hydrateError) {
      console.warn('[studio-preview] 事件/变量独立表hydrate失败', hydrateError);
    }
  }

  async function load(): Promise<void> {
    const seq = ++loadSeq;
    const id = projectId.value;
    if (!id) {
      if (seq !== loadSeq) return;
      errorText.value = '地址里缺少项目 id，无法预览';
      loading.value = false;
      return;
    }

    documentStore.reset();
    resetEditingState();
    if (seq !== loadSeq) return;
    loading.value = true;
    errorText.value = '';
    noticeText.value = '';
    fromCache.value = false;

    try {
      // 先探 revision：能命中缓存则零网络（同机多标签高并发）
      const project = await studioRepository.getProject(id);
      if (seq !== loadSeq) return;

      const cachedExact = getPreviewSnapshot(id, project.revision);
      const cached = cachedExact ?? getLatestPreviewSnapshot(id);
      if (cached && cached.projectRevision === project.revision) {
        documentStore.load({
          document: cached.document,
          pageRevisions: cached.pageRevisions,
          canvasRevisions: cached.canvasRevisions,
          projectRevision: cached.projectRevision
        });
        fromCache.value = true;
        // 缓存可能是 omit 后的壳：仍 hydrate，再写回缓存供同机多标签。20260923-chenweihua
        await hydrateRuntimeEvents();
        if (seq !== loadSeq) return;
        if (documentStore.doc) {
          putPreviewSnapshot(id, {
            document: documentStore.doc,
            pageRevisions: cached.pageRevisions,
            canvasRevisions: cached.canvasRevisions,
            projectRevision: cached.projectRevision
          });
        }
        applyTargetPage();
        return;
      }

      const [pageRecords, canvasRecords, folderRecords] = await Promise.all([
        studioRepository.listPages(id),
        studioRepository.listCanvases(id),
        studioRepository.listFolders(id)
      ]);
      if (seq !== loadSeq) return;

      const detailed: StudioPageRecord[] = [];
      let skippedFetches = 0;
      const settled = await Promise.all(
        pageRecords.map(record =>
          studioRepository.getPage(record.id).then(
            page => ({ ok: true as const, page }),
            () => ({ ok: false as const })
          )
        )
      );
      if (seq !== loadSeq) return;

      for (const item of settled) {
        if (item.ok) detailed.push(item.page);
        else skippedFetches += 1;
      }
      detailed.sort((a, b) => a.sortOrder - b.sortOrder);

      const pageRevisions: PageRevisionMap = {};
      for (const record of detailed) {
        pageRevisions[record.id] = record.revision;
      }
      const canvasRevisions: CanvasRevisionMap = {};
      for (const record of canvasRecords) {
        canvasRevisions[record.id] = record.revision;
      }

      const heal = createHealStats();
      const document = toDocument(project, detailed, canvasRecords, folderRecords, heal);
      if (seq !== loadSeq) return;

      documentStore.load({
        document,
        pageRevisions,
        canvasRevisions,
        projectRevision: project.revision
      });

      await hydrateRuntimeEvents();
      if (seq !== loadSeq) return;

      putPreviewSnapshot(id, {
        document: documentStore.doc ?? document,
        pageRevisions,
        canvasRevisions,
        projectRevision: project.revision
      });

      applyTargetPage();

      if (skippedFetches > 0) {
        noticeText.value = `${skippedFetches} 页拉取失败已跳过`;
      }
    } catch (error) {
      if (seq !== loadSeq) return;
      errorText.value = toMessage(error, '加载预览失败');
    } finally {
      if (seq === loadSeq) loading.value = false;
    }
  }

  // 仅项目变更全量拉；同项目换 pageId 只切页（L0），避免永久页链导航打爆网络。20260923-chenweihua
  watch(
    projectId,
    () => {
      load().catch(() => undefined);
    },
    { immediate: true }
  );

  watch(
    () => pageId?.value ?? '',
    () => {
      if (loading.value || !documentStore.doc) return;
      applyTargetPage();
    }
  );

  const docName = computed(() => documentStore.doc?.name || '未命名项目');
  const pageLabel = computed(() => {
    const doc = documentStore.doc;
    if (!doc) return '—';
    const index = doc.pages.findIndex(page => page.id === doc.currentPageId);
    return `${Math.max(index, 0) + 1} / ${doc.pages.length}`;
  });

  return {
    loading,
    errorText,
    noticeText,
    docName,
    pageLabel,
    fromCache,
    reload: load
  };
}

/** 测试用：清缓存 */
export function resetPreviewSessionCache(): void {
  clearPreviewSnapshots();
}
