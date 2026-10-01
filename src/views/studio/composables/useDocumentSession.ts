/**
 * 20260916-chenweihua
 * 文档会话：编辑器页的「载入 → 自动保存」编排。
 * 记录 ↔ 文档模型的字段转换在 ./documentMapper.ts（纯函数，可独立单测）。
 *
 * 依赖：../repository、../stores、../core/message|saveDraft、./documentMapper、./useAutoSave
 * 被依赖：editor/index.vue
 * 约束：
 *   1. 保存只针对「被改过的页」。store 的 version 自增只能说明「有改动」，
 *      说明不了改的是哪一页 —— 若不追踪页 id，切页后防抖触发的保存会把新页
 *      原样存一遍，而旧页的改动就此丢失。所以这里维护 dirtyPageIds。
 *   2. 载入前必须 reset()：既清掉上一个文档的残留，也让「加载失败」时界面
 *      不会渲染出上一份文档的数据。
 *   3. 20260918-chenweihua（T21-03）：保存失败不得占用 loadError（否则会卸掉画布）；
 *      写 localStorage 草稿；底栏展示 保存中/已保存/失败可重试。
 *   4. 20260918-chenweihua（T21-04）：单页拉取失败跳过；坏 content 自愈并 notice。
 *   5. 20260923-chenweihua（P1-T27-08）：HTTP 可重试失败时 enterLocalDraftMode 再载；
 *      本地模式横幅由外壳订 studioStorageMode，不塞进可关闭 notice。
 *   6. 20260923-chenweihua（P2-T35-02）：保存成功 BroadcastChannel 广播 revision；
 *      对端较新且本机无脏 → peerSaveNotice；内容仍走服务端，不经频道。
 *   7. 20260924-chenweihua（D19.14）：打开只拉当前页详情，其余页壳懒水合；骨架屏替代纯文案。
 */

