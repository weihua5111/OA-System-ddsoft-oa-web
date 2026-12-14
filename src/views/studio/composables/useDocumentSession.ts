/**
 * 文档会话：编辑器页的「载入 → 自动保存」编排；记录 ↔ 文档模型的转换见 ./documentMapper.ts。
 * 约束：保存只落当前编辑页（dirtyPageIds 追踪脏页，离开该页由切页提示承接）；
 * 载入前必须 reset()；保存失败不得写 loadError（会卸掉画布），底栏展示保存状态；
 * 后端不可达不落任何本地数据；打开只拉当前页详情、其余页壳懒水合。
 */

import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import type { Ref } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import { isSessionCredentialInvalid } from '@/utils/auth/tokenStore';
import { DEFAULT_CANVAS_HEIGHT, DEFAULT_CANVAS_WIDTH } from '../core/constants';
import { contentHash } from '../core/contentHash';
import { isStudioRevisionConflict, toMessage } from '../core/message';
import { studioRepository } from '../repository';
import type { StudioPageRecord } from '../repository/types';
import { useDocumentStore } from '../stores';
import type { CanvasRevisionMap, PageRevisionMap } from '../stores';
import type { StudioPage } from '../types';
import { pushVersion, shouldAutoVersion } from '../core/versionHistory/persist';
import { type LastLocation, loadLastLocation, saveLastLocation } from '../core/lastLocation';
import { captureCoverFile } from '../core/coverCapture';
import { confirmStudioUnsavedPage } from '../core/confirmDanger';
import { studioViewSessionHttp } from '../repository/remote/studioViewSessionHttp';
import { listPagesForLoad } from '../repository/remote/studioDocumentLoad';
import { useViewportStore } from '../stores/viewport';
import { createEventPersistSession } from '../core/event/persistBridge';
import type { TabDocSavedMessage } from '../core/tabSync/protocol';
import { buildNodePatch } from '../core/savePatch';
import { isAuthExpiredError, recoverAuthForSave } from '../core/authRecovery';
import { planRevisionConflict, saveWithConflictRetry } from '../core/revisionConflict';
import type { SaveAttemptOutcome } from '../core/revisionConflict';
import { createHealStats, serializePageAsync, toDocument } from './documentMapper';
import { useAutoSave } from './useAutoSave';
import type { UseAutoSaveReturn } from './useAutoSave';
import { setCollabSelfNameResolver, useCollabSync } from './useCollabSync';
import { bindLocalAheadPages, collabConnected, flushCollab, replayPageNow, useOnlineCollab } from './useOnlineCollab';
import { useTabSync } from './useTabSync';

export interface UseDocumentSessionReturn {
  /** 文档正在加载 */
  loading: Ref<boolean>;
  /** 当前页内容水合中（切到未加载页壳时）。20260924-chenweihua */
  pageHydrating: Ref<boolean>;
  /** 仅「加载失败」——会挡住画布；保存/改名失败勿写入 */
  errorText: Ref<string>;
  /** 非阻断提示（数据自愈 / 事件迁出） */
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
  /**
   * 注入封面截图源（返回画布世界层元素）。外壳在拿到 CanvasDom 实例后调用一次；
   * 不注入则保存时不生成封面（本项目封面能力整体可选）。20261006-chenweihua
   */
  setCoverSource: (provider: (() => HTMLElement | null) | null) => void;
}

/**
 * 一次保存流程内允许同时在飞的页保存数：页之间 id 与 revision 独立，串行时一个 MB 级请求在飞、
 * 其余页只能干等；取 3 而非更大，避免服务端同时写多张宽表与主线程序列化压力。页内仍严格单飞。
 */
const SAVE_CONCURRENCY = 3;

/**
 * 显式保存最多尝试轮数：第 1 轮撞乐观锁 → 对齐票号 → 第 2 轮用新票号提交，几乎必然落库。
 * 第 2 轮仍撞说明有第三方持续改同一页（真并发分歧），继续转圈只会把后端打成 spin，
 * 真分歧该由人裁决；2 轮足够覆盖「票号过期」这一唯一可自愈的冲突形态。
 */
const SAVE_MAX_ATTEMPTS = 2;

/**
 * 后台水合的预取并发槽数（优化清单 A3 / P0-7）：25 页 × 3 = 75 个请求原来严格串行。
 * 只约束「页详情」网络往返的并发，解析与水合仍逐页串行 —— 上限取 4~6 之间，
 * 既能吃掉 RTT、又不会一次把后端与主线程同时顶上。
 */
const BACKGROUND_HYDRATE_CONCURRENCY = 5;

