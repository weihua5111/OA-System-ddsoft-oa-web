/**
 * 文档与页面状态（Studio 编辑器唯一的数据源）
 *
 * 20260916-chenweihua
 * 依赖：types/、core/id.ts
 * 被依赖：index.vue、engine/、composables/
 * 约束：
 *   1. 文档整体放在 `shallowRef` 里，pages 与 components 必须是普通数组/对象，深层不转响应式 ——
 *      拖拽期 `Object.assign` 改几何不触发响应，这是 DOM 模式 300 组件跑满 55fps 的前提（文档 01 §5.2-①）。
 *   2. 因约束 1，改数据不会自动刷新界面：结构性变更（增删组件、换页、改层级）末尾必须调 `markStruct()` 让 version 自增。
 *   3. 自动保存不在这里。调用方 `watch(version)` 后交给 useAutoSave，store 不感知网络与防抖，才能被单测直接驱动。
 *   4. 后端乐观锁版本随文档一起维护：保存成功后必须用响应值覆盖，否则第二次保存仍带旧值，必然命中「已被其他会话修改」。
 */

import { computed, ref, shallowRef, watch } from 'vue';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { getToken } from '@/store/modules/auth/shared';
import { activeCanvases, createCanvas, ensureDocumentCanvasTree, findCanvas, flattenPages } from '../core/canvas';
import { expandDeleteWithConnectors, syncConnectors } from '../core/connector/route';
import { spawnMindmapPair, spawnMindmapSiblingPair } from '../core/mindmap/spawn';
import {
  type CellGrid,
  cellSize,
  normalizeCells,
  normalizeColWidths,
  normalizeMerges,
  syncColWidths,
  syncMerges,
  tableOuterSize
} from '../core/table/cells';
import { createCommentPin } from '../core/comment/pins';
import type { PageVersionSlice } from '../core/versionHistory/persist';
import { syncLocalVersions } from '../core/versionHistory/persist';
import { collabRole, emitCollab, isCollabApplying, isCollabPageReadonly, runCollabRemote } from '../core/collab/bus';
import { reverseCollabOps } from '../core/collab/reverse';
import { type CollabOp, applyCollabOp } from '../core/collab/apply';
import { collabAllows } from '../core/collab/role';
import { applyLayerFlatDrag, resolveDragParent } from '../core/layerTree';
import { planWrapInFrame } from '../core/wrapInFrame';
import {
  applyParentResizeConstraints,
  listDirectChildren,
  reflowFromIds,
  stylePatchNeedsLayoutReflow,
  translateDescendants
} from '../core/layout/reflow';
import { companionSize } from '../core/aspectLock';
import { planContentScale } from '../core/scaleProps';
import { applyRotateKeepingOrigin, resolveOrigin } from '../core/transformOrigin';
import { canUseAsMask } from '../core/mask';
import { canAddMaterialNodes, countMaterialNodes, materialLimitMessage } from '../core/nodeLimit';
import { defaultAutoLayout, isAutoLayoutActive } from '../core/layout/types';
import { sameBaselineGrid, sameLayoutGrids } from '../core/layoutGrid/bands';
import type { AutoLayout, BaselineGrid, LayoutGrid } from '../types/layout';
import { booleanOperate, canConvertToVector, toVector, worldToLocalPoint } from '../core/geom';
import { estimateBoolPoints, shouldOffloadBool } from '../core/geom/boolCost';
import { applyTextRunPatch, normalizeTextRuns, readTextRuns, remapTextRunsOnTextChange } from '../core/text/runs';
import {
  createTextStyleDef,
  extractTextStylePayload,
  removeTextStyleDef,
  renameTextStyleDef,
  scrubDocumentTextStyleIds,
  textStylePayloadToStylePatch,
  updateTextStyleDefPayload
} from '../core/text/styles';
import type { TextRun, TextSpanStyle, TextStylePayload } from '../types/textStyle';
import { cubicsToSubPath, fitCubic } from '../core/geom/fit';
import { flattenSubPath } from '../core/geom/pathFlat';
import {
  closeSubPath,
  cycleAnchorKind,
  mapAnchorsInSub,
  removeAnchors,
  reverseSubPath,
  simplifySubPath
} from '../core/geom/pathEdit';
import { booleanOperateOffthread } from '../core/worker/boolClient';
import {
  buildDisplayComponents,
  bumpStructureVersion,
  clearExpandCache,
  materializeDetach
} from '../core/component/expand';
import { nestCycleMessage } from '../core/component/cycle';
import { normalizeWorkspaceColor, parseLibrary, serializeLibrary } from '../core/component/library';
import { collectSubtree, findDefByMain, pathFromRoot } from '../core/component/model';
import {
  buildInstanceShell,
  createComponentDef,
  resetInstanceOverrides,
  resolveComponentRoot,
  swapInstanceComponent
} from '../core/component/ops';
import {
  clearOverrideFields,
  clearOverridePath,
  mergeInstanceOverride,
  pathHasOverrides,
  resolveOverrideWriteTarget
} from '../core/component/override';
import { buildComponentSet, parseVariantName, resolveVariantDef } from '../core/component/variant';
import { BUILTIN_COLLECTION_ID, builtinTokenCollection } from '../core/token/builtin';
import { clearTokenCache } from '../core/token/resolve';
import {
  addModeToCollection,
  addTokenToCollection,
  createToken,
  createTokenCollection,
  removeTokenCollection as removeTokenCollectionMut,
  removeTokenFromCollection,
  renameTokenCollection as renameTokenCollectionMut,
  renameTokenInCollection,
  scrubDocumentTokenBindings,
  setTokenAliasValue,
  tokenIdsInCollection
} from '../core/token/mutate';
import { resetSpacingIndexCache } from '../core/spacingCache';
import { sameElementLink } from '../core/elementLink';
import type { AttributeClipboardPayload } from '../core/styleClipboard';
import { type PageEditSnapshot, cloneValue, snapshotPageEdit, snapshotPageEditShared } from '../core/historySnapshot';
import { nextId } from '../core/id';
import type {
  BoolOp,
  CanvasBackground,
  ComponentSchema,
  ComponentStyle,
  DataSource,
  Guide,
  NodeBindingPatch,
  PageAccessFlags,
  PagePreviewSettings,
  StudioCanvas,
  StudioDocument,
  StudioEvent,
  StudioFolder,
  StudioPage,
  SubPath,
  VariableDef,
  VectorNode,
  WorkspaceBackgroundScope
} from '../types';
import { normalizePagePreview } from '../core/previewSettings';
import {
  buildResponsiveArtboards,
  findBreakpoint,
  normalizeBreakpoints,
  rematchOrphanFrameBreakpoints,
  syncFrameBreakpointId
} from '../core/designBreakpoints';
import type { DesignBreakpoint } from '../types/breakpoints';
import type { ComponentLibrary, ComponentProp } from '../types/component';
import type { ElementLink } from '../types/link';
import type { TokenBinding, TokenCollection, TokenType } from '../types/token';
import type { StudioPageRecord } from '../repository/types';
import { studioPreferenceHttp } from '../repository/remote/studioPreferenceHttp';
import { type DocumentHealStats, applyPageRecordContent, collectPageFlags } from '../composables/documentMapper';
import { useHistoryStore } from './history';

/** 从画布树收成 libraryJson 用的 canvasId→色 map；空则 undefined。20260923-chenweihua */
function collectCanvasWorkspaceBackground(canvases: StudioCanvas[] | undefined): Record<string, string> | undefined {
  if (!canvases?.length) return undefined;
  const map: Record<string, string> = {};
  for (const canvas of canvases) {
    if (canvas.workspaceBackground) map[canvas.id] = canvas.workspaceBackground;
  }
  return Object.keys(map).length ? map : undefined;
}

/** 把 library 快照里的画布底色写回各 canvas（undo / 协作还原）。20260923-chenweihua */
function applyCanvasWorkspaceBackgroundMap(canvases: StudioCanvas[], map: Record<string, string> | undefined) {
  for (const canvas of canvases) {
    const next = map?.[canvas.id];
    if (next) canvas.workspaceBackground = next;
    else delete canvas.workspaceBackground;
  }
}

/** 变量模式的后台偏好键（文档 35 §2.2：跨设备跟随用户偏好） */
const TOKEN_MODE_PREF_KEY = 'variableMode';
/** 变量模式写后台的防抖时长（毫秒；文档 35 §6.1：偏好保存 500ms） */
const TOKEN_MODE_SYNC_DEBOUNCE_MS = 500;
/** 防抖窗口内最新的待推模式；发起后若期间又切换，响应回来补发最新值 */
let tokenModeLatest = 'light';
let tokenModeTimer: ReturnType<typeof setTimeout> | null = null;
let tokenModeInFlight = false;

/**
 * 变量模式（文档 35 §7 后台优先）：初始值固定 'light'，后台偏好响应回来由 loadRemoteTokenMode 覆盖 ——
 * 后台通时不拿 localStorage 当数据源，既不闪也不依赖本地副本。20261002-chenweihua
 */
const tokenMode = ref('light');

/**
 * 变量模式防抖上推后台（文档 35 §4.2.1 步骤 3）。500ms 防抖合并连续切换；请求在途时又切换，
 * 响应回来补发最新值，否则后发先至会让旧值覆盖新值。写失败不落本地，本机值只活在内存里。20261002-chenweihua
 */
function scheduleTokenModeBackendPush(modeId: string): void {
  tokenModeLatest = modeId;
  if (tokenModeInFlight || tokenModeTimer) return;
  tokenModeTimer = setTimeout(() => {
    tokenModeTimer = null;
    const toSend = tokenModeLatest;
    tokenModeInFlight = true;
    studioPreferenceHttp
      .batchSaveUserPreferences({ [TOKEN_MODE_PREF_KEY]: toSend })
      .catch(() => {
        // 后台不可达就放弃这次写入，不落 localStorage —— 本地副本会覆盖后台更权威的值
      })
      .finally(() => {
        tokenModeInFlight = false;
        if (tokenModeLatest !== toSend) scheduleTokenModeBackendPush(tokenModeLatest);
      });
  }, TOKEN_MODE_SYNC_DEBOUNCE_MS);
}

/** 仅测试用：重置变量模式同步状态机（模块级 ref/timer 跨用例残留），避免用例间串味 */
export function resetTokenModeForTest(): void {
  if (tokenModeTimer) {
    clearTimeout(tokenModeTimer);
    tokenModeTimer = null;
  }
  tokenModeInFlight = false;
  tokenModeLatest = 'light';
  tokenMode.value = 'light';
}

/**
 * 几何提交字段：拖拽、缩放、旋转只动这五项，其它字段一律不参与提交 ——
 * 提交范围一旦放大，外观字段就会在拖拽结束时被一个可能过期的副本覆盖。
 */
export type ComponentGeometry = Pick<ComponentSchema, 'left' | 'top' | 'width' | 'height' | 'rotate'>;

/** 每页各自的后端乐观锁版本，键为页面 id */
export type PageRevisionMap = Record<string, number>;

/** 每画布各自的后端乐观锁版本，键为画布 id（文档 17 / SB-02） */
export type CanvasRevisionMap = Record<string, number>;

/** 装配编辑器的入参 */
export interface DocumentLoadPayload {
  document: StudioDocument;
  /** 各页的乐观锁版本；未出现的页面按 0 处理（新建页尚未保存过） */
  pageRevisions?: PageRevisionMap;
  /** 各画布的乐观锁版本；改尺寸 / 改名须回传 */
  canvasRevisions?: CanvasRevisionMap;
  /** 项目的乐观锁版本，用于改名 / 改画布尺寸 */
  projectRevision?: number;
}

/** 页面未进回收站（软删位为空）。20260922-chenweihua */
function isPageAlive(page: StudioPage): boolean {
  return page.deletedAt === null || page.deletedAt === undefined;
}

