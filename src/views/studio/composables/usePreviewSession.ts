/**
 * 预览只读会话：一律从后台 getPreviewBundle 一次拉齐。
 *
 * 相对 useDocumentSession：
 *   - 无 autosave / 无草稿恢复 / 无协作写 / 无版本点
 *   - 冷路径 `getPreviewBundle` 替代 N× getPage（P2-T29-02）
 *   - 可选 pageId：切到指定页（永久预览链）；换页不重拉项目
 *   - 20261008-chenweihua：不再读 previewCache 本地内存快照，预览永远从后台取最新
 *     （修复编辑保存画布尺寸后本地内存缓存命中旧 document 的问题）
 *
 * 性能归属：L9 首屏；红线 R2（预览过程不写脏）。
 * 20260922-chenweihua（P1-T27-01）/ 20260923 页级永久链 + 并发世代号 + preview-bundle
 */

import { computed, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { toMessage } from '../core/message';
import { clearTextEditRequest } from '../core/text/intent';
import { clearPreviewSnapshots } from '../core/previewCache';
import { readPreviewCache, writePreviewCache } from '../core/previewPersistCache';
import { studioRepository } from '../repository';
import type { StudioPreviewBundle } from '../repository/types';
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
  /** 本次 load 协商到的指纹：拉取成功后按它回写持久缓存（空串=无有效指纹，不写）。20261028-chenweihua */
  let writeFingerprint = '';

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
   * 失败降级 content 内嵌。20260923-chenweihua
   */
  async function hydrateRuntimeEvents(): Promise<void> {
    if (!documentStore.doc) return;
    try {
      // 只读会话：预览绝不写库，content 内嵌的事件/变量直接拿来渲染即可。20261006-chenweihua
      const eventPersist = createEventPersistSession({ readonly: true });
      const migrated = await eventPersist.hydrateDocument(documentStore.doc);
      if (migrated) documentStore.markStruct();
    } catch (hydrateError) {
      console.warn('[studio-preview] 事件/变量独立表hydrate失败', hydrateError);
    }
  }

  /**
   * 指纹协商：返回「可直接渲染的 bundle」或 null（表示需全量拉取）。
   * 20261028-chenweihua：浏览器端持久缓存 + 指纹协商。
   * 先打几百字节的指纹接口：与 IndexedDB 缓存条目一致 ⇒ 数据没变过，直接用本地 bundle
   * （大项目省一次数 MB 下载）；不一致 / 指纹接口失败（离线、未放行等）⇒ 返回 null 全量重拉。
   * 缓存键含指纹，编辑器保存必然递增被聚合的 revision/update_time，读不到旧数据。
   * 副作用只有 fromCache 标记与 writeFingerprint（load 用它决定拉取后是否回写缓存）。
   */
  async function negotiatePreviewBundle(id: string, seq: number): Promise<StudioPreviewBundle | null> {
    try {
      const fp = await studioRepository.getPreviewFingerprint(id);
      if (seq !== loadSeq) return null;
      if (!fp.fingerprint) return null;
      const cached = await readPreviewCache<StudioPreviewBundle>(id, fp.fingerprint);
      if (seq !== loadSeq) return null;
      if (cached) {
        fromCache.value = true;
        return cached;
      }
      writeFingerprint = fp.fingerprint;
    } catch {
      if (seq !== loadSeq) return null;
      // 指纹不可用不阻断预览：退化为「总是全量拉」的原行为
    }
    return null;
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
    writeFingerprint = '';

    try {
      let bundle = await negotiatePreviewBundle(id, seq);
      if (seq !== loadSeq) return;

      if (!bundle) {
        // 冷路径：预览一律从后台读取，不读 previewCache 内存快照的旧口径。
        // 后端 bundle 另有 Redis 缓存（studioPreviewBundle）：保存时 @CacheEvict 主动失效。
        bundle = await studioRepository.getPreviewBundle(id);
        if (seq !== loadSeq) return;
        // 回写持久缓存：仅当本次拿到了有效指纹且缓存未命中（新内容按该指纹建档）；
        // 指纹不可用时不写 —— 没有可靠的保鲜键，宁可下次全量拉。
        // 写盘是加速器（模块内部已吞错），不 await、不让它影响本次渲染链路。
        if (writeFingerprint) {
          writePreviewCache(id, writeFingerprint, bundle).catch(() => undefined);
        }
      }

      if (!bundle) {
        errorText.value = '预览包为空';
        return;
      }

      const detailed = bundle.pages.slice().sort((a, b) => a.sortOrder - b.sortOrder);
      const canvasRecords = bundle.canvases;
      const folderRecords = bundle.folders;

      const pageRevisions: PageRevisionMap = {};
      for (const record of detailed) {
        pageRevisions[record.id] = record.revision;
      }
      const canvasRevisions: CanvasRevisionMap = {};
      for (const record of canvasRecords) {
        canvasRevisions[record.id] = record.revision;
      }

      const heal = createHealStats();
      const document = toDocument(bundle.project, { pageRecords: detailed, canvasRecords, folderRecords, heal });
      if (seq !== loadSeq) return;

      documentStore.load({
        document,
        pageRevisions,
        canvasRevisions,
        projectRevision: bundle.project.revision
      });

      await hydrateRuntimeEvents();
      if (seq !== loadSeq) return;

      applyTargetPage();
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

  /** 项目名以服务端返回为准。未载入时给空串，不伪造「未命名项目」这类假名 */
  const docName = computed(() => documentStore.doc?.name ?? '');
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