/**
 * 以受限并发（SAVE_CONCURRENCY 个工作槽）保存 pages，返回按页序最后一个成功保存的新版本号
 * （空数组返回 undefined）。某页失败不连累其余页：失败页保留脏标记等下一轮，全部结束后抛出首个错误。
 * 用递归而非 for：项目 ESLint 禁 no-await-in-loop，工作槽各自推进不构成串行等待。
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

/** 首屏非阻断提示的拼装：自愈 / 事件迁出，可同时出现（纯函数，便于控制 load 圈复杂度） */
function formatLoadNotices(healNotice: string, migratedEvents: boolean): string {
  return [healNotice, migratedEvents ? '已将内嵌事件/变量迁出到独立表' : ''].filter(Boolean).join('。');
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
  /**
   * 最近一次落库失败的原始错误对象：autosave.flush() 契约是「永不抛出」，失败只写
   * saveErrorText 字符串，于是 saveNow 无法区分登录态失效 / 乐观锁冲突 / 画布背景失败。
   * 只在失败时写入、成功时清空；不参与渲染（用 shallowRef，避免多余重排）。
   */
  const lastSaveError = shallowRef<unknown>(null);

  /** 自上次成功保存后被改过的页 id */
  const dirtyPageIds = new Set<string>();
  /**
   * 「本机内容比协作房间新」的页 id —— 房间还没见过这一页的本机内容。
   * 不能并入 dirtyPageIds：落库成功会销 dirty 账，而房间不观测 HTTP PUT，随后落地的快照会用
   * 房间旧值覆盖内存，点保存后 flush 又把旧值压实回 DB，改动彻底丢失。这份名单交给协作层
   * 当判据：快照命中则保留本机内容并整页重放上行，重放真正发出后才销账。
   * 不变式：dirtyPageIds ⊆ roomUnsyncedPageIds。
   */
  const roomUnsyncedPageIds = new Set<string>();
  /**
   * 已成功落库的页 content 指纹（pageId → contentHash），内容无净变化就不发 PUT。
   * 只在真实落库成功后才写入 —— 拿未落库的内容短路会漏写。
   */
  const savedContentHash = new Map<string, string>();
  /**
   * 已成功落库的页 content 字符串（pageId → content，与 savedContentHash 同生命周期），
   * 供 buildNodePatch 差分取「上次落库基线」；为空时走整页 PUT。只在真实落库成功后写入。
   */
  const lastSavedContent = new Map<string, string>();
  /**
   * 协作连接期间待刷「事件/变量独立表」的页：这几张表不在 op 通道职责里（房间只存页 JSON），
   * 不单独记一份的话页级事件/变量就只留在内存。
   */
  const pendingSideFlush = new Set<string>();
  /** 本机脏时暂存对端 docSaved，落库后再提示 */
  let pendingPeerSaved: TabDocSavedMessage | null = null;
  /** 最近一次成功落库的页 revision（供 BC 只广播本次涉及页）。20260923-chenweihua */
  let lastSavedPageRevs: Record<string, number> = {};
  /** 页水合去重。20260924-chenweihua */
  const hydrateFlight = new Map<string, Promise<void>>();
  /**
   * 后台预取到的页详情（优化清单 A3）：前台切到同一页时直接吃掉这份记录，
   * 不再重复发一次 getPage —— 这是「同 id 重复请求 = 0」的第二道保险
   * （第一道是 hydrateFlight 的在途复用）。load() 清场。
   */
  const pagePrefetch = new Map<string, StudioPageRecord>();
  /**
   * 前台（用户切到）正在等水合的页 id：提示条只认这一份集合，后台预热不进这里，
   * 否则页壳串行水合会让「正在加载页面内容…」反复出现/消失、画布来回弹跳。
   * 用 Set 而不是计数器：load() 清空后旧请求的 delete 是空操作，不会把计数带歪。
   */
  const foregroundHydrateWaiters = new Set<string>();
  /** 水合触发的 markStruct 不进 dirty。20260924-chenweihua */
  let suppressDirtyFromHydrate = false;
  /**
   * 会话位置是否已恢复完成：load() 期间 documentStore.load 会先把 currentPageId 置成
   * 「默认第一页」，此时若位置回写监听已生效，会用默认位置覆盖后台已存位置。
   * 故 load 开始置 false、恢复（或确认无记录）后置 true，此前监听一律不写。
   */
  let locationReady = false;
  /**
   * 封面截图源：返回「画布世界层」DOM 元素，由外壳注入 —— 本 composable 不碰 DOM。
   * 用 getter 而不是存元素：画布切换/重挂载会换掉节点，存快照会截到已脱离文档的旧元素。
   */
  let coverSourceProvider: (() => HTMLElement | null) | null = null;
  /**
   * 封面任务是否在飞：连点保存（或「保存」与 Ctrl+S 同时触发）会让 saveNow 重入，
   * 两次都看到 doc.thumbnail 为空 → 截两次图、传两份附件（多一份孤儿文件），
   * 且第二次 updateProject 带同一 revision 必然冲突。重复触发直接跳过。
   */
  let coverJobInFlight = false;

  /** HTTP 事件/变量独立表会话（空表惰性迁出 content 内嵌）。20260923-chenweihua */
  const eventPersist = createEventPersistSession();

  /**
   * 画布背景保存失败的留痕记录：persistCanvasBackgrounds 用 allSettled 隔离失败，
   * 既不抛错也不记日志时，显式保存只会显示兜底文案、控制台零输出。
   * 这里存最近一轮的失败明细供 describeSaveFailure 拼出可执行提示；下一轮全部成功即清空。
   */
  let canvasBackgroundFailures: { canvasId: string; reason: unknown }[] = [];

  function recordCanvasBackgroundFailures(details: { canvasId: string; reason: unknown }[]): void {
    canvasBackgroundFailures = details;
  }

  function clearCanvasBackgroundFailures(): void {
    canvasBackgroundFailures = [];
  }

  /** 把画布背景失败明细转成一句人话（取第一个失败原因，多个只报数量） */
  function describeCanvasBackgroundFailures(): string {
    const first = canvasBackgroundFailures[0];
    if (!first) return '保存失败，改动仍保留在内存中';
    const reasonText = toMessage(first.reason, '');
    const scope = canvasBackgroundFailures.length > 1 ? `等 ${canvasBackgroundFailures.length} 张画布` : '画布';
    return reasonText ? `画布背景保存失败：${reasonText}（${scope}），请重试` : `画布背景保存失败（${scope}），请重试`;
  }

  /**
   * 登录态失效时的统一提示：必须说清下一步是「重新登录」而不是「稍后重试」，
   * 否则用户只会反复点重试；不在文案里断言「内容已丢失」—— 改动仍在内存，重登后再保存即可落库。
   */
  const AUTH_EXPIRED_HINT = '登录状态已失效，请重新登录后再保存（内容仍保留在编辑器中，重新登录后再次保存即可）';

  /**
   * 保存失败的提示文案：后台连通时优先展示后端返回的具体错误，只有网络断开/超时等
   * 无法连通的场景才兜底。不写本地草稿：连不上后台就不落任何数据，改动只保留在内存里。
   */
  function describeSaveFailure(reason: unknown): string {
    // 登录态问题优先于其它一切文案：它有唯一且明确的解法（重新登录），
    // 而乐观锁冲突、网络抖动各自的提示在这个场景下都会把用户引向错误的操作。
    if (isAuthExpiredError(reason)) {
      return AUTH_EXPIRED_HINT;
    }
    if (isStudioRevisionConflict(reason)) {
      return toMessage(reason, '内容已被其他会话修改，请刷新后重试');
    }
    // 后台连通但返回了业务错误：尽量用后端原话，不再套兜底文案
    const extracted = toMessage(reason, '');
    if (extracted) return extracted;
    // 没拿到任何后端错误信息时，把本轮被隔离的画布背景失败原因拼进提示，避免静默失败
    if (canvasBackgroundFailures.length > 0) {
      return describeCanvasBackgroundFailures();
    }
    // 兜底也先问一次登录态：失败原因可能没落在任何响应体上（例如请求根本没发出去），
    // 但令牌层已经知道凭据失效了 —— 这时仍应指向「重新登录」而非「重试」。
    if (isSessionCredentialInvalid()) {
      return AUTH_EXPIRED_HINT;
    }
    return '保存失败，改动仍保留在内存中';
  }

  /**
   * 载入后整合视口（后台通时视口数据源是后台，禁 localStorage）。
   * page.view 是随文档保存的那份，view_session 才是平移/缩放实时写的，故载入时用它覆盖当前页
   * （无记录则维持文档 view）。只拉当前页：视口是瞬态，非当前页切到时由文档 view 兜底。
   */
  function applyViewSessionCache(): void {
    const doc = documentStore.doc;
    if (!doc) return;
    restoreCurrentViewFromBackend(doc.id);
    useViewportStore().hydrateFromDocument();
  }

  /**
   * 恢复上次打开的页/画布（项目偏好 lastLocation）：目标画布或页可能已被删除/移入回收站
   * （多端并发），任一不存在就维持默认位置，不能让编辑器落到空画布或打不开。
   * 期间抑制脏标记：位置恢复不是用户编辑，不该把刚载入的页标脏、触发一轮无谓保存。
   */
  function applyLastLocation(location: LastLocation | null): void {
    if (!location) return;
    const doc = documentStore.doc;
    if (!doc) return;
    const canvas = doc.canvases.find(item => item.id === location.canvasId && item.deletedAt === null);
    if (!canvas) return;
    if (!canvas.pages.some(item => item.id === location.pageId)) return;
    suppressDirtyFromHydrate = true;
    try {
      if (doc.currentCanvasId !== canvas.id) documentStore.setCurrentCanvas(canvas.id);
      if (documentStore.doc?.currentPageId !== location.pageId) documentStore.setCurrentPage(location.pageId);
    } finally {
      suppressDirtyFromHydrate = false;
    }
  }

  /**
   * 在线加载后把当前页视口从后台 view_session 表还原。
   * 视口提交只写这里（不标脏、不随整页 PUT 落库），所以这是主通路而非兜底：
   * 拉到即覆盖 page.view，拉不到（无记录/失败）维持文档 view，静默。
   */
  function restoreCurrentViewFromBackend(targetProjectId: string): void {
    const doc = documentStore.doc;
    const page = doc?.pages.find(item => item.id === doc.currentPageId);
    if (!doc || !page) return;
    studioViewSessionHttp
      .getViewSession(targetProjectId, page.id)
      .then(cached => {
        if (!cached) return;
        if (page.view.x === cached.x && page.view.y === cached.y && page.view.zoom === cached.zoom) return;
        page.view = { x: cached.x, y: cached.y, zoom: cached.zoom };
        documentStore.markStruct();
        useViewportStore().hydrateFromDocument();
      })
      .catch(() => undefined);
  }

  async function load(): Promise<void> {
    const id = projectId.value;
    if (!id) {
      errorText.value = '地址里缺少项目 id，无法加载项目';
      return;
    }

    // 先清场再取数：加载失败时绝不能残留上一份文档的数据
    documentStore.reset();
    dirtyPageIds.clear();
    // 换文档：房间那份是随新文档重建的，旧文档的「比房间新」标记一律作废。20261029-chenweihua
    roomUnsyncedPageIds.clear();
    // 换了文档：旧文档的指纹/差分基线对新文档的页 id 毫无意义。20260929-chenweihua
    savedContentHash.clear();
    // 差分基线随指纹同清：换文档后必须整页 PUT 起手，不能拿旧基线差分。20261006-chenweihua
    lastSavedContent.clear();
    pendingSideFlush.clear();
    pendingPeerSaved = null;
    hydrateFlight.clear();
    pagePrefetch.clear();
    foregroundHydrateWaiters.clear();
    eventPersist.reset();
    loading.value = true;
    pageHydrating.value = false;
    errorText.value = '';
    noticeText.value = '';
    peerSaveNotice.value = '';
    saveErrorText.value = '';
    // 位置恢复完成前不允许把 currentPageId 回写后台（否则默认第一页会覆盖已存位置）
    locationReady = false;

    try {
      // 项目 / 页列表 / 画布 / 文件夹 / 上次会话位置互不依赖，并行拉以缩短首屏
      // 页列表走 studioDocumentLoad 适配层：A1（列表带回首页 content）开关就绪后在此层切换，
      // 这里不必再改。20261214-chenweihua
      const [project, pageRecords, canvasRecords, folderRecords, lastLocation] = await Promise.all([
        studioRepository.getProject(id),
        listPagesForLoad(id),
        studioRepository.listCanvases(id),
        studioRepository.listFolders(id),
        loadLastLocation(id)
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

      // 恢复上次打开的页/画布（项目偏好 lastLocation）。必须早于视口整合 ——
      // applyViewSessionCache 按 currentPageId 还原视口，位置没定就会对到默认页上。
      applyLastLocation(lastLocation);
      locationReady = true;

      // 事件/变量走独立表；空表则惰性迁出 content 内嵌。20260923-chenweihua
      let migratedEvents = false;
      if (documentStore.doc) {
        try {
          migratedEvents = await eventPersist.hydrateDocument(documentStore.doc);
          if (migratedEvents) documentStore.markStruct();
        } catch (hydrateError) {
          // 独立表失败不挡主文档：仍可用 content 内嵌事件；下次打开再迁
          console.warn('[studio] 事件/变量独立表hydrate失败', hydrateError);
        }
      }

      const healNotice = formatHealNotice(heal.corruptPages, heal.droppedNodes, skippedFetches);
      // 视口整合：后台 view_session 为准，本地不保留副本。
      // 20260922-chenweihua / 20261001 后台优先
      applyViewSessionCache();
      noticeText.value = formatLoadNotices(healNotice, migratedEvents);

      // 首屏已出：后台空闲水合其余页壳。20260924-chenweihua
      if (pendingHydrateIds.length > 0) {
        backgroundHydratePages(pendingHydrateIds).catch(() => undefined);
      }
    } catch (error) {
      // 加载失败如实报错：不再降级本地仓储（20261002）。后端不可达 / 项目不存在
      // 都会走到这里，画布区显示错误与「重试」，不会留下一份可继续编辑的假文档。
      errorText.value = toMessage(error, '加载项目失败');
    } finally {
      loading.value = false;
    }
  }

  /**
   * 页壳 → 详情，并发同 id 共用一个 Promise。
   * silent 供后台预热传 true：不打断用户，否则页壳串行水合会让「正在加载页面内容…」
   * 反复插入/移除、画布来回弹跳；提示条只留给前台（用户切到尚未加载的页时才亮）。
   */
  async function ensurePageHydrated(pageId: string, silent = false, prefetched?: StudioPageRecord): Promise<void> {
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
          // 预取来的记录优先（省一次网络往返）：后台水合段传 prefetched，
          // 前台水合则吃会话级 pagePrefetch 里已经下好的那份。20261214-chenweihua
          const carried = prefetched ?? pagePrefetch.get(pageId);
          if (carried) pagePrefetch.delete(pageId);
          const record = carried ?? (await studioRepository.getPage(pageId));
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
   * 后台水合非当前页。20261214-chenweihua（优化清单 A3）
   *
   * 原实现「必须一页等一页」，25 页 × 3 = 75 个请求严格串行（实测相邻间隔约 40ms，
   * 合计约 3s），编辑繁忙时 idle 回调被饿死，页长期停在壳状态。
   *
   * 改成两段，把「并发」严格限制在网络往返上：
   *   ① 预取段：限并发 BACKGROUND_HYDRATE_CONCURRENCY 个 worker 抢队列，只做 getPage 的
   *      网络往返，不解析、不落 store —— 因此不会同时解析/渲染多页（初衷不变）；
   *      开工前照旧等一次 nextIdle()，不抢首屏。
   *   ② 落库段：逐页串行 ensurePageHydrated(pageId, true, record)，一页等一页地解析 + 水合
   *      事件/变量，页与页之间仍隔一次 nextIdle()。
   *
   * 同 id 重复请求的两道保险：① 预取段开工前先看 hydrateFlight（前台在飞就等它）；
   * ② 预取结果进会话级 pagePrefetch，前台切到同一页时直接吃掉，不再发 getPage；
   * 事件/变量那一层由 persistBridge 的 hydratePage 在途复用兜底。
   */
  async function backgroundHydratePages(ids: string[]): Promise<void> {
    if (!documentStore.doc) return;
    const pendingIds = ids.filter(pageId => {
      const page = documentStore.doc?.pages.find(item => item.id === pageId);
      return page?.contentReady === false;
    });
    if (pendingIds.length === 0) return;

    // 共享游标：读取与自增之间没有 await，单线程下两个工作槽不会抢到同一格
    let cursor = 0;
    const prefetchWorker = async (): Promise<void> => {
      const pageId = pendingIds[cursor];
      if (pageId === undefined || !documentStore.doc) return;
      cursor += 1;
      const flying = hydrateFlight.get(pageId);
      if (flying) {
        // 前台已经在拉同一页：等它收尾即可，绝不重复发请求
        await flying.catch(() => undefined);
        await prefetchWorker();
        return;
      }
      await nextIdle();
      const page = documentStore.doc?.pages.find(item => item.id === pageId);
      if (page && page.contentReady === false) {
        try {
          pagePrefetch.set(pageId, await studioRepository.getPage(pageId));
        } catch (error) {
          // 预取失败不挡后续页，落库段会跳过它，交给切页时的前台水合重试
          console.warn('[studio] 后台预取页失败', pageId, error);
        }
      }
      await prefetchWorker();
    };
    const workerCount = Math.min(BACKGROUND_HYDRATE_CONCURRENCY, pendingIds.length);
    await Promise.all(Array.from({ length: workerCount }, prefetchWorker));

    // 落库段：逐页串行（解析 + 事件/变量水合），页间让出空闲
    const applySequentially = async (index: number): Promise<void> => {
      if (index >= pendingIds.length || !documentStore.doc) return;
      const pageId = pendingIds[index];
      const record = pagePrefetch.get(pageId);
      if (!record) {
        await applySequentially(index + 1);
        return;
      }
      await nextIdle();
      // 静默水合：不亮提示条。20260929-chenweihua
      await ensurePageHydrated(pageId, true, record);
      await applySequentially(index + 1);
    };
    await applySequentially(0);
  }

  /**
   * 保存所有脏页，返回最后得到的 revision（useAutoSave 只拿它判断「是否成功」，
   * 各页 revision 已在过程中逐个写回 store）。
   * 版本号表在保存前先快照：保存期间若组件卸载触发 reset()，pageRevisions 会被清空，
   * 不快照的话后续页会误判「缺少版本号」。
   */
  /**
   * 逐页刷事件/变量独立表，成功一页从待刷名单里去掉一页；失败就留在名单里等下一轮
   * （autosave 的 onError 会在底栏提示），不连累其余页。
   * 用递归而不是 for-await：项目 ESLint 禁 no-await-in-loop，与 savePagesLimited 同一处理。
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
   * 整页内容仍由服务端压实写库，这里不碰。
   */
  async function flushSideStoresWhileCollab(): Promise<void> {
    const doc = documentStore.doc;
    if (!doc) return;
    // 先快照再刷：刷的过程中新标脏的页留在集合里，交给下一轮
    await flushSidePages(doc.id, [...pendingSideFlush]);
    // 20261013-chenweihua：库失败不外抛，理由同 saveDirtyPages 末尾那处 ——
    // 库与页是独立通道，协作态下整页由服务端压实落库，库失败只该由它自己的脏标记体现。
    await persistLibrarySafely();
  }

  /**
   * 把「只活在本机内存里」的当前页交给协作房间，并销掉这条本地脏账。脏账产生于协作 WS 尚未
   * open（换票 + 握手比首屏水合慢）或断线期间的编辑（socket 未 OPEN 时 send() 直接丢帧），
   * open 后所有分支都不再认领它，hasBlockingLocalDirty() 恒真会让显式保存永久失败。
   * 处置是整页重放 page.patch 而非补整页 PUT：后者带 revision 乐观锁，会反复 409。
   */
  function handoffLocalDirtyToRoom(): void {
    const doc = documentStore.doc;
    if (!doc) return;
    const currentId = doc.currentPageId;
    // 保存只落当前页（用户口径），非当前遗留脏账仍由切页提示承接，这里不越权处理。
    // 判据取两本账的并集：dirty 是「还没落库」，roomUnsynced 是「房间还没见过」。
    // 后者即使已被连接前那次整页 PUT 落库并销掉 dirty 账，也必须在这里交出去 ——
    // 不交就轮到紧随其后的 flush 把房间那份旧内容压实进 DB，覆盖掉刚保存的新值。
    if (!currentId || (!dirtyPageIds.has(currentId) && !roomUnsyncedPageIds.has(currentId))) return;
    const page = doc.pages.find(item => item.id === currentId);
    // 页已删除 / 仍是未水合页壳：无内容可交（整页重放等于用空页覆盖房间）。
    // 与整页 PUT 路径同一口径直接出队，否则这条死账会永久卡住保存判定。
    if (!page || page.contentReady === false || (page.deletedAt ?? null) !== null) {
      dirtyPageIds.delete(currentId);
      roomUnsyncedPageIds.delete(currentId);
      return;
    }
    // 没发出去就是没交出去：两本账都保留，下一轮（或切回非协作态时走整页 PUT）再试。
    // 发出去了则 roomUnsynced 由协作层的 onRoomSynced 回调销（replayOnePage 内部），这里不重复记账。
    if (!replayPageNow(currentId)) return;
    dirtyPageIds.delete(currentId);
    // 页级事件/变量独立表不在 op 通道的职责内，补进待刷名单，由 flushSideStoresWhileCollab 落表
    pendingSideFlush.add(currentId);
  }

  /**
   * persistLibrary 的隔离包装：它在失败时 markLibraryDirty() 后重新抛出，
   * 放任上抛会把已成功的页保存一并判为失败（saveNow 返回 false ⇒「保存」按钮永远失败、
   * 预览永远被取消），并形成永久死循环。统一走这里：记日志、吞掉、交给下一轮重试。
   */
  async function persistLibrarySafely(): Promise<void> {
    try {
      await persistLibrary();
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('[studio] 组件库保存失败（不影响页内容保存判定，下一轮重试）', {
        error,
        message: (error as { message?: unknown })?.message
      });
    }
  }

  async function saveDirtyPages(): Promise<number | undefined> {
    // 协作会话期间整页只由服务端压实写入，这里只刷独立表。被拒收的页走 op 通道整页重放，
    // 不走 HTTP 整页 PUT：整页 PUT 带 revision 乐观锁、房间改动不回写本机 revision，会反复撞 409。
    // 早退前必须先把「连接前/断线期间记下的本地脏账」交给房间，否则显式保存会永久判为失败。
    if (collabConnected.value) {
      handoffLocalDirtyToRoom();
      await flushSideStoresWhileCollab();
      return undefined;
    }
    const doc = documentStore.doc;
    if (!doc) return undefined;
    lastSavedPageRevs = {};

    // 无脏页时仅可能落库；皆空则勿触发 onSaved 广播
    if (dirtyPageIds.size === 0) {
      if (!documentStore.isLibraryDirty() && !documentStore.isCanvasBackgroundDirty()) return undefined;
      await persistLibrary();
      return documentStore.projectRevision;
    }

    const revisions: PageRevisionMap = { ...documentStore.pageRevisions };
    const pending: StudioPage[] = [];

    // 保存只落「当前编辑页」（用户口径：保存 ≠ 保存所有页面）：非当前页的脏改动由切页提示承接
    // （保存该页 / 放弃修改）；若提示里的保存失败而残留，由回到该页再离开时的下一轮提示兜底。
    const currentPageId = doc.currentPageId;
    // 已被删除的页直接出队；无 revision 的本地幽灵页也出队，避免拖死整条保存链
    dirtyPageIds.forEach(pageId => {
      if (pageId !== currentPageId) return;
      const page = doc.pages.find(item => item.id === pageId);
      // 未水合页壳不可落库（会写成空 content）。20260924-chenweihua
      if (!page || revisions[pageId] === undefined || page.contentReady === false) {
        dirtyPageIds.delete(pageId);
        // 无内容可交也没法交：这条「比房间新」的账同样出队，否则快照会永久偏向一份不存在的本机内容
        roomUnsyncedPageIds.delete(pageId);
        return;
      }
      pending.push(page);
    });

    if (pending.length === 0) {
      if (!documentStore.isLibraryDirty() && !documentStore.isCanvasBackgroundDirty()) return undefined;
      await persistLibrary();
      return documentStore.projectRevision;
    }

    const saved = await savePagesLimited(pending, page => saveSinglePage(page, revisions));
    // 组件库失败不得否决页内容的成功：persistLibrary 失败会 markLibraryDirty() 后重新抛出，
    // 放任上抛会把已成功的页 PUT 判为整体失败（saveNow 返回 false，保存按钮永远失败、
    // 预览也被取消），且脏标记形成永久死循环。库与页是两条独立落库通道，失败必须彼此隔离
    // （与 persistCanvasBackgrounds 同一原则）：页成功即返回成功，库失败等下一轮重试。
    await persistLibrarySafely();
    return saved ?? documentStore.projectRevision;
  }

  /**
   * 保存单个页：独立表先刷 → 内容指纹短路 → 差分 patch / 整页 PUT。
   * revisions 必须是保存前快照的版本号表；失败向上抛，由调用方决定脏标记去留
   * （成功路径内部已清脏并回写 revision）。
   * 供两处复用：saveDirtyPages（当前编辑页）与 saveSpecificDirtyPage（切页提示保存该页）。
   */
  async function saveSinglePage(page: StudioPage, revisions: PageRevisionMap): Promise<number> {
    const doc = documentStore.doc;
    if (!doc) throw new Error('文档已卸载，页面未保存');
    const baseRevision = revisions[page.id];
    if (baseRevision === undefined) throw new Error('缺少页面版本号，页面未保存');
    const revision = baseRevision;
    // 先写独立表再写页 content：表成功后 content 可省略事件，避免半成功双写不一致。20260923-chenweihua
    await eventPersist.flushPage(doc.id, page);
    const omitRuntimeEvents = eventPersist.shouldOmitPageRuntime(page.id);
    const content = await serializePageAsync(page, { omitRuntimeEvents });
    // 指纹短路：content 与上次成功落库的一致时，这次 PUT 只会白涨一次 revision。
    // 比对放在序列化之后：要省的是 MB 级上行与整页覆盖写，本地 stringify 无论如何都要做。
    const fingerprint = contentHash(content);
    if (savedContentHash.get(page.id) === fingerprint) {
      // revision 未变，无需回写 store（值本就是它），只需清脏并计入本次广播
      dirtyPageIds.delete(page.id);
      lastSavedPageRevs[page.id] = revision;
      return revision;
    }
    // 差分保存只传变更节点；diff 判 full、无上次基线、patch 报错等一律回退整页 PUT，
    // 与今天行为一致、正确性不回归（乐观锁冲突例外，见下方 catch）。
    const patch = buildNodePatch(lastSavedContent.get(page.id), content);
    let nextRevision: number;
    if (patch.mode === 'patch') {
      try {
        nextRevision = await studioRepository.savePagePatch({
          id: page.id,
          revision,
          upserts: patch.patch.upserts as unknown[],
          deletes: patch.patch.deletes,
          // 视口有变时随补丁携带（见 savePatch.ts）：不传则服务端保留旧视口。20261006-chenweihua
          view: patch.patch.view
        });
      } catch (error) {
        // 乐观锁冲突不回退整页 PUT：整页 PUT 用的是同一个已过期的 revision，会把冲突放大成
        // 两次必失败请求（白打一遍 MB 级上行），并把可自愈的状态问题伪装成「保存持续失败」。
        // 其他失败（网络抖动、序列化异常等）与版本无关，回退整页 PUT 仍是正确的降级路径。
        if (isStudioRevisionConflict(error)) throw error;
        // patch 失败（网络/其它）⇒ 回退整页 PUT，沿用原savePage 错误口径上报。
        nextRevision = await studioRepository.savePage({
          id: page.id,
          revision,
          content
        });
      }
    } else {
      nextRevision = await studioRepository.savePage({
        id: page.id,
        revision,
        content
      });
    }
    savedContentHash.set(page.id, fingerprint);
    // 差分基线在真实落库成功后更新为本次 content：下次差分才有最新基线。
    lastSavedContent.set(page.id, content);
    documentStore.setPageRevision(page.id, nextRevision);
    dirtyPageIds.delete(page.id);
    lastSavedPageRevs[page.id] = nextRevision;
    return nextRevision;
  }

  /**
   * 落库画布级画板背景（studio_canvas.background 独立列）：它不在页 content 里、也不该塞进
   * libraryJson（项目级），只能逐画布走 updateCanvas。取走脏集合后并发提交，失败的放回等下一轮；
   * 不抛错（脏集合本身就是「还没落库」的真相，抛错会连带阻断组件库落库），但失败明细要记入
   * canvasBackgroundFailures 并打 console.error —— 隔离不等于静默丢弃。
   */
  async function persistCanvasBackgrounds(): Promise<void> {
    const ids = documentStore.takeCanvasBackgroundDirty();
    if (ids.length === 0) return;
    const doc = documentStore.doc;
    if (!doc) {
      documentStore.restoreCanvasBackgroundDirty(ids);
      return;
    }
    const results = await Promise.allSettled(
      ids.map(async canvasId => {
        const canvas = doc.canvases.find(item => item.id === canvasId);
        if (!canvas) return;
        const revision = documentStore.canvasRevisions[canvasId];
        if (revision === undefined) {
          throw new Error('缺少画布版本号，画布背景未落库');
        }
        const nextRevision = await studioRepository.updateCanvas({
          id: canvasId,
          revision,
          // 空串 = 清除该画布背景（回落项目/主题）；有值则写 CanvasBackground 的 JSON
          background: canvas.background ? JSON.stringify(canvas.background) : ''
        });
        documentStore.setCanvasRevision(canvasId, nextRevision);
      })
    );
    const failed = ids.filter((_, index) => results[index].status === 'rejected');
    if (failed.length > 0) {
      documentStore.restoreCanvasBackgroundDirty(failed);
      // 失败必须留痕：只放回脏标记会让显式保存恒判失败，而控制台一个字都没有。
      // failed 与 results 同序（都源自 ids），按下标配对即可，不必 ids.indexOf 反查（O(n²)）。
      const details = results.flatMap((result, index) => {
        const canvasId = ids[index];
        if (!canvasId || result.status !== 'rejected') return [];
        return [{ canvasId, reason: result.reason }];
      });
      recordCanvasBackgroundFailures(details);
      // eslint-disable-next-line no-console
      console.error('[studio] 画布背景保存失败（已保留脏标记待重试）', details);
    } else {
      clearCanvasBackgroundFailures();
    }
  }

  /** 组件库与页内容分开落库；失败时把脏标记放回去，交给自动保存重试。 */
  async function persistLibrary(): Promise<void> {
    // 画布级画板背景独立于库（走 updateCanvas），先落它；它有自己的脏标记，不受下面早退影响。
    await persistCanvasBackgrounds();
    if (!documentStore.takeLibraryDirty()) return;
    const current = documentStore.doc;
    if (!current) return;
    try {
      // 全局变量独立表；失败则整次 library 保存失败以便重试。20260923-chenweihua
      const nextVars = await eventPersist.flushGlobals(current.id, current.variables);
      if (nextVars !== current.variables) {
        if (nextVars?.length) current.variables = nextVars;
        else delete current.variables;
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

  // 协作显示名取自登录态。在这里注入而不是让 useCollabSync 自己读 store：用户 store 会连带
  // 整站 API、路由表与 IM WebSocket（227 个模块，占依赖图 45%），而本文件只有编辑器会用。
  setCollabSelfNameResolver(() => {
    const user = useAuthStore().userInfo?.user;
    return String(user?.nickName || user?.userName || '').trim();
  });

  // 同机感知；内容不经 BroadcastChannel。20260920-chenweihua
  useCollabSync(projectId);
  useOnlineCollab(projectId);
  /**
   * 把「比房间新」的账本交给协作层（判据是谓词，不是 Set 引用）：协作层靠它在快照落地时认出
   * 本机内容未被房间见过的页，以本机为准并立刻整页重放上行，重放发出后经 onRoomSynced 销账。
   * 判据不能直接用 dirtyPageIds：连接前的防抖会走整页 PUT 抢先落库并销掉脏账，而 HTTP 通道
   * 绕开协作房间、房间内容仍滞后于 DB，紧随其后的快照就会把旧内容盖回内存。
   */
  bindLocalAheadPages({
    isAhead: pageId => roomUnsyncedPageIds.has(pageId),
    onRoomSynced: pageId => roomUnsyncedPageIds.delete(pageId)
  });
  onScopeDispose(() => bindLocalAheadPages(null));

  /** 本机脏时暂存对端较新消息，落库后再提示 */

  function hasLocalDirty(): boolean {
    return dirtyPageIds.size > 0 || documentStore.isLibraryDirty() || documentStore.isCanvasBackgroundDirty();
  }

  /**
   * 「保存是否成功」的判定口径：只看当前编辑页的脏标记。
   * 更早遗留的非当前脏页由切页提示处置；组件库与画布背景也是独立通道，失败只该在底栏
   * 单独说明 —— 都不能把针对当前页的成功保存拖成失败（否则保存按钮永久报红、预览永久被取消）。
   */
  function hasBlockingLocalDirty(): boolean {
    const currentId = documentStore.doc?.currentPageId;
    if (!currentId) return dirtyPageIds.size > 0;
    return dirtyPageIds.has(currentId);
  }

  /** 库 / 画布背景的失败提示：只作为附带说明，不再决定保存成败 */
  function describeSideStorePending(): string {
    if (canvasBackgroundFailures.length > 0) return describeCanvasBackgroundFailures();
    if (documentStore.isLibraryDirty()) return '组件库未保存到服务器（项目库写入失败），请检查网络或稍后重试';
    if (documentStore.isCanvasBackgroundDirty()) return '画布背景未保存到服务器，请检查网络或稍后重试';
    return '';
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

  /**
   * 带登录态恢复的落库包装：失败若源于登录态失效，主动换一张令牌再重试一轮，让「其实还能救」
   * 的保存真正落库。不能只靠 axios 拦截器 —— 它只在换发成功时才重发，而后端重启后 refresh
   * cookie 同样失效、错误直接抛到这里。只重试一轮：换发是一次性消费的 refresh token，多轮会
   * 互相踩空；失败按原错误上抛，由 describeSaveFailure 决定文案。
   */
  async function saveDirtyPagesWithAuthRecovery(): Promise<number | undefined> {
    try {
      return await saveDirtyPages();
    } catch (error) {
      if (!isAuthExpiredError(error)) throw error;
      const recovered = await recoverAuthForSave();
      if (!recovered) throw error;
      // 换到了新令牌：把内容指纹短路缓存清掉，否则可能因「指纹未变」被误判为无需重发
      savedContentHash.clear();
      return await saveDirtyPages();
    }
  }

  const autosave = useAutoSave({
    save: saveDirtyPagesWithAuthRecovery,
    onSaved: revision => {
      saveErrorText.value = '';
      // 20261013-chenweihua：成功即清掉上一轮的失败原因，否则它会被后续的
      // describeDirtyAfterSave() 当成当前病因复用（上一轮 401、这一轮冲突，文案会说反）。
      lastSaveError.value = null;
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
      // 两次都失败：脏标记仍在，如实报错即可；不落本地草稿、绝不写 loadError（否则卸画布）
      saveErrorText.value = describeSaveFailure(error);
      // 20261013-chenweihua：留住原始错误，供 saveNow 的失败判定使用（flush 不抛错，
      // 字符串里已经没有病因信息了 —— 这正是笼统文案长期存在的根因）。
      lastSaveError.value = error;
      // 诊断输出：用 console.error 确保任何情况下都能被捕获
      // eslint-disable-next-line no-console
      console.error('[保存诊断] 保存失败原始错误', error, {
        keys: error && typeof error === 'object' ? Object.keys(error as object) : typeof error,
        message: (error as { message?: unknown })?.message,
        msg: (error as { msg?: unknown })?.msg,
        code: (error as { code?: unknown })?.code,
        status: (error as { status?: unknown })?.status,
        responseStatus: (error as { response?: { status?: unknown } })?.response?.status,
        responseData: (error as { response?: { data?: unknown } })?.response?.data,
        底栏文案: saveErrorText.value
      });
    }
  });

  // 视口不再抬 document.version（见 stores/viewport.ts 的 persistView），原先「松手即整页
  // flush」的钩子随之取消：平移/缩放只写 view_session，内容保存不再被视口带动。

  function dismissPeerSaveNotice(): void {
    peerSaveNotice.value = '';
  }

  async function retrySave(): Promise<void> {
    saveErrorText.value = '';
    // 20261013-chenweihua：重试是一轮全新保存，上一轮的失败原因不再成立。
    // 不清的话，这轮若失败在别的原因上，文案会拿上一轮的旧错误当病因（说反）。
    lastSaveError.value = null;
    // 走显式保存：协作中重试也必须真的要求服务端压实一次，普通 flush 在协作态是空操作
    await saveNow();
  }

  /**
   * 保存成功后从后台回读，确保本地与服务器一致：只就地覆盖「当前页详情 + 项目库字段」，
   * 不整树重载（会清掉撤销栈与选中态）。回读期间抑制脏标记，否则 markStruct 会把刚保存的页
   * 又标脏、触发下一轮无谓保存；若已有新改动（hasLocalDirty）则跳过回读，避免覆盖未落库的编辑。
   * 回读失败不影响保存判定：数据已经推上去了。
   */
  async function refreshAfterSave(): Promise<void> {
    if (hasLocalDirty()) return;
    const doc = documentStore.doc;
    if (!doc) return;
    // 别用 projectId 命名：外层参数就叫 projectId，会触发 no-shadow
    const pid = doc.id;
    const pageId = doc.currentPageId;
    suppressDirtyFromHydrate = true;
    try {
      const project = await studioRepository.getProject(pid);
      // 后台从未写过库（libraryJson 为 null）时不要用空库覆盖内存：parseLibrary(null) 返回空库，
      // 会把组件/变量/文档级背景一起清空（表现为「保存一次后组件库全没了」）。后端
      // updateWithRevision 对 null 是跳过，故「后台为 null」只可能是「从未写过」，保持本地即可。
      if (project.libraryJson) documentStore.applyServerLibrary(project.libraryJson);
      documentStore.setProjectRevision(project.revision);
      const target = documentStore.doc?.pages.find(item => item.id === pageId);
      if (target) {
        const record = await studioRepository.getPage(pageId);
        const heal = createHealStats();
        documentStore.hydratePageFromRecord(pageId, record, heal);
        documentStore.setPageRevision(pageId, record.revision);
      }
    } catch (error) {
      // 回读失败只记日志：保存本身已成功，不能因为回读失败就报「保存失败」
      // eslint-disable-next-line no-console
      console.warn('[studio] 保存后回读失败（不影响已保存结果）', error);
    } finally {
      suppressDirtyFromHydrate = false;
    }
  }

  /** 注入封面截图源（画布世界层元素），外壳在拿到 CanvasDom 实例后调用一次即可 */
  function setCoverSource(provider: (() => HTMLElement | null) | null): void {
    coverSourceProvider = provider;
  }

  /**
   * 生成并落库项目封面（studio_project.cover_url），全链路 best-effort：失败静默返回，
   * 封面是派生数据，不该让「截图失败」变成「保存失败」。
   * 只在 doc.thumbnail 为空时生成 —— 每次保存都重传会在附件目录堆孤儿图。
   * revision 用当前 projectRevision 并回写（updateProject 是乐观锁，与 renameProject 同口径）。
   */
  async function persistProjectCover(): Promise<void> {
    if (!coverSourceProvider || coverJobInFlight) return;
    const doc = documentStore.doc;
    if (!doc) return;
    // 已有封面：不重复生成（见上方「只在项目还没有封面时生成」）
    if (doc.thumbnail) return;
    const revision = documentStore.projectRevision;
    if (revision === undefined) return;
    coverJobInFlight = true;
    try {
      const file = await captureCoverFile({ el: coverSourceProvider(), width: doc.width, height: doc.height });
      if (!file) return;
      // 附件上传：与 AppConfigBlock.vue 同一通道，返回可直接访问的 URL（cover_url 是 varchar(500)，
      // 装不下 dataURL，必须换成 URL 才能落库）
      const { uploadDesignAsset } = await import('@/views/design/api/file');
      const coverUrl = await uploadDesignAsset(file);
      if (!coverUrl) return;
      const nextRevision = await studioRepository.updateProject({ id: doc.id, revision, coverUrl });
      documentStore.setProjectRevision(nextRevision);
      // 同步内存里的封面字段，避免同一次会话内再触发一次生成
      documentStore.setProjectCover(coverUrl);
    } catch (error) {
      // 封面生成/上传失败只记日志：保存本身已成功，不能因此报错
      // eslint-disable-next-line no-console
      console.warn('[studio] 项目封面生成失败（不影响已保存结果）', error);
    } finally {
      coverJobInFlight = false;
    }
  }

  /**
   * 显式保存：把当前内容真正推到服务器，并等到服务器确认才算成功。
   * 不能直接用 autosave.flush()：协作期间 saveDirtyPages 跳过整页 PUT（整页由服务端压实写库），
   * flush 走完什么都没发、界面却因「没抛错」显示已保存，随后打开的预览读到的必是旧内容；
   * 故协作中要求服务端立刻压实并等 flushAck，非协作走整页 PUT 的 flush，仍有脏标记即失败
   * （写 saveErrorText 返回 false）。撞乐观锁自动对齐版本号重来一轮（上限见 SAVE_MAX_ATTEMPTS）。
   */
  async function saveNow(): Promise<boolean> {
    const saved = await saveWithConflictRetry({
      maxAttempts: SAVE_MAX_ATTEMPTS,
      saveOnce,
      realign: cause => realignRevisionAfterConflict(cause)
    });
    if (!saved) {
      // eslint-disable-next-line no-console
      console.error('[studio] 保存未落库，已停止重试', {
        尝试轮数上限: SAVE_MAX_ATTEMPTS,
        提示文案: saveErrorText.value
      });
    }
    return saved;
  }

  /**
   * 一轮保存尝试：一轮只发一次请求，由 saveWithConflictRetry 决定要不要再来一轮，
   * 而不是把重试逻辑散进各处。
   * @returns saved=落库成功；cause=本轮真实错误（供冲突判据与文案使用）。
   *          注意 flush 不抛错，病因只存在于 lastSaveError，这里如实带出去。
   */
  async function saveOnce(attempt: number): Promise<SaveAttemptOutcome> {
    if (collabConnected.value) {
      try {
        // 顺序必须「先本机交账，再要求服务端压实」：原顺序压实的是房间此刻的内容，而本机在
        // 连接建立前攒下的改动根本没上行（那时 op 帧全被丢掉），会存成旧内容并被判失败。
        // force=true 的原因：autosave 内部的 dirty 与会话层 dirtyPageIds 是两套语义，背离时
        // 无参 flush 走到 startRun 就空转返回，saveDirtyPages 压根不会被调用。
        await autosave.flush(true);
        await flushCollab();
        // 20261013-chenweihua：判定只看「服务端压实有没有真的落库」（即当前页脏标记），
        // 不再用 hasLocalDirty() 把库/背景/遗留非当前脏页一并算作失败。
        if (hasBlockingLocalDirty()) {
          // 不能只 return false（saveErrorText 为空时界面只能退到兜底文案、控制台无输出），
          // 这里写明「仍有哪些脏改动」并传入本轮真实错误，让失败可解释。
          saveErrorText.value = describeDirtyAfterSave(lastSaveError.value);
          // 版本号对齐与重试交给外层 saveNow 统一处理，这里只如实报告失败。
          if (attempt > 1) {
            // eslint-disable-next-line no-console
            console.error('[studio] 协作模式保存失败（已重试）', { 第几轮: attempt, 提示文案: saveErrorText.value });
          }
          return { saved: false, cause: lastSaveError.value };
        }
        // 库/背景若仍未落库，作为附带说明展示，不再否决保存成功（20261013-chenweihua）
        saveErrorText.value = describeSideStorePending();
        await refreshAfterSave();
        // 首次保存且项目还没有封面时补一张（幂等：已有封面即跳过）。失败静默，不影响保存结果。
        await persistProjectCover();
        return { saved: true, cause: null };
      } catch (error) {
        saveErrorText.value = toMessage(error, '保存失败，改动仍保留在内存中');
        // eslint-disable-next-line no-console
        console.error('[studio] 显式保存失败（协作模式）', error);
        return { saved: false, cause: error };
      }
    }

    // 强制真保存：清掉内容指纹短路缓存，保证这次一定把改动推到服务器，否则会因
    // 「序列化后与上次一致」被静默跳过（点了保存什么都没发却提示成功）。
    // force=true 同理：autosave 内部的 dirty 与本会话 dirtyPageIds 是两套账（例如「放弃修改」
    // 回读失败把脏账放回时并不会 schedule 一轮），背离时无参 flush 会空转返回、被判成保存失败。
    savedContentHash.clear();
    await autosave.flush(true);
    // flush 本身不抛错（定时器调用点要求「发起即忘」），失败信息落在脏标记与 saveErrorText 上；
    // 判定口径用 hasBlockingLocalDirty（只看当前页 + 库/背景），不被遗留的非当前脏页拖成失败。
    const ok = !hasBlockingLocalDirty();
    if (ok) {
      // 20261013-chenweihua：保存成功。库/背景若仍未落库，作为附带说明展示，
      // 不再把「页已存成功」拉成整体失败（否则保存按钮会永久失败、预览永久被取消）。
      saveErrorText.value = describeSideStorePending();
      clearCanvasBackgroundFailures();
      // 成功即从后台取回权威数据覆盖本地，保证「界面看到的 = 服务器存的」。20261006-chenweihua
      await refreshAfterSave();
      // 首次保存且项目还没有封面时补一张（幂等：已有封面即跳过）。失败静默，不影响保存结果。
      await persistProjectCover();
    } else {
      // 与协作分支同因：必须给出「哪些东西没存进去」的具体说明并留控制台痕迹；
      // 传入本轮真实错误（flush 不抛错，病因只存在这里）。
      saveErrorText.value = describeDirtyAfterSave(lastSaveError.value);
      // 版本号对齐与重试交给外层 saveNow —— 这里只如实报告本轮失败。
      // eslint-disable-next-line no-console
      console.error('[studio] 显式保存后仍有未落库的改动', {
        第几轮: attempt,
        脏页: [...dirtyPageIds],
        组件库脏: documentStore.isLibraryDirty(),
        画布背景脏: documentStore.isCanvasBackgroundDirty(),
        画布背景失败明细: canvasBackgroundFailures,
        提示文案: saveErrorText.value
      });
    }
    // 失败时必须把本轮真实错误带出去：冲突重试与文案都靠它判断，
    // 只回一个 false 会让外层拿不到病因（flush 不抛错，病因只在 lastSaveError 里）。
    return { saved: ok, cause: ok ? null : lastSaveError.value };
  }

  /**
   * 乐观锁冲突后，把本机页版本号对齐到服务端权威值（只对齐版本号，绝不覆盖内容）：回读整页
   * 会盖掉用户本机编辑（等于绕过乐观锁静默丢数据），而乐观锁的意义就是「有冲突让人看见」。
   * 只换票号＝下一轮用本机内容 + 新版本号再提交，两轮之间无第三方改动则必然落库。
   * @returns 是否真的换到了新票号。false 表示后端读不到权威版本（不可达），调用方应停止。
   */
  async function realignRevisionAfterConflict(cause: unknown): Promise<boolean> {
    const plan = await planRevisionConflict(cause, { ...documentStore.pageRevisions }, async pageId => {
      try {
        const record = await studioRepository.getPage(pageId);
        return record.revision;
      } catch (error) {
        // eslint-disable-next-line no-console
        console.warn('[studio] 冲突后读取服务端版本号失败，维持原版本号', pageId, error);
        return null;
      }
    });
    if (!plan.isConflict) return false;
    for (const action of plan.pages) {
      if (action.shouldRealign) {
        const serverRevision = action.serverRevision as number;
        documentStore.setPageRevision(action.pageId, serverRevision);
        // 差分基线已与服务端脱节：下一轮必须整页 PUT，不能拿旧基线算补丁
        if (action.shouldDropBaseline) lastSavedContent.delete(action.pageId);
      }
    }
    // 不改文案：重试已改为内部自动进行，写「再点一次即可」会对用户作出错误承诺；
    // 真失败时由 saveOnce 的文案说话。
    return plan.hintRetrySucceeds;
  }

  /**
   * 保存后仍有脏改动时的提示文案：脏标记分三类（页 / 组件库 / 画布背景），逐类说明，
   * 有记录的原因带上原因，没有的至少点名是哪一类没存进去。
   * 必须接收本轮真实错误：靠 isSessionCredentialInvalid() 猜病因在保存失败时恒为 false
   * （内存里还留着那张打出 401 的 token），只会落到末尾的笼统兜底文案。
   */
  function describeDirtyAfterSave(cause?: unknown): string {
    // ① 本轮真实错误优先：它能区分「登录态失效」与「乐观锁冲突」等一切病因。
    //    注意 isAuthExpiredError 自带 unavailable 排除，网络抖动不会被误判成登录态。
    if (cause && isAuthExpiredError(cause)) {
      return AUTH_EXPIRED_HINT;
    }
    // ② 其次看令牌层的全局结论（覆盖「本轮无错误对象、但换发已被明确拒绝」的情形）。
    if (isSessionCredentialInvalid()) {
      return AUTH_EXPIRED_HINT;
    }
    // ③ 后端明确说了别的理由（乐观锁冲突等）—— 展示原话，别再笼统说「未保存到服务器」，
    //    否则用户会去反复重试一件重试也解决不了的事。
    const backendMsg = toMessage(cause, '');
    if (backendMsg) return backendMsg;
    if (canvasBackgroundFailures.length > 0) {
      return describeCanvasBackgroundFailures();
    }
    if (documentStore.isLibraryDirty()) {
      return '组件库未保存到服务器（项目库写入失败），请检查网络或稍后重试';
    }
    if (documentStore.isCanvasBackgroundDirty()) {
      return '画布背景未保存到服务器，请检查网络或稍后重试';
    }
    // 20261009-chenweihua：保存只落当前页，这里的失败口径同步只数当前页；
    // 非当前的遗留脏页单独说明（它们由切页提示承接，不随本次保存重试）。
    const currentId = documentStore.doc?.currentPageId;
    const dirtyCount = currentId && dirtyPageIds.has(currentId) ? 1 : 0;
    const staleCount = [...dirtyPageIds].filter(id => id !== currentId).length;
    let text = dirtyCount > 0 ? '当前页面未保存到服务器，请重试' : '保存未完成，改动仍保留在内存中，请重试';
    if (staleCount > 0) {
      text += `；另有 ${staleCount} 个页面的修改未处理（切回该页时会再次提示）`;
    }
    return text;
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
      // 非协作态的改动进不了 op 通道（socket 未 OPEN 时 send() 直接丢帧），房间必然还没见过，
      // 与脏账同时登记：即便随后被整页 PUT 销掉脏账，这条「比房间新」的账仍要留着，
      // 由快照命中时保留本机内容并整页重放来交。
      roomUnsyncedPageIds.add(page.id);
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

  /**
   * 切页提示：离开的页还有未落库改动时，让用户选择「保存该页 / 放弃修改」。保存只落当前编辑页，
   * 切走的页不会再被任何保存覆盖，不在这里承接就成了「刷新就没」的哑账。
   * 用 watch 而不是拦截 setCurrentPage：store 的切页入口很多（页面列表 / 定位跳转 / 协作跟随 /
   * 删页回落），会话层统一兜住即可。
   */
  let leavePromptChain: Promise<void> = Promise.resolve();

  function handlePageLeft(fromPageId: unknown): void {
    if (typeof fromPageId !== 'string' || fromPageId === '') return;
    if (collabConnected.value) return; // 协作态整页由服务端压实落库，无「本地未落库页」
    if (!dirtyPageIds.has(fromPageId)) return;
    // 串行化：连续切多页时逐个确认，避免同时弹多个框
    leavePromptChain = leavePromptChain.then(() => confirmLeaveDirtyPage(fromPageId)).catch(() => undefined);
  }

  /** 对单个刚离开的脏页做确认与处置。排队执行：弹窗期间状态可能已变化，动作前重新核实 */
  async function confirmLeaveDirtyPage(pageId: string): Promise<void> {
    if (!dirtyPageIds.has(pageId)) return;
    const doc = documentStore.doc;
    const page = doc?.pages.find(item => item.id === pageId);
    // 文档已重载 / 页已被删：脏账随文档作废，直接销掉
    if (!doc || !page || (page.deletedAt ?? null) !== null) {
      dirtyPageIds.delete(pageId);
      roomUnsyncedPageIds.delete(pageId);
      return;
    }
    const choice = await confirmStudioUnsavedPage({
      title: `「${page.name}」有未保存的修改`,
      content: '保存只会保存当前编辑的页面；离开后这页的未保存修改不会再自动保存，刷新浏览器后将丢失。'
    });
    if (choice === 'save') {
      // 该页已不是当前页，走定向单页保存，与「保存按钮只存当前页」不冲突
      await saveSpecificDirtyPage(pageId);
      return;
    }
    await discardPageChanges(pageId);
  }

  /**
   * 定向保存某个脏页（切页提示里的「保存该页」）。
   * 返回是否已落库；失败把错误写进底栏（saveErrorText），脏标记保留待下轮提示。
   */
  async function saveSpecificDirtyPage(pageId: string): Promise<boolean> {
    if (!dirtyPageIds.has(pageId)) return true;
    const doc = documentStore.doc;
    const page = doc?.pages.find(item => item.id === pageId);
    const revision = documentStore.pageRevisions[pageId];
    if (!doc || !page || revision === undefined || page.contentReady === false) {
      // 页没了 / 版本号没了 / 还是页壳：无账可落
      dirtyPageIds.delete(pageId);
      roomUnsyncedPageIds.delete(pageId);
      return true;
    }
    try {
      lastSavedPageRevs = {};
      await saveSinglePage(page, { ...documentStore.pageRevisions });
      saveErrorText.value = '';
      // 不经 autosave 的落库也要让其他标签页感知（与 autosave.onSaved 同口径）
      broadcastDocSaved({
        projectRevision: documentStore.projectRevision,
        pageRevisions: { ...lastSavedPageRevs }
      });
      return true;
    } catch (error) {
      saveErrorText.value = describeSaveFailure(error);
      // eslint-disable-next-line no-console
      console.error('[studio] 切页提示保存失败（脏标记保留，切回该页会再次提示）', pageId, error);
      return false;
    }
  }

  /** 放弃某页的未保存修改：拉服务器基线覆盖本地内存；拉不回基线就不假装已还原 ——
   * 脏标记放回，交给下一轮切页提示兜底。 */
  async function discardPageChanges(pageId: string): Promise<void> {
    dirtyPageIds.delete(pageId);
    // 用户主动放弃后本机内容就回到服务端基线，不再有「比房间新」的账要护着。20261029-chenweihua
    roomUnsyncedPageIds.delete(pageId);
    const doc = documentStore.doc;
    if (!doc) return;
    // 排队期间用户可能已切回该页继续编辑：这时不能当着用户的面清他的画布
    if (documentStore.doc?.currentPageId === pageId) return;
    try {
      const record = await studioRepository.getPage(pageId);
      const target = documentStore.doc?.pages.find(item => item.id === pageId);
      if (!target) return;
      suppressDirtyFromHydrate = true;
      try {
        documentStore.revertPageFromRecord(pageId, record);
      } finally {
        suppressDirtyFromHydrate = false;
      }
      // 事件/变量独立表是权威源：整页 content 可能省略了运行时事件，回填一次
      try {
        const fresh = documentStore.doc?.pages.find(item => item.id === pageId);
        if (fresh) await eventPersist.hydratePage(fresh, doc.id);
      } catch (evErr) {
        // eslint-disable-next-line no-console
        console.warn('[studio] 放弃修改后事件/变量回填失败', pageId, evErr);
      }
    } catch (error) {
      dirtyPageIds.add(pageId);
      // 与上面「失败保留脏账」同步维持不变式 dirty ⊆ roomUnsynced。20261029-chenweihua
      roomUnsyncedPageIds.add(pageId);
      // eslint-disable-next-line no-console
      console.warn('[studio] 放弃未保存修改失败（已保留脏标记，切回该页会再次提示）', pageId, error);
    }
  }

  // 提示监听：from 取 watch 的旧值；load/reset 期间（loading=true）currentPageId 的
  // 抖动（reset 清空 → 默认页 → lastLocation 恢复）不是用户切页，一律跳过。
  watch(
    () => documentStore.doc?.currentPageId ?? '',
    (_to, from) => {
      if (loading.value) return;
      handlePageLeft(from);
    }
  );

  /**
   * 会话位置落库（项目偏好 lastLocation）：切页 / 切画布后写后台，下次进入直接恢复。
   * locationReady 之前（load 进行中）一律不写 —— 那时 currentPageId 还停在默认第一页。
   */
  watch(
    () => [documentStore.doc?.currentCanvasId, documentStore.doc?.currentPageId] as const,
    ([canvasId, pageId]) => {
      if (!locationReady) return;
      if (!canvasId || !pageId) return;
      saveLastLocation(projectId.value, { canvasId, pageId });
    }
  );

  // 首次进入与路由参数变化（从一个项目直接跳到另一个项目）都要重载同一外壳。
  // 必须 immediate：缺了它初次进入编辑器不会拉数据，表现为「画布空白但也不报错」。
  watch(
    projectId,
    () => {
      // load() 内部已把所有异常写进 errorText，不会 reject；这里的 catch 只为满足
      // no-floating-promises，不给调用方留悬空 Promise
      load().catch(() => undefined);
    },
    { immediate: true }
  );

  /**
   * 项目名以服务端返回为准（后台优先）；未载入时给空串而不是「未命名项目」这类假名 ——
   * 后者会被误读成真实项目名。
   */
  const docName = computed(() => documentStore.doc?.name ?? '');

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

  /** 重命名当前项目：先改内存，再 updateProject；失败回滚名与错误文案 */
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
    setCoverSource,
    autosave,
    docName,
    pageLabel,
    canvasLabel,
    renameProject,
    retrySave,
    saveNow,
    reload: load
  };
}
