/**
 * 20260916-chenweihua
 * 文档会话：编辑器页的「载入 → 自动保存」编排。
 * 记录 ↔ 文档模型的字段转换在 ./documentMapper.ts（纯函数，可独立单测）。
 *
 * 依赖：../repository、../stores、../core/message、./documentMapper、./useAutoSave
 * 被依赖：editor/index.vue
 * 约束：
 *   1. 保存只针对「被改过的页」。store 的 version 自增只能说明「有改动」，
 *      说明不了改的是哪一页 —— 若不追踪页 id，切页后防抖触发的保存会把新页
 *      原样存一遍，而旧页的改动就此丢失。所以这里维护 dirtyPageIds。
 *   2. 载入前必须 reset()：既清掉上一个文档的残留，也让「加载失败」时界面
 *      不会渲染出上一份文档的数据。
 */

import { computed, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { DEFAULT_CANVAS_HEIGHT, DEFAULT_CANVAS_WIDTH } from '../core/constants';
import { toMessage } from '../core/message';
import { studioRepository } from '../repository';
import { useDocumentStore } from '../stores';
import type { CanvasRevisionMap, PageRevisionMap } from '../stores';
import type { StudioPage } from '../types';
import { serializePage, toDocument } from './documentMapper';
import { useAutoSave } from './useAutoSave';
import type { UseAutoSaveReturn } from './useAutoSave';

export interface UseDocumentSessionReturn {
  /** 文档正在加载 */
  loading: Ref<boolean>;
  /** 加载 / 保存失败原因，直接展示给用户 */
  errorText: Ref<string>;
  /** 自动保存句柄（saving 供状态栏显示） */
  autosave: UseAutoSaveReturn;
  /** 项目名，未加载到数据时回落到占位名 */
  docName: Ref<string>;
  /** 「当前页 / 总页数」文案 */
  pageLabel: Ref<string>;
  /** 「宽 × 高」文案 */
  canvasLabel: Ref<string>;
  /** 重命名项目（本地 + updateProject）；失败回滚 */
  renameProject: (name: string) => Promise<boolean>;
  /** 重新加载（失败重试用） */
  reload: () => void;
}

/**
 * 顺序保存 pages，返回最后一页的新版本号（空数组返回 undefined）。
 * 用递归而不是 for 循环：项目 ESLint 启用了 no-await-in-loop，而这里必须串行 ——
 * 任一页失败就整体停下，让调用方拿到异常去提示，而不是让后续页继续写。
 */
async function saveInOrder(
  pages: StudioPage[],
  index: number,
  saveOne: (page: StudioPage) => Promise<number>
): Promise<number | undefined> {
  const page = pages[index];
  if (!page) return undefined;
  const nextRevision = await saveOne(page);
  const tailRevision = await saveInOrder(pages, index + 1, saveOne);
  return tailRevision ?? nextRevision;
}

export function useDocumentSession(projectId: Ref<string>): UseDocumentSessionReturn {
  const documentStore = useDocumentStore();
  const loading = ref(false);
  const errorText = ref('');

  /** 自上次成功保存后被改过的页 id。见文件头约束 1 */
  const dirtyPageIds = new Set<string>();

  async function load(): Promise<void> {
    const id = projectId.value;
    if (!id) {
      errorText.value = '地址里缺少项目 id，无法加载文档';
      return;
    }

    // 先清场再取数：加载失败时绝不能残留上一份文档的数据
    documentStore.reset();
    dirtyPageIds.clear();
    loading.value = true;
    errorText.value = '';

    try {
      // 项目 / 页 / 画布 / 文件夹互不依赖，并行拉以缩短首屏
      const [project, pageRecords, canvasRecords, folderRecords] = await Promise.all([
        studioRepository.getProject(id),
        studioRepository.listPages(id),
        studioRepository.listCanvases(id),
        studioRepository.listFolders(id)
      ]);
      // 列表接口刻意不返回 content（单页可达数 MB），必须逐页取详情
      const detailed = await Promise.all(pageRecords.map(record => studioRepository.getPage(record.id)));
      // 后端本就按 sortOrder 返回；再排一次是防御性的，页数少、代价可忽略
      detailed.sort((a, b) => a.sortOrder - b.sortOrder);

      const pageRevisions: PageRevisionMap = {};
      for (const record of detailed) {
        pageRevisions[record.id] = record.revision;
      }

      const canvasRevisions: CanvasRevisionMap = {};
      for (const record of canvasRecords) {
        canvasRevisions[record.id] = record.revision;
      }

      documentStore.load({
        document: toDocument(project, detailed, canvasRecords, folderRecords),
        pageRevisions,
        canvasRevisions,
        projectRevision: project.revision
      });
    } catch (error) {
      errorText.value = toMessage(error, '加载文档失败');
    } finally {
      loading.value = false;
    }
  }

  /**
   * 保存所有脏页，返回最后得到的 revision（useAutoSave 只拿它判断「是否成功」，
   * 各页 revision 已在过程中逐个写回 store）。
   * 版本号表在保存前先快照一份：保存期间若组件卸载触发 reset()，pageRevisions 会被清空，
   * 不快照的话后续页会误判「缺少版本号」。
   */
  async function saveDirtyPages(): Promise<number | undefined> {
    const doc = documentStore.doc;
    if (!doc || dirtyPageIds.size === 0) return undefined;

    const revisions: PageRevisionMap = { ...documentStore.pageRevisions };
    const pending: StudioPage[] = [];

    // 已被删除的页直接出队；无 revision 的本地幽灵页也出队，避免拖死整条保存链
    dirtyPageIds.forEach(pageId => {
      const page = doc.pages.find(item => item.id === pageId);
      if (!page || revisions[pageId] === undefined) {
        dirtyPageIds.delete(pageId);
        return;
      }
      pending.push(page);
    });

    if (pending.length === 0) return undefined;

    return saveInOrder(pending, 0, async page => {
      const revision = revisions[page.id]!;
      const nextRevision = await studioRepository.savePage({ id: page.id, revision, content: serializePage(page) });
      documentStore.setPageRevision(page.id, nextRevision);
      dirtyPageIds.delete(page.id);
      return nextRevision;
    });
  }

  const autosave = useAutoSave({
    save: saveDirtyPages,
    onError: error => {
      // 两次尝试都失败：改动仍在内存里，下次编辑或 flush 会再试，所以文案要说明「没丢」
      errorText.value = toMessage(error, '保存失败，改动仍保留在内存中');
    }
  });

  watch(
    () => documentStore.version,
    () => {
      const page = documentStore.currentPage;
      // reset() 之后 doc 为空，不应再排期保存
      if (!page) return;
      dirtyPageIds.add(page.id);
      autosave.schedule();
    }
  );

  // 首次进入与路由参数变化（从一个项目直接跳到另一个项目）都要重载同一外壳。
  // 必须 immediate：watch 默认不立即执行，缺了它初次进入编辑器不会拉数据，
  // 表现为「画布空白但也不报错」—— 因为 load() 从未被调用，errorText 也就永远是空的。
  watch(
    projectId,
    () => {
      // load() 内部已把所有异常写进 errorText，不会 reject；这里的 catch 只为满足
      // no-floating-promises，不给调用方留悬空 Promise
      load().catch(() => undefined);
    },
    { immediate: true }
  );

  const docName = computed(() => documentStore.doc?.name || '未命名项目');

  const pageLabel = computed(() => {
    const doc = documentStore.doc;
    if (!doc) return '—';
    const index = doc.pages.findIndex(page => page.id === doc.currentPageId);
    // 找不到当前页按第 1 页展示，避免出现 "0 / 3" 这种读起来像出错的文案
    return `${Math.max(index, 0) + 1} / ${doc.pages.length}`;
  });

  const canvasLabel = computed(() => {
    const doc = documentStore.doc;
    // 未加载到数据时给默认画布尺寸，状态栏不至于出现 "0 × 0"
    return doc ? `${doc.width} × ${doc.height}` : `${DEFAULT_CANVAS_WIDTH} × ${DEFAULT_CANVAS_HEIGHT}`;
  });

  /**
   * 重命名当前项目：先改内存，再 updateProject；失败回滚名与错误文案。
   * 20260918-chenweihua: 补齐台账 1.1.2「缺重命名 UI」的持久化半边。
   */
  async function renameProject(name: string): Promise<boolean> {
    const doc = documentStore.doc;
    const next = name.trim();
    if (!doc || !next) return false;
    if (doc.name === next) return true;

    const revision = documentStore.projectRevision;
    if (revision === undefined) {
      errorText.value = '缺少项目版本号，请刷新后重试';
      return false;
    }

    const prev = doc.name;
    if (!documentStore.renameProject(next)) return false;

    try {
      const nextRevision = await studioRepository.updateProject({
        id: doc.id,
        revision,
        projectName: next
      });
      documentStore.setProjectRevision(nextRevision);
      errorText.value = '';
      return true;
    } catch (error) {
      documentStore.renameProject(prev);
      errorText.value = toMessage(error, '重命名项目失败');
      return false;
    }
  }

  return { loading, errorText, autosave, docName, pageLabel, canvasLabel, renameProject, reload: load };
}
