/**
 * 20260917-chenweihua
 * 页面动作：切页清选中、HTTP 新建/重命名/排序/删除（文档 17 N2 = U2–U5）。
 *
 * 依赖：stores/document|selection|guides、repository、documentMapper、core/message、
 *       core/pageClone|pageAccess|event/persistBridge
 * 被依赖：PageSwitcher、navigator/PageNavigator
 * 约束：
 *   1. 列表只含当前画布下的页；
 *   2. 切页必须清选中与参考线态；
 *   3. 新建须带 revision；删到画布内最后一页时拒绝；
 *   4. repository 可注入；
 *   5. 复制页面的内容取自内存页（含未落库改动），节点全部重新发号；
 *   6. 隐藏/锁定/口令三项标记只写 store 的页对象 + 标库脏，落库随 libraryJson.pageFlags，
 *      不占 studio_page 任何列（页列表是元数据壳，content 里的东西壳阶段读不到）。
 */

import { computed, ref } from 'vue';
import type { Ref } from 'vue';
import { findCanvas } from '../core/canvas';
import { createEventPersistSession } from '../core/event/persistBridge';
import { cloneValue } from '../core/historySnapshot';
import { toMessage } from '../core/message';
import { hashPagePassword, revokePageUnlocked } from '../core/pageAccess';
import { clonePageEvents, clonePageNodes } from '../core/pageClone';
import { studioRepository } from '../repository';
import type { StudioRepository } from '../repository';
import { useDocumentStore, useGuidesStore, useSelectionStore } from '../stores';
import type { StudioPage } from '../types';
import { applyPageRecordContent, toPageContent } from './documentMapper';

export interface UsePageActionsOptions {
  repository?: Pick<StudioRepository, 'createPage' | 'getPage' | 'savePage' | 'updatePageOrder' | 'deletePages'>;
}

/** 列表项：名称之外还要带页级标记，右键菜单与角标共用一份 */
export interface PageListItem {
  id: string;
  name: string;
  sortOrder: number;
  hidden: boolean;
  locked: boolean;
  hasPassword: boolean;
}

/**
 * 页行右键菜单的动作 id：菜单项 id 与动作名一一对应，宿主直接按 id 分派。
 * 20261216-chenweihua
 */
export type PageActionId =
  'duplicate' | 'rename' | 'toggle-hidden' | 'toggle-locked' | 'set-password' | 'clear-password';

export interface UsePageActionsReturn {
  pages: Ref<PageListItem[]>;
  currentPageId: Ref<string>;
  currentPageName: Ref<string>;
  creating: Ref<boolean>;
  duplicating: Ref<boolean>;
  errorText: Ref<string>;
  switchPage: (pageId: string) => void;
  createAndSwitchPage: () => Promise<boolean>;
  /** 复制页面（含内容）：成功返回新页 id，失败写 errorText 返回 null */
  duplicatePage: (pageId: string) => Promise<string | null>;
  renamePage: (pageId: string, name: string) => Promise<boolean>;
  reorderPages: (orderedIds: string[]) => Promise<boolean>;
  deletePage: (pageId: string) => Promise<boolean>;
  /** 页级标记：隐藏 / 锁定 / 访问口令（口令只落 SHA-256 摘要，明文即算即弃） */
  setPageHidden: (pageId: string, hidden: boolean) => void;
  setPageLocked: (pageId: string, locked: boolean) => void;
  setPagePassword: (pageId: string, password: string) => void;
  clearPagePassword: (pageId: string) => void;
}

/**
 * 只读事件会话：复制未水合页时，把「页级事件/变量独立表」回填进临时页对象。
 * readonly 保证只 GET —— 复制是读操作，不该顺手把源页 content 内嵌事件迁出写库。
 * 模块级单例：in-flight 去重表跨多次复制才有意义。20261216-chenweihua
 */
const readOnlyEventSession = createEventPersistSession({ readonly: true });

/** 副本名：同画布内不撞名（`X 副本`、`X 副本 2`…） */
function nextCopyName(name: string, siblings: StudioPage[]): string {
  const taken = new Set(siblings.map(item => item.name));
  const base = `${name} 副本`;
  if (!taken.has(base)) return base;
  let index = 2;
  while (taken.has(`${base} ${index}`)) index += 1;
  return `${base} ${index}`;
}