import { computed, onScopeDispose, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { DEFAULT_CANVAS_HEIGHT, DEFAULT_CANVAS_WIDTH } from '../core/constants';
import { contentHash } from '../core/contentHash';
import { isStudioRevisionConflict, toMessage } from '../core/message';
import { clearSaveDraft, readSaveDraft, writeSaveDraft } from '../core/saveDraft';
import {
  enterLocalDraftMode,
  isLocalDraftMode,
  isRetriableBackendError,
  studioStorageMode
} from '../core/localDraftMode';
import { studioRepository } from '../repository';
import type { StudioPageRecord } from '../repository/types';
import { useDocumentStore } from '../stores';
import type { CanvasRevisionMap, PageRevisionMap } from '../stores';
import type { StudioPage } from '../types';
import { pushVersion, shouldAutoVersion } from '../core/versionHistory/persist';
import { listViewSessions, readViewSession, removeViewSession, setViewportPersistHook } from '../core/viewSession';
import { studioViewSessionHttp } from '../repository/remote/studioViewSessionHttp';
import { useViewportStore } from '../stores/viewport';
import { createEventPersistSession } from '../core/event/persistBridge';
import type { TabDocSavedMessage } from '../core/tabSync/protocol';
import { createHealStats, parsePageContent, serializePage, serializePageAsync, toDocument } from './documentMapper';
import { useAutoSave } from './useAutoSave';
import type { UseAutoSaveReturn } from './useAutoSave';
import { useCollabSync } from './useCollabSync';
import { collabConnected, flushCollab, useOnlineCollab } from './useOnlineCollab';
import { useTabSync } from './useTabSync';

export interface UseDocumentSessionReturn {
  /** 文档正在加载 */
  loading: Ref<boolean>;
  /** 当前页内容水合中（切到未加载页壳时）。20260924-chenweihua */
  pageHydrating: Ref<boolean>;
  /** 仅「加载失败」——会挡住画布；保存/改名失败勿写入 */
  errorText: Ref<string>;
  /** 非阻断提示（自愈 / 草稿恢复） */
  noticeText: Ref<string>;
  /** 其他标签页已保存提示（P2-T35-02）；空 = 无 */
  peerSaveNotice: Ref<string>;
  /** 保存失败文案（底栏）；空串表示无失败 */
  saveErrorText: Ref<string>;
  /** 自动保存句柄（saving / lastSavedAt 供状态栏） */
  autosave: UseAutoSaveReturn;
  /** 项目名，未加载到数据时回落到占位名 */
  docName: Ref<string>;
  /** 「当前页 / 总页数」文案 */
  pageLabel: Ref<string>;
  /** 「宽 × 高」文案 */
  canvasLabel: Ref<string>;
  /** 重命名项目（本地 + updateProject）；失败回滚 */
  renameProject: (name: string) => Promise<boolean>;
  /** 手动重试保存（底栏「保存失败」点击） */
  retrySave: () => Promise<void>;
  /**
   * 显式保存并等到「服务器确认已落库」，返回是否成功。
   * 工具栏「保存」、Ctrl+S、打开预览前都走它。20260930-chenweihua
   */
  saveNow: () => Promise<boolean>;
  /** 重新加载（失败重试 / 多标签同步） */
  reload: () => void;
  /** 关闭多标签保存提示 */
  dismissPeerSaveNotice: () => void;
  /** 本机是否有未落库页/库改动（对端刷新 / PWA 更新前校验） */
  hasLocalDirty: () => boolean;
  /** 是否处于本地草稿模式（P1-T27-08） */
  localDraftMode: Ref<boolean>;
}

/**
 * 一次保存流程内允许同时在飞的页保存数（P3）。
 *
 * 页之间各有独立 id 与 revision，互不依赖；串行发 PUT 时一个 MB 级请求在飞，
 * 其余页只能干等，20 页项目的长尾很明显。
 * 取 3 而不是更大：单页快照本身就吃带宽，再多只会让服务端同时写多张宽表，
 * 也放大主线程的序列化压力，收益反降。
 * 页内仍严格单飞 —— 同一页永远只有一个请求在飞，同一行不会被并发改。
 * 20260929-chenweihua
 */
const SAVE_CONCURRENCY = 3;

/**
 * 以受限并发保存 pages，返回按页序最后一个成功保存的新版本号（空数组返回 undefined）。
 *
 * 20260929-chenweihua（P3）：原先逐页串行（递归 saveInOrder），一个页请求在飞时其余页全在等。
 * 改为 SAVE_CONCURRENCY 个工作槽各取任务；顺带把失败语义改稳了 —— 某页失败不再让后续页陪葬，
 * 失败页保留脏标记等下一轮重试，其余页照常落库，全部结束后抛出首个错误交给调用方提示。
 * 仍用递归而非 for：项目 ESLint 禁 no-await-in-loop；这里每个工作槽各自推进，不构成串行等待。
 */
async function savePagesLimited(
  pages: StudioPage[],
  saveOne: (page: StudioPage) => Promise<number>
): Promise<number | undefined> {
  // 按页序收集结果（元素初始为 undefined）；不用 new Array 是因为该写法语义含糊
  const results = Array.from<number | undefined>({ length: pages.length });
  // 共享游标：读取与自增之间没有 await，单线程下两个工作槽不会抢到同一格
  let cursor = 0;
  let firstError: unknown = null;

  const worker = async (): Promise<void> => {
    const index = cursor;
    if (index >= pages.length) return;
    cursor += 1;
    const page = pages[index];
    if (page) {
      try {
        results[index] = await saveOne(page);
      } catch (error) {
        // 只留第一个错误：后续错误对定位没有增量价值，只增日志噪音
        if (firstError === null) firstError = error;
      }
    }
    await worker();
  };

  const slots = Math.min(SAVE_CONCURRENCY, pages.length);
  await Promise.all(Array.from({ length: slots }, () => worker()));
  if (firstError !== null) throw firstError;
  // 与原串行实现同口径：返回按页序最后成功保存的那一页的新版本号
  for (let i = pages.length - 1; i >= 0; i -= 1) {
    const value = results[i];
    if (value !== undefined) return value;
  }
  return undefined;
}

function formatHealNotice(corruptPages: number, droppedNodes: number, skippedFetches: number): string {
  const parts: string[] = [];
  if (skippedFetches > 0) parts.push(`${skippedFetches} 页拉取失败已跳过`);
  if (corruptPages > 0) parts.push(`${corruptPages} 页内容损坏已清空保留结构`);
  if (droppedNodes > 0) parts.push(`丢弃 ${droppedNodes} 个非法节点`);
  return parts.length > 0 ? `数据已自愈：${parts.join('；')}` : '';
}

/**
 * 首屏非阻断提示的拼装：自愈 / 草稿恢复 / 事件迁出，可同时出现。
 * 20260929-chenweihua（从 load 抽出，纯函数，便于控制 load 的圈复杂度）
 */
function formatLoadNotices(healNotice: string, restoredDraft: boolean, migratedEvents: boolean): string {
  return [
    healNotice,
    restoredDraft ? '已恢复本地未保存草稿，将在下次保存时写回' : '',
    migratedEvents ? '已将内嵌事件/变量迁出到独立表' : ''
  ]
    .filter(Boolean)
    .join('。');
}

export function useDocumentSession(projectId: Ref<string>): UseDocumentSessionReturn {
  const documentStore = useDocumentStore();
  const loading = ref(false);
  /** 当前页壳正在拉详情。20260924-chenweihua（D19.14） */
  const pageHydrating = ref(false);
  const errorText = ref('');
  const noticeText = ref('');
  const peerSaveNotice = ref('');
  const saveErrorText = ref('');

  /** 自上次成功保存后被改过的页 id。见文件头约束 1 */
  const dirtyPageIds = new Set<string>();
  /**
   * 已成功落库的页 content 指纹（pageId → contentHash）。P2：内容无净变化就不发 PUT。
   * 只在 HTTP 路径读写 —— 本地草稿那份内容服务端并没有，拿它短路会漏写。
   * 20260929-chenweihua
   */
  const savedContentHash = new Map<string, string>();
  /**
   * 协作连接期间待刷「事件/变量独立表」的页。
   * 这几张表不在 op 通道的职责里（房间只存页 JSON），连上后整页 PUT 被跳过，
   * 不单独记一份的话页级事件/变量就只留在内存。20260929-chenweihua
   */
  const pendingSideFlush = new Set<string>();
  /** 本机脏时暂存对端 docSaved，落库后再提示。20260923-chenweihua（审计 P1） */
  let pendingPeerSaved: TabDocSavedMessage | null = null;
  /** 最近一次成功落库的页 revision（供 BC 只广播本次涉及页）。20260923-chenweihua */
  let lastSavedPageRevs: Record<string, number> = {};
  /** 页水合去重。20260924-chenweihua */
  const hydrateFlight = new Map<string, Promise<void>>();
  /**
   * 前台（用户切到）正在等水合的页 id。
   * 20260929-chenweihua: 提示条只认这一份集合 —— 后台预热不进这里，
   * 否则 20+ 个页壳串行水合会让「正在加载页面内容…」反复出现/消失，画布来回弹跳。
   * 用 Set 而不是计数器：load() 清空后旧请求的 delete 是空操作，不会把计数带歪。
   */
  const foregroundHydrateWaiters = new Set<string>();
  /** 水合触发的 markStruct 不进 dirty。20260924-chenweihua */
  let suppressDirtyFromHydrate = false;

  /**
   * HTTP 事件/变量独立表会话。
   * 本地草稿模式不 hydrate/flush，仍嵌 content。20260923-chenweihua
   */
  const eventPersist = createEventPersistSession();

  /** 将失败时的脏页写入 localStorage 草稿 */
  function persistDraftFallback(reason: unknown): void {
    const doc = documentStore.doc;
    if (!doc) return;
    const pages: Record<string, { content: string; pageName: string; revision: number }> = {};
    dirtyPageIds.forEach(pageId => {
      const page = doc.pages.find(item => item.id === pageId);
      const revision = documentStore.pageRevisions[pageId];
      if (!page || revision === undefined) return;
      try {
        pages[pageId] = {
          content: serializePage(page),
          pageName: page.name,
          revision
        };
      } catch {
        // 单页序列化失败（超限等）跳过该页，尽量保住其余
      }
    });
    if (Object.keys(pages).length === 0) return;
    const wrote = writeSaveDraft({ projectId: doc.id, savedAt: Date.now(), pages });
    const base = isStudioRevisionConflict(reason)
      ? toMessage(reason, '内容已被其他会话修改，请刷新后重试')
      : toMessage(reason, '保存失败，改动仍保留在内存中');
    saveErrorText.value = wrote ? `${base}；已写入本地草稿` : base;
  }

  /**
   * 载入后整合视口（文档 35 §7：后台通时视口数据源是后台，禁 localStorage）。
   *
   * 草稿模式：localStorage 是唯一数据源，覆盖所有页（刷新还原主路径）；
   * 在线模式：不读 localStorage。文档 page.view 即最近一次随文档保存的后台视口；
   * 残留的本地草稿（上次离线遗留、本会话未及上推）整体补推后台并清除，
   * 再对当前页拉一次 view_session（协作跳过整页 PUT 时它比文档里旧 view 新）。
   * 当前页只拉一次：视口是瞬态，非当前页切到时由文档 view 兜底，避免每页一次请求。
   * 20260922-chenweihua / 20261001 后台优先
   */
  function applyViewSessionCache(): void {
    const doc = documentStore.doc;
    if (!doc) return;
    if (!isLocalDraftMode()) {
      pushResidualViewSessionDrafts(doc.id);
      restoreCurrentViewFromBackend(doc.id);
      useViewportStore().hydrateFromDocument();
      return;
    }
    let touched = false;
    for (const page of doc.pages) {
      const cached = readViewSession(doc.id, page.id);
      if (cached) {
        const cur = page.view;
        // 与文档里的视口完全一致就不动它，省掉一次无谓的 markStruct
        if (cur.x !== cached.x || cur.y !== cached.y || cur.zoom !== cached.zoom) {
          page.view = { x: cached.x, y: cached.y, zoom: cached.zoom };
          touched = true;
        }
      }
    }
    if (touched) documentStore.markStruct();
    // 无论是否 markStruct，都把当前页视口抄进 live（load 后 CanvasDom 才挂载）
    useViewportStore().hydrateFromDocument();
  }

  /**
   * 在线加载时残留视口草稿的补推（覆盖 viewport store 的 watch 未及触发的场景：
   * 上次会话离线遗留草稿、或本会话 store 实例化前已恢复在线）。
   * 逐页上推后台，成功清掉草稿；失败保留，下次再推，值不丢。
   */
  function pushResidualViewSessionDrafts(projectId: string): void {
    for (const { pageId, view } of listViewSessions(projectId)) {
      studioViewSessionHttp
        .saveViewSession(projectId, pageId, view)
        .then(() => removeViewSession(projectId, pageId))
        .catch(() => undefined);
    }
  }

  /**
   * 在线加载后把当前页视口从后台 view_session 表还原。
   * 正常路径下视口随文档自动保存（page.view 已是最新）；这条只兜协作会话
   * （整页 PUT 被跳过，view_session 防抖写仍在进行）的刷新回退。
   * 拉到即覆盖，拉不到（无记录/失败）维持文档 view，静默。
   */
  function restoreCurrentViewFromBackend(projectId: string): void {
    const doc = documentStore.doc;
    const page = doc?.pages.find(item => item.id === doc.currentPageId);
    if (!doc || !page) return;
    studioViewSessionHttp
      .getViewSession(projectId, page.id)
      .then(cached => {
        if (!cached) return;
        if (page.view.x === cached.x && page.view.y === cached.y && page.view.zoom === cached.zoom) return;
        page.view = { x: cached.x, y: cached.y, zoom: cached.zoom };
        documentStore.markStruct();
        useViewportStore().hydrateFromDocument();
      })
      .catch(() => undefined);
  }

  /** 载入后若有草稿，合并进内存并标脏，待下次保存回主存 */
  function applyDraftIfAny(projectIdValue: string): boolean {
    const draft = readSaveDraft(projectIdValue);
    const doc = documentStore.doc;
    if (!draft || !doc) return false;
    let applied = 0;
    for (const [pageId, snap] of Object.entries(draft.pages)) {
      const page = doc.pages.find(item => item.id === pageId);
      if (page) {
        const parsed = parsePageContent(snap.content);
        page.components = parsed.content.nodes;
        page.comments = parsed.content.comments;
        page.view = parsed.content.view;
        page.background = parsed.content.background;
        page.guides = parsed.content.guides ?? [];
        if (parsed.content.events) page.events = parsed.content.events;
        else delete page.events;
        if (parsed.content.variables) page.variables = parsed.content.variables;
        else delete page.variables;
        if (parsed.content.preview) page.preview = parsed.content.preview;
        else delete page.preview;
        if (snap.pageName?.trim()) page.name = snap.pageName.trim();
        dirtyPageIds.add(pageId);
        applied += 1;
      }
    }
    if (applied === 0) return false;
    documentStore.markStruct();
    return true;
  }

  async function load(options?: { allowLocalFallback?: boolean }): Promise<void> {
    const id = projectId.value;
    if (!id) {
      errorText.value = '地址里缺少项目 id，无法加载项目';
      return;
    }

    const allowLocalFallback = options?.allowLocalFallback !== false;

    // 先清场再取数：加载失败时绝不能残留上一份文档的数据
    documentStore.reset();
    dirtyPageIds.clear();
    // 换了文档：旧文档的指纹对新文档的页 id 毫无意义。20260929-chenweihua
    savedContentHash.clear();
    pendingSideFlush.clear();
    pendingPeerSaved = null;
    hydrateFlight.clear();
    foregroundHydrateWaiters.clear();
    eventPersist.reset();
    loading.value = true;
    pageHydrating.value = false;
    errorText.value = '';
    noticeText.value = '';
    peerSaveNotice.value = '';
    saveErrorText.value = '';

    try {
      // 项目 / 页列表 / 画布 / 文件夹互不依赖，并行拉以缩短首屏
      const [project, pageRecords, canvasRecords, folderRecords] = await Promise.all([
        studioRepository.getProject(id),
        studioRepository.listPages(id),
        studioRepository.listCanvases(id),
        studioRepository.listFolders(id)
      ]);

      const sorted = pageRecords.slice().sort((a, b) => a.sortOrder - b.sortOrder);
      const primaryId = sorted[0]?.id;
      const detailed: StudioPageRecord[] = [];
      let skippedFetches = 0;
      const pendingHydrateIds: string[] = [];

      // D19.14：只拉首页详情；其余用列表壳，空闲/切页再水合。20260924-chenweihua
      // 首页单独拉，循环里就不再出现 await（no-await-in-loop）；拼装顺序与原实现一致。
      const primary = sorted.find(meta => meta.id === primaryId);
      if (primary) {
        try {
          detailed.push(await studioRepository.getPage(primary.id));
        } catch {
          skippedFetches += 1;
          detailed.push({ ...primary, content: undefined });
        }
      }
      for (const meta of sorted.filter(item => item.id !== primaryId)) {
        if (meta.content) {
          detailed.push(meta);
        } else {
          detailed.push({ ...meta, content: undefined });
          pendingHydrateIds.push(meta.id);
        }
      }

      const pageRevisions: PageRevisionMap = {};
      for (const record of detailed) {
        pageRevisions[record.id] = record.revision;
      }

      const canvasRevisions: CanvasRevisionMap = {};
      for (const record of canvasRecords) {
        canvasRevisions[record.id] = record.revision;
      }

      const heal = createHealStats();
      documentStore.load({
        document: toDocument(project, { pageRecords: detailed, canvasRecords, folderRecords, heal }),
        pageRevisions,
        canvasRevisions,
        projectRevision: project.revision
      });

      // HTTP：事件/变量走独立表；空表则惰性迁出 content 内嵌。本地模式跳过。20260923-chenweihua
      let migratedEvents = false;
      if (!isLocalDraftMode() && documentStore.doc) {
        try {
          migratedEvents = await eventPersist.hydrateDocument(documentStore.doc);
          if (migratedEvents) documentStore.markStruct();
        } catch (hydrateError) {
          // 独立表失败不挡主文档：仍可用 content 内嵌事件；下次打开再迁
          console.warn('[studio] 事件/变量独立表hydrate失败', hydrateError);
        }
      }

      const healNotice = formatHealNotice(heal.corruptPages, heal.droppedNodes, skippedFetches);
      const restoredDraft = applyDraftIfAny(id);
      // 草稿合并后再整合视口：草稿模式叠本地缓存，在线模式补推残留草稿并从后台还原。
      // 20260922-chenweihua / 20261001 后台优先
      applyViewSessionCache();
      noticeText.value = formatLoadNotices(healNotice, restoredDraft, migratedEvents);

      // 首屏已出：后台空闲水合其余页壳。20260924-chenweihua
      if (pendingHydrateIds.length > 0) {
        backgroundHydratePages(pendingHydrateIds).catch(() => undefined);
      }
    } catch (error) {
      // 可重试故障 → 切本地仓储再载一次（P1-T27-08）
      if (allowLocalFallback && !isLocalDraftMode() && isRetriableBackendError(error)) {
        enterLocalDraftMode();
        loading.value = false;
        await load({ allowLocalFallback: false });
        return;
      }
      errorText.value = toMessage(error, '加载项目失败');
    } finally {
      loading.value = false;
    }
  }

  /**
   * 页壳 → 详情。并发同 id 共用一个 Promise。
   *
   * 20260924-chenweihua（D19.14）
   * 20260929-chenweihua: 增 silent。后台预热（backgroundHydratePages）传 true ——
   *   它的语义是「顺手把其余页拉回来」，不该打断用户；不传的话 20+ 个页壳串行水合会令
   *   「正在加载页面内容…」反复插入/移除，画布被顶得来回弹跳。提示条只留给前台：
   *   用户切到尚未加载的页时才亮。
   */
  async function ensurePageHydrated(pageId: string, silent = false): Promise<void> {
    const page = documentStore.doc?.pages.find(p => p.id === pageId);
    if (!page || page.contentReady !== false) return;

    // 只记前台等待：多个前台请求（连点切页）叠加时，等最后一个收尾才收起提示条；
    // 与页水合本身解耦，后台水合收尾不会误清前台提示条。
    if (!silent) {
      foregroundHydrateWaiters.add(pageId);
      pageHydrating.value = true;
    }
    try {
      const flying = hydrateFlight.get(pageId);
      if (flying) {
        await flying;
        return;
      }
      const task = (async () => {
        try {
          const record = await studioRepository.getPage(pageId);
          // 脏页壳勿覆盖用户未落库改动（理论上壳不可编辑，双保险）
          if (dirtyPageIds.has(pageId)) return;
          const heal = createHealStats();
          suppressDirtyFromHydrate = true;
          try {
            documentStore.hydratePageFromRecord(pageId, record, heal);
          } finally {
            suppressDirtyFromHydrate = false;
          }
          // content 拉完后，再把该页的事件/变量独立表水合进来。20260929-chenweihua
          if (page && documentStore.doc) {
            try {
              await eventPersist.hydratePage(page, documentStore.doc.id);
            } catch (evErr) {
              console.warn('[studio] 页事件/变量水合失败', pageId, evErr);
            }
          }
          const notice = formatHealNotice(heal.corruptPages, heal.droppedNodes, 0);
          if (notice && !noticeText.value) noticeText.value = notice;
        } catch (error) {
          console.warn('[studio] 页水合失败', pageId, error);
        } finally {
          hydrateFlight.delete(pageId);
        }
      })();
      hydrateFlight.set(pageId, task);
      await task;
    } finally {
      if (!silent) {
        foregroundHydrateWaiters.delete(pageId);
        if (foregroundHydrateWaiters.size === 0) pageHydrating.value = false;
      }
    }
  }

  /** 等一次浏览器空闲；无 requestIdleCallback 的浏览器退化为 32ms 延时 */
  function nextIdle(): Promise<void> {
    return new Promise<void>(resolve => {
      const ric = (globalThis as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
        .requestIdleCallback;
      if (typeof ric === 'function') {
        ric(() => resolve(), { timeout: 1500 });
      } else {
        setTimeout(resolve, 32);
      }
    });
  }

  /**
   * 空闲时串行水合非当前页，避免打开后抢主线程。20260924-chenweihua
   * 用递归而不是 for：项目 ESLint 禁用 no-await-in-loop，且必须一页等一页（并发拉会抢主线程）。
   * 20260929-chenweihua
   */
  async function backgroundHydratePages(ids: string[], index = 0): Promise<void> {
    if (index >= ids.length || !documentStore.doc) return;
    await nextIdle();
    // 静默水合：不亮提示条。20260929-chenweihua
    await ensurePageHydrated(ids[index], true);
    await backgroundHydratePages(ids, index + 1);
  }

  /**
   * 保存所有脏页，返回最后得到的 revision（useAutoSave 只拿它判断「是否成功」，
   * 各页 revision 已在过程中逐个写回 store）。
   * 版本号表在保存前先快照一份：保存期间若组件卸载触发 reset()，pageRevisions 会被清空，
   * 不快照的话后续页会误判「缺少版本号」。
   */
  /**
   * 逐页刷事件/变量独立表，成功一页从待刷名单里去掉一页。
   * 失败就留在名单里等下一轮（autosave 的 onError 会提示并写草稿），不会连累其余页。
   * 用递归而不是 for-await：项目 ESLint 禁 no-await-in-loop，与 savePagesLimited 同一处理。20260929-chenweihua
   */
  async function flushSidePages(docId: string, ids: string[], index = 0): Promise<void> {
    if (index >= ids.length) return;
    const pageId = ids[index];
    const page = documentStore.doc?.pages.find(item => item.id === pageId);
    // 页没了 / 还是未水合页壳：事件表还没接管，这一轮不会有它的改动，直接销账
    if (!page || page.contentReady === false) {
      pendingSideFlush.delete(pageId);
    } else {
      await eventPersist.flushPage(docId, page);
      pendingSideFlush.delete(pageId);
    }
    await flushSidePages(docId, ids, index + 1);
  }

  /**
   * 协作连接期间只刷「不在 op 通道职责内」的落库：页级事件/变量独立表 + 项目库。
   * 整页内容仍由服务端压实写库，这里不碰。20260929-chenweihua
   */
  async function flushSideStoresWhileCollab(): Promise<void> {
    const doc = documentStore.doc;
    if (!doc) return;
    if (isLocalDraftMode()) {
      // 本地草稿模式的表只在本机，不刷独立表；标记销掉避免下次再走一遍
      pendingSideFlush.clear();
    } else {
      // 先快照再刷：刷的过程中新标脏的页留在集合里，交给下一轮
      await flushSidePages(doc.id, [...pendingSideFlush]);
    }
    await persistLibrary();
  }

  async function saveDirtyPages(): Promise<number | undefined> {
    // 协作会话期间整页只由服务端压实写入，这里只刷独立表。
    //
    // 20261001-chenweihua：原先「被拒收的页改走 HTTP 整页 PUT」这条路已删除。
    // 那条路本身就会和别的会话打架 —— 整页 PUT 带 revision 乐观锁，房间里的改动
    // 又不会同步回本机的 revision，于是 PUT 反复撞 409「该页面已被其他会话修改」，
    // 用户只能靠刷新页面才恢复。现在拒收回退统一走 op 通道整页重放（见 useOnlineCollab）。
    if (collabConnected.value) {
      await flushSideStoresWhileCollab();
      return undefined;
    }
    const doc = documentStore.doc;
    if (!doc) return undefined;
    lastSavedPageRevs = {};

    // 无脏页时仅可能落库；皆空则勿触发 onSaved 广播。20260923-chenweihua（审计 P2）
    if (dirtyPageIds.size === 0) {
      if (!documentStore.isLibraryDirty()) return undefined;
      await persistLibrary();
      return documentStore.projectRevision;
    }

    const revisions: PageRevisionMap = { ...documentStore.pageRevisions };
    const pending: StudioPage[] = [];

    // 已被删除的页直接出队；无 revision 的本地幽灵页也出队，避免拖死整条保存链
    dirtyPageIds.forEach(pageId => {
      const page = doc.pages.find(item => item.id === pageId);
      // 未水合页壳不可落库（会写成空 content）。20260924-chenweihua
      if (!page || revisions[pageId] === undefined || page.contentReady === false) {
        dirtyPageIds.delete(pageId);
        return;
      }
      pending.push(page);
    });

    if (pending.length === 0) {
      if (!documentStore.isLibraryDirty()) return undefined;
      await persistLibrary();
      return documentStore.projectRevision;
    }

    const saved = await savePagesLimited(pending, async page => {
      const revision = revisions[page.id]!;
      // 先写独立表再写页 content：表成功后 content 可省略事件，避免半成功双写不一致。20260923-chenweihua
      if (!isLocalDraftMode()) {
        await eventPersist.flushPage(doc.id, page);
      }
      const omitRuntimeEvents = !isLocalDraftMode() && eventPersist.shouldOmitPageRuntime(page.id);
      const content = await serializePageAsync(page, { omitRuntimeEvents });
      // P2 短路：序列化后的 content 与上次成功落库的一致，服务端已持有同一份内容，
      // 这次 PUT 只会白涨一次 revision。指纹比对放在序列化之后而非之前 ——
      // 要省的是 MB 级上行与整页覆盖写，本地这次 stringify 无论如何都要做。
      // 本地草稿模式不参与：那份内容只在本机，服务端没有，短路等于漏写。20260929-chenweihua
      const fingerprint = contentHash(content);
      if (!isLocalDraftMode() && savedContentHash.get(page.id) === fingerprint) {
        // revision 未变，无需回写 store（值本就是它），只需清脏并计入本次广播
        dirtyPageIds.delete(page.id);
        lastSavedPageRevs[page.id] = revision;
        return revision;
      }
      const nextRevision = await studioRepository.savePage({
        id: page.id,
        revision,
        content
      });
      if (!isLocalDraftMode()) savedContentHash.set(page.id, fingerprint);
      documentStore.setPageRevision(page.id, nextRevision);
      dirtyPageIds.delete(page.id);
      lastSavedPageRevs[page.id] = nextRevision;
      return nextRevision;
    });
    await persistLibrary();
    return saved ?? documentStore.projectRevision;
  }

  /** 组件库与页内容分开落库；失败时把脏标记放回去，交给自动保存重试。 */
  async function persistLibrary(): Promise<void> {
    if (!documentStore.takeLibraryDirty()) return;
    const current = documentStore.doc;
    if (!current) return;
    try {
      // 全局变量独立表；失败则整次 library 保存失败以便重试。20260923-chenweihua
      if (!isLocalDraftMode()) {
        const nextVars = await eventPersist.flushGlobals(current.id, current.variables);
        if (nextVars !== current.variables) {
          if (nextVars?.length) current.variables = nextVars;
          else delete current.variables;
        }
      }
      const next = await studioRepository.updateProject({
        id: current.id,
        revision: documentStore.projectRevision,
        libraryJson: documentStore.exportLibraryJson()
      });
      documentStore.setProjectRevision(next);
    } catch (error) {
      documentStore.markLibraryDirty();
      throw error;
    }
  }

  // 同机感知；内容不经 BroadcastChannel。20260920-chenweihua
  useCollabSync(projectId);
  useOnlineCollab(projectId);

  /** 本机脏时暂存对端较新消息，落库后再提示。20260923-chenweihua（审计 P1） */

  function hasLocalDirty(): boolean {
    return dirtyPageIds.size > 0 || documentStore.isLibraryDirty();
  }

  function applyPeerSavedNotice(message: TabDocSavedMessage): void {
    const localProj = documentStore.projectRevision;
    const remoteNewer = message.projectRevision > 0 && message.projectRevision > localProj;
    let pageNewer = false;
    for (const [pageId, rev] of Object.entries(message.pageRevisions)) {
      const local = documentStore.pageRevisions[pageId];
      if (local !== undefined && rev > local) {
        pageNewer = true;
        break;
      }
      if (local === undefined && rev > 0) {
        pageNewer = true;
        break;
      }
    }
    if (!remoteNewer && !pageNewer) return;
    peerSaveNotice.value = '其他标签页已保存较新版本，刷新可同步';
  }

  function flushPendingPeerNotice(): void {
    if (!pendingPeerSaved) return;
    const message = pendingPeerSaved;
    pendingPeerSaved = null;
    if (hasLocalDirty()) {
      pendingPeerSaved = message;
      return;
    }
    applyPeerSavedNotice(message);
  }

  // 多标签：须在 autosave 前拿到 broadcast。20260923-chenweihua（P2-T35-02）
  const { broadcastDocSaved } = useTabSync(projectId, message => {
    // 本标签有未落库改动时先 stash，避免丢提示。20260923-chenweihua
    if (hasLocalDirty()) {
      pendingPeerSaved = message;
      return;
    }
    applyPeerSavedNotice(message);
  });

  const autosave = useAutoSave({
    save: saveDirtyPages,
    onSaved: revision => {
      saveErrorText.value = '';
      const id = projectId.value;
      if (id) clearSaveDraft(id);
      // 仅真实落库才广播；pageRevisions 只含本次写出的页。20260923-chenweihua
      if (revision !== undefined) {
        broadcastDocSaved({
          projectRevision: documentStore.projectRevision,
          pageRevisions: { ...lastSavedPageRevs }
        });
      }
      flushPendingPeerNotice();
      // 自动保存成功后打版本点（3 分钟内不重复）
      const current = documentStore.doc;
      if (current && shouldAutoVersion(current.id)) {
        pushVersion(current.id, current.pages, '自动保存');
      }
    },
    onError: error => {
      // 两次都失败：脏标记仍在；写草稿兜底；绝不写 loadError（否则卸画布）
      persistDraftFallback(error);
    }
  });

  // 平移/缩放松手后立刻 flush：不等防抖，刷新前尽量落库。协作中跳过 PUT。20260922-chenweihua
  setViewportPersistHook(() => {
    const page = documentStore.currentPage;
    if (!page) return;
    dirtyPageIds.add(page.id);
    if (collabConnected.value) return;
    autosave.flush().catch(() => undefined);
  });
  onScopeDispose(() => setViewportPersistHook(null));

  function dismissPeerSaveNotice(): void {
    peerSaveNotice.value = '';
  }

  async function retrySave(): Promise<void> {
    saveErrorText.value = '';
    // 走显式保存：协作中重试也必须真的要求服务端压实一次，普通 flush 在协作态是空操作
    await saveNow();
  }

  /**
   * 显式保存：把当前内容真正推到服务器，并等到服务器确认才算成功。
   *
   * 为什么不能直接用 autosave.flush()：
   *   协作连接期间 saveDirtyPages 会跳过整页 PUT（整页由服务端压实写库，两边同时写会互相覆盖），
   *   于是 flush() 走完什么都没发出去，界面却因为「没抛错」显示成「已保存」——
   *   用户点保存等于没点，紧接着开的预览读到的也必然是旧内容。
   *
   * 所以显式保存分两条路：
   *   协作中：要求服务端立刻压实房间内存页并等 flushAck，ack 即「已写进库」的凭证；
   *           顺带把事件/变量独立表与项目库刷掉（这些不在 op 通道职责内）。
   *   非协作：走常规整页 PUT 的 flush，flush 完仍有脏标记就是失败。
   *
   * 失败一律写 saveErrorText 交给底栏展示；返回 false。20260930-chenweihua
   */
  async function saveNow(): Promise<boolean> {
    if (collabConnected.value) {
      try {
        await flushCollab();
        // 独立表与项目库、以及底栏「保存中…／已保存」的状态更新都靠这一轮 autosave
        await autosave.flush();
        if (hasLocalDirty()) return false;
        saveErrorText.value = '';
        return true;
      } catch (error) {
        saveErrorText.value = toMessage(error, '保存失败，改动仍保留在内存中');
        return false;
      }
    }

    await autosave.flush();
    // flush 本身不抛错（定时器调用点要求「发起即忘」），失败信息落在脏标记与 saveErrorText 上
    return !hasLocalDirty();
  }

  watch(
    () => documentStore.version,
    () => {
      const page = documentStore.currentPage;
      // reset() 之后 doc 为空，不应再排期保存
      if (!page) return;
      if (suppressDirtyFromHydrate) return;
      if (collabConnected.value) {
        // 协作期间整页由服务端压实落库，但「页级事件/变量独立表」与项目库不在 op 通道职责内，
        // 不记一份待刷名单这两处就只留在内存。20260929-chenweihua
        pendingSideFlush.add(page.id);
        autosave.schedule();
        return;
      }
      // 未水合页壳不应进脏队列。20260924-chenweihua
      if (page.contentReady === false) return;
      dirtyPageIds.add(page.id);
      autosave.schedule();
    }
  );

  // 切到页壳时拉详情（覆盖右键外的 setCurrentPage 路径）。20260924-chenweihua
  watch(
    () => documentStore.doc?.currentPageId,
    id => {
      if (id) ensurePageHydrated(id).catch(() => undefined);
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
      noticeText.value = '缺少项目版本号，请刷新后重试';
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
      return true;
    } catch (error) {
      documentStore.renameProject(prev);
      noticeText.value = toMessage(error, '重命名项目失败');
      return false;
    }
  }

  return {
    loading,
    pageHydrating,
    errorText,
    noticeText,
    saveErrorText,
    peerSaveNotice,
    dismissPeerSaveNotice,
    hasLocalDirty,
    autosave,
    docName,
    pageLabel,
    canvasLabel,
    renameProject,
    retrySave,
    saveNow,
    reload: load,
    localDraftMode: computed(() => studioStorageMode.value === 'local')
  };
}