/** 新建页面。每页独立 id（nextId('pg')）；canvasId 装载时可由 ensureDocumentCanvasTree 补齐 */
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
    guides: [],
    deletedAt: null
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
  /**
   * 几何签名（优化清单 B1 / P0-1）：节点集合或「位置尺寸 / 层级 / 隐藏锁定 / 父子」变化才推进。
   * 画布三张空间索引（量测 / 点命中 / 裁剪）只随它重建：改颜色、改文案不再白白重排索引。
   * 判据逐字段比对而不是指纹求和 —— 求和会漏判「两节点互换位置」（理由与实测见
   * CanvasDom.vue 的 sameCullGeometry 注释）。
   */
  const geometryVersion = ref(0);
  /** 外观签名：任何一次 markStruct 都推进（颜色/字号/文案等不改索引的改动都落在这里） */
  const appearanceVersion = ref(0);
  /**
   * 库签名：组件库 / Token / 文本样式 / 数据源 / 项目变量整表变化时推进。
   * 这类改动不属于任何单个节点，节点级失效信号（DomNode 缓存键）靠它整体作废。
   */
  const libraryVersion = ref(0);
  const pageRevisions = ref<PageRevisionMap>({});
  const canvasRevisions = ref<CanvasRevisionMap>({});
  const projectRevision = ref(0);
  /** 组件操作提示（循环引用等）；面板短时展示。20260923-chenweihua */
  const componentNotice = ref('');
  let componentNoticeTimer = 0;

  function flashComponentNotice(message: string) {
    componentNotice.value = message;
    if (typeof window === 'undefined') return;
    if (componentNoticeTimer) window.clearTimeout(componentNoticeTimer);
    componentNoticeTimer = window.setTimeout(() => {
      componentNotice.value = '';
      componentNoticeTimer = 0;
    }, 4000);
  }

  const currentPage = computed<StudioPage | null>(() => {
    const value = doc.value;
    if (!value) return null;
    return value.pages.find(page => page.id === value.currentPageId) ?? null;
  });

  /**
   * 当前页已占用的素材组件额度（左面板「已用 / 上限」读数）。
   *
   * 口径与新增拦截完全同源（core/nodeLimit），避免面板显示一套、拦截用另一套。
   * 这里刻意**直接查 doc 并读 version**，不写成 `currentPage.value?.components`：
   * markStruct 后 currentPage 重算仍是同一个页面对象，Vue 的 computed 稳定性会让下游不重算，
   * 读数就会停在旧值（实测：页面只剩 3 个组件，面板还显示 60/60）。
   * 与 componentById 同一处理方式。20261214-chenweihua
   */
  const materialNodeCount = computed(() => {
    const value = doc.value;
    if (!value || version.value < 0) return 0;
    const page = value.pages.find(item => item.id === value.currentPageId);
    return countMaterialNodes(page?.components ?? []);
  });

  /**
   * 当前页组件，按 zIndex 升序（数组顺序即渲染顺序），返回新数组，避免调用方 sort 掉原数组顺序。
   * 抽成 computed：zIndex 只在结构性变更时改动，渲染期排序只发生一次。
   * 20260917-chenweihua: 不通过 currentPage 取组件而直接查 doc —— markStruct 后 currentPage 重算仍是同一页面对象，
   * Vue 用 Object.is 判定值没变而不通知下游，新拖入的组件数据进了数组但画布不渲染且全程不报错。
   *
   * 20261214-chenweihua（优化清单 C3）：排序结果按「源数组引用 + 逐位 id/zIndex」门控复用，
   * 内容没动就不再 sort（O(n log n) → O(n) 无分配比对）。仍返回**新数组**：
   * 依赖它的 computed 靠数组 identity 失效，返回同一实例会让下游不再重算。
   */
  let orderedCache: {
    src: readonly ComponentSchema[];
    order: readonly ComponentSchema[];
    zIndexes: number[];
    sorted: ComponentSchema[];
  } | null = null;

  const orderedComponents = computed<ComponentSchema[]>(() => {
    const value = doc.value;
    if (!value) return [];
    const page = value.pages.find(item => item.id === value.currentPageId);
    const src = page?.components ?? [];
    const cached = orderedCache;
    if (cached && cached.src === src && cached.order.length === src.length) {
      let same = true;
      for (let i = 0; i < src.length; i += 1) {
        const node = src[i]!;
        if (cached.order[i] !== node || cached.zIndexes[i] !== node.zIndex) {
          same = false;
          break;
        }
      }
      if (same) return cached.sorted.slice();
    }
    const sorted = [...src].sort((a, b) => a.zIndex - b.zIndex);
    orderedCache = {
      src,
      order: [...src],
      zIndexes: src.map(node => node.zIndex),
      sorted
    };
    return sorted.slice();
  });

  /**
   * 画布显示列表：普通节点原样；实例展开为根 + 虚拟子（不写回 schema）。
   * 20260919-chenweihua
   *
   * 20261214-chenweihua（优化清单 C3）：实例展开（buildDisplayComponents）是这里的大头，
   * 按「有序列表逐位引用 + 库字段引用」门控复用，内容没动就不重新展开。
   */
  let displayCache: {
    ordered: readonly ComponentSchema[];
    defs: unknown;
    sets: unknown;
    tokens: unknown;
    built: ComponentSchema[];
  } | null = null;

  const displayComponents = computed<ComponentSchema[]>(() => {
    const value = doc.value;
    if (!value) return [];
    const ordered = orderedComponents.value;
    const defs = value.componentDefs ?? [];
    const sets = value.componentSets ?? [];
    const tokens = value.tokenCollections ?? [];
    const cached = displayCache;
    if (
      cached &&
      cached.defs === defs &&
      cached.sets === sets &&
      cached.tokens === tokens &&
      cached.ordered.length === ordered.length
    ) {
      let same = true;
      for (let i = 0; i < ordered.length; i += 1) {
        if (cached.ordered[i] !== ordered[i]) {
          same = false;
          break;
        }
      }
      if (same) return cached.built.slice();
    }
    const built = buildDisplayComponents(ordered, { defs, sets, tokens }, def =>
      componentsHosting(value, def.mainNodeId)
    );
    displayCache = { ordered: [...ordered], defs, sets, tokens, built };
    return built.slice();
  });

  /**
   * 当前页 id → 节点（O(1) 查询）。
   * 依赖 doc + version：结构性变更才整表重建；拖拽帧内不 markStruct，不会每帧 O(n)。
   * 20260918-chenweihua
   */
  const componentById = computed(() => {
    const value = doc.value;
    // 读 version：shallowRef 下仅靠 pages 内引用变化不够触发重建
    if (!value || version.value < 0) return new Map<string, ComponentSchema>();
    const map = new Map<string, ComponentSchema>();
    const page = value.pages.find(item => item.id === value.currentPageId);
    if (!page) return map;
    for (const node of page.components) {
      map.set(node.id, node);
    }
    return map;
  });

  /**
   * 展开后的显示节点索引（含实例根同 id + 虚拟子）。
   * 属性面板读外观须走这里，才能看到 overrides 叠结果。20260923-chenweihua
   */
  const displayById = computed(() => {
    const map = new Map<string, ComponentSchema>();
    for (const node of displayComponents.value) {
      map.set(node.id, node);
    }
    return map;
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

  /**
   * 非画布区域底色：页 → 画布 → 项目；皆无则 undefined（主题默认）。
   * 直接读 doc + version，避免 shallowRef 下芯片不刷新。20260923-chenweihua
   */
  const effectiveWorkspaceBackground = computed<string | undefined>(() => {
    void version.value;
    const value = doc.value;
    if (!value) return undefined;
    const page = value.pages.find(item => item.id === value.currentPageId);
    if (page?.workspaceBackground) return page.workspaceBackground;
    const canvas = findCanvas(value, value.currentCanvasId);
    if (canvas?.workspaceBackground) return canvas.workspaceBackground;
    return value.workspaceBackground;
  });

  /** 活跃画布列表（结构导航器用） */
  const canvasList = computed(() => {
    const value = doc.value;
    if (!value) return [] as StudioCanvas[];
    return activeCanvases(value.canvases ?? []);
  });

  /** 文件夹列表（结构导航器分组用；文档 17 C9） */
  const folderList = computed(() => {
    const value = doc.value;
    if (!value?.folders) return [] as StudioFolder[];
    return [...value.folders].sort((a, b) => a.sortOrder - b.sortOrder);
  });

  const currentCanvas = computed<StudioCanvas | null>(() => {
    const value = doc.value;
    if (!value) return null;
    return findCanvas(value, value.currentCanvasId);
  });

  /**
   * 几何判据快照：逐字段比对（不求和、不拼字符串）。
   * 节点对象可能被就地改写，所以存的是值而不是引用 —— 与 CanvasDom.sameCullGeometry 同一口径。
   */
  let geometrySnapshot: {
    pageId: string;
    ids: string[];
    parents: string[];
    flags: number[];
    boxes: number[];
  } | null = null;

  /** 每节点 6 个几何量：left / top / width / height / rotate / zIndex */
  const GEOMETRY_STRIDE = 6;

  /**
   * 当前页几何是否变了（并把快照推进到当前值）。
   * 覆盖索引真正关心的全部输入：节点集合（ids）、位置尺寸（boxes）、层级（zIndex）、
   * 父子关系与隐藏/锁定（hit 索引按 effectiveHidden / selectBlocked 过滤）。
   */
  function geometryChanged(value: StudioDocument): boolean {
    const page = value.pages.find(item => item.id === value.currentPageId);
    const nodes = page?.components ?? [];
    const prev = geometrySnapshot;
    if (prev && prev.pageId === value.currentPageId && prev.ids.length === nodes.length) {
      let same = true;
      for (let i = 0; i < nodes.length; i += 1) {
        const node = nodes[i]!;
        const base = i * GEOMETRY_STRIDE;
        const flag = (node.hidden ? 1 : 0) | (node.locked ? 2 : 0);
        if (
          prev.ids[i] !== node.id ||
          prev.parents[i] !== (node.parentId ?? '') ||
          prev.flags[i] !== flag ||
          prev.boxes[base] !== node.left ||
          prev.boxes[base + 1] !== node.top ||
          prev.boxes[base + 2] !== node.width ||
          prev.boxes[base + 3] !== node.height ||
          prev.boxes[base + 4] !== (node.rotate ?? 0) ||
          prev.boxes[base + 5] !== node.zIndex
        ) {
          same = false;
          break;
        }
      }
      if (same) return false;
    }
    const ids: string[] = Array.from({ length: nodes.length });
    const parents: string[] = Array.from({ length: nodes.length });
    const flags: number[] = Array.from({ length: nodes.length });
    const boxes: number[] = Array.from({ length: nodes.length * GEOMETRY_STRIDE });
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i]!;
      const base = i * GEOMETRY_STRIDE;
      ids[i] = node.id;
      parents[i] = node.parentId ?? '';
      flags[i] = (node.hidden ? 1 : 0) | (node.locked ? 2 : 0);
      boxes[base] = node.left;
      boxes[base + 1] = node.top;
      boxes[base + 2] = node.width;
      boxes[base + 3] = node.height;
      boxes[base + 4] = node.rotate ?? 0;
      boxes[base + 5] = node.zIndex;
    }
    geometrySnapshot = {
      pageId: value.currentPageId,
      ids,
      parents,
      flags,
      boxes
    };
    return true;
  }

  /** 库相关整表字段的引用快照：组件库 / Token / 文本样式 / 数据源 / 项目变量 */
  let libraryRefs: {
    defs: unknown;
    sets: unknown;
    tokens: unknown;
    textStyles: unknown;
    dataSources: unknown;
    variables: unknown;
  } | null = null;

  function libraryChanged(value: StudioDocument): boolean {
    const next = {
      defs: value.componentDefs,
      sets: value.componentSets,
      tokens: value.tokenCollections,
      textStyles: value.textStyles,
      dataSources: value.dataSources,
      variables: value.variables
    };
    const prev = libraryRefs;
    libraryRefs = next;
    if (!prev) return true;
    return (
      prev.defs !== next.defs ||
      prev.sets !== next.sets ||
      prev.tokens !== next.tokens ||
      prev.textStyles !== next.textStyles ||
      prev.dataSources !== next.dataSources ||
      prev.variables !== next.variables
    );
  }

  /**
   * 显式通知一次结构性变更，所有改动了数据的动作末尾都必须调用。
   * 对外也导出：缩放与平移由 stores/viewport.ts 改写页面的 view 字段，同样需要触发重渲染并让自动保存落库。
   * 20260917-chenweihua: 除 version 自增，这里还把 doc 浅拷贝后重新赋值 —— doc 是 shallowRef，只改内部字段
   * （push 组件、切 currentPageId、平移缩放改 view）不会触发响应，doc 派生的 computed 全部不重算，
   * 表现为「数据确实加了，但界面上什么都没有、也不报错」；浅拷贝成新对象让它们一次性失效。
   * 拷贝的只是文档对象的字段，pages 数组仍是同一引用，没有复制任何节点数据。
   *
   * 20261214-chenweihua（优化清单 B1 / P0-1）：version 语义不变（128 处调用点全部照旧），
   * 额外推进三路独立信号 —— 几何 / 外观 / 库。空间索引只认几何，节点缓存只认自己那份。
   */
  function markStruct() {
    version.value += 1;
    const current = doc.value;
    if (!current) return;
    doc.value = { ...current };
    const geometryMoved = geometryChanged(current);
    const libraryTouched = libraryChanged(current);
    if (libraryTouched) libraryVersion.value += 1;
    // 库变了也必须重建索引：实例的虚拟子节点几何来自主组件定义，页面节点本身没动，
    // 但裁剪索引与命中索引里是展开后的那份。宁可多建一次，不能漏判。20261214-chenweihua
    if (geometryMoved || libraryTouched) geometryVersion.value += 1;
    appearanceVersion.value += 1;
  }

  /**
   * 把已落在节点上的字段发出去。远程写入期间 emitCollab 自己会停。
   * 值为 undefined 时发 null —— JSON 序列化会丢掉 undefined 键，对端收不到「删掉这个字段」，压实后又被写回来。
   * 20260920-chenweihua / 20260929-chenweihua
   */
  function emitLive(pageId: string, ids: Iterable<string>, keys: readonly string[]) {
    const page = doc.value?.pages.find(item => item.id === pageId);
    if (!page || keys.length === 0) return;
    const want = ids instanceof Set ? ids : new Set(ids);
    if (want.size === 0) return;
    for (const node of page.components) {
      if (!want.has(node.id)) continue;
      const record = node as unknown as Record<string, unknown>;
      const fields: Record<string, unknown> = {};
      for (const key of keys) fields[key] = record[key] ?? null;
      emitCollab('node.patch', pageId, { id: node.id, fields });
    }
  }

  /** 组件库相对落库快照有改动；保存成功后清掉。20260919-chenweihua */
  let libraryDirty = false;

  function markLibraryDirty() {
    libraryDirty = true;
  }

  function takeLibraryDirty(): boolean {
    if (!libraryDirty) return false;
    libraryDirty = false;
    return true;
  }

  /** 只读：多标签对端刷新前判断本机库是否未落库。20260923-chenweihua（P2-T35-02） */
  function isLibraryDirty(): boolean {
    return libraryDirty;
  }

  /**
   * 画板背景（canvas 级）脏画布集合。画布背景落在 studio_canvas.background 独立列，不随页 content 走，
   * 也不能进 libraryJson（那是项目级），故单独记账，由 useDocumentSession 保存时逐画布走 updateCanvas。20261006-chenweihua
   */
  const dirtyCanvasBackgroundIds = new Set<string>();

  function markCanvasBackgroundDirty(canvasId: string) {
    dirtyCanvasBackgroundIds.add(canvasId);
  }

  /** 取走脏画布 id 并清空（保存成功后不必放回；失败由调用方 restore） */
  function takeCanvasBackgroundDirty(): string[] {
    const ids = [...dirtyCanvasBackgroundIds];
    dirtyCanvasBackgroundIds.clear();
    return ids;
  }

  /** 保存失败时把脏标记放回去，等下一轮重试 */
  function restoreCanvasBackgroundDirty(ids: string[]) {
    for (const id of ids) dirtyCanvasBackgroundIds.add(id);
  }

  /** 是否有画布背景未落库（供 hasLocalDirty 判定） */
  function isCanvasBackgroundDirty(): boolean {
    return dirtyCanvasBackgroundIds.size > 0;
  }

  function librarySnapshot(value: StudioDocument): ComponentLibrary {
    const canvasMap = collectCanvasWorkspaceBackground(value.canvases);
    const pageFlags = collectPageFlags(value.pages);
    return {
      defs: cloneValue(value.componentDefs ?? []),
      sets: cloneValue(value.componentSets ?? []),
      tokens: cloneValue(value.tokenCollections ?? []),
      ...(value.variables?.length ? { variables: cloneValue(value.variables) } : {}),
      ...(value.dataSources?.length ? { dataSources: cloneValue(value.dataSources) } : {}),
      ...(value.textStyles?.length ? { textStyles: cloneValue(value.textStyles) } : {}),
      ...(value.workspaceBackground ? { workspaceBackground: value.workspaceBackground } : {}),
      ...(canvasMap ? { canvasWorkspaceBackground: cloneValue(canvasMap) } : {}),
      // 项目/文档级画板背景（「全部页」那一层）；none 不写。20261006-chenweihua
      ...(value.background && value.background.type !== 'none' ? { background: cloneValue(value.background) } : {}),
      // 页级隐藏/锁定/口令标记：studio_page 没有对应列，随库落。20261216-chenweihua
      ...(pageFlags ? { pageFlags } : {})
    };
  }

  function exportLibraryJson(): string {
    const value = doc.value;
    if (!value) return serializeLibrary({ defs: [], sets: [], tokens: [] });
    const canvasMap = collectCanvasWorkspaceBackground(value.canvases);
    const pageFlags = collectPageFlags(value.pages);
    return serializeLibrary({
      defs: value.componentDefs ?? [],
      sets: value.componentSets ?? [],
      tokens: value.tokenCollections ?? [],
      ...(value.variables?.length ? { variables: value.variables } : {}),
      ...(value.dataSources?.length ? { dataSources: value.dataSources } : {}),
      ...(value.textStyles?.length ? { textStyles: value.textStyles } : {}),
      ...(value.workspaceBackground ? { workspaceBackground: value.workspaceBackground } : {}),
      ...(canvasMap ? { canvasWorkspaceBackground: canvasMap } : {}),
      // 项目/文档级画板背景（「全部页」那一层）；none 不写。20261006-chenweihua
      ...(value.background && value.background.type !== 'none' ? { background: value.background } : {}),
      // 页级隐藏/锁定/口令标记：studio_page 没有对应列，随库落。20261216-chenweihua
      ...(pageFlags ? { pageFlags } : {})
    });
  }

  /**
   * 用后台项目记录刷新「文档级库字段」（保存后回读用）：只覆盖库相关字段（组件库 / Token / 变量 / 数据源 /
   * 文本样式 / 非画布底色 / 画板背景），不动页与画布树、撤销栈与选中态 —— 这是它与 load() 全量重置的关键区别。
   * 回读方须自行抑制脏标记，避免这里的 markStruct 触发下一轮保存。20261006-chenweihua
   */
  function applyServerLibrary(libraryJson: string | null | undefined) {
    const value = doc.value;
    if (!value) return;
    const library = parseLibrary(libraryJson);
    value.componentDefs = library.defs;
    value.componentSets = library.sets;
    value.tokenCollections = library.tokens;
    if (library.variables?.length) value.variables = library.variables;
    else delete value.variables;
    if (library.dataSources?.length) value.dataSources = library.dataSources;
    else delete value.dataSources;
    if (library.textStyles?.length) value.textStyles = library.textStyles;
    else delete value.textStyles;
    if (library.workspaceBackground) value.workspaceBackground = library.workspaceBackground;
    else delete value.workspaceBackground;
    // 文档级画板背景：后台为准；无则回落到 none（不画背景）
    value.background = library.background ?? { type: 'none' };
    markStruct();
  }

  function componentsHosting(value: StudioDocument, mainNodeId: string): ComponentSchema[] {
    for (const page of value.pages) {
      if (page.components.some(c => c.id === mainNodeId)) return page.components;
    }
    return [];
  }

  /** 组件库主树解析（嵌套展开 / 环检测共用）。20260923-chenweihua */
  function resolveMainPageForDef(def: { mainNodeId: string }) {
    const current = doc.value;
    if (!current) return [] as ComponentSchema[];
    return componentsHosting(current, def.mainNodeId);
  }

  /**
   * 若把 childIds 挂到 parentId 下会成组件环，返回提示并 flash；否则 null。
   * 20260923-chenweihua
   */
  function blockIfNestCycle(childIds: readonly string[], parentId: string): string | null {
    const current = doc.value;
    const page = currentPage.value;
    if (!current || !page) return null;
    const library = ensureLibrary(current);
    for (const childId of childIds) {
      const child = page.components.find(c => c.id === childId);
      if (!child) continue;
      const msg = nestCycleMessage(library, page.components, child, parentId, resolveMainPageForDef);
      if (msg) {
        flashComponentNotice(msg);
        return msg;
      }
    }
    return null;
  }

  /**
   * 同步组件定义名 + 仍用旧名的实例壳（主节点由调用方已改可不重复）。
   * 20260923-chenweihua
   */
  function applyComponentRenameSync(
    current: StudioDocument,
    def: { id: string; name: string; updatedAt: number; mainNodeId: string },
    oldName: string,
    nextName: string
  ): void {
    def.name = nextName;
    def.updatedAt = Date.now();
    for (const page of current.pages) {
      for (const n of page.components) {
        if (n.id === def.mainNodeId && n.name === oldName) n.name = nextName;
        if (n.componentId === def.id && n.name === oldName) n.name = nextName;
      }
    }
    markLibraryDirty();
    clearExpandCache();
  }

  /**
   * 重命名组件定义，并联动仍跟随旧名的实例（文档 11 §7.63）。
   * 20260923-chenweihua
   */
  function renameComponentDef(defId: string, name: string): boolean {
    const next = name.trim();
    if (!next) return false;
    const value = doc.value;
    if (!value) return false;
    const libraryBefore = librarySnapshot(value);
    let changed = false;
    runUndoable(
      '重命名组件',
      () => {
        const current = doc.value;
        if (!current) return false;
        const def = (current.componentDefs ?? []).find(d => d.id === defId);
        if (!def || def.name === next) return false;
        const old = def.name;
        applyComponentRenameSync(current, def, old, next);
        markStruct();
        changed = true;
        return true;
      },
      { libraryBefore }
    );
    return changed;
  }

  /**
   * 改动的节点若落在某主组件子树内，则 bump structureVersion 并清展开缓存，保证实例跟主外观同步。
   * 20260919-chenweihua
   */
  function touchMainsContaining(ids: readonly string[]) {
    const current = doc.value;
    if (!current?.componentDefs?.length || ids.length === 0) return;
    const idSet = new Set(ids);
    let dirty = false;
    for (const def of current.componentDefs) {
      const host = componentsHosting(current, def.mainNodeId);
      if (host.length === 0) continue;
      const subtree = collectSubtree(host, def.mainNodeId);
      if (!subtree.some(n => idSet.has(n.id))) continue;
      bumpStructureVersion(def);
      dirty = true;
    }
    if (dirty) markLibraryDirty();
  }

  /**
   * 插件写入先攒着，commit / 停止时合成一条「插件」历史（文档 07 §5.4）；用户自己的操作进来前先落账，两边撤销互不吞。
   * 20260919-chenweihua
   */
  let pluginMute = 0;
  let pluginTx: {
    pageId: string;
    before: PageEditSnapshot;
    dirty: boolean;
  } | null = null;

  /** 页面编辑快照（含页面事件/变量，保证撤销可还原）。20260923-chenweihua */
  function snapPage(page: StudioPage): PageEditSnapshot {
    return snapshotPageEdit(page.components, page.background, page.guides ?? [], page.comments ?? [], {
      events: page.events ?? [],
      variables: page.variables ?? [],
      breakpoints: page.breakpoints ?? [],
      activeBreakpointId: page.activeBreakpointId ?? ''
    });
  }

  /**
   * 一次提交的「改后」快照：以改前那份快照做结构共享，只深拷真正变了的节点。
   *
   * 20261214-chenweihua（优化清单 C1 / P0-2）：runUndoable 原先改前改后各做一次整页深拷贝
   * （一次编辑两份整档对象图），而绝大多数提交只动一两个节点。现在：
   *   - 改前仍是一次整页深拷贝（撤销必须有一份完整基线，不能省）；
   *   - 改后逐节点深等比较，内容相同的直接复用改前那份拷贝，只有变了的节点才 clone。
   * 结果与「整页深拷贝」逐字段一致（撤销/重做结果不变），分配量随改动节点数而不是页面大小增长。
   */
  function snapPageShared(page: StudioPage, before: PageEditSnapshot): PageEditSnapshot {
    return snapshotPageEditShared(before, {
      components: page.components,
      background: page.background,
      guides: page.guides ?? [],
      comments: page.comments ?? [],
      events: page.events ?? [],
      variables: page.variables ?? [],
      breakpoints: page.breakpoints ?? [],
      activeBreakpointId: page.activeBreakpointId ?? ''
    });
  }

  function sealPluginTx(): boolean {
    const held = pluginTx;
    pluginTx = null;
    if (!held?.dirty) return false;
    const value = doc.value;
    const page = value?.pages.find(item => item.id === held.pageId);
    if (!value || !page) return false;
    // 与 runUndoable 同口径：改后快照复用改前那份，只深拷变了的节点。20261214-chenweihua
    const after = snapPageShared(page, held.before);
    useHistoryStore().push({ label: '插件', pageId: held.pageId, before: held.before, after }, { merge: false });
    return true;
  }

  function beginPluginTx() {
    const page = currentPage.value;
    if (!page) return;
    if (pluginTx && pluginTx.pageId !== page.id) sealPluginTx();
    if (pluginTx) return;
    pluginTx = {
      pageId: page.id,
      before: snapPage(page),
      dirty: false
    };
  }

  /** 插件 API 的写操作走这里，避免一次重命名打满撤销栈。 */
  function runPluginMutate(mutate: () => void) {
    beginPluginTx();
    pluginMute += 1;
    try {
      mutate();
    } finally {
      pluginMute -= 1;
    }
  }

  /** 会话 commit 或停止时调用。没有实际改动返回 false。 */
  function commitPluginEdits(): boolean {
    return sealPluginTx();
  }

  /**
   * 写入守卫：这次改动要不要被拒，远程回放不拦。
   * 两个维度：1. 协作角色 —— 查看者不能改，评论者只能改评论（collabAllows，见 core/collab/role.ts）；
   * 2. 页面占用 —— 本页正被他人编辑时不写（见 core/collab/bus 的 isCollabPageReadonly）。
   *
   * @param kind 写的是内容还是评论。评论不参与页占用判定。
   * @param pageId 目标页 id；必须由调用方显式传入真正要写的那一页，缺省才回退到 currentPage ——
   *   currentPage 是「用户当前看的页」，两者在撤销、跨页批改等场景下并不相同，用它判守卫会看着守住了实际放行。
   *   20261006-chenweihua
   */
  function blockedLocal(kind: 'content' | 'comment' = 'content', pageId?: string) {
    if (isCollabApplying()) return false;
    if (!collabAllows(collabRole.value, kind)) return true;
    if (kind !== 'content') return false;
    const target = pageId ?? currentPage.value?.id;
    return isCollabPageReadonly(target);
  }

  /**
   * applyPageEdit 最近一次失败的原因，供调用方区分处置：两类失败必须区别对待 ——「页不存在」应跳过该条目继续弹栈，
   * 「被只读守卫拒绝」必须中止并把条目放回，否则整条撤销栈会被静默丢弃（条目既没进 future 也没回 past）。
   * 用字符串标志而不是返回联合类型，是为了不改动既有 boolean 契约。每次调用都会覆写，读取方须在同一次调用后立刻读。
   * 20261006-chenweihua
   */
  const pageEditBlockedReason = ref<'readonly' | ''>('');

  /**
   * 当前页在编辑器里是否应呈「只读禁用态」——只给 UI 出结论，不参与写入判定。
   *
   * 三个来源与 blockedLocal 的拦截口径一一对应：协作角色无内容写权限、本页被他人占用、本页被自己锁定。
   * 刻意不复用 blockedLocal：它在「正在回放远程改动」时返回 false（那一次是合法写入），
   * UI 若跟着这个瞬时值翻转，禁用态会闪。
   * 此前 UI 拿不到这个结论，才出现「横幅说本页暂不能编辑，画布却照选照拖、保存还回『已保存到服务器』」。
   * 20261216-chenweihua
   */
  const currentPageReadonly = computed(() => {
    // 直接查 doc 而不是取 currentPage：markStruct 只换 doc 外层对象，页面实例仍是同一个引用，
    // currentPage 重算后 Vue 判定「值没变」就不向下通知，locked 翻转会被卡在旧值上
    // —— 症状是「锁了页，画布照样能改」，且全程不报错。同 orderedComponents 的注释。
    const value = doc.value;
    const page = value ? value.pages.find(item => item.id === value.currentPageId) : null;
    if (!page) return false;
    if (page.locked) return true;
    if (!collabAllows(collabRole.value, 'content')) return true;
    return isCollabPageReadonly(page.id);
  });

  /**
   * 锁定页被拦下时的显式提示。
   *
   * 拦截本身早已存在（runUndoable / applyPageEdit 对 page.locked 直接早退），问题出在「静默」：
   * 拖完松手、改完属性面板，画面看着像生效了，数据其实没动，于是反复重试也摸不着原因。
   * 这里只补一句原因，不改任何拦截条件。
   * 节流 1.5s：一次操作会连碰多个写入口（提交几何、面板回写、undo 步进…），
   * 不节流就会瞬间叠出一串一模一样的提示。
   * 20261216-chenweihua
   */
  let pageLockNoticeAt = 0;
  function notifyPageLocked() {
    const now = Date.now();
    if (now - pageLockNoticeAt < 1500) return;
    pageLockNoticeAt = now;
    if (typeof window === 'undefined') return;
    window.$message?.warning('页面已锁定，无法操作，请先解锁。');
  }

  /**
   * 可撤销写入的统一出口（文档 14）。
   * 先拍 before 快照 → 执行变更 → 拍 after → 推入 history。
   * mutate 返回 false 表示无实际改动，不入栈。
   */
  function runUndoable(
    label: string,
    mutate: () => boolean,
    options?: {
      documentBackgroundBefore?: CanvasBackground;
      libraryBefore?: ComponentLibrary;
      merge?: boolean;
      collabKind?: 'content' | 'comment';
    }
  ) {
    if (blockedLocal(options?.collabKind ?? 'content')) return;
    if (pluginMute > 0) {
      const changed = mutate();
      if (changed && pluginTx) pluginTx.dirty = true;
      return;
    }
    if (pluginTx) sealPluginTx();
    const value = doc.value;
    const page = currentPage.value;
    if (!value || !page) {
      mutate();
      return;
    }
    // 页锁定：本页所有可撤销写入一律不落。刻意放在 blockedLocal 之后 ——
    // 协同只读是「别人在改」，锁定是「我自己不让改」，两者共用同一条早退通路，
    // 但锁定不进 blockedLocal：那里还被建页/改名/排序复用，页锁了仍要能改名和解锁。
    // 20261216-chenweihua
    if (page.locked) {
      notifyPageLocked();
      return;
    }
    const pageId = page.id;
    const before = snapPage(page);
    const changed = mutate();
    if (!changed) return;
    const pageAfter = value.pages.find(item => item.id === pageId);
    if (!pageAfter) return;
    const after = snapPageShared(pageAfter, before);
    const documentBackground =
      options?.documentBackgroundBefore !== undefined
        ? {
            before: options.documentBackgroundBefore,
            after: cloneValue(value.background)
          }
        : undefined;
    const componentLibrary =
      options?.libraryBefore !== undefined
        ? { before: options.libraryBefore, after: librarySnapshot(value) }
        : undefined;
    useHistoryStore().push(
      { label, pageId, before, after, documentBackground, componentLibrary },
      { merge: options?.merge }
    );
  }

  /**
   * 静默应用历史快照（undo/redo 专用）。不再入栈。
   * 协作侧发字段级反向操作，不发整页 components。
   * 目标页不存在时返回 false，由调用方跳过该条目。
   * 20260920-chenweihua
   */
  function applyPageEdit(
    pageId: string,
    snapshot: PageEditSnapshot,
    documentBackground?: CanvasBackground,
    library?: ComponentLibrary
  ): boolean {
    // 只读守卫不能漏在这里：本函数绕过 runUndoable（不入栈、不查角色），
    // 只补它的话，页面被占用时按 Ctrl+Z 仍会把文档回滚 —— 而那次回滚直接覆盖
    // components 且不进历史栈，用户无法再撤销回来。
    // 必须传 pageId 而不是让它回退到 currentPage：撤销条目的 pageId 与用户当前
    // 看的页可以不同（history 是跨页的），用当前页判会守错对象。20261006-chenweihua
    if (blockedLocal('content', pageId)) {
      pageEditBlockedReason.value = 'readonly';
      return false;
    }
    pageEditBlockedReason.value = '';
    const value = doc.value;
    if (!value) return false;
    const page = value.pages.find(item => item.id === pageId);
    if (!page) return false;
    // 锁定页同样不给回滚：理由与只读一致（调用方据此中止弹栈，条目留在原地）。20261216-chenweihua
    if (page.locked) {
      pageEditBlockedReason.value = 'readonly';
      notifyPageLocked();
      return false;
    }
    const fromSnap = snapPage(page);
    page.components = cloneValue(snapshot.components);
    page.background = snapshot.background === null ? null : cloneValue(snapshot.background);
    page.guides = cloneValue(snapshot.guides ?? []);
    if (snapshot.comments) page.comments = cloneValue(snapshot.comments);
    // 旧快照无 events/variables 字段时不碰，避免误清空。20260923-chenweihua
    if (snapshot.events !== undefined) {
      if (snapshot.events.length === 0) delete page.events;
      else page.events = cloneValue(snapshot.events);
    }
    if (snapshot.variables !== undefined) {
      if (snapshot.variables.length === 0) delete page.variables;
      else page.variables = cloneValue(snapshot.variables);
    }
    // 断点：旧快照无字段不碰。20260923-chenweihua（P2-T34-01）
    if (snapshot.breakpoints !== undefined) {
      if (snapshot.breakpoints.length === 0) delete page.breakpoints;
      else page.breakpoints = cloneValue(snapshot.breakpoints);
    }
    if (snapshot.activeBreakpointId !== undefined) {
      if (!snapshot.activeBreakpointId) delete page.activeBreakpointId;
      else page.activeBreakpointId = snapshot.activeBreakpointId;
    }
    if (documentBackground !== undefined) {
      value.background = cloneValue(documentBackground);
    }
    if (library) {
      value.componentDefs = cloneValue(library.defs);
      value.componentSets = cloneValue(library.sets);
      value.tokenCollections = cloneValue(library.tokens ?? []);
      if (library.variables?.length) value.variables = cloneValue(library.variables);
      else delete value.variables;
      if (library.dataSources?.length) value.dataSources = cloneValue(library.dataSources);
      else delete value.dataSources;
      if (library.textStyles?.length) value.textStyles = cloneValue(library.textStyles);
      else delete value.textStyles;
      if (library.workspaceBackground) value.workspaceBackground = library.workspaceBackground;
      else delete value.workspaceBackground;
      applyCanvasWorkspaceBackgroundMap(value.canvases ?? [], library.canvasWorkspaceBackground);
      markLibraryDirty();
      clearExpandCache();
    }
    if (value.currentPageId !== pageId) value.currentPageId = pageId;
    markStruct();
    const toSnap = snapPage(page);
    for (const op of reverseCollabOps(fromSnap, toSnap)) {
      emitCollab(op.kind, pageId, op.payload);
    }
    return true;
  }

  function findComponent(id: string): ComponentSchema | null {
    return componentById.value.get(id) ?? null;
  }

  /** 按选中 id 批量取节点，顺序与 ids 一致；缺省跳过。O(k) */
  function getComponentsByIds(ids: readonly string[]): ComponentSchema[] {
    if (ids.length === 0) return [];
    const map = componentById.value;
    const out: ComponentSchema[] = [];
    for (const id of ids) {
      const node = map.get(id);
      if (node) out.push(node);
    }
    return out;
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
    if (!Array.isArray(incoming.componentDefs)) incoming.componentDefs = [];
    if (!Array.isArray(incoming.componentSets)) incoming.componentSets = [];
    if (!Array.isArray(incoming.tokenCollections)) incoming.tokenCollections = [];
    // 内置变量集合缺省补齐；已有同 id 不覆盖用户改值
    if (!incoming.tokenCollections.some(c => c.id === BUILTIN_COLLECTION_ID)) {
      incoming.tokenCollections = [builtinTokenCollection(), ...incoming.tokenCollections];
    }
    doc.value = incoming;
    pageRevisions.value = { ...payload.pageRevisions };
    canvasRevisions.value = { ...payload.canvasRevisions };
    projectRevision.value = payload.projectRevision ?? 0;
    useHistoryStore().clear();
    clearExpandCache();
    clearTokenCache();
    resetSpacingIndexCache();
    markStruct();
  }

  function reset() {
    doc.value = null;
    pageRevisions.value = {};
    canvasRevisions.value = {};
    projectRevision.value = 0;
    libraryDirty = false;
    clearExpandCache();
    clearTokenCache();
    resetSpacingIndexCache();
    useHistoryStore().clear();
    // 清场后签名快照必须作废：否则重新载入同一项目时几何「看起来没变」，索引不会重建。20261214-chenweihua
    geometrySnapshot = null;
    libraryRefs = null;
    orderedCache = null;
    displayCache = null;
    geometryVersion.value += 1;
    libraryVersion.value += 1;
    version.value += 1;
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
    // 换页后旧池指纹可能撞上新页同几何，清掉间距索引缓存。20260922-chenweihua
    resetSpacingIndexCache();
    markStruct();
  }

  /**
   * 把详情记录写进页壳（懒加载水合）。已 contentReady 则跳过。
   * 20260924-chenweihua（D19.14）
   */
  function hydratePageFromRecord(pageId: string, record: StudioPageRecord, heal?: DocumentHealStats): boolean {
    const value = doc.value;
    if (!value) return false;
    const page = value.pages.find(p => p.id === pageId);
    if (!page) return false;
    if (page.contentReady !== false) return true;
    applyPageRecordContent(page, record, heal);
    // 画布树内嵌 pages 与 flat pages 通常同源；若曾拆开则补写嵌套引用
    const canvas = findCanvas(value, page.canvasId);
    if (canvas) {
      const nested = canvas.pages.find(p => p.id === pageId);
      if (nested && nested !== page) applyPageRecordContent(nested, record);
    }
    pageRevisions.value = { ...pageRevisions.value, [pageId]: record.revision };
    markStruct();
    return true;
  }

  /**
   * 用服务器记录强制覆盖页内容。与 hydratePageFromRecord 的区别：不要求 contentReady === false，
   * 已就绪的页也会被覆盖 —— 供「切页放弃未保存修改」把该页回滚到服务器基线，
   * 避免内存里留着「看起来还在、刷新就没」的假改动。20261009
   */
  function revertPageFromRecord(pageId: string, record: StudioPageRecord, heal?: DocumentHealStats): boolean {
    const value = doc.value;
    if (!value) return false;
    const page = value.pages.find(p => p.id === pageId);
    if (!page) return false;
    applyPageRecordContent(page, record, heal);
    // 画布树内嵌 pages 与 flat pages 通常同源；若曾拆开则补写嵌套引用
    const canvas = findCanvas(value, page.canvasId);
    if (canvas) {
      const nested = canvas.pages.find(p => p.id === pageId);
      if (nested && nested !== page) applyPageRecordContent(nested, record);
    }
    pageRevisions.value = { ...pageRevisions.value, [pageId]: record.revision };
    markStruct();
    return true;
  }

  /**
   * 切换画布：进该画布首页，同步世界尺寸。无页则拒绝切换（避免 currentPage 挂在他画布）。
   * 不进撤销栈（文档 17）。20260918-chenweihua
   */
  function setCurrentCanvas(canvasId: string) {
    const value = doc.value;
    if (!value || value.currentCanvasId === canvasId) return;
    const canvas = findCanvas(value, canvasId);
    if (!canvas || canvas.pages.length === 0) return;
    value.currentCanvasId = canvasId;
    value.width = canvas.width;
    value.height = canvas.height;
    value.currentPageId = canvas.pages[0].id;
    resetSpacingIndexCache();
    markStruct();
  }

  /**
   * 挂入已落库首页的新画布（须带 revision，禁止幽灵页毒化自动保存）。
   * options.id 有值时用服务端雪花 id（HTTP 新建）；否则本地造 id（单测）。
   * 返回新画布 id。不进撤销栈。20260918-chenweihua
   */
  function addCanvasWithPage(
    page: StudioPage,
    revision: number,
    options?: {
      name?: string;
      id?: string;
      width?: number;
      height?: number;
      sortOrder?: number;
      canvasRevision?: number;
    }
  ): string | null {
    const value = doc.value;
    if (!value) return null;
    ensureDocumentCanvasTree(value);
    if (value.pages.some(item => item.id === page.id)) return null;
    if (options?.id && value.canvases.some(c => c.id === options.id)) return null;
    const order =
      options?.sortOrder ?? activeCanvases(value.canvases).reduce((m, c) => Math.max(m, c.sortOrder), 0) + 1;
    const width = options?.width ?? (value.width || 1440);
    const height = options?.height ?? (value.height || 900);
    const canvas = createCanvas(
      options?.name?.trim() || `画布 ${order}`,
      { width, height },
      {
        id: options?.id,
        sortOrder: order
      }
    );
    page.canvasId = canvas.id;
    page.sortOrder = 0;
    canvas.pages.push(page);
    value.canvases.push(canvas);
    syncFlatPages(value);
    value.currentCanvasId = canvas.id;
    value.currentPageId = page.id;
    value.width = canvas.width;
    value.height = canvas.height;
    pageRevisions.value = { ...pageRevisions.value, [page.id]: revision };
    if (options?.canvasRevision !== undefined) {
      canvasRevisions.value = {
        ...canvasRevisions.value,
        [canvas.id]: options.canvasRevision
      };
    }
    markStruct();
    return canvas.id;
  }

  /** @deprecated 易产无 revision 幽灵页；请用 addCanvasWithPage。保留仅供单测造数 */
  function addCanvas(name?: string): string | null {
    const value = doc.value;
    if (!value) return null;
    const page = createPage('页面 1', '', 0);
    // revision 0：可保存路径若后端接受；会话层对 undefined 才跳过，0 可走保存
    return addCanvasWithPage(page, 0, { name });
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

  /**
   * 重命名项目（编辑器内存名）。不进撤销栈；持久化由调用方 updateProject。
   * 20260918-chenweihua
   */
  function renameProject(name: string): boolean {
    const value = doc.value;
    const next = name.trim();
    if (!value || !next || value.name === next) return false;
    value.name = next;
    markStruct();
    return true;
  }

  /**
   * 写入项目封面 URL（studio_project.cover_url 的本地镜像）。
   *
   * 不进撤销栈、不 markStruct：封面是派生展示数据，由 updateProject 单独落库
   * （见 composables/useDocumentSession.ts 的 persistProjectCover），
   * 若在这里标脏会触发一轮与封面无关的内容保存。20261006-chenweihua
   */
  function setProjectCover(url: string): void {
    const value = doc.value;
    if (!value || value.thumbnail === url) return;
    value.thumbnail = url;
  }

  /**
   * 本地挂入文件夹（已落库）。不进撤销栈。文档 17 C9。
   * 20260918-chenweihua
   */
  function addFolder(folder: { id: string; name: string; sortOrder?: number }): boolean {
    const value = doc.value;
    if (!value) return false;
    if (!Array.isArray(value.folders)) value.folders = [];
    if (value.folders.some(f => f.id === folder.id)) return false;
    const order = folder.sortOrder ?? value.folders.reduce((m, f) => Math.max(m, f.sortOrder), -1) + 1;
    value.folders.push({
      id: folder.id,
      name: folder.name.trim() || '文件夹',
      sortOrder: order
    });
    markStruct();
    return true;
  }

  /** 重命名文件夹。不进撤销栈。 */
  function renameFolder(folderId: string, name: string): boolean {
    const value = doc.value;
    if (!value?.folders) return false;
    const folder = value.folders.find(f => f.id === folderId);
    const next = name.trim();
    if (!folder || !next || folder.name === next) return false;
    folder.name = next;
    markStruct();
    return true;
  }

  /**
   * 删文件夹：夹内画布回根，再移除夹。不进撤销栈。
   * 与后端 deleteByIds 口径一致。
   */
  function removeFolder(folderId: string): boolean {
    const value = doc.value;
    if (!value?.folders) return false;
    const idx = value.folders.findIndex(f => f.id === folderId);
    if (idx < 0) return false;
    for (const canvas of value.canvases) {
      if (canvas.folderId === folderId) canvas.folderId = null;
    }
    value.folders.splice(idx, 1);
    markStruct();
    return true;
  }

  /** 画布移入/移出文件夹；folderId=null 回根。不进撤销栈。 */
  function setCanvasFolder(canvasId: string, folderId: string | null): boolean {
    const value = doc.value;
    if (!value) return false;
    const canvas = value.canvases.find(c => c.id === canvasId);
    if (!canvas) return false;
    if (folderId !== null && !value.folders?.some(f => f.id === folderId)) return false;
    if (canvas.folderId === folderId) return false;
    canvas.folderId = folderId;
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
   * 软进回收站（写 deletedAt）。至少留一张活跃画布。不进撤销栈。
   * 20260918-chenweihua
   */
  function softDeleteCanvases(ids: string[]): boolean {
    const value = doc.value;
    if (!value || ids.length === 0) return false;
    const active = activeCanvases(value.canvases);
    if (active.length - ids.length < 1) return false;
    const removing = new Set(ids);
    const now = Date.now();
    let changed = false;
    for (const canvas of value.canvases) {
      if (removing.has(canvas.id) && (canvas.deletedAt === null || canvas.deletedAt === undefined)) {
        canvas.deletedAt = now;
        changed = true;
      }
    }
    if (!changed) return false;
    syncFlatPages(value);
    if (removing.has(value.currentCanvasId)) {
      const next = activeCanvases(value.canvases)[0];
      if (next) {
        value.currentCanvasId = next.id;
        value.width = next.width;
        value.height = next.height;
        value.currentPageId = next.pages[0]?.id ?? '';
      }
    }
    markStruct();
    return true;
  }

  /**
   * 从回收站恢复。不进撤销栈。20260918-chenweihua
   */
  function restoreCanvasesLocal(ids: string[]): boolean {
    const value = doc.value;
    if (!value || ids.length === 0) return false;
    const restoring = new Set(ids);
    let changed = false;
    for (const canvas of value.canvases) {
      if (restoring.has(canvas.id) && canvas.deletedAt !== null && canvas.deletedAt !== undefined) {
        canvas.deletedAt = null;
        changed = true;
      }
    }
    if (!changed) return false;
    syncFlatPages(value);
    markStruct();
    return true;
  }

  /**
   * 彻底移除画布（回收站 purge 后）。连带清页 revision。不进撤销栈。
   * 20260918-chenweihua
   */
  function purgeCanvasesLocal(ids: string[]): boolean {
    const value = doc.value;
    if (!value || ids.length === 0) return false;
    const removing = new Set(ids);
    const before = value.canvases.length;
    const pageIdSet = new Set<string>();
    for (const canvas of value.canvases) {
      if (removing.has(canvas.id)) {
        for (const page of canvas.pages) pageIdSet.add(page.id);
      }
    }
    value.canvases = value.canvases.filter(c => !removing.has(c.id));
    if (value.canvases.length === before) return false;
    syncFlatPages(value);
    pageRevisions.value = Object.fromEntries(Object.entries(pageRevisions.value).filter(([id]) => !pageIdSet.has(id)));
    canvasRevisions.value = Object.fromEntries(
      Object.entries(canvasRevisions.value).filter(([id]) => !removing.has(id))
    );
    if (removing.has(value.currentCanvasId)) {
      const next = activeCanvases(value.canvases)[0];
      value.currentCanvasId = next?.id ?? '';
      value.width = next?.width ?? value.width;
      value.height = next?.height ?? value.height;
      value.currentPageId = next?.pages[0]?.id ?? '';
    }
    markStruct();
    return true;
  }

  /**
   * 把回收站记录挂回文档树（本地尚无该画布时）。
   * 20260918-chenweihua
   */
  function upsertTrashCanvas(canvas: StudioCanvas, canvasRevision?: number) {
    const value = doc.value;
    if (!value) return;
    const existing = value.canvases.find(c => c.id === canvas.id);
    if (existing) {
      Object.assign(existing, canvas);
    } else {
      value.canvases.push(canvas);
    }
    if (canvasRevision !== undefined) {
      canvasRevisions.value = {
        ...canvasRevisions.value,
        [canvas.id]: canvasRevision
      };
    }
    syncFlatPages(value);
    markStruct();
  }

  /**
   * 把已在仓储建好的页面挂进本地文档（U2）。
   * 必须带独立 page.id；挂到 page.canvasId（必填有效）或当前画布；同步扁平 pages。
   * 20260918-chenweihua: 拒绝空 id；强制写入 canvasId，保证页→画布从属。
   */
  function addPage(page: StudioPage, revision: number) {
    if (blockedLocal()) return;
    const value = doc.value;
    if (!value) return;
    if (!page.id) return;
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
    emitCollab('page.upsert', '', { page });
  }

  /**
   * 重命名页面。不进撤销栈（与画布改名一致）；持久化由调用方 savePage。
   * 20260918-chenweihua
   */
  function renamePage(pageId: string, name: string): boolean {
    if (blockedLocal()) return false;
    const value = doc.value;
    if (!value) return false;
    const page = value.pages.find(item => item.id === pageId);
    const next = name.trim();
    if (!page || !next || page.name === next) return false;
    page.name = next;
    markStruct();
    emitCollab('page.patch', pageId, { fields: { name: next } });
    return true;
  }

  /**
   * 设置页级访问标记（隐藏 / 锁定 / 口令摘要）。不进撤销栈 —— 与改名同属页面元数据，
   * 混进历史栈会让「解锁」变成一次可撤销的文档写入，语义混乱。
   *
   * 落库走 libraryJson.pageFlags：只标库脏（markLibraryDirty），不碰 studio_page 任何列。
   * 口令摘要由调用方算好传入，明文不进 store、不进历史、不发协同。
   * 不发 emitCollab：标记不在页内容里，对端的 page.patch 认不下来；对端重开项目即同步。
   * 20261216-chenweihua
   */
  function setPageAccessFlags(pageId: string, patch: PageAccessFlags): boolean {
    const value = doc.value;
    if (!value) return false;
    const page = value.pages.find(item => item.id === pageId);
    if (!page) return false;
    // 逐键判定，缺键 = 不动：右键菜单是「只改一项」，若把缺省当成清空，
    // 隐藏一页就会顺手把口令和锁定一起抹掉。20261216-chenweihua
    const hidden = patch.hidden === undefined ? Boolean(page.hidden) : patch.hidden === true;
    const locked = patch.locked === undefined ? Boolean(page.locked) : patch.locked === true;
    const accessHash =
      patch.accessHash === undefined
        ? page.accessHash
        : typeof patch.accessHash === 'string' && patch.accessHash
          ? patch.accessHash
          : undefined;
    if (Boolean(page.hidden) === hidden && Boolean(page.locked) === locked && page.accessHash === accessHash) {
      return false;
    }
    // 关掉就抹键，不留 hidden:false 这种脏字段（序列化按真值判定，留键只会白白撑大 JSON）
    if (hidden) page.hidden = true;
    else delete page.hidden;
    if (locked) page.locked = true;
    else delete page.locked;
    if (accessHash) page.accessHash = accessHash;
    else delete page.accessHash;
    markStruct();
    markLibraryDirty();
    return true;
  }

  /**
   * 软进回收站（写 deletedAt）。画布内至少留一活跃页。不进撤销栈。
   * 20260922-chenweihua
   */
  function softDeletePages(ids: string[]): boolean {
    if (blockedLocal()) return false;
    const value = doc.value;
    if (!value || ids.length === 0) return false;
    ensureDocumentCanvasTree(value);
    const removing = new Set(ids);
    const byCanvas = collectPageRemovalByCanvas(value.pages, removing);
    if (byCanvas.size === 0) return false;
    if (!ensureEachCanvasKeepsActivePage(value, byCanvas)) return false;
    const now = Date.now();
    for (const canvas of value.canvases) {
      for (const page of canvas.pages) {
        if (removing.has(page.id) && isPageAlive(page)) page.deletedAt = now;
      }
    }
    syncFlatPages(value);
    if (removing.has(value.currentPageId)) {
      const canvas = findCanvas(value, value.currentCanvasId);
      const live = canvas?.pages.filter(isPageAlive) ?? [];
      value.currentPageId = live[0]?.id ?? '';
    }
    markStruct();
    for (const id of ids) emitCollab('page.delete', '', { id });
    return true;
  }

  /** 统计待软删页面按画布的分布。20261001-chenweihua */
  function collectPageRemovalByCanvas(pages: StudioPage[], removing: ReadonlySet<string>): Map<string, number> {
    const byCanvas = new Map<string, number>();
    for (const page of pages) {
      if (removing.has(page.id)) {
        byCanvas.set(page.canvasId, (byCanvas.get(page.canvasId) ?? 0) + 1);
      }
    }
    return byCanvas;
  }

  /** 每个受影响画布软删后须至少保留一个活跃页。20261001-chenweihua */
  function ensureEachCanvasKeepsActivePage(value: StudioDocument, byCanvas: ReadonlyMap<string, number>): boolean {
    for (const [canvasId, n] of byCanvas) {
      const canvas = findCanvas(value, canvasId);
      if (!canvas) return false;
      const active = canvas.pages.filter(isPageAlive).length;
      if (active - n < 1) return false;
    }
    return true;
  }

  /**
   * 从回收站恢复页面。不进撤销栈。20260922-chenweihua
   */
  function restorePages(ids: string[]): boolean {
    if (blockedLocal()) return false;
    const value = doc.value;
    if (!value || ids.length === 0) return false;
    ensureDocumentCanvasTree(value);
    const restoring = new Set(ids);
    let hit = false;
    for (const canvas of value.canvases) {
      for (const page of canvas.pages) {
        if (restoring.has(page.id) && !isPageAlive(page)) {
          page.deletedAt = null;
          hit = true;
        }
      }
    }
    if (!hit) return false;
    syncFlatPages(value);
    markStruct();
    return true;
  }

  /**
   * 从文档树移除页面（本地硬删，回收站 purge 后）。画布内至少留一页；切到同画布邻页。
   * 不进撤销栈。20260918-chenweihua
   */
  function removePage(pageId: string): boolean {
    if (blockedLocal()) return false;
    const value = doc.value;
    if (!value) return false;
    ensureDocumentCanvasTree(value);
    const page =
      value.pages.find(item => item.id === pageId) ??
      value.canvases.flatMap(c => c.pages).find(item => item.id === pageId);
    if (!page) return false;
    const canvas =
      findCanvas(value, page.canvasId) ?? value.canvases.find(c => c.pages.some(p => p.id === pageId)) ?? null;
    if (!canvas) return false;
    const liveBefore = canvas.pages.filter(p => isPageAlive(p) || p.id === pageId);
    // purge 已删页时：活页可不含它；硬删活跃页仍要求至少留一
    if (isPageAlive(page) && liveBefore.length <= 1) return false;
    const index = canvas.pages.findIndex(item => item.id === pageId);
    if (index < 0) return false;
    canvas.pages.splice(index, 1);
    syncFlatPages(value);
    const nextRevisions: PageRevisionMap = {};
    for (const [id, rev] of Object.entries(pageRevisions.value)) {
      if (id !== pageId) nextRevisions[id] = rev;
    }
    pageRevisions.value = nextRevisions;
    if (value.currentPageId === pageId) {
      const live = canvas.pages.filter(isPageAlive);
      const fallback = live[Math.min(index, live.length - 1)];
      value.currentPageId = fallback?.id ?? '';
    }
    markStruct();
    emitCollab('page.delete', '', { id: pageId });
    return true;
  }

  /**
   * 把回收站页挂回树（本地尚无该页时）。20260922-chenweihua
   */
  function upsertTrashPage(page: StudioPage, revision: number): boolean {
    if (blockedLocal()) return false;
    const value = doc.value;
    if (!value) return false;
    ensureDocumentCanvasTree(value);
    const existing = value.canvases.flatMap(c => c.pages).find(p => p.id === page.id);
    if (existing) {
      existing.deletedAt = page.deletedAt ?? Date.now();
      existing.name = page.name;
      syncFlatPages(value);
      markStruct();
      return true;
    }
    let canvas = page.canvasId ? value.canvases.find(c => c.id === page.canvasId) : null;
    if (!canvas) canvas = activeCanvases(value.canvases)[0] ?? null;
    if (!canvas) return false;
    page.canvasId = canvas.id;
    page.deletedAt ??= Date.now();
    canvas.pages.push(page);
    pageRevisions.value = { ...pageRevisions.value, [page.id]: revision };
    syncFlatPages(value);
    markStruct();
    return true;
  }

  /**
   * 按 id 序重排某画布内页面 sortOrder。不进撤销栈。
   * 20260918-chenweihua
   */
  function reorderPages(canvasId: string, orderedIds: string[]): boolean {
    const value = doc.value;
    if (!value || orderedIds.length === 0) return false;
    const canvas = findCanvas(value, canvasId);
    if (!canvas) return false;
    const live = canvas.pages.filter(isPageAlive);
    const map = new Map(live.map(p => [p.id, p]));
    if (orderedIds.length !== map.size) return false;
    let changed = false;
    orderedIds.forEach((id, index) => {
      const page = map.get(id);
      if (!page || page.sortOrder === index) return;
      page.sortOrder = index;
      changed = true;
    });
    if (!changed) return false;
    canvas.pages.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    syncFlatPages(value);
    markStruct();
    return true;
  }

  /**
   * 图层树扁平拖拽落库：改 parentId + 同级 zIndex。进撤销栈。
   * 20260918-chenweihua
   */
  function applyLayerFlatOrder(orderedIds: string[], movedId: string, nestIntoPrev = false): boolean {
    let changed = false;
    runUndoable('图层排序', () => {
      const page = currentPage.value;
      if (!page) return false;
      const moved = page.components.find(c => c.id === movedId);
      if (!moved) return false;
      const oldParent = moved.parentId ?? null;
      const movedIdx = orderedIds.indexOf(movedId);
      const prevId = movedIdx > 0 ? orderedIds[movedIdx - 1] : null;
      const prev = prevId ? page.components.find(c => c.id === prevId) : undefined;
      const nextParent = resolveDragParent(page.components, movedId, {
        prev,
        nestIntoPrev: Boolean(nestIntoPrev)
      });
      if (nextParent && blockIfNestCycle([movedId], nextParent)) return false;
      changed = applyLayerFlatDrag(page.components, orderedIds, {
        movedId,
        nestIntoPrev
      });
      if (changed) {
        const seeds = [movedId];
        if (oldParent) seeds.push(oldParent);
        if (nextParent) seeds.push(nextParent);
        reflowFromIds(page.components, seeds);
        markStruct();
      }
      return changed;
    });
    return changed;
  }

  /**
   * 超出单页素材组件上限时的提示。走编辑器统一的轻提示，不阻塞操作。
   * 20261214-chenweihua
   */
  function notifyMaterialLimit() {
    if (typeof window === 'undefined') return;
    window.$message?.warning(materialLimitMessage());
  }

  /**
   * 追加组件到当前页
   *
   * zIndex 取同页最大值 +1，由 store 统一分配而不是交给调用方 ——
   * 素材工厂（materials/）不该知道当前页已有多少层，重复的 zIndex 会让层级顺序变得不确定。
   *
   * 20261214：返回是否真的加进去了。单页素材组件超过上限时整批拒绝并提示，
   * 调用方必须「加成功才选中」—— 否则会选中一个文档里根本不存在的节点，右面板跟着出错。
   */
  function addComponent(node: ComponentSchema): boolean {
    const page = currentPage.value;
    if (!page) return false;
    if (!canAddMaterialNodes(page.components, [node])) {
      notifyMaterialLimit();
      return false;
    }
    runUndoable('添加', () => {
      const target = currentPage.value;
      if (!target) return false;
      const maxZ = target.components.reduce((acc, item) => (item.zIndex > acc ? item.zIndex : acc), 0);
      node.zIndex = maxZ + 1;
      target.components.push(node);
      reflowFromIds(target.components, [node.id]);
      markStruct();
      emitCollab('node.upsert', target.id, { node });
      return true;
    });
    return true;
  }

  /**
   * 批量写入节点（粘贴 / 创建副本）：同批一条历史、连续分配 zIndex。
   * 20260918-chenweihua
   *
   * 20261214：返回是否真的加进去了。超限时**整批拒绝**（一个都不加），
   * 不做「能加多少加多少」—— 半截结果会在撤销栈里留下一条说不清的历史。
   */
  function addComponents(nodes: ComponentSchema[], label = '粘贴'): boolean {
    const page = currentPage.value;
    if (!page || nodes.length === 0) return false;
    if (!canAddMaterialNodes(page.components, nodes)) {
      notifyMaterialLimit();
      return false;
    }
    runUndoable(label, () => {
      const target = currentPage.value;
      if (!target || nodes.length === 0) return false;
      let maxZ = target.components.reduce((acc, item) => (item.zIndex > acc ? item.zIndex : acc), 0);
      for (const node of nodes) {
        maxZ += 1;
        node.zIndex = maxZ;
        target.components.push(node);
      }
      reflowFromIds(
        target.components,
        nodes.map(item => item.id)
      );
      markStruct();
      for (const node of nodes) emitCollab('node.upsert', target.id, { node });
      return true;
    });
    return true;
  }

  /**
   * 选中便签按 Tab：右侧生子便签 + 折线连上。一条撤销。
   * 返回子便签 id；父不是 sticky / 锁定 / 隐藏或找不到返回 null。
   * 20260919-chenweihua；T28-06 锁定父跳过 / 落点钳画布。20260923-chenweihua
   */
  function spawnMindmapChild(parentId: string): string | null {
    const page = currentPage.value;
    if (!page) return null;
    const canvas = currentCanvas.value;
    const size = {
      width: canvas?.width ?? doc.value?.width ?? 1920,
      height: canvas?.height ?? doc.value?.height ?? 1080
    };
    const pair = spawnMindmapPair(parentId, page.components, size);
    if (!pair) return null;
    // 超限时整批拒绝（提示已在 addComponents 里给过），不能返回一个没进文档的 id
    if (!addComponents([pair.child, pair.connector], '思维导图')) return null;
    return pair.child.id;
  }

  /**
   * 选中便签按 Enter：同级（挂到导图父下）；根便签无父则回退生子。
   * 与 Tab 同撤销标签。20260923-chenweihua
   */
  function spawnMindmapSibling(nodeId: string): string | null {
    const page = currentPage.value;
    if (!page) return null;
    const canvas = currentCanvas.value;
    const size = {
      width: canvas?.width ?? doc.value?.width ?? 1920,
      height: canvas?.height ?? doc.value?.height ?? 1080
    };
    const pair = spawnMindmapSiblingPair(nodeId, page.components, size);
    if (!pair) return null;
    if (!addComponents([pair.child, pair.connector], '思维导图')) return null;
    return pair.child.id;
  }

  function removeComponents(ids: string[]) {
    runUndoable('删除', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      // 挂在被删节点上的连线一并删，避免导图/连线孤儿。20260923-chenweihua
      const expanded = expandDeleteWithConnectors(ids, page.components);
      const removing = new Set(expanded);
      const parentSeeds: string[] = [];
      for (const node of page.components) {
        if (removing.has(node.id) && node.parentId) parentSeeds.push(node.parentId);
      }
      const kept = page.components.filter(node => !removing.has(node.id));
      if (kept.length === page.components.length) return false;
      page.components = kept;
      emitCollab('node.delete', page.id, { ids: expanded });
      touchMainsContaining(expanded);
      reflowFromIds(page.components, parentSeeds);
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
   *
   * 20260918-chenweihua M8：尺寸变化时先约束子项，再按脏子树回流。
   */
  function commitGeometry(id: string, geometry: ComponentGeometry) {
    runUndoable('移动', () => {
      const page = currentPage.value;
      const node = findComponent(id);
      if (!page || !node) return false;
      const oldBox = {
        left: node.left,
        top: node.top,
        width: node.width,
        height: node.height
      };
      Object.assign(node, geometry);
      const sizeChanged = oldBox.width !== node.width || oldBox.height !== node.height;
      if (sizeChanged) {
        applyParentResizeConstraints(node.autoLayout, listDirectChildren(page.components, id), oldBox, {
          left: node.left,
          top: node.top,
          width: node.width,
          height: node.height
        });
        // 响应式画板拖拽改宽 → 同步断点标记。20260923-chenweihua
        if (oldBox.width !== node.width) {
          syncFrameBreakpointId(node, normalizeBreakpoints(page.breakpoints));
        }
      }
      reflowFromIds(page.components, [id]);
      touchMainsContaining([id]);
      syncConnectors(page.components, new Set([id]));
      markStruct();
      emitCollab('node.patch', page.id, {
        id,
        fields: {
          left: node.left,
          top: node.top,
          width: node.width,
          height: node.height,
          rotate: node.rotate,
          ...(node.responsive ? { responsive: node.responsive } : {})
        }
      });
      return true;
    });
  }

  /**
   * Scale 工具：几何 + 字号/圆角/描边等同一次撤销。
   * factor 为 newW/oldW；≈1 时退化为 commitGeometry。20260924-chenweihua（D2.21）
   */
  function commitScaledGeometry(id: string, geometry: ComponentGeometry, factor: number) {
    runUndoable('比例缩放', () => {
      const page = currentPage.value;
      const node = findComponent(id);
      if (!page || !node) return false;
      const oldBox = {
        left: node.left,
        top: node.top,
        width: node.width,
        height: node.height
      };
      Object.assign(node, geometry);
      const plan = planContentScale({ radius: node.radius, style: node.style, props: node.props }, factor);
      if (plan) {
        node.radius = plan.radius;
        if (Object.keys(plan.style).length > 0) {
          node.style = { ...node.style, ...plan.style };
        }
        if (plan.props) {
          node.props = { ...(node.props ?? {}), ...plan.props };
        }
      }
      const sizeChanged = oldBox.width !== node.width || oldBox.height !== node.height;
      if (sizeChanged) {
        applyParentResizeConstraints(node.autoLayout, listDirectChildren(page.components, id), oldBox, {
          left: node.left,
          top: node.top,
          width: node.width,
          height: node.height
        });
        if (oldBox.width !== node.width) {
          syncFrameBreakpointId(node, normalizeBreakpoints(page.breakpoints));
        }
      }
      reflowFromIds(page.components, [id]);
      touchMainsContaining([id]);
      syncConnectors(page.components, new Set([id]));
      markStruct();
      emitCollab('node.patch', page.id, {
        id,
        fields: {
          left: node.left,
          top: node.top,
          width: node.width,
          height: node.height,
          rotate: node.rotate,
          radius: node.radius,
          style: node.style,
          ...(plan?.props ? { props: node.props } : {}),
          ...(node.responsive ? { responsive: node.responsive } : {})
        }
      });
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
    if (blockedLocal()) return;
    const page = currentPage.value;
    const node = page?.components.find(item => item.id === id);
    if (!page || !node) return;
    // 锁定页不改层序：本函数是拖拽回调里的直接写入，不走 runUndoable，
    // 漏了这条就会出现「页已锁定、拖动一下层序仍被改写并触发自动保存」。20261216-chenweihua
    if (page.locked) {
      notifyPageLocked();
      return;
    }
    const maxZ = page.components.reduce((acc, item) => (item.zIndex > acc ? item.zIndex : acc), node.zIndex);
    // 已在最上层时直接返回：否则每次点选都会制造一次「有改动」，触发无意义的自动保存
    if (node.zIndex >= maxZ) return;
    node.zIndex = maxZ + 1;
    markStruct();
    emitLive(page.id, [id], ['zIndex']);
  }

  /**
   * 批量设置锁定。自身 locked：仍可选中，不可拖放缩。
   * 祖先 locked 的画布不可选语义见 lockHideInherit（P1-T26-04），不在此写子字段。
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
      if (changed) {
        markStruct();
        emitLive(page.id, ids, ['locked']);
      }
      return changed;
    });
  }

  /** 批量设置隐藏。祖先 hidden 时子树 effectiveHidden 见 lockHideInherit（P1-T26-04），不改写子字段 */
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
      if (changed) {
        reflowFromIds(page.components, ids);
        touchMainsContaining(ids);
        markStruct();
        emitLive(page.id, ids, ['hidden']);
      }
      return changed;
    });
  }

  /**
   * 用作蒙版 / 释放蒙版（P3-T39-01）。
   * 仅 canUseAsMask 的节点可 true；释放时清 isMask。
   * 20260923-chenweihua
   */
  function setNodeMask(ids: string[], isMask: boolean): boolean {
    let ok = false;
    runUndoable(isMask ? '用作蒙版' : '释放蒙版', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const target = new Set(ids);
      let changed = false;
      for (const node of page.components) {
        if (!target.has(node.id)) continue;
        if (isMask) {
          if (!canUseAsMask(node)) continue;
          if (node.isMask) continue;
          node.isMask = true;
          changed = true;
        } else if (node.isMask) {
          delete node.isMask;
          changed = true;
        }
      }
      if (changed) {
        markStruct();
        emitLive(page.id, ids, ['isMask']);
      }
      ok = changed;
      return changed;
    });
    return ok;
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
   * `up` / `down` 按连续段整体移位（段内相对顺序不变），而不是逐项与邻居交换。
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
      const changedIds: string[] = [];
      sorted.forEach((node, index) => {
        if (node.zIndex !== next[index]) {
          node.zIndex = next[index];
          changedIds.push(node.id);
          changed = true;
        }
      });
      if (changed) {
        reflowFromIds(page.components, ids);
        touchMainsContaining(ids);
        markStruct();
        emitLive(page.id, changedIds, ['zIndex']);
      }
      return changed;
    });
  }

  /**
   * 批量提交几何（一次拖拽移动多个成员时用）。
   *
   * 与逐个调 `commitGeometry` 的区别在末尾只推进一次版本 ——
   * 等价于「整组移动只压一条历史」，也避免 N 次重渲染。
   * M8：批量写入后统一约束 + 回流一次。
   *
   * @param dragMove 拖拽移动批次。true 时：纯平移的流内子节点不参与回流（松手位置即最终位置），
   *                 相对父级偏离了槽位的则自动转为绝对定位；
   *                 默认 false，对齐 / 分布 / 方向键微移 / 右侧面板改 X/Y 仍按布局重新发牌。
   *                 20261216-chenweihua
   */
  function commitGeometries(entries: { id: string; geometry: ComponentGeometry }[], dragMove = false) {
    runUndoable('移动', () => {
      const page = currentPage.value;
      if (!page || entries.length === 0) return false;
      // 20261215：原先每条 entry 要 page.components.find 三次（写前/约束/协同），k 条就是 3·k·n 次比较。
      // 整批节点集合在本函数内不变（reflow / 约束只改几何，不增删），建一次表即可。
      const byId = new Map<string, ComponentSchema>();
      for (const node of page.components) byId.set(node.id, node);
      const oldBoxes = new Map<string, { left: number; top: number; width: number; height: number }>();
      let changed = false;
      for (const entry of entries) {
        const node = byId.get(entry.id);
        if (!node) continue;
        oldBoxes.set(node.id, {
          left: node.left,
          top: node.top,
          width: node.width,
          height: node.height
        });
        Object.assign(node, entry.geometry);
        changed = true;
      }
      if (!changed) return false;
      for (const entry of entries) {
        const node = byId.get(entry.id);
        const oldBox = oldBoxes.get(entry.id);
        if (!node || !oldBox) continue;
        if (oldBox.width === node.width && oldBox.height === node.height) continue;
        applyParentResizeConstraints(node.autoLayout, listDirectChildren(page.components, node.id), oldBox, {
          left: node.left,
          top: node.top,
          width: node.width,
          height: node.height
        });
        if (oldBox.width !== node.width) {
          syncFrameBreakpointId(node, normalizeBreakpoints(page.breakpoints));
        }
      }
      /**
       * 拖出槽位 = 自动转为绝对定位（与 Alt 拖出同一语义，文档 07 §2.4）。
       * 刚体平移落库后，若某个流内子节点相对**它的直接父级**的偏移变了（父级没有跟着走同样的位移），
       * 说明它已经不在布局发给它的位置上。不转 absolute 就会留下「数据里还在流内、画面上却在外」，
       * 下一次该容器重排又把它吸回槽位 —— 松手那一下不跳了，改天却莫名跳一次，更难查。
       * 只逃逸「相对父级」变了的那一层：整组一起移动时子孙与父级位移相同、相对关系没变，
       * 继续留在流内由父级重排（结果与画面一致），布局语义不受损。
       * 逃逸后的节点会被下面的种子过滤放行 → 作为种子向上惊动父级，父级顺势收紧余下兄弟的槽位。
       * 20261216-chenweihua
       */
      const escapedIds = new Set<string>();
      if (dragMove) {
        for (const entry of entries) {
          const node = byId.get(entry.id);
          const oldBox = node ? oldBoxes.get(node.id) : undefined;
          if (!node || !oldBox || !node.parentId || node.absolute) continue;
          const parent = byId.get(node.parentId);
          if (!parent || !isAutoLayoutActive(parent.autoLayout)) continue;
          const oldParentBox = oldBoxes.get(parent.id);
          const parentDx = oldParentBox ? parent.left - oldParentBox.left : 0;
          const parentDy = oldParentBox ? parent.top - oldParentBox.top : 0;
          if (node.left - oldBox.left === parentDx && node.top - oldBox.top === parentDy) continue;
          node.absolute = true;
          escapedIds.add(node.id);
        }
      }
      /**
       * 拖拽移动的种子必须过滤 —— 不能把整批 entry 原样丢给 reflowFromIds。
       * dirtySubtreeIds 先按种子向下展开子树，再沿「autoLayout active 的祖先」向上冒泡求解，
       * 于是「只是把流内子节点平移了一下」也会惊动父级布局，把它刚拖到的位置重新吸回槽位，
       * 表现就是：拖动过程一切正常，松手瞬间有几个组件跳了一下。
       * 对这类节点来说，位置是布局的**输出**而不是输入，本就不该反过来触发求解。
       * 仍然要进种子的是：改了尺寸的节点（父级 hug/最小尺寸依赖它）、
       * 以及位置不被任何活动布局接管的节点（绝对定位子节点 / 无活动布局父级）。
       * 其它入口（对齐 / 面板改坐标）沿用旧语义，由布局重新发牌，不受这里影响。
       * 20261216-chenweihua
       */
      const reflowSeeds: string[] = [];
      for (const entry of entries) {
        const node = byId.get(entry.id);
        if (!node) continue;
        if (dragMove) {
          const oldBox = oldBoxes.get(entry.id);
          const resized = !oldBox || oldBox.width !== node.width || oldBox.height !== node.height;
          const parent = node.parentId ? byId.get(node.parentId) : null;
          if (!resized && parent && isAutoLayoutActive(parent.autoLayout) && !node.absolute) continue;
        }
        reflowSeeds.push(entry.id);
      }
      reflowFromIds(page.components, reflowSeeds);
      touchMainsContaining(entries.map(entry => entry.id));
      syncConnectors(page.components, new Set(entries.map(entry => entry.id)));
      markStruct();
      for (const entry of entries) {
        const node = byId.get(entry.id);
        if (!node) continue;
        emitCollab('node.patch', page.id, {
          id: node.id,
          fields: {
            left: node.left,
            top: node.top,
            width: node.width,
            height: node.height,
            rotate: node.rotate,
            // 新转的绝对定位要一起下发，否则对端仍把它当流内成员，下次回流又吸回槽位
            ...(escapedIds.has(node.id) ? { absolute: true } : {}),
            ...(node.responsive ? { responsive: node.responsive } : {})
          }
        });
      }
      return true;
    });
  }

  /**
   * 设置 / 关闭自动布局，并立即回流。
   * patch 为 null 或 mode=none 时关闭。
   * 20260918-chenweihua
   */
  function setAutoLayout(ids: string[], patch: Partial<AutoLayout> | null) {
    runUndoable('自动布局', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const target = new Set(ids);
      let changed = false;
      for (const node of page.components) {
        if (!target.has(node.id)) continue;
        if (patch === null || patch.mode === 'none') {
          if (node.autoLayout && isAutoLayoutActive(node.autoLayout)) {
            node.autoLayout = { ...node.autoLayout, mode: 'none' };
            changed = true;
          }
          continue;
        }
        const base = node.autoLayout ?? defaultAutoLayout(patch.mode === 'vertical' ? 'vertical' : 'horizontal');
        const next: AutoLayout = {
          ...base,
          ...patch,
          pad: patch.pad ? { ...base.pad, ...patch.pad } : { ...base.pad }
        };
        node.autoLayout = next;
        changed = true;
      }
      if (!changed) return false;
      reflowFromIds(page.components, ids);
      markStruct();
      emitLive(page.id, ids, ['autoLayout']);
      return true;
    });
  }

  /**
   * 批量写布局网格列表（整表替换；空数组清掉字段）。
   * 20260923-chenweihua（P2-T31-01）
   */
  function setLayoutGrids(ids: string[], grids: LayoutGrid[] | null) {
    runUndoable('布局网格', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const target = new Set(ids);
      const next = grids && grids.length > 0 ? grids : null;
      let changed = false;
      for (const node of page.components) {
        if (!target.has(node.id)) continue;
        if (sameLayoutGrids(node.layoutGrids, next)) continue;
        if (next) node.layoutGrids = next.map(g => ({ ...g }));
        else delete node.layoutGrids;
        changed = true;
      }
      if (!changed) return false;
      markStruct();
      emitLive(page.id, ids, ['layoutGrids']);
      return true;
    });
  }

  /**
   * 写基线网格；null 删除字段。无变更不进撤销。
   * 20260923-chenweihua（P2-T31-01）
   */
  function setBaselineGrid(ids: string[], grid: BaselineGrid | null) {
    runUndoable('基线网格', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const target = new Set(ids);
      let changed = false;
      for (const node of page.components) {
        if (!target.has(node.id)) continue;
        if (sameBaselineGrid(node.baselineGrid, grid)) continue;
        if (grid) node.baselineGrid = { ...grid };
        else delete node.baselineGrid;
        changed = true;
      }
      if (!changed) return false;
      markStruct();
      emitLive(page.id, ids, ['baselineGrid']);
      return true;
    });
  }

  /** 批量写尺寸模式 / absolute / layoutOrder / constraints（约束允许局部字段） */
  function setLayoutFields(
    ids: string[],
    patch: {
      sizeH?: ComponentSchema['sizeH'];
      sizeV?: ComponentSchema['sizeV'];
      absolute?: boolean;
      layoutOrder?: number;
      constraints?: Partial<NonNullable<ComponentSchema['constraints']>>;
    }
  ) {
    runUndoable('布局属性', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const clean = withoutUndefined(patch);
      if (Object.keys(clean).length === 0) return false;
      const target = new Set(ids);
      let changed = false;
      for (const node of page.components) {
        if (!target.has(node.id)) continue;
        if (clean.sizeH !== undefined) node.sizeH = clean.sizeH;
        if (clean.sizeV !== undefined) node.sizeV = clean.sizeV;
        if (clean.absolute !== undefined) node.absolute = clean.absolute;
        if (clean.layoutOrder !== undefined) node.layoutOrder = clean.layoutOrder;
        if (clean.constraints) {
          node.constraints = {
            ...(node.constraints ?? { horizontal: 'left', vertical: 'top' }),
            ...clean.constraints
          };
        }
        changed = true;
      }
      if (!changed) return false;
      reflowFromIds(page.components, ids);
      markStruct();
      emitLive(page.id, ids, Object.keys(clean));
      return true;
    });
  }

  /** 同父自动布局子项换位：一次性写多份 layoutOrder（文档 19 / P8-06） */
  function applyLayoutOrders(orders: Record<string, number>): boolean {
    let ok = false;
    runUndoable('布局换位', () => {
      const page = currentPage.value;
      if (!page) return false;
      let changed = false;
      for (const node of page.components) {
        if (orders[node.id] === undefined) continue;
        if (node.layoutOrder !== orders[node.id]) {
          node.layoutOrder = orders[node.id];
          changed = true;
        }
      }
      if (!changed) return false;
      reflowFromIds(page.components, Object.keys(orders));
      markStruct();
      emitLive(page.id, Object.keys(orders), ['layoutOrder']);
      ok = true;
      return true;
    });
    return ok;
  }

  /**
   * Alt 拖出自动布局：absolute=true + 几何一次提交（文档 07 §2.4）。
   * 支持多选同批逃逸。
   * 20260918-chenweihua / 20260919 多选
   */
  function escapeAutoLayout(
    entries: { id: string; geometry: ComponentGeometry } | { id: string; geometry: ComponentGeometry }[]
  ): boolean {
    const list = Array.isArray(entries) ? entries : [entries];
    if (list.length === 0) return false;
    let ok = false;
    runUndoable('拖出布局', () => {
      const page = currentPage.value;
      if (!page) return false;
      let changed = false;
      for (const entry of list) {
        const node = page.components.find(item => item.id === entry.id);
        if (!node) continue;
        // 逃逸后布局不再给这个节点发牌，容器跟随那条路够不着它，自由子孙只能在这里显式带走
        const dx = entry.geometry.left - node.left;
        const dy = entry.geometry.top - node.top;
        node.absolute = true;
        Object.assign(node, entry.geometry);
        translateDescendants(page.components, node.id, dx, dy);
        changed = true;
      }
      if (!changed) return false;
      reflowFromIds(
        page.components,
        list.map(entry => entry.id)
      );
      markStruct();
      emitLive(
        page.id,
        list.map(entry => entry.id),
        ['absolute', 'left', 'top', 'width', 'height', 'rotate']
      );
      ok = true;
      return true;
    });
    return ok;
  }

  /**
   * 拖入自动布局容器：改 parentId、清 absolute、写入 layoutOrder 后回流。
   * childIds 支持多选整块插入。
   * 20260918-chenweihua / 20260919 多选
   */
  function joinAutoLayout(childIds: string | string[], parentId: string, insertAt: number): boolean {
    const ids = typeof childIds === 'string' ? [childIds] : childIds;
    if (ids.length === 0) return false;
    let ok = false;
    runUndoable('加入自动布局', () => {
      const page = currentPage.value;
      if (!page) return false;
      const parent = page.components.find(c => c.id === parentId);
      if (!parent || !isAutoLayoutActive(parent.autoLayout)) return false;
      const idSet = new Set(ids);
      if (idSet.has(parentId)) return false;

      for (const childId of ids) {
        let walk: string | null = parent.parentId;
        while (walk) {
          if (walk === childId) return false;
          const cursor = walk;
          walk = page.components.find(c => c.id === cursor)?.parentId ?? null;
        }
      }

      if (blockIfNestCycle(ids, parentId)) return false;

      const ignoreAbsolute = parent.autoLayout!.ignoreAbsolute;
      const oldParents: string[] = [];
      for (const childId of ids) {
        const child = page.components.find(c => c.id === childId);
        if (child?.parentId && child.parentId !== parentId) oldParents.push(child.parentId);
        if (child) {
          child.parentId = parentId;
          child.absolute = false;
        }
      }

      const siblings = page.components.filter(n => {
        if (n.parentId !== parentId || n.hidden) return false;
        if (ignoreAbsolute && n.absolute && !idSet.has(n.id)) return false;
        return true;
      });
      const others = siblings
        .filter(n => !idSet.has(n.id))
        .sort((a, b) => {
          const ao = a.layoutOrder ?? 0;
          const bo = b.layoutOrder ?? 0;
          if (ao !== bo) return ao - bo;
          return a.zIndex - b.zIndex;
        });
      const moving = ids
        .map(id => page.components.find(c => c.id === id))
        .filter((n): n is ComponentSchema => Boolean(n))
        .sort((a, b) => {
          const ao = a.layoutOrder ?? 0;
          const bo = b.layoutOrder ?? 0;
          if (ao !== bo) return ao - bo;
          return a.zIndex - b.zIndex;
        });
      const ordered = others.map(n => n.id);
      const at = Math.max(0, Math.min(insertAt, ordered.length));
      ordered.splice(at, 0, ...moving.map(n => n.id));
      ordered.forEach((id, i) => {
        const n = page.components.find(c => c.id === id);
        if (n) n.layoutOrder = i;
      });

      reflowFromIds(page.components, [...ids, parentId, ...oldParents]);
      markStruct();
      emitLive(page.id, ordered, ['parentId', 'absolute', 'layoutOrder']);
      ok = true;
      return true;
    });
    return ok;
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
   * `scope='page'` 且 `background` 传 null 表示恢复继承文档背景 ——
   * 这与「设成 none」是两件事：none 是「本页刻意不要背景」，
   * null 是「本页没有自己的背景，跟着文档走」，后者在改文档背景时会一起变。
   */
  function setBackground(background: CanvasBackground | null, scope: 'page' | 'canvas' | 'document' = 'page') {
    if (scope === 'document') {
      const value = doc.value;
      if (!value || !background) return;
      const next = cloneValue(background);
      const docBgBefore = cloneValue(value.background);
      runUndoable(
        '背景',
        () => {
          const current = doc.value;
          if (!current) return false;
          current.background = cloneValue(next);
          // 文档级背景没有独立列，随 libraryJson 落库；不标脏则这次改动永远发不出去。
          // 20261006-chenweihua
          markLibraryDirty();
          markStruct();
          // 文档级背景：用 document.patch，避免与页覆盖 page.patch 混淆。20260923-chenweihua
          emitCollab('document.patch', current.currentPageId, {
            fields: { background: cloneValue(next) }
          });
          return true;
        },
        { documentBackgroundBefore: docBgBefore }
      );
      return;
    }
    // 画布级背景：落 studio_canvas.background 独立列，走 updateCanvas 保存。
    // 不进撤销栈（与 setCanvasSize 同口径：画布实体改动不进页历史）。20261006-chenweihua
    if (scope === 'canvas') {
      if (blockedLocal('content')) return;
      const value = doc.value;
      if (!value || !background) return;
      const canvas = findCanvas(value, value.currentCanvasId);
      if (!canvas) return;
      const next = cloneValue(background);
      if (JSON.stringify(canvas.background) === JSON.stringify(next)) return;
      canvas.background = next;
      markCanvasBackgroundDirty(canvas.id);
      markStruct();
      return;
    }
    runUndoable('背景', () => {
      const value = doc.value;
      if (!value) return false;
      const page = value.pages.find(item => item.id === value.currentPageId);
      if (!page) return false;
      // 写入必 clone：effectiveBackground 可能直接指向文档背景对象。20260923-chenweihua
      const next = background === null ? null : cloneValue(background);
      page.background = next;
      markStruct();
      emitCollab('page.patch', page.id, { fields: { background: next } });
      return true;
    });
  }

  /**
   * 分段「全部页」：写入文档背景并清掉本页覆盖（一次撤销）。
   * 与 setBackground(bg,'document') 不同：后者故意保留页覆盖（页仍优先）。
   * 不升档清覆盖时，分段会一直停在「本页」，看起来像点不了。20260923-chenweihua
   */
  function applyBackgroundToAllPages(background: CanvasBackground) {
    const value = doc.value;
    if (!value || !background) return;
    const next = cloneValue(background);
    const docBgBefore = cloneValue(value.background);
    runUndoable(
      '背景',
      () => {
        const current = doc.value;
        if (!current) return false;
        current.background = cloneValue(next);
        // 文档级背景随 libraryJson 落库；不标脏这次改动发不出去。20261006-chenweihua
        markLibraryDirty();
        markStruct();
        emitCollab('document.patch', current.currentPageId, {
          fields: { background: cloneValue(next) }
        });
        const activePage = current.pages.find(item => item.id === current.currentPageId);
        if (activePage && activePage.background != null) {
          activePage.background = null;
          emitCollab('page.patch', activePage.id, {
            fields: { background: null }
          });
        }
        // 文档级是全局兜底：清掉所有画布的背景覆盖，否则「同画布」会挡住它。
        // 20261006-chenweihua
        for (const canvas of current.canvases ?? []) {
          if (canvas.background !== null) {
            canvas.background = null;
            markCanvasBackgroundDirty(canvas.id);
          }
        }
        return true;
      },
      { documentBackgroundBefore: docBgBefore }
    );
  }

  /**
   * 批量合并组件外观字段。
   *
   * 用「合并」而不是「覆盖」：属性面板每次只改一个字段（比如只调填充色），
   * 覆盖式写入会把同一时刻的描边、阴影一起清掉。
   * 实例 / 虚子：写入对应路径 overrides（P2-T32-01）。20260923-chenweihua
   */
  function setNodeStyle(ids: string[], patch: Partial<ComponentStyle>) {
    runUndoable('外观', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const clean = withoutUndefined(patch);
      if (Object.keys(clean).length === 0) return false;

      const touchedShells = new Map<string, ComponentSchema>();
      let changed = false;
      for (const id of ids) {
        const target = resolveOverrideWriteTarget(id, page.components);
        if (!target) continue;
        if (target.kind === 'override') {
          if (
            !mergeInstanceOverride(target.instance, target.path, {
              style: clean
            })
          )
            continue;
          touchedShells.set(target.instance.id, target.instance);
          changed = true;
        } else {
          target.node.style = { ...target.node.style, ...clean };
          touchedShells.set(target.node.id, target.node);
          changed = true;
        }
      }
      if (!changed) return false;
      // 仅字号/行高等影响 hug 与 baseline 时回流；改填充不该整页重排
      if (stylePatchNeedsLayoutReflow(clean as Record<string, unknown>)) {
        reflowFromIds(page.components, [...touchedShells.keys()]);
      }
      touchMainsContaining([...touchedShells.keys()]);
      markStruct();
      for (const [id, node] of touchedShells) {
        if (node.componentId) {
          emitCollab('node.patch', page.id, {
            id,
            fields: { overrides: node.overrides ?? {} }
          });
        } else {
          emitCollab('node.patch', page.id, {
            id,
            fields: { style: node.style }
          });
        }
      }
      return true;
    });
  }

  /**
   * 批量设置几何与外观之外的标量字段（圆角 / 透明度 / 图层名 / 位置尺寸）。
   *
   * 与 setNodeStyle 分开是因为这三项在数据模型里与 `style` 平级（types/schema.ts），
   * 混进同一个 patch 会让调用方以为它们也在 style 里。
   * M8：改宽高时跑约束 + 自动布局回流。
   * 虚子：只写路径 overrides（宽高/圆角/透明/名）；禁止改 left/top（拖拽已禁）。20260923-chenweihua
   */
  function setNodeField(
    ids: string[],
    patch: Partial<
      Pick<
        ComponentSchema,
        | 'radius'
        | 'opacity'
        | 'name'
        | 'left'
        | 'top'
        | 'width'
        | 'height'
        | 'rotate'
        | 'aspectLock'
        | 'transformOriginX'
        | 'transformOriginY'
      >
    >
  ) {
    runUndoable('外观', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const clean = withoutUndefined(patch);
      if (Object.keys(clean).length === 0) return false;

      const sizePatch = clean.width !== undefined || clean.height !== undefined;
      const oldBoxes = sizePatch
        ? new Map<string, { left: number; top: number; width: number; height: number }>()
        : null;
      // 只改宽或高时：已锁定比例的节点按自身当前比补另一边（多选各自算，不互相盖）。20260922-chenweihua
      const aspectCompanion =
        (clean.width !== undefined) !== (clean.height !== undefined) && clean.aspectLock !== false;
      const touchedShells = new Map<string, ComponentSchema>();
      const layoutShellIds: string[] = [];
      let changed = false;

      for (const id of ids) {
        const target = resolveOverrideWriteTarget(id, page.components);
        if (!target) continue;

        if (target.kind === 'override' && target.path !== '') {
          // 虚子：外观/尺寸进路径 override；位置旋转忽略
          const disp = displayById.value.get(id);
          const baseW = disp?.width ?? 0;
          const baseH = disp?.height ?? 0;
          const next: Record<string, unknown> = {};
          if (clean.radius !== undefined) next.radius = clean.radius;
          if (clean.opacity !== undefined) next.opacity = clean.opacity;
          if (clean.name !== undefined) next.name = clean.name;
          let w = clean.width;
          let h = clean.height;
          if (aspectCompanion && baseW > 0 && baseH > 0) {
            const ratio = baseW / baseH;
            if (w !== undefined && h === undefined) {
              const sized = companionSize('width', w, ratio);
              w = sized.width;
              h = sized.height;
            } else if (h !== undefined && w === undefined) {
              const sized = companionSize('height', h, ratio);
              w = sized.width;
              h = sized.height;
            }
          }
          if (w !== undefined) next.width = w;
          if (h !== undefined) next.height = h;
          if (Object.keys(next).length === 0) continue;
          if (!mergeInstanceOverride(target.instance, target.path, next)) continue;
          touchedShells.set(target.instance.id, target.instance);
          changed = true;
          continue;
        }

        const node = target.kind === 'override' ? target.instance : target.node;
        const nameBefore = node.name;
        if (oldBoxes) {
          oldBoxes.set(node.id, {
            left: node.left,
            top: node.top,
            width: node.width,
            height: node.height
          });
        }
        const next: typeof clean = { ...clean };
        const willLock = clean.aspectLock !== undefined ? clean.aspectLock : node.aspectLock;
        if (aspectCompanion && willLock && node.width > 0 && node.height > 0) {
          const ratio = node.width / node.height;
          if (clean.width !== undefined) {
            const sized = companionSize('width', clean.width, ratio);
            next.width = sized.width;
            next.height = sized.height;
          } else if (clean.height !== undefined) {
            const sized = companionSize('height', clean.height, ratio);
            next.width = sized.width;
            next.height = sized.height;
          }
        }
        if (target.kind === 'override') {
          const ovPatch: Record<string, unknown> = {};
          if (next.radius !== undefined) ovPatch.radius = next.radius;
          if (next.opacity !== undefined) ovPatch.opacity = next.opacity;
          const shellPatch: Record<string, unknown> = { ...next };
          delete shellPatch.radius;
          delete shellPatch.opacity;
          if (Object.keys(ovPatch).length > 0) mergeInstanceOverride(node, '', ovPatch);
          if (Object.keys(shellPatch).length > 0) Object.assign(node, shellPatch);
        } else {
          // 改角度时绕自定义原点校正 left/top（D2.29）。20260924-chenweihua
          if (next.rotate !== undefined && next.rotate !== (node.rotate ?? 0)) {
            const applied = applyRotateKeepingOrigin(
              {
                left: node.left,
                top: node.top,
                width: node.width,
                height: node.height,
                rotate: node.rotate ?? 0
              },
              resolveOrigin({
                transformOriginX: next.transformOriginX ?? node.transformOriginX,
                transformOriginY: next.transformOriginY ?? node.transformOriginY
              }),
              next.rotate
            );
            next.left = applied.left;
            next.top = applied.top;
            next.rotate = applied.rotate;
          }
          Object.assign(node, next);
          // 主组件图层改名且与 def 同名 → 联动 def + 未定制名的实例。20260923-chenweihua
          if (clean.name !== undefined && clean.name !== nameBefore) {
            const current = doc.value;
            if (current) {
              const def = findDefByMain(ensureLibrary(current), node.id);
              if (def && def.name === nameBefore) {
                applyComponentRenameSync(current, def, nameBefore, String(clean.name));
              }
            }
          }
          // 响应式画板改宽 → 同步 breakpointId。20260923-chenweihua（P2-T34-01）
          if (next.width !== undefined && !node.parentId && (node.type === 'frame' || node.type === 'frameBoard')) {
            syncFrameBreakpointId(node, normalizeBreakpoints(page.breakpoints));
          }
        }
        touchedShells.set(node.id, node);
        if (
          next.left !== undefined ||
          next.top !== undefined ||
          next.width !== undefined ||
          next.height !== undefined
        ) {
          layoutShellIds.push(node.id);
        }
        changed = true;
      }
      if (!changed) return false;
      if (oldBoxes) {
        for (const id of layoutShellIds) {
          const node = page.components.find(item => item.id === id);
          const oldBox = oldBoxes.get(id);
          if (!node || !oldBox) continue;
          if (oldBox.width === node.width && oldBox.height === node.height) continue;
          applyParentResizeConstraints(node.autoLayout, listDirectChildren(page.components, node.id), oldBox, {
            left: node.left,
            top: node.top,
            width: node.width,
            height: node.height
          });
        }
      }
      if (layoutShellIds.length > 0) {
        reflowFromIds(page.components, layoutShellIds);
        syncConnectors(page.components, new Set(layoutShellIds));
      }
      touchMainsContaining([...touchedShells.keys()]);
      markStruct();
      for (const [id, node] of touchedShells) {
        if (node.componentId) {
          emitCollab('node.patch', page.id, {
            id,
            fields: {
              left: node.left,
              top: node.top,
              width: node.width,
              height: node.height,
              rotate: node.rotate,
              name: node.name,
              aspectLock: node.aspectLock,
              overrides: node.overrides ?? {}
            }
          });
        } else {
          const fields: Record<string, unknown> = { ...clean };
          if (aspectCompanion && willLockField(clean, node)) {
            fields.width = node.width;
            fields.height = node.height;
          }
          emitCollab('node.patch', page.id, { id, fields });
        }
      }
      return true;
    });
  }

  /** 本节点在本次 patch 下是否处于宽高比锁定（含刚打开的） */
  function willLockField(clean: Partial<Pick<ComponentSchema, 'aspectLock'>>, node: ComponentSchema): boolean {
    return Boolean(clean.aspectLock !== undefined ? clean.aspectLock : node.aspectLock);
  }

  /**
   * 按节点各自当前角度映射新旋转（翻转 / ±90°），一次撤销。
   * 与 setNodeField 不同：多选时每个节点独立算，避免用首个角度盖掉其余。
   * 自定义原点：同步校正 left/top（D2.29）。20260922-chenweihua（P1-T26-21）
   */
  function mapNodeRotate(ids: string[], map: (rotate: number) => number) {
    runUndoable('变换', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const target = new Set(ids);
      let changed = false;
      for (const node of page.components) {
        if (!target.has(node.id)) continue;
        const oldAngle = node.rotate ?? 0;
        const next = map(oldAngle);
        if (next === oldAngle) continue;
        const applied = applyRotateKeepingOrigin(
          {
            left: node.left,
            top: node.top,
            width: node.width,
            height: node.height,
            rotate: oldAngle
          },
          resolveOrigin(node),
          next
        );
        node.left = applied.left;
        node.top = applied.top;
        node.rotate = applied.rotate;
        changed = true;
      }
      if (!changed) return false;
      touchMainsContaining(ids);
      markStruct();
      for (const id of ids) {
        const node = page.components.find(item => item.id === id);
        if (!node) continue;
        emitCollab('node.patch', page.id, {
          id,
          fields: { left: node.left, top: node.top, rotate: node.rotate }
        });
      }
      return true;
    });
  }

  /**
   * 几何字段相对加减（面板 scrub / ↑↓），多选各加同一 delta，一次撤销可合并。
   * 宽高钳到 ≥1。20260924-chenweihua（D2.19）
   */
  function adjustNodeField(ids: string[], field: 'left' | 'top' | 'width' | 'height' | 'rotate', delta: number) {
    if (!Number.isFinite(delta) || delta === 0 || ids.length === 0) return;
    runUndoable('外观', () => {
      const page = currentPage.value;
      if (!page) return false;
      const target = new Set(ids);
      let changed = false;
      for (const node of page.components) {
        if (!target.has(node.id)) continue;
        const cur =
          field === 'left'
            ? (node.left ?? 0)
            : field === 'top'
              ? (node.top ?? 0)
              : field === 'width'
                ? (node.width ?? 0)
                : field === 'height'
                  ? (node.height ?? 0)
                  : (node.rotate ?? 0);
        let next = cur + delta;
        if (field === 'width' || field === 'height') next = Math.max(1, next);
        if (next === cur) continue;
        if (field === 'left') node.left = next;
        else if (field === 'top') node.top = next;
        else if (field === 'width') node.width = next;
        else if (field === 'height') node.height = next;
        else {
          // 相对旋转绕自定义原点。20260924-chenweihua（D2.29）
          const applied = applyRotateKeepingOrigin(
            {
              left: node.left,
              top: node.top,
              width: node.width,
              height: node.height,
              rotate: cur
            },
            resolveOrigin(node),
            next
          );
          node.left = applied.left;
          node.top = applied.top;
          node.rotate = applied.rotate;
        }
        changed = true;
      }
      if (!changed) return false;
      touchMainsContaining(ids);
      markStruct();
      for (const id of ids) {
        const node = page.components.find(item => item.id === id);
        if (!node) continue;
        emitCollab('node.patch', page.id, {
          id,
          fields:
            field === 'rotate' ? { left: node.left, top: node.top, rotate: node.rotate } : { [field]: node[field] }
        });
      }
      return true;
    });
  }

  /**
   * 粘贴属性：整份 style 覆盖 + 顶层 opacity/radius；一次撤销。
   * 不改几何、名称、内容。20260922-chenweihua（P1-T13-02）
   */
  function pasteNodeAttributes(ids: string[], payload: AttributeClipboardPayload) {
    runUndoable('粘贴属性', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const target = new Set(ids);
      const nextStyle = cloneValue(payload.style);
      let changed = false;
      for (const node of page.components) {
        if (!target.has(node.id)) continue;
        node.style = cloneValue(nextStyle);
        node.opacity = payload.opacity;
        node.radius = payload.radius;
        changed = true;
      }
      if (!changed) return false;
      if (stylePatchNeedsLayoutReflow(nextStyle as Record<string, unknown>)) {
        reflowFromIds(page.components, ids);
      }
      touchMainsContaining(ids);
      markStruct();
      for (const id of ids) {
        const node = page.components.find(item => item.id === id);
        if (!node) continue;
        emitCollab('node.patch', page.id, {
          id,
          fields: {
            style: node.style,
            opacity: node.opacity,
            radius: node.radius
          }
        });
      }
      return true;
    });
  }

  /**
   * 批量设置节点类型专属属性（props 里的 text / placeholder / title 等）。
   *
   * 与 setNodeField 的区别：setNodeField 写 schema 顶层标量字段（radius/opacity/name），
   * 这里写 `node.props` 对象内部。用「合并」而不是「覆盖」，与 setNodeStyle 同理由。
   * 双击内联编辑文本就走这条路：setNodeProps([id], { text: value })。
   * 实例 / 虚子：写入对应路径 overrides.props。20260923-chenweihua
   */
  function setNodeProps(ids: string[], patch: Record<string, unknown>) {
    runUndoable('外观', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const clean = withoutUndefined(patch);
      if (Object.keys(clean).length === 0) return false;

      const touchedShells = new Map<string, ComponentSchema>();
      let changed = false;
      for (const id of ids) {
        const target = resolveOverrideWriteTarget(id, page.components);
        if (!target) continue;
        if (target.kind === 'override') {
          if (
            !mergeInstanceOverride(target.instance, target.path, {
              props: clean
            })
          )
            continue;
          touchedShells.set(target.instance.id, target.instance);
          changed = true;
        } else {
          const nextProps: Record<string, unknown> = {
            ...target.node.props,
            ...clean
          };
          // 改 text 时按公共前缀重映射区间 runs，避免样式错位。20260923-chenweihua（P3-T39-02）
          if (typeof clean.text === 'string') {
            const oldText = typeof target.node.props?.text === 'string' ? target.node.props.text : '';
            const nextRuns = remapTextRunsOnTextChange(
              readTextRuns(target.node.props?.runs, oldText.length),
              oldText,
              clean.text
            );
            if (nextRuns.length) nextProps.runs = nextRuns;
            else delete nextProps.runs;
          }
          target.node.props = nextProps;
          touchedShells.set(target.node.id, target.node);
          changed = true;
        }
      }
      if (!changed) return false;
      if ('text' in clean || 'runs' in clean) reflowFromIds(page.components, [...touchedShells.keys()]);
      if ('route' in clean) syncConnectors(page.components, new Set(touchedShells.keys()));
      touchMainsContaining([...touchedShells.keys()]);
      markStruct();
      for (const [id, node] of touchedShells) {
        if (node.componentId) {
          emitCollab('node.patch', page.id, {
            id,
            fields: { overrides: node.overrides ?? {} }
          });
        } else {
          emitCollab('node.patch', page.id, { id, fields: { props: clean } });
        }
      }
      return true;
    });
  }

  /**
   * 选区叠区间样式（P3-T39-02）。写入 props.runs；空 runs 删除字段。
   * 20260923-chenweihua
   */
  function setNodeTextRunStyle(
    ids: string[],
    range: { start: number; end: number },
    patch: TextSpanStyle,
    opts?: { clearKeys?: readonly (keyof TextSpanStyle)[] }
  ): boolean {
    let ok = false;
    runUndoable('区间样式', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const touched: string[] = [];
      let changed = false;
      for (const id of ids) {
        const target = resolveOverrideWriteTarget(id, page.components);
        if (!target || target.kind === 'override') continue;
        const node = target.node;
        const text = typeof node.props?.text === 'string' ? node.props.text : '';
        if (!text) continue;
        const prev = readTextRuns(node.props?.runs, text.length);
        const next = applyTextRunPatch(prev, text.length, range, patch, opts);
        if (JSON.stringify(prev) === JSON.stringify(next)) continue;
        if (next.length) node.props = { ...node.props, runs: next };
        else {
          const { runs: _drop, ...rest } = node.props;
          node.props = rest;
        }
        touched.push(node.id);
        changed = true;
      }
      if (!changed) return false;
      reflowFromIds(page.components, touched);
      touchMainsContaining(touched);
      markStruct();
      for (const id of touched) {
        const node = page.components.find(n => n.id === id);
        if (node)
          emitCollab('node.patch', page.id, {
            id,
            fields: { props: { runs: node.props.runs } }
          });
      }
      ok = true;
      return true;
    });
    return ok;
  }

  /** 整段替换 runs（规范化后写入）。20260923-chenweihua */
  function setNodeTextRuns(ids: string[], runs: TextRun[] | null): boolean {
    let ok = false;
    runUndoable('区间样式', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const touched: string[] = [];
      let changed = false;
      for (const id of ids) {
        const target = resolveOverrideWriteTarget(id, page.components);
        if (!target || target.kind === 'override') continue;
        const node = target.node;
        const text = typeof node.props?.text === 'string' ? node.props.text : '';
        const next = runs ? normalizeTextRuns(runs, text.length) : [];
        const prev = readTextRuns(node.props?.runs, text.length);
        if (JSON.stringify(prev) === JSON.stringify(next)) continue;
        if (next.length) node.props = { ...node.props, runs: next };
        else {
          const { runs: _drop, ...rest } = node.props;
          node.props = rest;
        }
        touched.push(node.id);
        changed = true;
      }
      if (!changed) return false;
      reflowFromIds(page.components, touched);
      touchMainsContaining(touched);
      markStruct();
      ok = true;
      return true;
    });
    return ok;
  }

  /** 项目文本样式列表（只读视图）。20260923-chenweihua */
  function textStyles() {
    return doc.value?.textStyles ?? [];
  }

  /**
   * 从当前选中节点外观创建命名文本样式，并挂 props.textStyleId。
   * 20260923-chenweihua（P3-T39-02）
   */
  function createTextStyleFromNodes(ids: string[], name?: string): string | null {
    const value = doc.value;
    if (!value || ids.length === 0) return null;
    const page = currentPage.value;
    if (!page) return null;
    const first = page.components.find(n => n.id === ids[0]);
    if (!first) return null;
    const payload = extractTextStylePayload(first.style);
    if (Object.keys(payload).length === 0) return null;
    const styleName = (name?.trim() || first.name || '文本样式').trim();
    const libraryBefore = librarySnapshot(value);
    let createdId: string | null = null;
    runUndoable(
      '新建文本样式',
      () => {
        const current = doc.value;
        const pg = currentPage.value;
        if (!current || !pg) return false;
        const def = createTextStyleDef(styleName, payload);
        const list = current.textStyles ? current.textStyles.slice() : [];
        list.push(def);
        current.textStyles = list;
        for (const id of ids) {
          const node = pg.components.find(n => n.id === id);
          if (!node) continue;
          node.props = { ...node.props, textStyleId: def.id };
        }
        markLibraryDirty();
        markStruct();
        createdId = def.id;
        return true;
      },
      { libraryBefore }
    );
    return createdId;
  }

  /** 应用命名文本样式：写 style 字段 + props.textStyleId。20260923-chenweihua */
  function applyTextStyle(ids: string[], styleId: string): boolean {
    const value = doc.value;
    if (!value || ids.length === 0) return false;
    const def = (value.textStyles ?? []).find(s => s.id === styleId);
    if (!def) return false;
    const patch = textStylePayloadToStylePatch(def.style);
    let ok = false;
    runUndoable('应用文本样式', () => {
      const page = currentPage.value;
      if (!page) return false;
      const touched: string[] = [];
      for (const id of ids) {
        const target = resolveOverrideWriteTarget(id, page.components);
        if (!target || target.kind === 'override') continue;
        target.node.style = { ...target.node.style, ...patch };
        target.node.props = { ...target.node.props, textStyleId: styleId };
        touched.push(target.node.id);
      }
      if (touched.length === 0) return false;
      reflowFromIds(page.components, touched);
      touchMainsContaining(touched);
      markStruct();
      ok = true;
      return true;
    });
    return ok;
  }

  /** 断开命名样式引用（保留当前 style 字面量）。20260923-chenweihua */
  function detachTextStyle(ids: string[]): boolean {
    let ok = false;
    runUndoable('断开文本样式', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      let changed = false;
      for (const id of ids) {
        const target = resolveOverrideWriteTarget(id, page.components);
        if (!target || target.kind === 'override') continue;
        if (target.node.props?.textStyleId == null) continue;
        const { textStyleId: _drop, ...rest } = target.node.props;
        target.node.props = rest;
        changed = true;
      }
      if (!changed) return false;
      markStruct();
      ok = true;
      return true;
    });
    return ok;
  }

  function renameTextStyle(styleId: string, name: string): boolean {
    const value = doc.value;
    if (!value) return false;
    const libraryBefore = librarySnapshot(value);
    let changed = false;
    runUndoable(
      '重命名文本样式',
      () => {
        const current = doc.value;
        if (!current?.textStyles) return false;
        const next = renameTextStyleDef(current.textStyles, styleId, name);
        if (!next) return false;
        current.textStyles = next;
        markLibraryDirty();
        markStruct();
        changed = true;
        return true;
      },
      { libraryBefore }
    );
    return changed;
  }

  function updateTextStyle(styleId: string, style: TextStylePayload): boolean {
    const value = doc.value;
    if (!value) return false;
    const libraryBefore = librarySnapshot(value);
    let changed = false;
    runUndoable(
      '更新文本样式',
      () => {
        const current = doc.value;
        if (!current?.textStyles) return false;
        const next = updateTextStyleDefPayload(current.textStyles, styleId, style);
        if (!next) return false;
        current.textStyles = next;
        markLibraryDirty();
        markStruct();
        changed = true;
        return true;
      },
      { libraryBefore }
    );
    return changed;
  }

  function removeTextStyle(styleId: string): boolean {
    const value = doc.value;
    if (!value) return false;
    const libraryBefore = librarySnapshot(value);
    let changed = false;
    runUndoable(
      '删除文本样式',
      () => {
        const current = doc.value;
        if (!current?.textStyles) return false;
        const next = removeTextStyleDef(current.textStyles, styleId);
        if (!next) return false;
        current.textStyles = next.length ? next : undefined;
        if (!current.textStyles) delete current.textStyles;
        scrubDocumentTextStyleIds(current.pages, new Set([styleId]));
        markLibraryDirty();
        markStruct();
        changed = true;
        return true;
      },
      { libraryBefore }
    );
    return changed;
  }

  /**
   * 写表格 cells。归一化成矩形后整表替换，行列变化时同步节点宽高与列宽比例。
   * 进「表格」撤销（可合并）。Delete 仍走 removeComponents，不在这里删节点。
   * 20260919-chenweihua / 20260921 包围盒、列宽、格子随协作补丁走
   */
  function setNodeCells(ids: string[], cells: CellGrid) {
    const next = normalizeCells(cells);
    const nextSize = cellSize(next);
    runUndoable(
      '表格',
      () => {
        const page = currentPage.value;
        if (!page || ids.length === 0) return false;
        const target = new Set(ids);
        let changed = false;
        for (const node of page.components) {
          if (!target.has(node.id) || node.type !== 'table') continue;
          const prevSize = cellSize(normalizeCells(node.cells));
          const box = tableOuterSize(node.width, node.height, prevSize, nextSize);
          const nextWidths = syncColWidths(node.props?.colWidths, prevSize.cols, nextSize.cols);
          const nextMerges = syncMerges(node.props?.merges, nextSize);
          const sameCells = JSON.stringify(normalizeCells(node.cells)) === JSON.stringify(next);
          const sameWidths =
            JSON.stringify(normalizeColWidths(node.props?.colWidths, prevSize.cols)) === JSON.stringify(nextWidths);
          const sameMerges =
            JSON.stringify(normalizeMerges(node.props?.merges, prevSize.rows, prevSize.cols)) ===
            JSON.stringify(nextMerges);
          if (sameCells && sameWidths && sameMerges && box.width === node.width && box.height === node.height) continue;
          node.cells = cloneValue(next);
          node.width = box.width;
          node.height = box.height;
          node.props = {
            ...node.props,
            colWidths: nextWidths,
            merges: nextMerges
          };
          changed = true;
          emitCollab('node.patch', page.id, {
            id: node.id,
            fields: {
              width: node.width,
              height: node.height,
              cells: cloneValue(next),
              props: { colWidths: nextWidths, merges: nextMerges }
            }
          });
        }
        if (!changed) return false;
        touchMainsContaining(ids);
        markStruct();
        return true;
      },
      { merge: true }
    );
  }

  /** 仅写列宽比例；拖列线松手时用。20260921-chenweihua */
  function setNodeColWidths(ids: string[], colWidths: number[]) {
    runUndoable(
      '表格列宽',
      () => {
        const page = currentPage.value;
        if (!page || ids.length === 0) return false;
        const target = new Set(ids);
        let changed = false;
        for (const node of page.components) {
          if (!target.has(node.id) || node.type !== 'table') continue;
          const cols = cellSize(normalizeCells(node.cells)).cols;
          const next = syncColWidths(colWidths, cols, cols);
          const prev = syncColWidths(node.props?.colWidths, cols, cols);
          if (JSON.stringify(prev) === JSON.stringify(next)) continue;
          node.props = { ...node.props, colWidths: next };
          changed = true;
          emitCollab('node.patch', page.id, {
            id: node.id,
            fields: { props: { colWidths: next } }
          });
        }
        if (!changed) return false;
        touchMainsContaining(ids);
        markStruct();
        return true;
      },
      { merge: true }
    );
  }

  /**
   * 在当前页落一颗评论钉。返回 id；没有当前页返回 null。
   * 20260919-chenweihua
   */
  function addCommentPin(x: number, y: number, content = ''): string | null {
    if (blockedLocal('comment')) return null;
    const page = currentPage.value;
    if (!page) return null;
    const pin = createCommentPin(x, y, page.id, content);
    runUndoable(
      '评论',
      () => {
        const target = currentPage.value;
        if (!target || target.id !== page.id) return false;
        if (!target.comments) target.comments = [];
        target.comments.push(pin);
        markStruct();
        emitCollab('comment.upsert', target.id, { pin });
        return true;
      },
      { collabKind: 'comment' }
    );
    return pin.id;
  }

  function updateCommentContent(id: string, content: string) {
    runUndoable(
      '评论',
      () => {
        const page = currentPage.value;
        const pin = page?.comments?.find(item => item.id === id);
        if (!page || !pin || pin.content === content) return false;
        pin.content = content;
        markStruct();
        emitCollab('comment.upsert', page.id, { pin });
        return true;
      },
      { merge: true, collabKind: 'comment' }
    );
  }

  function replyComment(parentId: string, content: string): boolean {
    if (blockedLocal('comment')) return false;
    const text = content.trim();
    if (!text) return false;
    const page = currentPage.value;
    const parent = page?.comments?.find(item => item.id === parentId && !item.parentId);
    if (!page || !parent) return false;
    const pin = createCommentPin(parent.x, parent.y, page.id, text, parent.id);
    runUndoable(
      '评论',
      () => {
        const target = currentPage.value;
        if (!target) return false;
        if (!target.comments) target.comments = [];
        target.comments.push(pin);
        markStruct();
        emitCollab('comment.upsert', target.id, { pin });
        return true;
      },
      { collabKind: 'comment' }
    );
    return true;
  }

  function setCommentResolved(id: string, resolved: boolean) {
    runUndoable(
      '评论',
      () => {
        const page = currentPage.value;
        const pin = page?.comments?.find(item => item.id === id && !item.parentId);
        if (!pin || !page || pin.resolved === resolved) return false;
        pin.resolved = resolved;
        markStruct();
        emitCollab('comment.upsert', page.id, { pin });
        return true;
      },
      { collabKind: 'comment' }
    );
  }

  function removeComment(id: string) {
    runUndoable(
      '评论',
      () => {
        const page = currentPage.value;
        if (!page?.comments) return false;
        const next = page.comments.filter(item => item.id !== id && item.parentId !== id);
        if (next.length === page.comments.length) return false;
        page.comments = next;
        markStruct();
        emitCollab('comment.delete', page.id, { id });
        return true;
      },
      { collabKind: 'comment' }
    );
  }

  /**
   * 按页 id 写回版本切片。未出现在快照里的页不动。一条「恢复版本」撤销。
   * 20260919-chenweihua
   */
  function restorePageSlices(slices: PageVersionSlice[]): boolean {
    const value = doc.value;
    if (!value || slices.length === 0) return false;
    const byId = new Map(slices.map(item => [item.id, item]));
    let touched = false;
    runUndoable('恢复版本', () => {
      for (const page of value.pages) {
        const slice = byId.get(page.id);
        if (!slice) continue;
        page.components = cloneValue(slice.components);
        page.comments = cloneValue(slice.comments);
        page.guides = cloneValue(slice.guides);
        page.background = slice.background === null ? null : cloneValue(slice.background);
        page.view = { ...slice.view };
        touched = true;
      }
      if (!touched) return false;
      clearExpandCache();
      markStruct();
      // 20261227-chenweihua：协作态整页由房间压实落库，版本恢复是整页替换而非节点级 op ——
      // 不把恢复后的整页补进房间，保存/flush 压实的仍是恢复前内容（重载/预览读到旧节点数）。
      // 整页 page.patch 是协作态唯一合法的整页上行通道（见 replayCollabPage）。
      for (const page of value.pages) {
        if (!byId.has(page.id)) continue;
        replayCollabPage(page.id);
      }
      return true;
    });
    return touched;
  }

  /**
   * 应用一条服务器操作。远程期间不回声。增删页走现有挂树。
   * 20260920-chenweihua
   */
  function applyRemoteOp(op: CollabOp): boolean {
    return runCollabRemote(() => {
      const value = doc.value;
      if (!value) return false;
      // 文档级字段：applyCollabOp 只吃 pages，这里单独落。20260923-chenweihua
      if (op.kind === 'document.patch') {
        const fields =
          op.payload?.fields && typeof op.payload.fields === 'object'
            ? (op.payload.fields as Record<string, unknown>)
            : null;
        if (!fields || !('background' in fields)) return false;
        const bg = fields.background;
        value.background = bg === null || bg === undefined ? value.background : cloneValue(bg as CanvasBackground);
        useHistoryStore().clear();
        clearExpandCache();
        markStruct();
        return true;
      }
      const outcome = applyCollabOp(value.pages, op);
      if (outcome.type === 'noop' || outcome.type === 'reject') return false;
      if (outcome.type === 'add-page') {
        addPage(outcome.page, 0);
        return true;
      }
      if (outcome.type === 'remove-page') {
        return removePage(outcome.id);
      }
      useHistoryStore().clear();
      clearExpandCache();
      markStruct();
      return true;
    });
  }

  /**
   * 快照里的表格格子收成矩形，和 node.patch 同一套规则。
   * 20260921-chenweihua
   */
  function normalizeRemoteTableCells(components: ComponentSchema[]) {
    for (const node of components) {
      if (node.type !== 'table' || !Array.isArray(node.cells)) continue;
      node.cells = normalizeCells(node.cells);
    }
  }

  /**
   * 加入房间时用服务器快照对齐。空快照不覆盖本地。
   *
   * 20260920-chenweihua
   * @param keepLocal 「本机还没交账给房间的页」名单：这些页保留本机内容，不被快照洗掉。
   *   为什么需要它 —— 断线期间（socket 未 OPEN，op 帧直接丢弃）的编辑只活在内存里，
   *   重连时服务端第一件事就是推一份快照下来。若无条件覆盖，那次编辑就被房间里的旧内容抹掉，
   *   而会话层的脏账仍挂着：用户点保存 → 整页重放发上去的是「已被抹掉的旧内容」→
   *   服务端内容原样不动、脏账却被销掉，症状是「不报错、不提示，但改动就是没落库」。
   *   由调用方（useOnlineCollab 的 snapshot 分支）在保住本机内容后整页重放上行，一次收敛差异。
   */
  function applyCollabSnapshot(pages: StudioPage[], keepLocal?: ReadonlySet<string>): boolean {
    return runCollabRemote(() => {
      const value = doc.value;
      if (!value || pages.length === 0) return false;
      ensureDocumentCanvasTree(value);
      const canvas = findCanvas(value, value.currentCanvasId) ?? activeCanvases(value.canvases)[0];
      if (!canvas) return false;
      const incoming = new Map(pages.map(page => [page.id, page]));
      for (const page of [...value.pages]) {
        const next = incoming.get(page.id);
        if (!next) continue;
        // 两种情况都只把这一条快照消费掉（不参与后面的「快照新页搬运/补挂」），本机内容一行不动：
        //  ① 本机为准的页（keepLocal）；
        //  ② 快照里这一页「内容未就绪」（懒加载页壳 / 修复前写进快照的页壳）——页壳的 components
        //     是空数组，覆盖下去等于把这一页清空，而会话层的脏账还挂着，表现是「不报错、不提示，
        //     这一页的内容没了」。20261214-chenweihua（P0-9）
        // 判定口径与服务端 isPageContentNotReady 一致：显式 contentReady=false，或压根不是数组。
        // 只挡「本机已有这一页」的覆盖；本机没有的新页仍照常补挂（不凭空造内容，也不隐藏页）。
        if (keepLocal?.has(page.id) || next.contentReady === false || !Array.isArray(next.components)) {
          incoming.delete(page.id);
          continue;
        }
        page.components = cloneValue(next.components);
        normalizeRemoteTableCells(page.components);
        page.comments = cloneValue(next.comments ?? []);
        page.guides = cloneValue(next.guides ?? []);
        page.name = next.name || page.name;
        page.background = next.background == null ? null : cloneValue(next.background);
        incoming.delete(page.id);
      }
      for (const page of incoming.values()) {
        page.canvasId = canvas.id;
        page.components ??= [];
        normalizeRemoteTableCells(page.components);
        page.comments ??= [];
        page.guides ??= [];
        canvas.pages.push(page);
      }
      // 快照里没有的页一律保留本机，绝不当作「已被删除」。20261214-chenweihua（P0-9 续）
      // 房间可能是残缺的：客户端 baseline 因页壳未水合被推迟、或被服务端整批拒绝时，房间为空；
      // 之后任意一条 op 会让 healRoom 只从库补进「被触及的那一页」，压实出来的快照就只有这一页。
      // 原实现按快照裁剪本机页列表（filter keep.has），其余页会从界面上消失 —— 不报错、不提示。
      // 删除走 page.delete op（先在内存里删掉），不靠「快照里没有」表达。
      const attached = new Set<string>();
      for (const item of value.canvases) {
        for (const page of item.pages) attached.add(page.id);
      }
      for (const item of value.canvases) {
        if (item.pages.length > 0) continue;
        const spare = pages.find(page => !attached.has(page.id));
        if (!spare) break;
        spare.canvasId = item.id;
        item.pages.push(spare);
        attached.add(spare.id);
      }
      syncFlatPages(value);
      if (!value.pages.some(page => page.id === value.currentPageId)) {
        value.currentPageId = value.pages[0]?.id ?? '';
      }
      useHistoryStore().clear();
      clearExpandCache();
      markStruct();
      return true;
    });
  }

  /**
   * 把本机这一页的当前内容整页重放进协作房间，返回本次发出的 clientOpId（没发出去则为空数组）。
   *
   * 20261001-chenweihua：这是「服务端拒收」的唯一回退路径。
   * 原来拒收后退回 HTTP 整页 PUT，而 PUT 带 revision 乐观锁、协作期间的改动又不会回写本机 revision，
   * 于是反复撞 409「该页面已被其他会话修改」，用户只能刷新页面。改成走 op 通道后，
   * 房间内存是权威、没有 revision 这一层，重放就能把内容对齐，409 与「必须刷新」一起消失。
   *
   * 为什么发整页而不是只补被拒的那几条：拒收意味着房间这一页已经和本机脱节（缺页 / 缺节点 / 缺字段），
   * 单独补一条只解决表面症状，下一轮还会被拒。整页对齐一次到位，重放批次由调用方去抖合并。
   *
   * 字段集必须与服务端 CollabApplier.PAGE_FIELDS 完全一致（11 个），少一个键对端就漏一块内容；
   * 用 null 表示「本机没有这个字段」，两边都把 null 当删除处理，口径一致。
   */
  function replayCollabPage(pageId: string): string[] {
    const page = doc.value?.pages.find(item => item.id === pageId);
    // 未水合页壳没有真实内容，重放等于用空页覆盖房间，直接放弃
    if (!page || page.contentReady === false) return [];
    const fields: Record<string, unknown> = {
      name: page.name,
      background: page.background ?? null,
      guides: cloneValue(page.guides ?? []),
      // components 整块替换：节点级补丁在脱节状态下补不全，整页替换才是幂等的
      components: cloneValue(page.components ?? []),
      comments: cloneValue(page.comments ?? []),
      workspaceBackground: page.workspaceBackground ?? null,
      breakpoints: cloneValue(page.breakpoints ?? []),
      activeBreakpointId: page.activeBreakpointId ?? null,
      events: cloneValue(page.events ?? []),
      variables: cloneValue(page.variables ?? []),
      preview: page.preview ?? null
    };
    const clientOpId = emitCollab('page.patch', pageId, { fields });
    return clientOpId ? [clientOpId] : [];
  }

  /**
   * 容器化：选中对象包进新 Frame（文档 11 P1-T26-05）。
   * 一条撤销；成功返回 frame id，失败 null。
   * 20260922-chenweihua
   */
  function wrapInFrame(ids: string[]): string | null {
    let frameId: string | null = null;
    runUndoable('容器化', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const plan = planWrapInFrame(page.components, ids);
      if (!plan) return false;

      const frame = plan.frame;
      // 子节点抬到 frame 之上，相对序不变
      const ordered = [...plan.childIds]
        .map(id => page.components.find(c => c.id === id)!)
        .filter(Boolean)
        .sort((a, b) => a.zIndex - b.zIndex);
      ordered.forEach((child, index) => {
        child.parentId = frame.id;
        child.zIndex = frame.zIndex + 1 + index;
      });

      page.components.push(frame);
      frameId = frame.id;

      const touchIds = [frame.id, ...plan.childIds];
      reflowFromIds(page.components, touchIds);
      markStruct();
      emitCollab('node.upsert', page.id, { node: frame });
      emitLive(page.id, plan.childIds, ['parentId', 'zIndex']);
      return true;
    });
    return frameId;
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
      if (changed) {
        markStruct();
        emitLive(page.id, ids, ['groupId']);
      }
      return changed;
    });
  }

  /**
   * 解组。
   * 作用于「这些对象所属的整个组」，而不是仅传入的 id ——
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
      const cleared: string[] = [];
      for (const node of page.components) {
        if (node.groupId && groups.has(node.groupId)) {
          node.groupId = null;
          cleared.push(node.id);
          changed = true;
        }
      }
      if (changed) {
        markStruct();
        emitLive(page.id, cleared, ['groupId']);
      }
      return changed;
    });
  }

  /**
   * 参数化图形转曲为 vector（文档 07 §1.1.3 / M9）。
   * 已是 vector 的跳过；不可转曲的跳过；全部跳过则不入历史。
   * 20260918-chenweihua
   */
  function convertToVector(ids: string[]): boolean {
    let ok = false;
    runUndoable('转曲', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const target = new Set(ids);
      let changed = false;
      for (let i = 0; i < page.components.length; i++) {
        const node = page.components[i];
        if (!target.has(node.id) || node.type === 'vector' || !canConvertToVector(node)) continue;
        const v = toVector(node);
        if (!v) continue;
        page.components[i] = v;
        changed = true;
        emitCollab('node.delete', page.id, { ids: [v.id] });
        emitCollab('node.upsert', page.id, { node: v });
      }
      if (changed) markStruct();
      ok = changed;
      return changed;
    });
    return ok;
  }

  /**
   * 布尔运算。点数预估超过阈值走 Worker，否则主线程同步。
   * 返回结果节点 id（已写入当前页）。空结果仍保留空 vector。
   * 20260918-chenweihua
   */
  function commitBoolean(ordered: ComponentSchema[], produced: VectorNode | null): string | null {
    if (!produced) return null;
    let id: string | null = null;
    runUndoable('布尔', () => {
      const page = currentPage.value;
      if (!page) return false;
      const remove = new Set(ordered.map(n => n.id));
      page.components = page.components.filter(n => !remove.has(n.id));
      const maxZ = page.components.reduce((acc, item) => (item.zIndex > acc ? item.zIndex : acc), 0);
      produced.zIndex = maxZ + 1;
      page.components.push(produced);
      markStruct();
      emitCollab('node.delete', page.id, { ids: [...remove] });
      emitCollab('node.upsert', page.id, { node: produced });
      id = produced.id;
      return true;
    });
    return id;
  }

  function collectBooleanNodes(ids: string[]): ComponentSchema[] | null {
    const page = currentPage.value;
    if (!page || ids.length < 2) return null;
    const ordered: ComponentSchema[] = [];
    for (const id of ids) {
      const node = page.components.find(n => n.id === id);
      if (node && canConvertToVector(node)) ordered.push(node);
    }
    return ordered.length >= 2 ? ordered : null;
  }

  function booleanSelected(ids: string[], op: BoolOp): Promise<string | null> {
    const ordered = collectBooleanNodes(ids);
    if (!ordered) return Promise.resolve(null);
    if (shouldOffloadBool(estimateBoolPoints(ordered))) {
      return booleanOperateOffthread(ordered, op).then(produced => commitBoolean(ordered, produced));
    }
    return Promise.resolve(commitBoolean(ordered, booleanOperate(ordered, op)));
  }

  function reframeVector(node: VectorNode) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const sub of node.subPaths) {
      for (const a of sub.anchors) {
        const pts = [{ x: a.x, y: a.y }];
        if (a.hIn) pts.push({ x: a.x + a.hIn.x, y: a.y + a.hIn.y });
        if (a.hOut) pts.push({ x: a.x + a.hOut.x, y: a.y + a.hOut.y });
        for (const p of pts) {
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x > maxX) maxX = p.x;
          if (p.y > maxY) maxY = p.y;
        }
      }
    }
    if (!Number.isFinite(minX)) return;
    if (node.rotate) {
      node.width = Math.max(1, Math.max(node.width, maxX));
      node.height = Math.max(1, Math.max(node.height, maxY));
      return;
    }
    for (const sub of node.subPaths) {
      for (const a of sub.anchors) {
        a.x -= minX;
        a.y -= minY;
      }
    }
    node.left += minX;
    node.top += minY;
    node.width = Math.max(1, maxX - minX);
    node.height = Math.max(1, maxY - minY);
  }

  /** 路径编辑提交：一次历史。拖拽过程中不要调。 */
  function commitVectorPaths(nodeId: string, subPaths: SubPath[]): boolean {
    let ok = false;
    runUndoable('路径', () => {
      const page = currentPage.value;
      const node = page?.components.find(n => n.id === nodeId);
      if (!node || node.type !== 'vector') return false;
      const vector = node as VectorNode;
      vector.subPaths = subPaths;
      reframeVector(vector);
      markStruct();
      ok = true;
      return true;
    });
    return ok;
  }

  function deleteVectorAnchors(nodeId: string, ids: string[]): boolean {
    if (ids.length === 0) return false;
    let ok = false;
    runUndoable('删除锚点', () => {
      const page = currentPage.value;
      const node = page?.components.find(n => n.id === nodeId);
      if (!node || node.type !== 'vector') return false;
      const vector = node as VectorNode;
      const drop = new Set(ids);
      vector.subPaths = vector.subPaths.map(sub => removeAnchors(sub, drop)).filter(sub => sub.anchors.length > 0);
      reframeVector(vector);
      markStruct();
      ok = true;
      return true;
    });
    return ok;
  }

  /** 显式重拟合：折线锚点 → 三次曲线。失败保持折线（fitCubic 内部回退）。 */
  function refitVector(nodeId: string): boolean {
    let ok = false;
    runUndoable('重拟合', () => {
      const page = currentPage.value;
      const node = page?.components.find(n => n.id === nodeId);
      if (!node || node.type !== 'vector') return false;
      const vector = node as VectorNode;
      vector.subPaths = vector.subPaths.map(sub => {
        const pts = flattenSubPath(sub, 0.5);
        if (pts.length < 2) return sub;
        return {
          ...cubicsToSubPath(fitCubic(pts, 0.5), sub.closed),
          id: sub.id
        };
      });
      reframeVector(vector);
      markStruct();
      ok = true;
      return true;
    });
    return ok;
  }

  /**
   * 选中锚点轮换角点 → 平滑 → 对称。
   * 20260924-chenweihua（D3.20）
   */
  function cycleVectorAnchorKinds(nodeId: string, ids: string[]): boolean {
    if (ids.length === 0) return false;
    let ok = false;
    runUndoable('端点类型', () => {
      const page = currentPage.value;
      const node = page?.components.find(n => n.id === nodeId);
      if (!node || node.type !== 'vector') return false;
      const vector = node as VectorNode;
      const idSet = new Set(ids);
      vector.subPaths = vector.subPaths.map(sub =>
        mapAnchorsInSub(sub, idSet, (anchor, prev, next) => cycleAnchorKind(anchor, { prev, next }))
      );
      reframeVector(vector);
      markStruct();
      ok = true;
      return true;
    });
    return ok;
  }

  /**
   * 路径简化：展平 → Douglas-Peucker → 折线角点。
   * 20260924-chenweihua（D3.21）
   */
  function simplifyVector(nodeId: string): boolean {
    let ok = false;
    runUndoable('简化路径', () => {
      const page = currentPage.value;
      const node = page?.components.find(n => n.id === nodeId);
      if (!node || node.type !== 'vector') return false;
      const vector = node as VectorNode;
      vector.subPaths = vector.subPaths.map(sub => simplifySubPath(sub, 0.2));
      reframeVector(vector);
      markStruct();
      ok = true;
      return true;
    });
    return ok;
  }

  /**
   * 反转路径方向（锚点顺序 + 出入手柄对调）。
   * 20260924-chenweihua（D3.21）
   */
  function reverseVector(nodeId: string): boolean {
    let ok = false;
    runUndoable('反转路径', () => {
      const page = currentPage.value;
      const node = page?.components.find(n => n.id === nodeId);
      if (!node || node.type !== 'vector') return false;
      const vector = node as VectorNode;
      vector.subPaths = vector.subPaths.map(reverseSubPath);
      reframeVector(vector);
      markStruct();
      ok = true;
      return true;
    });
    return ok;
  }

  /**
   * 闭合开放子路径（≥3 锚点）。
   * 20260924-chenweihua（D3.21）
   */
  function closeVector(nodeId: string): boolean {
    let ok = false;
    runUndoable('闭合路径', () => {
      const page = currentPage.value;
      const node = page?.components.find(n => n.id === nodeId);
      if (!node || node.type !== 'vector') return false;
      const vector = node as VectorNode;
      let changed = false;
      vector.subPaths = vector.subPaths.map(sub => {
        if (sub.closed || sub.anchors.length < 3) return sub;
        changed = true;
        return closeSubPath(sub);
      });
      if (!changed) return false;
      reframeVector(vector);
      markStruct();
      ok = true;
      return true;
    });
    return ok;
  }

  /** 钢笔起笔：在世界坐标放下单锚点开放路径，返回节点 id。 */
  function beginVectorPen(world: { x: number; y: number }): string | null {
    let id: string | null = null;
    runUndoable('钢笔', () => {
      const page = currentPage.value;
      if (!page) return false;
      const nodeId = nextId('vec');
      const anchorId = nextId('an');
      const subId = nextId('sp');
      const maxZ = page.components.reduce((acc, item) => (item.zIndex > acc ? item.zIndex : acc), 0);
      const node: VectorNode = {
        id: nodeId,
        type: 'vector',
        left: world.x,
        top: world.y,
        width: 1,
        height: 1,
        rotate: 0,
        name: '路径',
        zIndex: maxZ + 1,
        locked: false,
        hidden: false,
        groupId: null,
        parentId: null,
        style: {
          stroke: { color: '#1e1e1e', width: 2 },
          fill: { type: 'none' }
        },
        radius: 0,
        opacity: 1,
        props: {},
        fillRule: 'nonzero',
        subPaths: [
          {
            id: subId,
            closed: false,
            anchors: [
              {
                id: anchorId,
                x: 0,
                y: 0,
                hIn: null,
                hOut: null,
                smooth: false
              }
            ]
          }
        ]
      };
      page.components.push(node);
      markStruct();
      id = nodeId;
      return true;
    });
    return id;
  }

  /**
   * 钢笔追加锚点。距起点 ≤ closeDist（世界）且已有 ≥3 点则闭合。
   * 返回 true 表示已闭合。
   */
  function appendVectorPen(nodeId: string, world: { x: number; y: number }, closeDist: number): boolean {
    const page = currentPage.value;
    const node = page?.components.find(n => n.id === nodeId);
    if (!node || node.type !== 'vector') return false;
    const vector = node as VectorNode;
    const sub = vector.subPaths[0];
    if (!sub) return false;
    const local = worldToLocalPoint(world, vector);
    const first = sub.anchors[0];
    if (first && sub.anchors.length >= 3 && Math.hypot(local.x - first.x, local.y - first.y) <= closeDist) {
      runUndoable('闭合路径', () => {
        const current = currentPage.value?.components.find(n => n.id === nodeId) as VectorNode | undefined;
        const target = current?.subPaths[0];
        if (!target) return false;
        current.subPaths[0] = closeSubPath(target);
        markStruct();
        return true;
      });
      return true;
    }
    runUndoable('钢笔', () => {
      const current = currentPage.value?.components.find(n => n.id === nodeId) as VectorNode | undefined;
      const target = current?.subPaths[0];
      if (!current || !target) return false;
      const p = worldToLocalPoint(world, current);
      target.anchors.push({
        id: nextId('an'),
        x: p.x,
        y: p.y,
        hIn: null,
        hOut: null,
        smooth: false
      });
      reframeVector(current);
      markStruct();
      return true;
    });
    return false;
  }

  function ensureLibrary(value: StudioDocument): ComponentLibrary {
    if (!value.componentDefs) value.componentDefs = [];
    if (!value.componentSets) value.componentSets = [];
    if (!value.tokenCollections) value.tokenCollections = [];
    return {
      defs: value.componentDefs,
      sets: value.componentSets,
      tokens: value.tokenCollections
    };
  }

  /** 选中根（含子孙）转为主组件。20260919-chenweihua */
  function createMainComponent(ids: string[]): boolean {
    const value = doc.value;
    if (!value) return false;
    const libraryBefore = librarySnapshot(value);
    let created = false;
    runUndoable(
      '创建组件',
      () => {
        const page = currentPage.value;
        const current = doc.value;
        if (!page || !current) return false;
        const library = ensureLibrary(current);
        const rootId = resolveComponentRoot(page.components, ids);
        if (!rootId) return false;
        const result = createComponentDef(library, page.components, rootId);
        if (!result.ok) return false;
        current.componentDefs.push(result.def);
        markLibraryDirty();
        clearExpandCache();
        markStruct();
        created = true;
        return true;
      },
      { libraryBefore }
    );
    return created;
  }

  /** 从主组件或已有实例再造一个实例壳。 */
  function createInstance(ids: string[]): string | null {
    let createdId: string | null = null;
    runUndoable('创建实例', () => {
      const page = currentPage.value;
      const current = doc.value;
      if (!page || !current || ids.length !== 1) return false;
      const node = page.components.find(c => c.id === ids[0]);
      if (!node) return false;
      const library = ensureLibrary(current);
      let defId = node.componentId;
      let main = node;
      let variantValues = node.variantValues;
      let propValues = node.propValues;
      if (!defId) {
        const def = findDefByMain(library, node.id);
        if (!def) return false;
        defId = def.id;
        variantValues = undefined;
        propValues = undefined;
      } else {
        const def = library.defs.find(d => d.id === defId);
        if (!def) return false;
        const resolved = resolveVariantDef(library, def, node.variantValues);
        const host = componentsHosting(current, resolved.mainNodeId);
        const found = host.find(c => c.id === resolved.mainNodeId);
        if (!found) return false;
        main = found;
      }
      const shell = buildInstanceShell(main, defId, {
        left: node.left + 24,
        top: node.top + 24
      });
      if (variantValues) shell.variantValues = { ...variantValues };
      if (propValues) shell.propValues = { ...propValues };
      const maxZ = page.components.reduce((acc, item) => (item.zIndex > acc ? item.zIndex : acc), 0);
      shell.zIndex = maxZ + 1;
      page.components.push(shell);
      clearExpandCache();
      markStruct();
      createdId = shell.id;
      return true;
    });
    return createdId;
  }

  /** 实例展开为普通节点，去掉 componentId。 */
  function detachInstance(ids: string[]): boolean {
    let changed = false;
    runUndoable('解除实例', () => {
      const page = currentPage.value;
      const current = doc.value;
      if (!page || !current) return false;
      const library = ensureLibrary(current);
      for (const id of [...ids]) {
        const idx = page.components.findIndex(c => c.id === id);
        if (idx < 0) continue;
        const node = page.components[idx];
        if (!node.componentId) continue;
        const def = library.defs.find(d => d.id === node.componentId);
        if (!def) continue;
        const resolved = resolveVariantDef(library, def, node.variantValues);
        const host = componentsHosting(current, resolved.mainNodeId);
        const resolveMain = (target: { mainNodeId: string }) => componentsHosting(current, target.mainNodeId);
        const materialized = materializeDetach(node, library, host, nextId, resolveMain);
        page.components.splice(idx, 1, ...materialized);
        changed = true;
      }
      if (!changed) return false;
      clearExpandCache();
      markStruct();
      return true;
    });
    return changed;
  }

  /** 清空实例 overrides（虚子 id 归根）。 */
  function resetInstance(ids: string[]): boolean {
    let changed = false;
    runUndoable('复位实例', () => {
      const page = currentPage.value;
      if (!page) return false;
      const seen = new Set<string>();
      for (const id of ids) {
        const target = resolveOverrideWriteTarget(id, page.components);
        if (!target || target.kind !== 'override') continue;
        if (seen.has(target.instance.id)) continue;
        seen.add(target.instance.id);
        if (!target.instance.overrides || Object.keys(target.instance.overrides).length === 0) continue;
        resetInstanceOverrides(target.instance);
        emitCollab('node.patch', page.id, {
          id: target.instance.id,
          fields: { overrides: {} }
        });
        changed = true;
      }
      if (!changed) return false;
      clearExpandCache();
      markStruct();
      return true;
    });
    return changed;
  }

  /**
   * 复位选中层对应路径的全部 override（虚子=该路径；实例根=path ''）。
   * 20260923-chenweihua
   */
  function resetInstancePath(ids: string[]): boolean {
    let changed = false;
    runUndoable('复位本层', () => {
      const page = currentPage.value;
      if (!page) return false;
      const touched = new Map<string, ComponentSchema>();
      for (const id of ids) {
        const target = resolveOverrideWriteTarget(id, page.components);
        if (!target || target.kind !== 'override') continue;
        if (!pathHasOverrides(target.instance, target.path)) continue;
        if (!clearOverridePath(target.instance, target.path)) continue;
        touched.set(target.instance.id, target.instance);
        changed = true;
      }
      if (!changed) return false;
      for (const [id, node] of touched) {
        emitCollab('node.patch', page.id, {
          id,
          fields: { overrides: node.overrides ?? {} }
        });
      }
      clearExpandCache();
      markStruct();
      return true;
    });
    return changed;
  }

  /**
   * 复位选中层上指定字段（如 style.fill → keys=['style'], styleKeys=['fill']）。
   * 20260923-chenweihua
   */
  function resetInstanceFields(ids: string[], keys: readonly string[], styleKeys?: readonly string[]): boolean {
    let changed = false;
    runUndoable('复位字段', () => {
      const page = currentPage.value;
      if (!page || keys.length === 0) return false;
      const touched = new Map<string, ComponentSchema>();
      for (const id of ids) {
        const target = resolveOverrideWriteTarget(id, page.components);
        if (!target || target.kind !== 'override') continue;
        if (!clearOverrideFields(target.instance, target.path, keys, styleKeys)) continue;
        touched.set(target.instance.id, target.instance);
        changed = true;
      }
      if (!changed) return false;
      for (const [id, node] of touched) {
        emitCollab('node.patch', page.id, {
          id,
          fields: { overrides: node.overrides ?? {} }
        });
      }
      clearExpandCache();
      markStruct();
      return true;
    });
    return changed;
  }

  /** 删除主组件定义，并清掉指向它的实例引用。 */
  function releaseMainComponent(ids: string[]): boolean {
    const value = doc.value;
    if (!value) return false;
    const libraryBefore = librarySnapshot(value);
    let changed = false;
    runUndoable(
      '脱离组件',
      () => {
        const current = doc.value;
        if (!current) return false;
        const library = ensureLibrary(current);
        const removeIds = new Set<string>();
        for (const id of ids) {
          const def = library.defs.find(d => d.mainNodeId === id);
          if (def) removeIds.add(def.id);
        }
        if (removeIds.size === 0) return false;
        // 先把指向这些定义的实例物化，避免留下空壳
        for (const page of current.pages) {
          for (let i = page.components.length - 1; i >= 0; i -= 1) {
            const node = page.components[i];
            if (!node.componentId || !removeIds.has(node.componentId)) continue;
            const def = library.defs.find(d => d.id === node.componentId);
            if (!def) {
              delete node.componentId;
              delete node.overrides;
              delete node.variantValues;
              delete node.propValues;
              continue;
            }
            const resolved = resolveVariantDef(library, def, node.variantValues);
            const host = componentsHosting(current, resolved.mainNodeId);
            const resolveMain = (target: { mainNodeId: string }) => componentsHosting(current, target.mainNodeId);
            const materialized = materializeDetach(node, library, host, nextId, resolveMain);
            page.components.splice(i, 1, ...materialized);
          }
        }
        current.componentDefs = library.defs.filter(d => !removeIds.has(d.id));
        current.componentSets = (current.componentSets ?? []).filter(set => {
          const still = current.componentDefs.some(d => d.setId === set.id);
          return still;
        });
        markLibraryDirty();
        clearExpandCache();
        markStruct();
        changed = true;
        return true;
      },
      { libraryBefore }
    );
    return changed;
  }

  function swapInstance(instanceId: string, nextDefId: string): boolean {
    let changed = false;
    runUndoable('交换组件', () => {
      const page = currentPage.value;
      const current = doc.value;
      if (!page || !current) return false;
      const node = page.components.find(c => c.id === instanceId);
      const def = (current.componentDefs ?? []).find(d => d.id === nextDefId);
      if (!node?.componentId || !def || node.componentId === nextDefId) return false;
      // 实例若挂在某主组件下，交换目标不得与宿主成环。20260923-chenweihua
      if (node.parentId) {
        const library = ensureLibrary(current);
        const msg = nestCycleMessage(
          library,
          page.components,
          { ...node, componentId: nextDefId },
          node.parentId,
          resolveMainPageForDef
        );
        if (msg) {
          flashComponentNotice(msg);
          return false;
        }
      }
      swapInstanceComponent(node, nextDefId);
      clearExpandCache();
      markStruct();
      changed = true;
      return true;
    });
    return changed;
  }

  function isMainComponent(id: string): boolean {
    const defs = doc.value?.componentDefs;
    return Boolean(defs?.some(d => d.mainNodeId === id));
  }

  /**
   * 多选主组件组合为变体集。命名须带 `名/轴=值`；无轴名时仍建集但轴为空。
   * 20260919-chenweihua
   */
  function combineAsVariants(ids: string[], setName?: string): boolean {
    const value = doc.value;
    if (!value || ids.length < 2) return false;
    const libraryBefore = librarySnapshot(value);
    let changed = false;
    runUndoable(
      '组合为变体',
      () => {
        const current = doc.value;
        if (!current) return false;
        const library = ensureLibrary(current);
        const members: typeof library.defs = [];
        for (const id of ids) {
          const def = library.defs.find(d => d.mainNodeId === id || d.id === id);
          if (!def) return false;
          members.push(def);
        }
        if (members.length < 2) return false;
        const setId = nextId('cset');
        const base = parseVariantName(members[0].name).base || members[0].name;
        const set = buildComponentSet(setId, setName?.trim() || base, members);
        current.componentSets.push(set);
        for (const def of members) {
          def.setId = setId;
          def.updatedAt = Date.now();
          def.structureVersion += 1;
        }
        markLibraryDirty();
        clearExpandCache();
        markStruct();
        changed = true;
        return true;
      },
      { libraryBefore }
    );
    return changed;
  }

  /** 写实例变体轴选择；展开时按轴换主树。 */
  function setVariantValues(instanceId: string, values: Record<string, string>): boolean {
    let changed = false;
    runUndoable('切换变体', () => {
      const page = currentPage.value;
      if (!page) return false;
      const node = page.components.find(c => c.id === instanceId);
      if (!node?.componentId) return false;
      node.variantValues = { ...values };
      clearExpandCache();
      markStruct();
      changed = true;
      return true;
    });
    return changed;
  }

  /** 写实例属性覆盖（boolean/text/swap）。 */
  function setPropValues(instanceId: string, values: Record<string, unknown>): boolean {
    let changed = false;
    runUndoable('组件属性', () => {
      const page = currentPage.value;
      if (!page) return false;
      const node = page.components.find(c => c.id === instanceId);
      if (!node?.componentId) return false;
      node.propValues = { ...(node.propValues ?? {}), ...values };
      clearExpandCache();
      markStruct();
      changed = true;
      return true;
    });
    return changed;
  }

  /**
   * 把主组件内某层暴露为实例属性。
   * nodeId 须在主树内；type 仅 boolean/text/swap。
   */
  function exposeComponentProp(
    mainNodeId: string,
    targetNodeId: string,
    prop: {
      name: string;
      type: 'boolean' | 'text' | 'swap';
      default?: boolean | string | null;
    }
  ): boolean {
    const value = doc.value;
    if (!value) return false;
    const libraryBefore = librarySnapshot(value);
    let changed = false;
    runUndoable(
      '暴露属性',
      () => {
        const current = doc.value;
        if (!current) return false;
        const library = ensureLibrary(current);
        const def = findDefByMain(library, mainNodeId);
        if (!def) return false;
        const host = componentsHosting(current, mainNodeId);
        const path = pathFromRoot(host, mainNodeId, targetNodeId);
        if (path === null) return false;
        const target = host.find(c => c.id === targetNodeId);
        if (!target) return false;
        let entry: ComponentProp;
        if (prop.type === 'boolean') {
          entry = {
            id: nextId('cprop'),
            name: prop.name.trim() || '可见',
            type: 'boolean',
            default: typeof prop.default === 'boolean' ? prop.default : !target.hidden,
            targetPath: path
          };
        } else if (prop.type === 'text') {
          entry = {
            id: nextId('cprop'),
            name: prop.name.trim() || '文本',
            type: 'text',
            default: typeof prop.default === 'string' ? prop.default : String(target.props?.text ?? ''),
            targetPath: path
          };
        } else {
          entry = {
            id: nextId('cprop'),
            name: prop.name.trim() || '替换',
            type: 'swap',
            default: typeof prop.default === 'string' ? prop.default : null,
            targetPath: path
          };
        }
        def.properties = [...def.properties, entry];
        def.updatedAt = Date.now();
        def.structureVersion += 1;
        markLibraryDirty();
        clearExpandCache();
        markStruct();
        changed = true;
        return true;
      },
      { libraryBefore }
    );
    return changed;
  }

  function removeComponentProp(mainNodeId: string, propId: string): boolean {
    const value = doc.value;
    if (!value) return false;
    const libraryBefore = librarySnapshot(value);
    let changed = false;
    runUndoable(
      '移除属性',
      () => {
        const current = doc.value;
        if (!current) return false;
        const def = findDefByMain(ensureLibrary(current), mainNodeId);
        if (!def) return false;
        const next = def.properties.filter(p => p.id !== propId);
        if (next.length === def.properties.length) return false;
        def.properties = next;
        def.updatedAt = Date.now();
        markLibraryDirty();
        clearExpandCache();
        markStruct();
        changed = true;
        return true;
      },
      { libraryBefore }
    );
    return changed;
  }

  /**
   * 绑定/解绑节点变量。tokenId 为 null 时解绑该字段。
   * 多选合成一次撤销，避免每个节点各压一栈。
   * 20260919-chenweihua
   */
  function setTokenBinding(
    nodeIds: string | readonly string[],
    field: keyof TokenBinding,
    tokenId: string | null
  ): boolean {
    const ids = typeof nodeIds === 'string' ? [nodeIds] : [...nodeIds];
    if (ids.length === 0) return false;
    let changed = false;
    runUndoable('绑定变量', () => {
      const page = currentPage.value;
      if (!page) return false;
      let touched = false;
      for (const nodeId of ids) {
        const node = page.components.find(c => c.id === nodeId);
        if (!node) continue;
        const next: TokenBinding = { ...(node.tokenBindings ?? {}) };
        if (tokenId === null) {
          if (next[field] === undefined) continue;
          Reflect.deleteProperty(next, field);
        } else if (next[field] === tokenId) {
          continue;
        } else {
          next[field] = tokenId;
        }
        const empty =
          !next.fillTokenId && !next.strokeTokenId && !next.textTokenId && !next.radiusTokenId && !next.spacingTokenId;
        if (empty) delete node.tokenBindings;
        else node.tokenBindings = next;
        touched = true;
      }
      if (!touched) return false;
      markStruct();
      changed = true;
      return true;
    });
    return changed;
  }

  /**
   * 从后台偏好恢复变量模式（跨设备；文档 35 §2.2 / §7 后台优先）。
   *
   * 后台响应即确认，值一律以后台为准 —— 本地不保留副本，也就不存在
   * 「本地旧值反过来覆盖后台」的窗口。后台不可用时静默保持默认值。
   */
  async function loadRemoteTokenMode(): Promise<void> {
    let remote: Record<string, unknown>;
    try {
      remote = await studioPreferenceHttp.listUserPreferences();
    } catch {
      return;
    }
    const mode = remote[TOKEN_MODE_PREF_KEY];
    if (typeof mode === 'string' && mode.length > 0 && mode !== tokenMode.value) {
      tokenMode.value = mode;
      clearTokenCache();
      markStruct();
    }
  }

  /**
   * 切换编辑器变量模式（不进撤销，不落文档）。
   * 只防抖写后台偏好；写失败不改本机值也不留本地副本。20260918-chenweihua
   */
  function setTokenMode(modeId: string): void {
    if (tokenMode.value === modeId) return;
    tokenMode.value = modeId;
    scheduleTokenModeBackendPush(modeId);
    clearTokenCache();
    markStruct();
  }

  // 启动即从后台偏好恢复变量模式；函数内部已吞掉一切异常，不会拒绝，不阻塞首帧。
  //
  // 20261013-chenweihua：未登录时跳过 —— 与 prefs store 的 syncPreferences 同因
  // （「全自定义」登录风格指向 Studio 预览页时本 store 也会被创建，偏好接口按登录用户
  // 隔离，未登录必然 401）。已登录路径由守卫保证发出前令牌已就绪，行为不变。
  if (getToken()) {
    loadRemoteTokenMode();
  }

  /**
   * 文档打开/切换项目即把本地积压版本补推上后台（文档 35 §4.3 联网自动同步）。
   * immediate 兜底「打开应用时文档已就绪」的时序；内部吞异常并逐条重试语义，
   * 只写 backendId 幂等标记，不读取、不覆盖后台既有数据 —— 可安全并发，不阻塞加载。
   * 20260930-chenweihua
   */
  watch(
    () => doc.value?.id,
    id => {
      if (id) void syncLocalVersions(id);
    },
    { immediate: true }
  );

  // 20261002-chenweihua：原先此处有一条 watch(isLocalDraftMode)，把「草稿模式 → 在线」
  // 期间的变量模式整体上推后台。本地草稿模式下线后，变量模式已无任何本地副本，
  // 上推只发生在 setTokenMode 里 —— 该 watch 及其依赖的草稿对账逻辑一并移除。

  /** 改集合内字面量；只读集合也允许改值（文档 07 §4.5）。 */
  function updateTokenLiteral(
    collectionId: string,
    tokenId: string,
    modeId: string,
    value: string | number | boolean
  ): boolean {
    const current = doc.value;
    if (!current) return false;
    const libraryBefore = librarySnapshot(current);
    let changed = false;
    runUndoable(
      '修改变量',
      () => {
        const valueDoc = doc.value;
        if (!valueDoc) return false;
        const collection = (valueDoc.tokenCollections ?? []).find(c => c.id === collectionId);
        const token = collection?.tokens.find(t => t.id === tokenId);
        if (!collection || !token) return false;
        token.values = {
          ...token.values,
          [modeId]: { kind: 'literal', value }
        };
        markLibraryDirty();
        clearTokenCache();
        markStruct();
        changed = true;
        return true;
      },
      { libraryBefore }
    );
    return changed;
  }

  /** 库级 Token 变更共用：library 快照撤销 + 清缓存。20260923-chenweihua（P2-T36-02） */
  function mutateTokenLibrary(
    label: string,
    next: (collections: TokenCollection[]) => TokenCollection[] | null
  ): boolean {
    const current = doc.value;
    if (!current) return false;
    const libraryBefore = librarySnapshot(current);
    let changed = false;
    runUndoable(
      label,
      () => {
        const valueDoc = doc.value;
        if (!valueDoc) return false;
        const prev = valueDoc.tokenCollections ?? [];
        const updated = next(prev.slice());
        if (!updated) return false;
        valueDoc.tokenCollections = updated;
        markLibraryDirty();
        clearTokenCache();
        markStruct();
        changed = true;
        return true;
      },
      { libraryBefore }
    );
    return changed;
  }

  function addTokenCollection(name?: string): boolean {
    return mutateTokenLibrary('新建变量集合', collections => {
      collections.push(createTokenCollection(name));
      return collections;
    });
  }

  function removeTokenCollection(collectionId: string): boolean {
    return mutateTokenLibrary('删除变量集合', collections => {
      const victim = collections.find(c => c.id === collectionId);
      if (!victim) return null;
      const next = removeTokenCollectionMut(collections, collectionId);
      if (next.length === collections.length) return null;
      const dead = new Set(tokenIdsInCollection(victim));
      const valueDoc = doc.value;
      if (valueDoc) scrubDocumentTokenBindings(valueDoc.pages, dead);
      return next;
    });
  }

  function renameTokenCollection(collectionId: string, name: string): boolean {
    return mutateTokenLibrary('重命名变量集合', collections => {
      const next = renameTokenCollectionMut(collections, collectionId, name);
      const before = collections.find(c => c.id === collectionId);
      const after = next.find(c => c.id === collectionId);
      if (!before || !after || before.name === after.name) return null;
      return next;
    });
  }

  function addToken(collectionId: string, type: TokenType, name?: string): boolean {
    return mutateTokenLibrary('新建变量', collections => {
      const collection = collections.find(c => c.id === collectionId);
      if (!collection || collection.readonly) return null;
      const token = createToken(name ?? `${type}/new`, type, collection.modes);
      const beforeLen = collection.tokens.length;
      const next = addTokenToCollection(collections, collectionId, token);
      const afterLen = next.find(c => c.id === collectionId)?.tokens.length ?? 0;
      if (afterLen === beforeLen) return null;
      return next;
    });
  }

  function removeToken(collectionId: string, tokenId: string): boolean {
    return mutateTokenLibrary('删除变量', collections => {
      const next = removeTokenFromCollection(collections, collectionId, tokenId);
      const before = collections.find(c => c.id === collectionId)?.tokens.length ?? 0;
      const after = next.find(c => c.id === collectionId)?.tokens.length ?? 0;
      if (after === before) return null;
      const valueDoc = doc.value;
      if (valueDoc) scrubDocumentTokenBindings(valueDoc.pages, new Set([tokenId]));
      return next;
    });
  }

  function renameToken(collectionId: string, tokenId: string, name: string): boolean {
    return mutateTokenLibrary('重命名变量', collections => {
      const next = renameTokenInCollection(collections, collectionId, tokenId, name);
      const before = collections.find(c => c.id === collectionId)?.tokens.find(t => t.id === tokenId);
      const after = next.find(c => c.id === collectionId)?.tokens.find(t => t.id === tokenId);
      if (!before || !after || before.name === after.name) return null;
      return next;
    });
  }

  function setTokenAlias(collectionId: string, tokenId: string, modeId: string, aliasTokenId: string): boolean {
    return mutateTokenLibrary('设置变量别名', collections =>
      setTokenAliasValue(collections, collectionId, tokenId, modeId, aliasTokenId)
    );
  }

  function addTokenMode(collectionId: string, modeName?: string): boolean {
    return mutateTokenLibrary('新增变量模式', collections =>
      addModeToCollection(collections, collectionId, modeName ?? '新模式')
    );
  }

  function tokenCollections(): TokenCollection[] {
    return doc.value?.tokenCollections ?? [];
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

  function setCanvasRevision(canvasId: string, revision: number) {
    canvasRevisions.value[canvasId] = revision;
  }

  function setProjectRevision(revision: number) {
    projectRevision.value = revision;
  }

  /**
   * 改当前画布逻辑尺寸（世界坐标）；同步文档兜底 width/height。
   * 持久化由调用方走 updateCanvas（SB-02）；不进撤销栈。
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
        // 就地改同一页对象，保持 canvas.pages 与扁平 pages 引用一致
        page.guides = cloneValue(guides);
        markStruct();
        emitCollab('page.patch', page.id, { fields: { guides: page.guides } });
        return true;
      },
      { merge: false }
    );
  }

  /**
   * 替换单节点原型事件（文档 34 §9.4：一改一条撤销）。
   * 空数组删字段，避免旧节点被补成 events:[] 回写。20260923-chenweihua
   */
  function setNodeEvents(nodeId: string, events: StudioEvent[], label = '事件') {
    runUndoable(
      label,
      () => {
        const page = currentPage.value;
        if (!page || !nodeId) return false;
        const node = page.components.find(item => item.id === nodeId);
        if (!node) return false;
        if (events.length === 0) delete node.events;
        else node.events = cloneValue(events);
        markStruct();
        emitCollab('node.patch', page.id, {
          id: nodeId,
          fields: { events: node.events ?? null }
        });
        return true;
      },
      { merge: false }
    );
  }

  /**
   * 替换选中节点的元素超链接（types/link.ts）；传 null 表示取消链接。
   *
   * 取消时删字段而不是写空对象：留着空对象会让「有没有链接」的判定退化成看 url，
   * 也会给本来干净的节点平白多出一个 link 字段、被回写进落库 JSON。
   * 与 setNodeEvents 同因：空值删字段、按节点广播协同补丁。20261005-chenweihua
   */
  function setNodeLink(ids: string[], link: ElementLink | null, label = '超链接') {
    runUndoable(label, () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      let changed = false;
      for (const id of ids) {
        const node = page.components.find(item => item.id === id);
        if (!node) continue;
        if (link) {
          if (sameElementLink(node.link, link)) continue;
          node.link = cloneValue(link);
        } else {
          if (!node.link) continue;
          delete node.link;
        }
        changed = true;
        emitCollab('node.patch', page.id, {
          id,
          fields: { link: node.link ?? null }
        });
      }
      if (!changed) return false;
      markStruct();
      return true;
    });
  }

  /**
   * 替换当前页页面事件。空数组删字段。20260923-chenweihua
   */
  function setPageEvents(events: StudioEvent[], label = '页面事件') {
    runUndoable(
      label,
      () => {
        const value = doc.value;
        const page = currentPage.value;
        if (!value || !page) return false;
        if (events.length === 0) delete page.events;
        else page.events = cloneValue(events);
        markStruct();
        emitCollab('page.patch', page.id, {
          fields: { events: page.events ?? null }
        });
        return true;
      },
      { merge: false }
    );
  }

  /**
   * 替换当前页运行期变量（文档 34 E6）。空数组删字段。20260923-chenweihua
   */
  function setPageVariables(variables: VariableDef[], label = '页面变量') {
    runUndoable(
      label,
      () => {
        const value = doc.value;
        const page = currentPage.value;
        if (!value || !page) return false;
        if (variables.length === 0) delete page.variables;
        else page.variables = cloneValue(variables);
        markStruct();
        emitCollab('page.patch', page.id, {
          fields: { variables: page.variables ?? null }
        });
        return true;
      },
      { merge: false }
    );
  }

  /**
   * 非画布区域底色（编辑器工作区 / 预览 letterbox）。
   * scope：page 仅本页 / canvas 同画布 / project 同项目；默认 page。
   * 写画布/项目时清掉更下层覆盖，否则切页仍被页级色挡住。20260923-chenweihua
   */
  function setWorkspaceBackground(
    color: string | null,
    scope: WorkspaceBackgroundScope = 'page',
    label = '非画布区域背景'
  ) {
    const value = doc.value;
    if (!value) return;
    const next = normalizeWorkspaceColor(color) ?? undefined;
    const needsLibrary = scope === 'canvas' || scope === 'project';
    const libraryBefore = needsLibrary ? librarySnapshot(value) : undefined;
    runUndoable(
      label,
      () => {
        const current = doc.value;
        if (!current) return false;
        let changed = false;

        if (scope === 'project') {
          if (current.workspaceBackground !== next) {
            if (!next) delete current.workspaceBackground;
            else current.workspaceBackground = next;
            changed = true;
          }
          // 写入实色时清掉下层，切页才能统一；清除项目色不碰下层。20260923-chenweihua
          if (next) {
            for (const canvas of current.canvases ?? []) {
              if (canvas.workspaceBackground) {
                delete canvas.workspaceBackground;
                changed = true;
              }
              for (const page of canvas.pages) {
                if (page.workspaceBackground) {
                  delete page.workspaceBackground;
                  changed = true;
                }
              }
            }
            for (const page of current.pages) {
              if (page.workspaceBackground) {
                delete page.workspaceBackground;
                changed = true;
              }
            }
          }
          if (!changed) return false;
          markLibraryDirty();
          markStruct();
          return true;
        }

        if (scope === 'canvas') {
          const canvas = findCanvas(current, current.currentCanvasId);
          if (!canvas) return false;
          if (canvas.workspaceBackground !== next) {
            if (!next) delete canvas.workspaceBackground;
            else canvas.workspaceBackground = next;
            changed = true;
          }
          if (next) {
            for (const page of canvas.pages) {
              if (page.workspaceBackground) {
                delete page.workspaceBackground;
                changed = true;
              }
            }
          }
          if (!changed) return false;
          markLibraryDirty();
          markStruct();
          return true;
        }

        const page = current.pages.find(item => item.id === current.currentPageId);
        if (!page) return false;
        if (page.workspaceBackground === next) return false;
        if (!next) delete page.workspaceBackground;
        else page.workspaceBackground = next;
        markStruct();
        emitCollab('page.patch', page.id, {
          fields: { workspaceBackground: page.workspaceBackground ?? null }
        });
        return true;
      },
      needsLibrary ? { libraryBefore, merge: false } : { merge: false }
    );
  }

  /**
   * 替换当前页预览设置。null/缺省合法对象则删字段（回落默认）。20260923-chenweihua
   */
  function setPagePreview(preview: PagePreviewSettings | null, label = '预览设置') {
    runUndoable(
      label,
      () => {
        const value = doc.value;
        if (!value) return false;
        // 直接从 pages 取：避免 currentPage computed 与 shallowRef 时序问题。20260923-chenweihua
        const page = value.pages.find(item => item.id === value.currentPageId);
        if (!page) return false;
        const next = preview ? normalizePagePreview(preview) : null;
        const prev = page.preview;
        if (
          next &&
          prev &&
          prev.contentMode === next.contentMode &&
          prev.layout === next.layout &&
          JSON.stringify(prev.width) === JSON.stringify(next.width) &&
          JSON.stringify(prev.height) === JSON.stringify(next.height)
        ) {
          return false;
        }
        if (!next) delete page.preview;
        else page.preview = cloneValue(next);
        markStruct();
        emitCollab('page.patch', page.id, {
          fields: { preview: page.preview ?? null }
        });
        return true;
      },
      { merge: false }
    );
  }

  /**
   * 页级设计断点表。空/脏回默认三档并落库。20260923-chenweihua（P2-T34-01）
   */
  function setPageBreakpoints(breakpoints: DesignBreakpoint[], label = '断点') {
    runUndoable(
      label,
      () => {
        const value = doc.value;
        if (!value) return false;
        const page = value.pages.find(item => item.id === value.currentPageId);
        if (!page) return false;
        const next = normalizeBreakpoints(breakpoints);
        page.breakpoints = cloneValue(next);
        if (page.activeBreakpointId && !findBreakpoint(next, page.activeBreakpointId)) {
          delete page.activeBreakpointId;
        }
        rematchOrphanFrameBreakpoints(page.components, next);
        markStruct();
        emitCollab('page.patch', page.id, {
          fields: {
            breakpoints: page.breakpoints ?? null,
            activeBreakpointId: page.activeBreakpointId ?? null
          }
        });
        return true;
      },
      { merge: false }
    );
  }

  /**
   * 切换当前编辑断点（页级）。非法 id 忽略。
   * 会话态：不进撤销栈，仍 markStruct 刷新 UI 并协作同步。20260923-chenweihua
   */
  function setActiveBreakpoint(breakpointId: string | null) {
    if (blockedLocal()) return;
    const value = doc.value;
    if (!value) return;
    const page = value.pages.find(item => item.id === value.currentPageId);
    if (!page) return;
    // 断点是页级字段（随页落库），锁定页同样不给切。20261216-chenweihua
    if (page.locked) {
      notifyPageLocked();
      return;
    }
    const list = normalizeBreakpoints(page.breakpoints);
    if (!page.breakpoints?.length) page.breakpoints = cloneValue(list);
    if (!breakpointId) {
      if (!page.activeBreakpointId) return;
      delete page.activeBreakpointId;
    } else {
      if (!findBreakpoint(list, breakpointId)) return;
      if (page.activeBreakpointId === breakpointId) return;
      page.activeBreakpointId = breakpointId;
    }
    markStruct();
    emitCollab('page.patch', page.id, {
      fields: { activeBreakpointId: page.activeBreakpointId ?? null }
    });
  }

  /**
   * 从选中主画板生成缺档断点画板（并排）。返回新建根 id；无可生成时 []。
   * 20260923-chenweihua（P2-T34-01）
   */
  function createResponsiveArtboards(masterId: string): string[] {
    const value = doc.value;
    if (!value) return [];
    const page = value.pages.find(item => item.id === value.currentPageId);
    if (!page) return [];
    const breakpoints = normalizeBreakpoints(page.breakpoints);
    const plan = buildResponsiveArtboards({
      components: page.components,
      masterId,
      breakpoints
    });
    if (!plan) return [];

    let created: string[] = [];
    runUndoable(
      '生成断点画板',
      () => {
        const current = doc.value;
        if (!current) return false;
        const pg = current.pages.find(item => item.id === current.currentPageId);
        if (!pg) return false;
        if (!pg.breakpoints?.length) pg.breakpoints = cloneValue(breakpoints);

        const master = pg.components.find(n => n.id === masterId);
        if (!master) return false;
        const sameMeta =
          master.responsive?.groupId === plan.masterPatch.groupId &&
          master.responsive?.breakpointId === plan.masterPatch.breakpointId;
        if (plan.nodes.length === 0 && sameMeta) return false;
        master.responsive = { ...plan.masterPatch };

        if (plan.nodes.length === 0) {
          markStruct();
          // 已有节点必须 patch：upsert 对端会 noop。20260923-chenweihua
          emitCollab('node.patch', pg.id, {
            id: master.id,
            fields: { responsive: master.responsive }
          });
          return true;
        }

        let maxZ = pg.components.reduce((acc, item) => (item.zIndex > acc ? item.zIndex : acc), 0);
        for (const node of plan.nodes) {
          maxZ += 1;
          node.zIndex = maxZ;
          pg.components.push(node);
        }
        reflowFromIds(
          pg.components,
          plan.nodes.map(n => n.id)
        );
        markStruct();
        emitCollab('node.patch', pg.id, {
          id: master.id,
          fields: { responsive: master.responsive }
        });
        for (const node of plan.nodes) emitCollab('node.upsert', pg.id, { node });
        created = [...plan.createdRootIds];
        return true;
      },
      { merge: false }
    );
    return created;
  }

  /**
   * 替换项目全局运行期变量（落 libraryJson）。空数组删字段。
   * 带 libraryBefore，撤销才能还原全局变量。20260923-chenweihua
   */
  function setDocumentVariables(variables: VariableDef[], label = '全局变量') {
    const value = doc.value;
    if (!value) return;
    const libraryBefore = librarySnapshot(value);
    runUndoable(
      label,
      () => {
        const current = doc.value;
        if (!current) return false;
        if (variables.length === 0) delete current.variables;
        else current.variables = cloneValue(variables);
        libraryDirty = true;
        markStruct();
        return true;
      },
      { libraryBefore, merge: false }
    );
  }

  /**
   * 替换项目级数据源（落 libraryJson；文档 10 §8.2）。空数组删字段。
   * 20260923-chenweihua
   */
  function setDocumentDataSources(sources: DataSource[], label = '数据源') {
    const value = doc.value;
    if (!value) return;
    const libraryBefore = librarySnapshot(value);
    runUndoable(
      label,
      () => {
        const current = doc.value;
        if (!current) return false;
        if (sources.length === 0) delete current.dataSources;
        else current.dataSources = cloneValue(sources);
        libraryDirty = true;
        markStruct();
        return true;
      },
      { libraryBefore, merge: false }
    );
  }

  /**
   * 写节点绑定 / 条件 / 循环（文档 10 §5.4 setNodeBinding）。
   * patch 字段为 null 表示清除。20260923-chenweihua
   */
  function setNodeBinding(ids: string[], patch: NodeBindingPatch): boolean {
    let changed = false;
    runUndoable('数据绑定', () => {
      const page = currentPage.value;
      if (!page || ids.length === 0) return false;
      const target = new Set(ids);
      for (const node of page.components) {
        if (!target.has(node.id)) continue;
        let dirty = false;
        if ('bindings' in patch) {
          if (patch.bindings == null || patch.bindings.length === 0) {
            if (node.bindings) {
              delete node.bindings;
              dirty = true;
            }
          } else {
            node.bindings = cloneValue(patch.bindings);
            dirty = true;
          }
        }
        if ('condition' in patch) {
          if (patch.condition == null) {
            if (node.condition) {
              delete node.condition;
              dirty = true;
            }
          } else {
            node.condition = cloneValue(patch.condition);
            dirty = true;
          }
        }
        if ('repeat' in patch) {
          if (patch.repeat == null) {
            if (node.repeat) {
              delete node.repeat;
              dirty = true;
            }
          } else {
            node.repeat = cloneValue(patch.repeat);
            dirty = true;
          }
        }
        if (dirty) {
          changed = true;
          emitCollab('node.patch', page.id, {
            id: node.id,
            fields: {
              bindings: node.bindings ?? null,
              condition: node.condition ?? null,
              repeat: node.repeat ?? null
            }
          });
        }
      }
      if (!changed) return false;
      markStruct();
      return true;
    });
    return changed;
  }

  return {
    doc,
    version,
    // 三路独立失效信号（优化清单 B1）：几何 → 空间索引；外观 → 覆盖层/装饰；库 → 节点缓存整体作废。
    // version 仍是「任何提交都推进」的总信号，既有 128 处调用点与消费者不受影响。
    geometryVersion,
    appearanceVersion,
    libraryVersion,
    // 20261006-chenweihua：原先导出 blockedLocal 是打算给 UI 做禁用态用的，但全仓零调用 ——
    // 权限判定归 store 是本项目既定范式（见 role 机制），UI 不做权限判断。
    // 20261216-chenweihua：现在确实有 UI 需求了，导出的也不是判定函数而是「当前页只读」这个结论，
    // 规则仍留在 store 内（blockedLocal 保持不导出），UI 只消费结论出禁用态。
    currentPageReadonly,
    pageEditBlockedReason,
    componentNotice,
    pageRevisions,
    canvasRevisions,
    projectRevision,
    currentPage,
    currentCanvas,
    canvasList,
    folderList,
    orderedComponents,
    displayComponents,
    materialNodeCount,
    componentById,
    displayById,
    effectiveBackground,
    effectiveWorkspaceBackground,
    load,
    reset,
    markStruct,
    applyPageEdit,
    setCurrentPage,
    hydratePageFromRecord,
    revertPageFromRecord,
    setCurrentCanvas,
    addCanvas,
    addCanvasWithPage,
    renameProject,
    setProjectCover,
    renameCanvas,
    addFolder,
    renameFolder,
    removeFolder,
    setCanvasFolder,
    reorderCanvases,
    softDeleteCanvases,
    restoreCanvases: restoreCanvasesLocal,
    purgeCanvases: purgeCanvasesLocal,
    upsertTrashCanvas,
    addPage,
    renamePage,
    setPageAccessFlags,
    removePage,
    softDeletePages,
    restorePages,
    upsertTrashPage,
    reorderPages,
    applyLayerFlatOrder,
    findComponent,
    getComponentsByIds,
    addComponent,
    addComponents,
    spawnMindmapChild,
    spawnMindmapSibling,
    runPluginMutate,
    commitPluginEdits,
    removeComponents,
    commitGeometry,
    commitScaledGeometry,
    commitGeometries,
    bringToFront,
    setLocked,
    setHidden,
    setNodeMask,
    setBackground,
    applyBackgroundToAllPages,
    setNodeStyle,
    setNodeField,
    mapNodeRotate,
    adjustNodeField,
    pasteNodeAttributes,
    setNodeProps,
    setNodeTextRunStyle,
    setNodeTextRuns,
    textStyles,
    createTextStyleFromNodes,
    applyTextStyle,
    detachTextStyle,
    renameTextStyle,
    updateTextStyle,
    removeTextStyle,
    setNodeCells,
    setNodeColWidths,
    addCommentPin,
    updateCommentContent,
    replyComment,
    setCommentResolved,
    removeComment,
    restorePageSlices,
    applyRemoteOp,
    applyCollabSnapshot,
    replayCollabPage,
    setAutoLayout,
    setLayoutFields,
    setLayoutGrids,
    setBaselineGrid,
    applyLayoutOrders,
    escapeAutoLayout,
    joinAutoLayout,
    moveLayer,
    groupSelected,
    ungroupSelected,
    wrapInFrame,
    convertToVector,
    booleanSelected,
    commitVectorPaths,
    deleteVectorAnchors,
    refitVector,
    cycleVectorAnchorKinds,
    simplifyVector,
    reverseVector,
    closeVector,
    beginVectorPen,
    appendVectorPen,
    expandToGroups,
    createMainComponent,
    createInstance,
    detachInstance,
    resetInstance,
    resetInstancePath,
    resetInstanceFields,
    releaseMainComponent,
    swapInstance,
    renameComponentDef,
    isMainComponent,
    combineAsVariants,
    setVariantValues,
    setPropValues,
    exposeComponentProp,
    removeComponentProp,
    setTokenBinding,
    setTokenMode,
    updateTokenLiteral,
    addTokenCollection,
    removeTokenCollection,
    renameTokenCollection,
    addToken,
    removeToken,
    renameToken,
    setTokenAlias,
    addTokenMode,
    tokenCollections,
    tokenMode,
    markLibraryDirty,
    takeLibraryDirty,
    isLibraryDirty,
    markCanvasBackgroundDirty,
    takeCanvasBackgroundDirty,
    restoreCanvasBackgroundDirty,
    isCanvasBackgroundDirty,
    applyServerLibrary,
    exportLibraryJson,
    setPageRevision,
    setCanvasRevision,
    setProjectRevision,
    setCanvasSize,
    setGuides,
    setNodeEvents,
    setNodeLink,
    setPageEvents,
    setPageVariables,
    setPagePreview,
    setPageBreakpoints,
    setActiveBreakpoint,
    createResponsiveArtboards,
    setWorkspaceBackground,
    setDocumentVariables,
    setDocumentDataSources,
    setNodeBinding
  };
});

if (import.meta.hot) {
  // 热更新后旧 store 实例可能缺新 action；接受 HMR 避免 setPagePreview is not a function。20260923-chenweihua
  import.meta.hot.accept(acceptHMRUpdate(useDocumentStore, import.meta.hot));
}
