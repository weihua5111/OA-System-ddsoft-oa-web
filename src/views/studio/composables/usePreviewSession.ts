/**
 * 预览只读会话：并行拉数 → 装入 document store；零写路径。
 *
 * 相对 useDocumentSession：
 *   - 无 autosave / 无草稿恢复 / 无协作写 / 无版本点
 *   - 命中 previewCache 则跳过二次全量拉（高并发多标签）
 *   - 可选 pageId：切到指定页（永久预览链）
 *
 * 性能归属：L9 首屏；红线 R2（预览过程不写脏）。
 * 20260922-chenweihua（P1-T27-01）/ 20260923 页级永久链
 */

import { computed, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { toMessage } from '../core/message';
import {
  clearPreviewSnapshots,
  getLatestPreviewSnapshot,
  getPreviewSnapshot,
  putPreviewSnapshot
} from '../core/previewCache';
import { studioRepository } from '../repository';
import type { StudioPageRecord } from '../repository/types';
import { useDocumentStore, useViewportStore } from '../stores';
import type { CanvasRevisionMap, PageRevisionMap } from '../stores';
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

export function usePreviewSession(
  projectId: Ref<string>,
  pageId?: Ref<string>
): UsePreviewSessionReturn {
  const documentStore = useDocumentStore();
  const viewport = useViewportStore();
  const loading = ref(false);
  const errorText = ref('');
  const noticeText = ref('');
  const fromCache = ref(false);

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

  async function load(): Promise<void> {
    const id = projectId.value;
    if (!id) {
      errorText.value = '地址里缺少项目 id，无法预览';
      return;
    }

    documentStore.reset();
    loading.value = true;
    errorText.value = '';
    noticeText.value = '';
    fromCache.value = false;

    try {
      // 先探 revision：能命中缓存则零网络（同机多标签高并发）
      const project = await studioRepository.getProject(id);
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
        applyTargetPage();
        return;
      }

      const [pageRecords, canvasRecords, folderRecords] = await Promise.all([
        studioRepository.listPages(id),
        studioRepository.listCanvases(id),
        studioRepository.listFolders(id)
      ]);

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
      documentStore.load({
        document,
        pageRevisions,
        canvasRevisions,
        projectRevision: project.revision
      });

      putPreviewSnapshot(id, {
        document,
        pageRevisions,
        canvasRevisions,
        projectRevision: project.revision
      });

      applyTargetPage();

      if (skippedFetches > 0) {
        noticeText.value = `${skippedFetches} 页拉取失败已跳过`;
      }
    } catch (error) {
      errorText.value = toMessage(error, '加载预览失败');
    } finally {
      loading.value = false;
    }
  }

  watch(
    [projectId, () => pageId?.value ?? ''],
    () => {
      load().catch(() => undefined);
    },
    { immediate: true }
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
