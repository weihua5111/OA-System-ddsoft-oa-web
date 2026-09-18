/**
 * 文档与页面状态（Studio 编辑器唯一的数据源）
 *
 * 20260916-chenweihua
 * 依赖：types/、core/id.ts
 * 被依赖：index.vue、engine/、composables/
 * 约束：
 *   1. 文档整体放在 `shallowRef` 里，**深层不转响应式** —— pages 与其中的 components
 *      必须是普通数组与普通对象。拖拽期直接 `Object.assign` 改几何不会触发任何响应，
 *      这是 DOM 模式 300 组件仍能跑满 55fps 的前提（文档 01 §5.2-①）。
 *   2. 由约束 1 推出：改数据不会自动刷新界面。结构性变更（增删组件、换页、改层级）
 *      必须在动作末尾调用 `markStruct()` 让 version 自增一次，界面依赖它触发重渲染。
 *   3. 自动保存不在这里。调用方 `watch(version)` 后交给 useAutoSave ——
 *      store 不感知网络与防抖，才能被单测直接驱动。
 *   4. 后端乐观锁版本随文档一起维护：保存成功后必须用响应值覆盖，
 *      否则第二次保存仍带旧值，必然命中「已被其他会话修改」。
 */

import { computed, ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import { activeCanvases, createCanvas, ensureDocumentCanvasTree, findCanvas, flattenPages } from '../core/canvas';
import { type PageEditSnapshot, cloneValue, snapshotPageEdit } from '../core/historySnapshot';
import { nextId } from '../core/id';
import type {
  CanvasBackground,
  ComponentSchema,
  ComponentStyle,
  Guide,
  StudioCanvas,
  StudioDocument,
  StudioPage
} from '../types';
import { useHistoryStore } from './history';

/**
 * 几何提交字段
 *
 * 拖拽、缩放、旋转只动这五项，其它字段一律不参与提交 ——
 * 提交范围一旦放大，外观字段就会在拖拽结束时被一个可能过期的副本覆盖。
 */
export type ComponentGeometry = Pick<ComponentSchema, 'left' | 'top' | 'width' | 'height' | 'rotate'>;

/** 每页各自的后端乐观锁版本，键为页面 id */
export type PageRevisionMap = Record<string, number>;

/** 装配编辑器的入参 */
export interface DocumentLoadPayload {
  document: StudioDocument;
  /** 各页的乐观锁版本；未出现的页面按 0 处理（新建页尚未保存过） */
  pageRevisions?: PageRevisionMap;
  /** 项目的乐观锁版本，用于改名 / 改画布尺寸 */
  projectRevision?: number;
}

/** 新建页面。视图状态取原点 100%；canvasId 可在装载升格时补齐 */
export function createPage(name: string, canvasId = '', sortOrder = 0): StudioPage {
  return {
    id: nextId('pg'),
    canvasId,
    name,
    sortOrder,
    components: [],
    comments: [],
    view: { x: 0, y: 0, zoom: 1 },
    background: null,
    guides: []
  };
}

/** 文档扁平 pages 与 pageCount 与画布树对齐 */
function syncFlatPages(value: StudioDocument) {
  value.pages = flattenPages(value.canvases);
  value.pageCount = value.pages.length;
}

export const useDocumentStore = defineStore('studio-document', () => {
  const doc = shallowRef<StudioDocument | null>(null);
  const version = ref(0);
  const pageRevisions = ref<PageRevisionMap>({});
  const projectRevision = ref(0);

  const currentPage = computed<StudioPage | null>(() => {
    const value = doc.value;
    if (!value) return null;
    return value.pages.find(page => page.id === value.currentPageId) ?? null;
  });

  /**
   * 当前页组件，按 zIndex 升序（数组顺序即渲染顺序）
   *
   * 单独抽一个 computed 而不是在渲染处排序：zIndex 只在结构性变更时改动，
   * 渲染期的排序应当只发生一次；同时返回新数组，避免调用方 sort 掉原数组顺序。
   *
   * 20260917-chenweihua: 这里刻意**不通过 currentPage 取组件**，而是直接查 doc。
   * 原因：currentPage 是 computed，markStruct 之后它重算出来仍是**同一个页面对象**，
   * Vue 用 Object.is 判定「值没变」，就不会通知下游 —— 于是新拖进来的组件
   * 数据已经进了数组，画布却一个都不渲染，而且全程不报错（本轮实测踩到）。
   * 直接依赖 doc（markStruct 会浅拷贝出新的文档对象）才能保证每次结构性变更都重算。
   */
  const orderedComponents = computed<ComponentSchema[]>(() => {
    const value = doc.value;
    if (!value) return [];
    const page = value.pages.find(item => item.id === value.currentPageId);
    return [...(page?.components ?? [])].sort((a, b) => a.zIndex - b.zIndex);
  });

  /**
   * 当前生效背景：页 → 画布 → 文档（文档 17 三级继承）。
   * 直接读 doc，避免经 currentPage 的 Object.is 陷阱。
   * 20260918-chenweihua
   */
  const effectiveBackground = computed<CanvasBackground>(() => {
    const value = doc.value;
    if (!value) return { type: 'none' };
    const page = value.pages.find(item => item.id === value.currentPageId);
    if (page?.background) return page.background;
    const canvas = findCanvas(value, value.currentCanvasId);
    if (canvas?.background) return canvas.background;
    return value.background ?? { type: 'none' };
  });

  /** 活跃画布列表（结构导航器用） */
  const canvasList = computed(() => {
    const value = doc.value;
    if (!value) return [] as StudioCanvas[];
    return activeCanvases(value.canvases ?? []);
  });

  const currentCanvas = computed<StudioCanvas | null>(() => {
    const value = doc.value;
    if (!value) return null;
    return findCanvas(value, value.currentCanvasId);
  });

  /**
   * 显式通知一次结构性变更。所有改动了数据的动作，末尾都必须调用它。
   * 对外也导出：缩放与平移由 stores/viewport.ts 改写页面的 view 字段，
   * 同样需要触发一次重渲染并让自动保存把新视口落库。
   *
   * 20260917-chenweihua: 除了 version 自增，这里还把 doc **浅拷贝后重新赋值**。
   * 原因是 doc 是 shallowRef —— 只改它内部字段（push 组件、切 currentPageId、
   * 平移缩放改 view）不会触发响应，所有由 doc 派生的 computed
   * （currentPage / orderedComponents / 底栏页码）都不会重算，
   * 表现为「数据确实加了，但界面上什么都没有、也不报错」。
   * 浅拷贝成新对象能让这些 computed 一次性全部失效，比在每个 computed 里手动
   * 读一遍 version 更不容易漏 —— 漏一处就是一个「点了没反应」的 bug。
   * 拷贝的只是文档对象的字段，pages 数组仍是同一引用，没有复制任何节点数据。
   */
  function markStruct() {
    version.value += 1;
    const current = doc.value;
    if (current) doc.value = { ...current };
  }

  /**
   * 可撤销写入的统一出口（文档 14）。
   * 先拍 before 快照 → 执行变更 → 拍 after → 推入 history。
   * mutate 返回 false 表示无实际改动，不入栈。
   */
  function runUndoable(
    label: string,
    mutate: () => boolean,
    options?: { documentBackgroundBefore?: CanvasBackground; merge?: boolean }
  ) {
    const value = doc.value;
    const page = currentPage.value;
    if (!value || !page) {
      mutate();
      return;
    }
    const pageId = page.id;
    const before = snapshotPageEdit(page.components, page.background, page.guides ?? []);
    const changed = mutate();
    if (!changed) return;
    const pageAfter = value.pages.find(item => item.id === pageId);
    if (!pageAfter) return;
    const after = snapshotPageEdit(pageAfter.components, pageAfter.background, pageAfter.guides ?? []);
    const documentBackground =
      options?.documentBackgroundBefore !== undefined
        ? { before: options.documentBackgroundBefore, after: cloneValue(value.background) }
        : undefined;
    useHistoryStore().push({ label, pageId, before, after, documentBackground }, { merge: options?.merge });
  }

  /**
   * 静默应用历史快照（undo/redo 专用）。不再入栈。
   * 目标页不存在时返回 false，由调用方跳过该条目。
   */
  function applyPageEdit(pageId: string, snapshot: PageEditSnapshot, documentBackground?: CanvasBackground): boolean {
    const value = doc.value;
    if (!value) return false;
    const page = value.pages.find(item => item.id === pageId);
    if (!page) return false;
    page.components = cloneValue(snapshot.components);
    page.background = snapshot.background === null ? null : cloneValue(snapshot.background);
    page.guides = cloneValue(snapshot.guides ?? []);
    if (documentBackground !== undefined) {
      value.background = cloneValue(documentBackground);
    }
    if (value.currentPageId !== pageId) value.currentPageId = pageId;
    markStruct();
    return true;
  }

  function findComponent(id: string): ComponentSchema | null {
    return currentPage.value?.components.find(node => node.id === id) ?? null;
  }

  /**
   * 装配文档：升格画布树 → 空页兜底 → 装载。
   * 20260918-chenweihua
   */
  function load(payload: DocumentLoadPayload) {
    const incoming = ensureDocumentCanvasTree({
      ...payload.document,
      canvases: payload.document.canvases ?? [],
      pages: payload.document.pages ?? [],
      currentCanvasId: payload.document.currentCanvasId ?? ''
    });
    if (incoming.pages.length === 0) {
      let canvas = findCanvas(incoming, incoming.currentCanvasId);
      if (!canvas) {
        canvas = createCanvas('画布', { width: incoming.width, height: incoming.height }, { sortOrder: 0 });
        incoming.canvases = [canvas];
        incoming.currentCanvasId = canvas.id;
      }
      const page = createPage('页面 1', canvas.id, 0);
      canvas.pages.push(page);
      syncFlatPages(incoming);
      incoming.currentPageId = page.id;
    }
    if (!incoming.pages.some(page => page.id === incoming.currentPageId)) {
      incoming.currentPageId = incoming.pages[0].id;
    }
    // 世界尺寸跟当前画布对齐，避免切画布后边界仍用文档兜底值
    const active = findCanvas(incoming, incoming.currentCanvasId);
    if (active) {
      incoming.width = active.width;
      incoming.height = active.height;
    }
    doc.value = incoming;
    pageRevisions.value = { ...payload.pageRevisions };
    projectRevision.value = payload.projectRevision ?? 0;
    useHistoryStore().clear();
    markStruct();
  }

  /** 离开编辑器时清空，避免下次进入看到上一个文档的残留数据 */
  function reset() {
    doc.value = null;
    pageRevisions.value = {};
    projectRevision.value = 0;
    useHistoryStore().clear();
    markStruct();
  }

  /** 切换当前页。指向不存在的页面时保持原状 */
  function setCurrentPage(pageId: string) {
    const value = doc.value;
    if (!value || value.currentPageId === pageId) return;
    const page = value.pages.find(item => item.id === pageId);
    if (!page) return;
    value.currentPageId = pageId;
    if (page.canvasId && page.canvasId !== value.currentCanvasId) {
      value.currentCanvasId = page.canvasId;
      const canvas = findCanvas(value, page.canvasId);
      if (canvas) {
        value.width = canvas.width;
        value.height = canvas.height;
      }
    }
    markStruct();
  }

  /**
   * 切换画布：进该画布首页，同步世界尺寸。不进撤销栈（文档 17）。
   * 20260918-chenweihua
   */
  function setCurrentCanvas(canvasId: string) {
    const value = doc.value;
    if (!value || value.currentCanvasId === canvasId) return;
    const canvas = findCanvas(value, canvasId);
    if (!canvas) return;
    value.currentCanvasId = canvasId;
    value.width = canvas.width;
    value.height = canvas.height;
    const firstPage = canvas.pages[0];
    if (firstPage) value.currentPageId = firstPage.id;
    markStruct();
  }

  /**
   * 本地新建画布并带首页（N1；持久化走后续 repository，本方法只改内存树）。
   * 返回新画布 id。不进撤销栈。
   * 20260918-chenweihua
   */
  function addCanvas(name?: string): string | null {
    const value = doc.value;
    if (!value) return null;
    ensureDocumentCanvasTree(value);
    const order = activeCanvases(value.canvases).reduce((m, c) => Math.max(m, c.sortOrder), 0) + 1;
    const canvas = createCanvas(
      name?.trim() || `画布 ${order}`,
      {
        width: value.width || 1440,
        height: value.height || 900
      },
      { sortOrder: order }
    );
    const page = createPage('页面 1', canvas.id, 0);
    canvas.pages.push(page);
    value.canvases.push(canvas);
    syncFlatPages(value);
    value.currentCanvasId = canvas.id;
    value.currentPageId = page.id;
    value.width = canvas.width;
    value.height = canvas.height;
    markStruct();
    return canvas.id;
  }

  /** 重命名画布。不进撤销栈。 */
  function renameCanvas(canvasId: string, name: string): boolean {
    const value = doc.value;
    if (!value) return false;
    const canvas = value.canvases.find(c => c.id === canvasId);
    const next = name.trim();
    if (!canvas || !next || canvas.name === next) return false;
    canvas.name = next;
    markStruct();
    return true;
  }

  /** 按 id 顺序重排活跃画布 sortOrder。不进撤销栈。 */
  function reorderCanvases(orderedIds: string[]): boolean {
    const value = doc.value;
    if (!value || orderedIds.length === 0) return false;
    const map = new Map(value.canvases.map(c => [c.id, c]));
    let changed = false;
    orderedIds.forEach((id, index) => {
      const canvas = map.get(id);
      if (canvas && (canvas.deletedAt === null || canvas.deletedAt === undefined) && canvas.sortOrder !== index) {
        canvas.sortOrder = index;
        changed = true;
      }
    });
    if (changed) markStruct();
    return changed;
  }

  /**
   * 把已在后端建好的页面挂进本地文档（U2）。
   * 挂到 page.canvasId 或当前画布；同步扁平 pages。
   */
  function addPage(page: StudioPage, revision: number) {
    const value = doc.value;
    if (!value) return;
    ensureDocumentCanvasTree(value);
    if (value.pages.some(item => item.id === page.id)) return;
    let canvas = (page.canvasId ? findCanvas(value, page.canvasId) : null) ?? findCanvas(value, value.currentCanvasId);
    if (!canvas) canvas = activeCanvases(value.canvases)[0] ?? null;
    if (!canvas) return;
    page.canvasId = canvas.id;
    page.sortOrder ??= canvas.pages.length;
    canvas.pages.push(page);
    syncFlatPages(value);
    pageRevisions.value = { ...pageRevisions.value, [page.id]: revision };
    markStruct();
  }

  /**
   * 追加组件到当前页
   *
   * zIndex 取同页最大值 +1，由 store 统一分配而不是交给调用方 ——
   * 素材工厂（materials/）不该知道当前页已有多少层，重复的 zIndex 会让层级顺序变得不确定。
   */
  function addComponent(node: ComponentSchema) {
    runUndoable('添加', () => {
      const page = currentPage.value;
      if (!page) return false;
      const maxZ = page.components.reduce((acc, item) => (item.zIndex > acc ? item.zIndex : acc), 0);
      node.zIndex = maxZ + 1;
      page.components.push(node);
      markStruct();
      return true;
    });
  }

  function removeComponents(ids: string[]) {
    runUndoable('删除', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const removing = new Set(ids);
      const kept = page.components.filter(node => !removing.has(node.id));
      if (kept.length === page.components.length) return false;
      page.components = kept;
      markStruct();
      return true;
    });
  }

  /**
   * 提交拖拽 / 缩放 / 旋转后的几何
   *
   * 20260916-chenweihua: 这里是整个编辑器性能的关键点。
   * 拖拽进行中只由 es-drager 改被拖元素的 DOM style，一次都不写 store；
   * 只有 `*-end` 才调本方法，`Object.assign` 直接改普通对象（零响应式代价），
   * 最后 version 自增一次让界面刷新。若把节点做成 reactive，300 组件就会掉到 30fps。
   */
  function commitGeometry(id: string, geometry: ComponentGeometry) {
    runUndoable('移动', () => {
      const node = findComponent(id);
      if (!node) return false;
      Object.assign(node, geometry);
      markStruct();
      return true;
    });
  }

  /**
   * 把组件提到同页最上层（需求第 7 条：重叠时选中项置顶）
   *
   * zIndex 取当前最大值 +1，而不是重排整页的 zIndex ——
   * 后者每次点选都要改写全部节点，在 2000 节点下等于一次全量重渲染。
   */
  function bringToFront(id: string) {
    const page = currentPage.value;
    const node = page?.components.find(item => item.id === id);
    if (!page || !node) return;
    const maxZ = page.components.reduce((acc, item) => (item.zIndex > acc ? item.zIndex : acc), node.zIndex);
    // 已在最上层时直接返回：否则每次点选都会制造一次「有改动」，触发无意义的自动保存
    if (node.zIndex >= maxZ) return;
    node.zIndex = maxZ + 1;
    markStruct();
  }

  /**
   * 批量设置锁定。锁定的节点仍可选中（Figma 行为），但不能拖拽/缩放/旋转 ——
   * 是否可拖由 DomNode 的 `disabled` 决定，store 只负责记录状态。
   */
  function setLocked(ids: string[], locked: boolean) {
    runUndoable('锁定', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const target = new Set(ids);
      let changed = false;
      for (const node of page.components) {
        if (target.has(node.id) && node.locked !== locked) {
          node.locked = locked;
          changed = true;
        }
      }
      if (changed) markStruct();
      return changed;
    });
  }

  /** 批量设置隐藏。隐藏的节点不渲染、不参与框选与对齐候选（需求第 9 条） */
  function setHidden(ids: string[], hidden: boolean) {
    runUndoable('隐藏', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const target = new Set(ids);
      let changed = false;
      for (const node of page.components) {
        if (target.has(node.id) && node.hidden !== hidden) {
          node.hidden = hidden;
          changed = true;
        }
      }
      if (changed) markStruct();
      return changed;
    });
  }

  /** 把升序索引合并成连续段，用于把「连续选中的一批」当作整体移动 */
  function toSegments(indices: number[]): [number, number][] {
    const segments: [number, number][] = [];
    for (const index of indices) {
      const last = segments[segments.length - 1];
      if (last && index === last[1] + 1) last[1] = index;
      else segments.push([index, index]);
    }
    return segments;
  }

  /**
   * 调整层级。
   *
   * `front` / `back` 用「当前极值 ±1」而不是重排整页 zIndex ——
   * 重排会改写全部节点，等于一次全量重渲染，2000 节点下代价不可接受。
   *
   * `up` / `down` 按**连续段整体移位**（段内相对顺序不变），而不是逐项与邻居交换。
   * 逐项交换在「连续选中多个」时会部分失效：段内两项互为邻居，交换时被跳过，
   * 表现为「选中两个连着的组件按 Ctrl+] 一点反应都没有」。
   * 实现上把 zIndex 序列的一段整体旋转一格，只写回值真正变了的节点。
   */
  function moveLayer(ids: string[], direction: 'up' | 'down' | 'front' | 'back') {
    runUndoable('层级', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const target = new Set(ids);
      const sorted = [...page.components].sort((a, b) => a.zIndex - b.zIndex);
      const indexOf = new Map(sorted.map((node, index) => [node.id, index]));
      const next = sorted.map(node => node.zIndex);

      if (direction === 'front') {
        let cursor = sorted[sorted.length - 1].zIndex;
        for (const node of sorted) {
          if (target.has(node.id)) {
            cursor += 1;
            next[indexOf.get(node.id) as number] = cursor;
          }
        }
      } else if (direction === 'back') {
        let cursor = sorted[0].zIndex;
        for (const node of [...sorted].reverse()) {
          if (target.has(node.id)) {
            cursor -= 1;
            next[indexOf.get(node.id) as number] = cursor;
          }
        }
      } else {
        const indices = sorted.map((node, index) => (target.has(node.id) ? index : -1)).filter(index => index >= 0);
        const segments = toSegments(indices);
        const ordered = direction === 'up' ? [...segments].reverse() : segments;
        for (const [head, tail] of ordered) {
          if (direction === 'up') {
            if (tail + 1 < sorted.length) {
              const slice = next.slice(head, tail + 2);
              slice.push(slice.shift() as number);
              next.splice(head, slice.length, ...slice);
            }
          } else if (head - 1 >= 0) {
            const slice = next.slice(head - 1, tail + 1);
            slice.unshift(slice.pop() as number);
            next.splice(head - 1, slice.length, ...slice);
          }
        }
      }

      let changed = false;
      sorted.forEach((node, index) => {
        if (node.zIndex !== next[index]) {
          node.zIndex = next[index];
          changed = true;
        }
      });
      if (changed) markStruct();
      return changed;
    });
  }

  /**
   * 批量提交几何（一次拖拽移动多个成员时用）。
   *
   * 与逐个调 `commitGeometry` 的区别在**末尾只推进一次版本** ——
   * 等价于「整组移动只压一条历史」，也避免 N 次重渲染。
   */
  function commitGeometries(entries: { id: string; geometry: ComponentGeometry }[]) {
    runUndoable('移动', () => {
      const page = currentPage.value;
      if (!page || entries.length === 0) return false;
      let changed = false;
      for (const entry of entries) {
        const node = page.components.find(item => item.id === entry.id);
        if (node) {
          Object.assign(node, entry.geometry);
          changed = true;
        }
      }
      if (changed) markStruct();
      return changed;
    });
  }

  /**
   * 剔除值为 undefined 的键。
   *
   * undefined 只存在于内存里：JSON.stringify 会直接丢掉这个键，
   * 存到后端再读回来就变成「字段不存在」。允许它生效会造成
   * 「本地看着改对了、保存后重进又变回默认值」这类最费时间的缺陷。
   */
  function withoutUndefined<T extends object>(source: Partial<T>): Partial<T> {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(source) as [string, unknown][]) {
      if (value !== undefined) result[key] = value;
    }
    return result as Partial<T>;
  }

  /**
   * 设置画布背景（用户需求第 3 条）。
   *
   * `scope='page'` 且 `background` 传 null 表示**恢复继承文档背景** ——
   * 这与「设成 none」是两件事：none 是「本页刻意不要背景」，
   * null 是「本页没有自己的背景，跟着文档走」，后者在改文档背景时会一起变。
   */
  function setBackground(background: CanvasBackground | null, scope: 'page' | 'document' = 'page') {
    if (scope === 'document') {
      const value = doc.value;
      if (!value || !background) return;
      const docBgBefore = cloneValue(value.background);
      runUndoable(
        '背景',
        () => {
          const current = doc.value;
          if (!current || !background) return false;
          current.background = background;
          markStruct();
          return true;
        },
        { documentBackgroundBefore: docBgBefore }
      );
      return;
    }
    runUndoable('背景', () => {
      const value = doc.value;
      if (!value) return false;
      const page = value.pages.find(item => item.id === value.currentPageId);
      if (!page) return false;
      page.background = background;
      markStruct();
      return true;
    });
  }

  /**
   * 批量合并组件外观字段。
   *
   * 用「合并」而不是「覆盖」：属性面板每次只改一个字段（比如只调填充色），
   * 覆盖式写入会把同一时刻的描边、阴影一起清掉。
   */
  function setNodeStyle(ids: string[], patch: Partial<ComponentStyle>) {
    runUndoable('外观', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const clean = withoutUndefined(patch);
      if (Object.keys(clean).length === 0) return false;

      const target = new Set(ids);
      let changed = false;
      for (const node of page.components) {
        if (target.has(node.id)) {
          node.style = { ...node.style, ...clean };
          changed = true;
        }
      }
      if (changed) markStruct();
      return changed;
    });
  }

  /**
   * 批量设置几何与外观之外的标量字段（圆角 / 透明度 / 图层名）。
   *
   * 与 setNodeStyle 分开是因为这三项在数据模型里与 `style` 平级（types/schema.ts），
   * 混进同一个 patch 会让调用方以为它们也在 style 里。
   */
  function setNodeField(ids: string[], patch: Partial<Pick<ComponentSchema, 'radius' | 'opacity' | 'name'>>) {
    runUndoable('外观', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const clean = withoutUndefined(patch);
      if (Object.keys(clean).length === 0) return false;

      const target = new Set(ids);
      let changed = false;
      for (const node of page.components) {
        if (target.has(node.id)) {
          Object.assign(node, clean);
          changed = true;
        }
      }
      if (changed) markStruct();
      return changed;
    });
  }

  /**
   * 批量设置节点类型专属属性（props 里的 text / placeholder / title 等）。
   *
   * 与 setNodeField 的区别：setNodeField 写 schema 顶层标量字段（radius/opacity/name），
   * 这里写 `node.props` 对象内部。用「合并」而不是「覆盖」，与 setNodeStyle 同理由。
   * 双击内联编辑文本就走这条路：setNodeProps([id], { text: value })。
   */
  function setNodeProps(ids: string[], patch: Record<string, unknown>) {
    runUndoable('外观', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const clean = withoutUndefined(patch);
      if (Object.keys(clean).length === 0) return false;

      const target = new Set(ids);
      let changed = false;
      for (const node of page.components) {
        if (target.has(node.id)) {
          node.props = { ...node.props, ...clean };
          changed = true;
        }
      }
      if (changed) markStruct();
      return changed;
    });
  }

  /**
   * 编组：给选中项打同一个 groupId。
   * 只打标记、不做坐标换算 —— 编组后仍用绝对坐标，因此不影响已有的定位模型，
   * 移动整组直接复用批量移动即可（文档 04 §6.3）。
   */
  function groupSelected(ids: string[]): void {
    runUndoable('编组', () => {
      const page = currentPage.value;
      if (!page || ids.length < 2) return false;
      const target = new Set(ids);
      const groupId = nextId('gp');
      let changed = false;
      for (const node of page.components) {
        if (target.has(node.id) && node.groupId !== groupId) {
          node.groupId = groupId;
          changed = true;
        }
      }
      if (changed) markStruct();
      return changed;
    });
  }

  /**
   * 解组。
   * 作用于「这些对象所属的**整个**组」，而不是仅传入的 id ——
   * 只解开一半会留下不完整的组，之后点组内成员仍会被扩展成整组，行为无从解释。
   */
  function ungroupSelected(ids: string[]): void {
    runUndoable('解组', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const target = new Set(ids);
      const groups = new Set<string>();
      for (const node of page.components) {
        if (target.has(node.id) && node.groupId) groups.add(node.groupId);
      }
      if (groups.size === 0) return false;
      let changed = false;
      for (const node of page.components) {
        if (node.groupId && groups.has(node.groupId)) {
          node.groupId = null;
          changed = true;
        }
      }
      if (changed) markStruct();
      return changed;
    });
  }

  /**
   * 把选中集扩展到完整组：点组内任一成员即选中整组（Figma 行为）。
   * 未分组的对象原样返回，因此选中单个游离对象不会有多余开销。
   */
  function expandToGroups(ids: string[]): string[] {
    const page = currentPage.value;
    if (!page || ids.length === 0) return ids;
    const target = new Set(ids);
    const groups = new Set<string>();
    for (const node of page.components) {
      if (target.has(node.id) && node.groupId) groups.add(node.groupId);
    }
    if (groups.size === 0) return ids;
    const result = new Set(ids);
    for (const node of page.components) {
      if (node.groupId && groups.has(node.groupId)) result.add(node.id);
    }
    return [...result];
  }

  function setPageRevision(pageId: string, revision: number) {
    pageRevisions.value[pageId] = revision;
  }

  function setProjectRevision(revision: number) {
    projectRevision.value = revision;
  }

  /**
   * 改当前画布逻辑尺寸（世界坐标）；同步文档兜底 width/height。
   * 持久化由调用方走 updateProject / 后续 canvas API；不进撤销栈。
   * 20260918-chenweihua
   */
  function setCanvasSize(width: number, height: number) {
    const value = doc.value;
    if (!value) return false;
    const canvas = findCanvas(value, value.currentCanvasId);
    if (canvas) {
      if (canvas.width === width && canvas.height === height && value.width === width && value.height === height) {
        return false;
      }
      canvas.width = width;
      canvas.height = height;
    } else if (value.width === width && value.height === height) {
      return false;
    }
    value.width = width;
    value.height = height;
    markStruct();
    return true;
  }

  /**
   * 替换当前页参考线（增删移松手统一走这里，进撤销）。
   * 离散操作禁止与栈顶合并；同时改画布树内页对象，再 sync 扁平 pages。
   * 20260918-chenweihua
   */
  function setGuides(guides: Guide[], label = '参考线') {
    runUndoable(
      label,
      () => {
        const value = doc.value;
        const page = currentPage.value;
        if (!value || !page) return false;
        const nextGuides = cloneValue(guides);
        const canvas = value.canvases.find(c => c.pages.some(p => p.id === page.id));
        if (canvas) {
          canvas.pages = canvas.pages.map(item => (item.id === page.id ? { ...item, guides: nextGuides } : item));
          syncFlatPages(value);
        } else {
          value.pages = value.pages.map(item => (item.id === page.id ? { ...item, guides: nextGuides } : item));
        }
        markStruct();
        return true;
      },
      { merge: false }
    );
  }

  return {
    doc,
    version,
    pageRevisions,
    projectRevision,
    currentPage,
    currentCanvas,
    canvasList,
    orderedComponents,
    effectiveBackground,
    load,
    reset,
    markStruct,
    applyPageEdit,
    setCurrentPage,
    setCurrentCanvas,
    addCanvas,
    renameCanvas,
    reorderCanvases,
    addPage,
    addComponent,
    removeComponents,
    commitGeometry,
    commitGeometries,
    bringToFront,
    setLocked,
    setHidden,
    setBackground,
    setNodeStyle,
    setNodeField,
    setNodeProps,
    moveLayer,
    groupSelected,
    ungroupSelected,
    expandToGroups,
    setPageRevision,
    setProjectRevision,
    setCanvasSize,
    setGuides
  };
});