export function usePageActions(options: UsePageActionsOptions = {}): UsePageActionsReturn {
  const document = useDocumentStore();
  const selection = useSelectionStore();
  const guides = useGuidesStore();
  const repository = options.repository ?? studioRepository;
  const creating = ref(false);
  const duplicating = ref(false);
  const errorText = ref('');

  const pages = computed<PageListItem[]>(() => {
    const doc = document.doc;
    if (!doc) return [];
    const canvas = findCanvas(doc, doc.currentCanvasId);
    const list = (canvas?.pages ?? doc.pages.filter(p => p.canvasId === doc.currentCanvasId)).filter(
      p => p.deletedAt === null || p.deletedAt === undefined
    );
    return [...list]
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map(page => ({
        id: page.id,
        name: page.name,
        sortOrder: page.sortOrder ?? 0,
        hidden: page.hidden === true,
        locked: page.locked === true,
        hasPassword: Boolean(page.accessHash)
      }));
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

  /**
   * 取「带完整内容」的源页供复制。
   * 已水合 → 直接给 store 里的页对象（含未落库改动，比服务器版本更该被复制）。
   * 页壳 → 拉记录 + 懒加载同一套解析，再回填页级事件/变量独立表；只落在临时对象上，
   * 不把壳写进 store（那会被标脏，触发一次无谓 PUT）。
   */
  async function materializeSourcePage(source: StudioPage, projectId: string): Promise<StudioPage> {
    if (source.contentReady !== false) return source;
    const record = await repository.getPage(source.id);
    const shell: StudioPage = { ...source };
    applyPageRecordContent(shell, record);
    try {
      await readOnlyEventSession.hydratePage(shell, projectId);
    } catch (error) {
      // 表读不到就退回 content 内嵌事件；复制不该因一次 GET 失败而整体失败
      console.warn('[studio] 复制页面回填页级事件失败', source.id, error);
    }
    return shell;
  }

  /**
   * 复制页面：整页节点重新发号后追加到同画布末尾并切过去。
   * 页级标记（隐藏/锁定/口令）与评论不带 —— 前者是源页的访问策略，后者属协作数据。
   * 副本内容交给自动保存落库（建页后当前页即副本，脏账 watcher 会排上一次 PUT）。
   */
  async function duplicatePage(pageId: string): Promise<string | null> {
    const doc = document.doc;
    if (!doc || duplicating.value) return null;
    const source = doc.pages.find(item => item.id === pageId);
    if (!source) return null;

    duplicating.value = true;
    errorText.value = '';
    let createdId = '';
    try {
      const from = await materializeSourcePage(source, doc.id);
      const { nodes, idMap } = clonePageNodes(from.components);
      const events = clonePageEvents(from.events, idMap);
      const siblings = doc.pages.filter(item => item.canvasId === source.canvasId && !item.deletedAt);
      const id = await repository.createPage({
        projectId: doc.id,
        pageName: nextCopyName(source.name, siblings),
        canvasId: source.canvasId,
        // 页模型不存画板尺寸（尺寸由画布/内容决定），建页沿用文档兜底值
        width: doc.width,
        height: doc.height
      });
      createdId = id;
      const record = await repository.getPage(id);
      document.addPage(
        {
          id: record.id,
          canvasId: record.canvasId || source.canvasId,
          name: record.pageName,
          sortOrder: record.sortOrder,
          components: nodes,
          // 评论不带：CommentPin 是协作记录，跨页复制等于凭空造别人的评论
          comments: [],
          view: cloneValue(source.view),
          background: cloneValue(source.background),
          guides: cloneValue(source.guides ?? []),
          ...(events.length ? { events } : {}),
          ...(from.variables ? { variables: cloneValue(from.variables) } : {}),
          ...(from.preview ? { preview: cloneValue(from.preview) } : {}),
          contentReady: true
        },
        record.revision
      );
      // addPage 内部可能静默早退（协同只读锁 / 无宿主画布），用文档态回读判定是否真的进树
      if (!document.doc?.pages.some(item => item.id === record.id)) {
        await repository.deletePages([id]).catch(() => undefined);
        errorText.value = '复制页面失败，请重试';
        return null;
      }
      clearUiState();
      document.setCurrentPage(record.id);
      return record.id;
    } catch (error) {
      // 建页成功但后续任一步失败：回收孤儿页，别让库里多出一张列表看不见的空页
      if (createdId) await repository.deletePages([createdId]).catch(() => undefined);
      errorText.value = toMessage(error, '复制页面失败');
      return null;
    } finally {
      duplicating.value = false;
    }
  }

  function setPageHidden(pageId: string, hidden: boolean): void {
    document.setPageAccessFlags(pageId, { hidden });
  }

  function setPageLocked(pageId: string, locked: boolean): void {
    document.setPageAccessFlags(pageId, { locked });
  }

  /** 设访问口令：只落 SHA-256 摘要；顺带作废本会话的通过记录，改完立刻重新要口令 */
  function setPagePassword(pageId: string, password: string): void {
    const value = password.trim();
    if (!value) return;
    if (!document.setPageAccessFlags(pageId, { accessHash: hashPagePassword(value) })) return;
    revokePageUnlocked(pageId);
  }

  function clearPagePassword(pageId: string): void {
    if (!document.setPageAccessFlags(pageId, { accessHash: '' })) return;
    revokePageUnlocked(pageId);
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
    duplicating,
    errorText,
    switchPage,
    createAndSwitchPage,
    duplicatePage,
    renamePage,
    reorderPages,
    deletePage,
    setPageHidden,
    setPageLocked,
    setPagePassword,
    clearPagePassword
  };
}
