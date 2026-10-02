<script setup lang="ts">
/**
 * 20260916-chenweihua
 * Studio 编辑器外壳：三栏布局装配、三形态切换、主题与面板状态。
 *
 * 依赖：../components/Toolbar.vue、../components/PanelLeft.vue、../components/PanelRight.vue、
 *       ../styles/studio.css、../route.ts、../core/constants.ts、../stores/
 * 被依赖：无（由 customRoutes 的 studio_editor 挂载，路径 /studio/editor/:projectId）
 * 约束：
 *   1. 本文件只做「装配 + 壳状态」。画布渲染、拖拽、数据读写一律下沉到
 *      engine/ 与 stores/，外壳不直接操作节点数据；
 *   2. 主题令牌挂在根元素 data-theme 上而非 html —— Studio 是全屏独立页，
 *      不能覆盖 OA 后台的主题变量，否则退出 Studio 后后台会残留深色样式；
 *   3. 缩放仍是外壳本地态：M4 接入 viewport store 后迁走。面板开合与主题已下沉到
 *      ../stores/ui.ts 与 ../stores/prefs.ts —— 它们要跨首页与编辑器存活，
 *      留在组件里会随卸载丢失（用户在编辑器里折起面板，返回首页再进来应当保持）。
 *   4. 文档数据的载入与自动保存由 ../composables/useDocumentSession.ts 编排，
 *      本文件只消费它给出的状态（loading / errorText / docName / pageLabel），
 *      不直接触碰节点数据 —— 外壳保持「装配 + 壳状态」的定位。
 *   5. 20260922-chenweihua：面板拖宽/浮动/布局记忆由 usePanelLayout 装配（P1-T26-16）。
 *   6. 20260922-chenweihua：性能面板由 usePerfPanel 装配（P1-T26-18）；关闭时零 rAF。
 *   7. 20260922-chenweihua：?debug=1 经 useStudioDebug 注入 CanvasDom（P1-T26-19）。
 *   8. 20260922-chenweihua：变换命令 flip/±90° 经 mapNodeRotate（P1-T26-21）。
 *   9. 20260922-chenweihua：StudioErrorBoundary 包壳与画布，崩溃降级不白屏（P1-T26-20）。
 *  10. 20260922-chenweihua：顶栏「预览」跳转站内只读预览（P1-T27-01）。
 */

import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import PanelLeft from '../components/PanelLeft.vue';
import PanelRight from '../components/PanelRight.vue';
import RulerArea from '../components/RulerArea.vue';
import Toolbar from '../components/Toolbar.vue';
import ContextMenu from '../components/ContextMenu.vue';
import StudioErrorBoundary from '../components/StudioErrorBoundary.vue';
import { usePanelLayout } from '../composables/usePanelLayout';
import { useResponsiveLayout } from '../composables/useResponsiveLayout';
import { usePerfPanel } from '../composables/usePerfPanel';
import { useStudioDebug } from '../composables/useStudioDebug';
import StatusCanvasSize from '../components/StatusCanvasSize.vue';
import TokenModeSwitch from '../components/TokenModeSwitch.vue';
import StatusBreakpoint from '../components/StatusBreakpoint.vue';
import StatusZoom from '../components/StatusZoom.vue';
import PreferenceConflictBanner from '../components/PreferenceConflictBanner.vue';
import StudioCanvasDom from '../engine/dom/CanvasDom.vue';
import Minimap from '../components/Minimap.vue';
import CollabPresence from '../components/CollabPresence.vue';
// 帮助菜单保持静态导入：它会在状态栏无条件渲染一个可见按钮，
// 异步化会让按钮首帧缺失、出现后才撑开状态栏，属于可见行为变化。
import HelpMenu from '../components/HelpMenu.vue';
import { requestTableEdit } from '../core/table/intent';
import { requestTextEdit } from '../core/text/intent';
import { requestLayerRename } from '../core/structureNavIntent';
import { planEnter } from '../core/selectionDepth';
import {
  planInvertSelection,
  planSelectAll,
  planSelectParent,
  planSelectSameType,
  planSelectSiblings
} from '../core/selectionOps';
import { buildInheritMap, inheritOf } from '../core/lockHideInherit';
import { materialTypeLabel } from '../materials';
import { focusComment } from '../core/comment/focus';
import {
  useClipboardStore,
  useDocumentStore,
  useGuidesStore,
  usePrefsStore,
  useSelectionStore,
  useToolStore,
  useUiStore,
  useViewportStore
} from '../stores';
import type { ComponentGeometry } from '../stores';
import type { ComponentType, NodeBox } from '../types/schema';
import { STUDIO_HOME_PATH, studioEditorPath, studioPreviewPath } from '../route';
import { collabRole } from '../core/collab/bus';
import { collabConnected } from '../composables/useOnlineCollab';
import { isReadOnlyShareRole, resolveShareAccess } from '../core/share/access';
import { refreshShareRecords } from '../core/share/roster';
import type { StudioToolId } from '../stores/tool';
import { useVectorEditStore } from '../stores/vectorEdit';
import { useCropsEditStore } from '../stores/cropsEdit';
import { LOCAL_DRAFT_BANNER } from '../core/localDraftMode';
import {
  lastSyncedProjectId,
  localDraftSyncState,
  registerLocalDraftFlushHook,
  startLocalDraftAutoSync
} from '../core/localDraftSync';
import { pickScreenColor } from '../core/eyedropper';
import { useDocumentSession } from '../composables/useDocumentSession';
import { useStudioPwaUpdate } from '../composables/useStudioPwaUpdate';
import { useHistoryActions } from '../composables/useHistoryActions';
import { useShortcuts } from '../composables/useShortcuts';
import type { ShortcutHandler } from '../composables/useShortcuts';
import { useContextMenu } from '../composables/useContextMenu';
import { alignItems, distributeItems, unionRect } from '../core/arrange';
import type { AlignMode, ArrangeItem, DistributeAxis, RectMove } from '../core/arrange';
import { canConvertToVector } from '../core/geom';
import { findDefByMain } from '../core/component/model';
import { resolveComponentRoot } from '../core/component/ops';
import { buildAlignIndex } from '../core/align';
import { spacingIndexOf } from '../core/spacingCache';
import { composeAssistMarks } from '../core/assistMarks';
import {
  PASTE_OFFSET,
  offsetNodes,
  pasteDelta,
  readStudioClipboard,
  remapClipboardNodes,
  serializeSelection
} from '../core/clipboard';
import { extractAttributes } from '../core/styleClipboard';
import { guidesToAlignCandidates } from '../core/guides';
import { quantizeBoxForDom } from '../core/geometry';
import { canvasSizeOf, selectionBounds } from '../core/zoomFit';
import { arrowDirection, nudgeDelta, resolveNudgeSnap } from '../core/nudge';
import {
  getLastTransform,
  planApplyLastTransform,
  rememberFlip,
  rememberMove,
  rememberRotate
} from '../core/lastTransform';
import { DEFAULT_CANVAS_HEIGHT, DEFAULT_CANVAS_WIDTH, SIZE_MATCH_THRESHOLD_SCREEN } from '../core/constants';
import type { Rect } from '../types/geometry';
import '../styles/studio.css';

// 20260930-性能优化：以下浮层首屏不需要，改为异步组件移出编辑器关键 JS 解析路径。
// 触发时才按需加载，UX 不变（命令面板/快捷键表/分享均为 Teleport + 内部 v-if 的浮层，
// 关闭时不输出 DOM；调试/校验面板由模板 v-if 控制，打开时才挂载）。
// 帮助菜单不在此列 —— 它渲染的是状态栏常驻按钮，见上方静态导入处的说明。
// 必须放在所有 import 之后：ESLint import/first 要求 import 语句连续在文件顶部。
const CommandPalette = defineAsyncComponent(() => import('../components/CommandPalette.vue'));
const PerfPanel = defineAsyncComponent(() => import('../components/PerfPanel.vue'));
const NamingLintPanel = defineAsyncComponent(() => import('../components/NamingLintPanel.vue'));
const TextOverflowLintPanel = defineAsyncComponent(() => import('../components/TextOverflowLintPanel.vue'));
const QualityPanel = defineAsyncComponent(() => import('../components/QualityPanel.vue'));
const EventDebugPanel = defineAsyncComponent(() => import('../components/EventDebugPanel.vue'));
const ShortcutCheatSheet = defineAsyncComponent(() => import('../components/ShortcutCheatSheet.vue'));
const ShareDialog = defineAsyncComponent(() => import('../components/ShareDialog.vue'));
// 白板引擎仅在 mode==='whiteboard' 时挂载（模板 v-if="useCanvas2d"），
// 设计/原型首访不应拉取它。改为异步组件后，非白板项目完全不下载该模块图。
const StudioCanvas2D = defineAsyncComponent(() => import('../engine/canvas2d/Canvas2D.vue'));

defineOptions({ name: 'StudioEditor' });

/** 键盘微移间距池也跳过笔画外框，与画布拖动一致 */
const NUDGE_SPACING_SKIP = new Set(['connector', 'pen', 'line']);

const route = useRoute();
const router = useRouter();
const prefs = usePrefsStore();
const ui = useUiStore();
const selection = useSelectionStore();
const viewport = useViewportStore();
const tool = useToolStore();
// 与 CanvasDom.vue 一致：本文件不需要全局 document，用同名变量更贴合 store 语义
const document = useDocumentStore();
const guidesStore = useGuidesStore();
const vectorEdit = useVectorEditStore();
const cropsEdit = useCropsEditStore();
const clipboard = useClipboardStore();
const contextMenu = useContextMenu();
const canvasDomRef = ref<InstanceType<typeof StudioCanvasDom> | null>(null);
/** 白板引擎实例类型（类型级 import，无运行时代价）。20260930-性能优化 */
type Canvas2DInstance = InstanceType<(typeof import('../engine/canvas2d/Canvas2D.vue'))['default']>;
const canvas2dRef = ref<Canvas2DInstance | null>(null);
/** 白板项目走 Canvas2D；设计/原型仍走 DOM。20260923-chenweihua（P1-T28-01） */
const useCanvas2d = computed(() => document.doc?.mode === 'whiteboard');
const { theme, resolvedTheme } = storeToRefs(prefs);
const {
  leftTab,
  leftCollapsed,
  rightCollapsed,
  focusMode,
  perfPanelOpen,
  namingLintOpen,
  textOverflowLintOpen,
  qualityPanelOpen,
  eventDebugOpen
} = storeToRefs(ui);

const { enabled: studioDebug } = useStudioDebug();

/** 画布世界根：性能面板 DOM 计数只扫这一棵树。20260922-chenweihua */
const canvasWorldEl = computed(
  () => (useCanvas2d.value ? canvas2dRef.value : canvasDomRef.value)?.getWorldEl?.() ?? null
);

const { snapshot: perfSnapshot, markRender } = usePerfPanel({
  enabled: perfPanelOpen,
  canvasRoot: canvasWorldEl,
  // 用 components.length，禁止走 orderedComponents（会 sort+拷贝）
  objectCount: () => document.currentPage?.components.length ?? 0
});

// 渲染耗时：仅面板打开时挂 version→nextTick 探针；世代号合并连击，关闭丢弃在途
watch(
  perfPanelOpen,
  (open, _prev, onCleanup) => {
    if (!open) return;
    let gen = 0;
    const stop = watch(
      () => document.version,
      async () => {
        const my = ++gen;
        const t0 = performance.now();
        await nextTick();
        if (my !== gen || !perfPanelOpen.value) return;
        markRender(performance.now() - t0);
      }
    );
    onCleanup(() => {
      gen += 1;
      stop();
    });
  },
  { immediate: true }
);

const {
  appStyle,
  leftFloating,
  rightFloating,
  leftFloatStyle,
  rightFloatStyle,
  startResize,
  resetWidth,
  startFloatDrag,
  toggleLeftFloat,
  toggleRightFloat
} = usePanelLayout();

/** 非画布区域底色 → CSS 变量（页→画布→项目）。20260923-chenweihua */
const workspaceStyle = computed(() => {
  void document.version;
  const color = document.effectiveWorkspaceBackground;
  return color ? ({ '--studio-workspace-bg': color } as Record<string, string>) : {};
});

const shellStyle = computed(() => ({ ...appStyle.value, ...workspaceStyle.value }));

const { blocked: viewportBlocked, message: viewportBlockMessage } = useResponsiveLayout();

/**
 * 路由参数可能是数组（同名参数重复时 vue-router 给数组）。
 * 这里统一取第一个，缺失给空串 —— 会话层会据此报「缺少项目 id」而不是抛异常。
 */
const projectId = computed(() => {
  const value = route.params.projectId;
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
});
const shareOpen = ref(false);

/** 分享链路：viewer/commenter 不得停在编辑壳，踢回只读预览（P1-T27-02） */
const shareTokenOnEditor = computed(() => {
  const q = route.query.share;
  return typeof q === 'string' ? q : Array.isArray(q) ? String(q[0] ?? '') : '';
});

watch(
  [projectId, shareTokenOnEditor, collabConnected, collabRole],
  () => {
    const id = projectId.value;
    const token = shareTokenOnEditor.value;
    if (!id || !token) return;
    const access = resolveShareAccess({
      projectId: id,
      token,
      onlineRole: collabRole.value,
      onlineConnected: collabConnected.value
    });
    if (!access.role || !isReadOnlyShareRole(access.role)) return;
    router.replace({ path: studioPreviewPath(id), query: { share: token } }).catch(() => undefined);
  },
  { immediate: true }
);

// 分享数据主存后台（文档 35 §7.4）：进入编辑器即预热会话缓存，缩小跨设备
// 权限判定的空窗（share token 以后台发布的主 token 为权威）；后台不可达静默
watch(
  projectId,
  id => {
    if (!id) return;
    void refreshShareRecords(id);
  },
  { immediate: true }
);

// 文档会话：载入、自动保存、底栏文案都在这里，外壳只消费
const {
  loading,
  pageHydrating,
  errorText,
  noticeText,
  peerSaveNotice,
  dismissPeerSaveNotice,
  hasLocalDirty,
  saveErrorText,
  autosave,
  docName,
  pageLabel,
  renameProject,
  retrySave,
  saveNow: flushToServer,
  reload,
  localDraftMode
} = useDocumentSession(projectId);
const { saving, lastSavedAt } = autosave;

const { pwaUpdateNotice, applyPwaUpdate, dismissPwaUpdate } = useStudioPwaUpdate();

function dismissNotice() {
  noticeText.value = '';
}

/**
 * 吸管：EyeDropper 取屏上色，写入选中节点纯色填充；无选中只记最近色。
 * I 仍为图片工具，故用 Shift+I。20260923-chenweihua（P2-T37-02）
 */
async function runEyedropper() {
  const result = await pickScreenColor();
  if (!result.ok) {
    if (result.reason === 'unsupported') {
      noticeText.value = '当前浏览器不支持吸管取色，请用取色器内吸管按钮或系统拾色';
    }
    return;
  }
  const ids = selectedIds();
  if (ids.length === 0) {
    prefs.pushRecentColor(result.color);
    noticeText.value = `已取色 ${result.color}（无选中，已记入最近使用）`;
    return;
  }
  document.setNodeStyle(ids, { fill: { type: 'solid', color: result.color, opacity: 1 } });
  prefs.pushRecentColor(result.color);
}

/**
 * 对端刷新：先 flush；仍脏则确认，拒绝静默 reset。20260923-chenweihua（审计 P0）
 */
async function onPeerSaveReload() {
  await autosave.flush();
  if (hasLocalDirty()) {
    const ok = window.confirm('本地仍有未保存改动，刷新将丢失。仍要刷新？');
    if (!ok) return;
  }
  dismissPeerSaveNotice();
  reload();
}

/**
 * PWA 更新：先 flush；无 waiting 不挂监听。20260923-chenweihua（审计 P1）
 */
async function onApplyPwaUpdate() {
  await autosave.flush();
  if (hasLocalDirty()) {
    const ok = window.confirm('本地仍有未保存改动，更新刷新将丢失。仍要更新？');
    if (!ok) return;
  }
  const activated = await applyPwaUpdate();
  if (!activated) dismissPwaUpdate();
}

/** 本地草稿无服务端分享（P1-T27-08） */
function onShare() {
  if (localDraftMode.value) {
    noticeText.value = '本地草稿模式不支持分享，请恢复在线后使用';
    return;
  }
  shareOpen.value = true;
}

const historyActions = useHistoryActions();

// ============================================================
// 系统深色偏好
// ============================================================

/** 系统深色偏好的媒体查询。auto 模式下由它决定实际主题 */
const THEME_MEDIA_QUERY = '(prefers-color-scheme: dark)';

let themeMedia: MediaQueryList | null = null;

function handleSystemThemeChange(event: MediaQueryListEvent) {
  prefs.setSystemDark(event.matches);
}

// ============================================================
// 缩放
// ============================================================

/**
 * 缩放动作都转发给 viewport store（快捷键）。
 * 顶栏/底栏 UI 走 ZoomControl → 同一 viewport（文档 16 附录 C SB-03）。
 * 适应类动作的取数走 core/zoomFit，与底栏下拉菜单同一份实现，避免两边算法漂移。
 */
function zoomIn() {
  viewport.zoomStep(1);
}

function zoomOut() {
  viewport.zoomStep(-1);
}

function zoomReset() {
  viewport.zoomReset();
}

/** 适应画布：整块画布适配进视口（Shift+1） */
function zoomFitCanvas() {
  viewport.fitToCanvas(canvasSizeOf(document));
}

/** 缩放到选区：把选中节点的包围盒适配进视口（Shift+2）；空选区不动视口 */
function zoomFitSelection() {
  const bounds = selectionBounds(document.orderedComponents, selection.selectedIds);
  if (!bounds) return;
  viewport.fitToRect(bounds);
}

/**
 * 缩放类动作：id → 执行体。
 * 抽表是因为 runViewCommand 的 switch 分支数早已超复杂度上限，
 * 而这几个动作都是无参转发，放表里既醒目也少几个分支。
 */
const ZOOM_ACTIONS: Record<string, () => void> = {
  'zoom-in': zoomIn,
  'zoom-out': zoomOut,
  'zoom-reset': zoomReset,
  'zoom-fit-canvas': zoomFitCanvas,
  'zoom-fit-selection': zoomFitSelection
};

// ============================================================
// 选中对象的操作（锁定 / 隐藏 / 层级）
// ============================================================

const hoverLabel = computed(() => {
  const id = selection.hoverId;
  if (!id) return '';
  const node = document.findComponent(id);
  if (!node) return '';
  const name = (node.name || '').trim() || node.type;
  return `${name} · ${node.type}`;
});

const selectedNodes = computed(() => document.getComponentsByIds(selection.selectedIds));

/** 全锁才显示「已锁定」：部分锁定按未锁定处理，此时点击即把其余的一并锁定 */
const allLocked = computed(() => selectedNodes.value.length > 0 && selectedNodes.value.every(node => node.locked));
const allHidden = computed(() => selectedNodes.value.length > 0 && selectedNodes.value.every(node => node.hidden));

/** 第一个选中节点的类型，传给右面板标题显示中文类型名 */
const selectedType = computed(() => selectedNodes.value[0]?.type ?? '');

/**
 * 全部选中节点的类型（去重）。右面板按能力注册表推导可见分组，
 * 多选并集语义需要「全部选中类型」而非仅第一个。
 */
const selectedTypes = computed(() => {
  const types = new Set<ComponentType>();
  for (const node of selectedNodes.value) types.add(node.type);
  return [...types];
});

/** 选中节点是否处于某父容器内（右面板约束分组据此决定启用态） */
const hasParent = computed(() => selectedNodes.value.some(node => node.parentId != null));

/**
 * 右面板组件头文案：单个选中显示「名称(id)」，多选显示数量，未选为空串（面板不渲染该行）。
 * 名称优先取节点名（拖入时即素材标签，如「矩形」）；无名旧数据回落素材中文名，
 * 内部类型（未登记素材）再回落 type 本身。id 便于对照画布与后端接口排查。20260929-chenweihua
 */
const nodeHead = computed(() => {
  const nodes = selectedNodes.value;
  if (nodes.length === 0) return '';
  // 多选只给数量：一堆长 id 会把面板撑爆，排查时逐层选中即可
  if (nodes.length > 1) return `已选 ${nodes.length} 个对象`;
  const first = nodes[0]!;
  const name = (first.name || '').trim() || materialTypeLabel(first.type);
  return `${name}(${first.id})`;
});

/** 与右键布尔菜单同口径：≥2 且均可转曲。20260924-chenweihua */
const canBool = computed(
  () => selectedNodes.value.length >= 2 && selectedNodes.value.every(n => canConvertToVector(n))
);

/** 与右键「创建组件」同口径。20260924-chenweihua */
const canCreateComponent = computed(() => {
  const ids = selection.selectedIds;
  if (ids.length === 0) return false;
  const pageNodes = document.orderedComponents;
  const rootId = resolveComponentRoot(pageNodes, ids);
  if (!rootId) return false;
  if (pageNodes.find(n => n.id === rootId)?.componentId) return false;
  const library = {
    defs: document.doc?.componentDefs ?? [],
    sets: document.doc?.componentSets ?? [],
    tokens: document.doc?.tokenCollections ?? []
  };
  return !findDefByMain(library, rootId);
});

function onCreateComponent() {
  if (!canCreateComponent.value) return;
  document.createMainComponent(selectedIds());
}

function selectedIds(): string[] {
  return [...selection.selectedIds];
}

function onSetLocked(locked: boolean) {
  const ids = selectedIds();
  document.setLocked(ids, locked);
  // 锁父后剔除选中集里被 selectBlocked 的子孙，避免幽灵选中。P1-T26-04。20260922-chenweihua
  if (!locked) return;
  const inherit = buildInheritMap(document.orderedComponents);
  const kept = selection.selectedIds.filter(id => !inheritOf(inherit, id).selectBlocked);
  if (kept.length !== selection.selectedIds.length) selection.set(kept);
}

function onSetHidden(hidden: boolean) {
  document.setHidden(selectedIds(), hidden);
}

function onMoveLayer(direction: 'up' | 'down' | 'front' | 'back') {
  document.moveLayer(selectedIds(), direction);
}

/**
 * 删除选中组件（U1：键盘 Delete / Backspace 的落点）。
 *
 * 调 `document.removeComponents` 删数据，再 `selection.clear()` 清掉选中态 ——
 * 删完若不清选中集，选中 store 仍持有已不存在的 id，属性面板会读到一个空对象、
 * 框选也会命中幽灵 id。两个动作都必须做，缺一不可。
 */
function onDeleteSelected() {
  const guideIds = guidesStore.selectedIds;
  if (guideIds.length > 0) {
    guidesStore.removeSelected();
    return;
  }
  if (vectorEdit.nodeId && vectorEdit.anchorIds.length > 0) {
    document.deleteVectorAnchors(vectorEdit.nodeId, vectorEdit.anchorIds);
    vectorEdit.clearAnchors();
    return;
  }
  const ids = selectedIds();
  if (ids.length === 0) return;
  document.removeComponents(ids);
  selection.clear();
}

/**
 * 复制选中到进程内剪贴板（不改选中、不进历史）。
 * 20260918-chenweihua
 */
function onCopySelected() {
  const payload = serializeSelection(selectedNodes.value);
  if (!payload) return;
  clipboard.setPayload(payload);
}

/**
 * 复制选中首个节点的外观属性（不改选中、不进历史）。
 * 20260922-chenweihua（P1-T13-02）
 */
function onCopyAttributes() {
  const nodes = selectedNodes.value;
  if (nodes.length === 0) return;
  clipboard.setStylePayload(extractAttributes(nodes[0]));
}

/**
 * 把属性剪贴板应用到当前选中；一次撤销。
 * 20260922-chenweihua（P1-T13-02）
 */
function onPasteAttributes() {
  const payload = clipboard.stylePayload;
  const ids = selectedIds();
  if (!payload || ids.length === 0) return;
  document.pasteNodeAttributes(ids, payload);
}

/**
 * 剪切：写入剪贴板后删除；删除进撤销。
 * 20260918-chenweihua
 */
function onCutSelected() {
  const nodes = selectedNodes.value;
  if (nodes.length === 0) return;
  const payload = serializeSelection(nodes);
  if (!payload) return;
  clipboard.setPayload(payload);
  const ids = nodes.map(n => n.id);
  document.removeComponents(ids);
  selection.clear();
}

/**
 * 粘贴：重映射 id；锚点优先，否则连续偏移累加；内存空时尝试系统剪贴板。
 * 20260918-chenweihua
 */
async function onPaste(mode: 'default' | 'here' = 'default') {
  let source = clipboard.payload;
  if (!source || source.nodes.length === 0) {
    const fromSystem = await readStudioClipboard();
    if (!fromSystem || fromSystem.nodes.length === 0) return;
    clipboard.setPayload(fromSystem, { syncSystem: false });
    source = fromSystem;
  }
  const anchor = contextMenu.takePasteAnchor(mode);
  const stackStep = anchor ? PASTE_OFFSET : clipboard.takeDefaultPasteOffset();
  const delta = pasteDelta(source.bounds, anchor, stackStep);
  const nodes = offsetNodes(remapClipboardNodes(source.nodes), delta.dx, delta.dy);
  document.addComponents(nodes, mode === 'here' ? '粘贴到此处' : '粘贴');
  selection.set(nodes.map(n => n.id));
}

/**
 * 创建副本：等价复制 + 单次偏移；写内存剪贴板并重置连续粘贴计数。
 * 20260918-chenweihua
 */
function onDuplicateSelected() {
  const payload = serializeSelection(selectedNodes.value);
  if (!payload) return;
  clipboard.setPayload(payload);
  const nodes = offsetNodes(remapClipboardNodes(payload.nodes), PASTE_OFFSET, PASTE_OFFSET);
  document.addComponents(nodes, '创建副本');
  selection.set(nodes.map(n => n.id));
}

// ============================================================
// 对齐与分布（需求 P1-M3-10；快捷键 Alt + 字母）
// ============================================================

/** 选中项 → 排列输入。locked 一并带上，由算法决定动不动它 */
function arrangeItems(): ArrangeItem[] {
  return selectedNodes.value.map(node => ({
    id: node.id,
    rect: { left: node.left, top: node.top, width: node.width, height: node.height },
    locked: node.locked
  }));
}

/**
 * 排列的基准框。
 *
 * 多选时用**选区包围盒**，单选时用**页面框** —— 这两个语义必须在调用侧定死：
 * 单选用包围盒会得到「自己对自己对齐」的零位移，用户看到的就是「按了没反应」。
 */
function arrangeFrame(items: ArrangeItem[]): Rect | null {
  if (items.length > 1) return unionRect(items.map(item => item.rect));
  if (items.length === 0) return null;
  // 文档尺寸缺失时退回默认画布尺寸：拿零框去对齐会把对象全挤到原点
  return {
    left: 0,
    top: 0,
    width: document.doc?.width ?? DEFAULT_CANVAS_WIDTH,
    height: document.doc?.height ?? DEFAULT_CANVAS_HEIGHT
  };
}

/**
 * 一次提交全部位移：整次排列只压一条历史、只重渲染一次。
 *
 * 几何类型要求 left/top/width/height/rotate 齐全（见 stores/document.ts 的 ComponentGeometry），
 * 所以这里按 id 回查节点补齐尺寸与旋转 —— 排列只改位置，尺寸与角度沿用原值。
 */
function applyMoves(moves: RectMove[]) {
  if (moves.length === 0) return;
  const byId = new Map(selectedNodes.value.map(node => [node.id, node]));
  const entries: { id: string; geometry: ComponentGeometry }[] = [];
  for (const move of moves) {
    const node = byId.get(move.id);
    if (node) {
      entries.push({
        id: move.id,
        geometry: { left: move.left, top: move.top, width: node.width, height: node.height, rotate: node.rotate }
      });
    }
  }
  if (entries.length === 0) return;
  document.commitGeometries(entries);
}

function onAlign(mode: AlignMode) {
  const items = arrangeItems();
  const frame = arrangeFrame(items);
  if (!frame) return;
  applyMoves(alignItems(items, mode, frame));
}

function onDistribute(axis: DistributeAxis) {
  applyMoves(distributeItems(arrangeItems(), axis));
}

/** 布尔运算：结果节点接管选区（文档 20 / M9） */
function onBoolean(op: 'union' | 'subtract' | 'intersect' | 'exclude') {
  const ids = selectedIds();
  if (ids.length < 2) return;
  void document.booleanSelected(ids, op).then(id => {
    if (id) selection.set([id]);
  });
}

/**
 * 方向键微移选中组件；靠近参考线/对象/同距时吸附（与拖拽同决议）。
 * Shift = 大步；Alt = 强制不吸附（精确移出）。
 * 表驱动严格匹配放不下可选修饰，故 dispatch:false，在 beforeMatch 里走本函数。
 * 20260922-chenweihua
 */
function handleNudgeKey(event: KeyboardEvent): boolean {
  const dir = arrowDirection(event.code);
  if (!dir) return false;
  if (event.ctrlKey || event.metaKey) return false;
  const ids = selectedIds();
  if (ids.length === 0) return false;
  const nodes = selectedNodes.value.filter(n => !n.locked && !n.hidden);
  if (nodes.length === 0) return false;

  event.preventDefault();
  const delta = nudgeDelta(dir, event.shiftKey);
  const bounds = unionRect(nodes.map(n => ({ left: n.left, top: n.top, width: n.width, height: n.height })));
  if (!bounds) return true;

  const own = new Set(nodes.map(n => n.id));
  const pool: NodeBox[] = [];
  const spacingPool: NodeBox[] = [];
  for (const n of document.orderedComponents) {
    if (n.hidden) continue;
    const box: NodeBox = {
      id: n.id,
      left: n.left,
      top: n.top,
      width: n.width,
      height: n.height,
      groupId: n.groupId
    };
    // 间距池留着被微移的那几个：索引按整页候选建，查询时按 id 排除，一串按键就不必重建
    if (!NUDGE_SPACING_SKIP.has(n.type)) spacingPool.push(box);
    // 对齐参照仍然不能是自己
    if (!own.has(n.id)) pool.push(box);
  }
  const pageGuides = prefs.prefs.guidesVisible && prefs.prefs.snapToGuide ? [...guidesStore.pageGuides] : [];
  const guideIndex = pageGuides.length ? guidesToAlignCandidates(pageGuides) : [];
  const elementIndex = buildAlignIndex({
    nodes: pool,
    draggingIds: [...own],
    dragBox: bounds,
    viewSize: viewport.size
  });

  const snapEnabled = prefs.prefs.snapToGuide && !event.altKey;
  const gridEnabled = prefs.prefs.snapToGrid && !event.altKey;
  const spacingIndex = gridEnabled ? null : spacingIndexOf(spacingPool, own);
  const result = resolveNudgeSnap({
    bounds,
    delta,
    alignIndex: [...guideIndex, ...elementIndex],
    spacingIndex,
    spacingGroupId: sharedNudgeGroup(nodes),
    spacingExcludeIds: own,
    view: viewport.view,
    snapEnabled,
    gridEnabled,
    gridSize: prefs.prefs.gridSize
  });

  const entries: { id: string; geometry: ComponentGeometry }[] = [];
  for (const node of nodes) {
    const q = quantizeBoxForDom({
      left: node.left + result.dx,
      top: node.top + result.dy,
      width: node.width,
      height: node.height
    });
    entries.push({
      id: node.id,
      geometry: {
        left: q.left,
        top: q.top,
        width: q.width,
        height: q.height,
        rotate: node.rotate
      }
    });
  }
  document.commitGeometries(entries);
  // 记量化后的实际位移，供 Ctrl+Shift+D。20260924-chenweihua（D2.30）
  const seed = nodes[0];
  const committed = entries[0];
  if (seed && committed) {
    rememberMove(committed.geometry.left - seed.left, committed.geometry.top - seed.top);
  }
  // 用本次写入的几何算缝，不读 store（避免浅响应时序差导致仍按旧盒子出同距）。
  // paint 进 nudgeSession，version watch 洗 selectionGaps 也不影响绘制。20260922-chenweihua
  const committedBox = unionRect(
    entries.map(entry => ({
      left: entry.geometry.left,
      top: entry.geometry.top,
      width: entry.geometry.width,
      height: entry.geometry.height
    }))
  );
  // 与选中态同一套辅助显示：邻距+同距 + 画布四边距(总开关) + 近乎等高宽。
  // 20260922-chenweihua
  const gaps =
    spacingIndex && committedBox
      ? composeAssistMarks({
          index: spacingIndex,
          box: committedBox,
          pool: spacingPool,
          excludeIds: own,
          groupId: sharedNudgeGroup(nodes),
          page: {
            left: 0,
            top: 0,
            width: document.doc?.width ?? DEFAULT_CANVAS_WIDTH,
            height: document.doc?.height ?? DEFAULT_CANVAS_HEIGHT
          },
          sizeThreshold: SIZE_MATCH_THRESHOLD_SCREEN / (viewport.view.zoom || 1)
        })
      : [];
  canvasDomRef.value?.paintNudgeMarks(result.lines, gaps);
  canvas2dRef.value?.paintNudgeMarks(result.lines, gaps);
  return true;
}

/** 成员同属一个编组才记下，与拖动间距一致 */
function sharedNudgeGroup(nodes: { groupId?: string | null }[]): string | null {
  let found: string | null | undefined;
  for (const node of nodes) {
    const next = node.groupId || null;
    if (found === undefined) found = next;
    else if (found !== next) return null;
  }
  return found ?? null;
}

// ============================================================
// 命令执行（快捷键表 + 命令面板共用）
// 20260918-chenweihua
// ============================================================

function runEditCommand(id: string): boolean {
  switch (id) {
    case 'undo':
      historyActions.undo();
      return true;
    case 'redo':
    case 'redo-y':
      historyActions.redo();
      return true;
    case 'delete':
      onDeleteSelected();
      return true;
    case 'copy':
      onCopySelected();
      return true;
    case 'cut':
      onCutSelected();
      return true;
    case 'paste':
      onPaste('default').catch(() => undefined);
      return true;
    case 'paste-here':
      onPaste('here').catch(() => undefined);
      return true;
    case 'duplicate':
      onDuplicateSelected();
      return true;
    case 'transform-again': {
      // 再应用上次移动/旋转/翻转（文档 11 §7.1 2.30）。20260924-chenweihua
      const last = getLastTransform();
      if (!last) return false;
      const nodes = selectedNodes.value.filter(n => !n.locked && !n.hidden);
      const planned = planApplyLastTransform(
        nodes.map(n => ({
          id: n.id,
          left: n.left,
          top: n.top,
          width: n.width,
          height: n.height,
          rotate: n.rotate ?? 0,
          transformOriginX: n.transformOriginX,
          transformOriginY: n.transformOriginY
        })),
        last
      );
      if (planned.length === 0) return false;
      document.commitGeometries(planned.map(g => ({ id: g.id, geometry: g })));
      return true;
    }
    case 'copy-attributes':
      onCopyAttributes();
      return true;
    case 'eyedropper':
      void runEyedropper();
      return true;
    case 'paste-attributes':
      onPasteAttributes();
      return true;
    case 'group':
      document.groupSelected(selectedIds());
      return true;
    case 'wrap-in-frame': {
      const id = document.wrapInFrame(selectedIds());
      if (id) selection.set([id]);
      return true;
    }
    case 'ungroup':
      document.ungroupSelected(selectedIds());
      return true;
    case 'create-component':
      document.createMainComponent(selectedIds());
      return true;
    case 'create-instance': {
      const id = document.createInstance(selectedIds());
      if (id) selection.set([id]);
      return true;
    }
    case 'detach-instance':
      document.detachInstance(selectedIds());
      return true;
    case 'reset-instance':
      document.resetInstance(selectedIds());
      return true;
    case 'release-component':
      document.releaseMainComponent(selectedIds());
      return true;
    case 'lock':
      document.setLocked(selectedIds(), !allLocked.value);
      return true;
    case 'hide':
      document.setHidden(selectedIds(), !allHidden.value);
      return true;
    case 'rename-layer': {
      if (selectedIds().length === 0) return false;
      ui.setLeftTab('structure');
      if (ui.leftCollapsed) ui.toggleLeftCollapse();
      requestLayerRename();
      return true;
    }
    case 'guide-delete': {
      const gid = contextMenu.guideId.value;
      if (gid) guidesStore.removeById(gid);
      return true;
    }
    case 'guide-clear-all': {
      // 快捷键/菜单共用：有线才确认，避免空页弹窗。20260923-chenweihua
      if (guidesStore.pageGuides.length === 0) return true;
      const ok = window.confirm(`清除当前页全部 ${guidesStore.pageGuides.length} 条参考线？`);
      if (!ok) return true;
      guidesStore.clearAll();
      return true;
    }
    case 'guide-toggle-lock': {
      const gid = contextMenu.guideId.value;
      if (gid) guidesStore.toggleLocked(gid);
      return true;
    }
    case 'lock-guides':
      guidesStore.toggleAllLocked();
      return true;
    default:
      return false;
  }
}

function runViewCommand(id: string): boolean {
  // 缩放类动作先查表（见 ZOOM_ACTIONS），命中即返回，不走下面的 switch。
  const zoomAction = ZOOM_ACTIONS[id];
  if (zoomAction) {
    zoomAction();
    return true;
  }
  switch (id) {
    case 'toggle-ruler':
      prefs.updatePrefs({ rulerVisible: !prefs.prefs.rulerVisible });
      return true;
    case 'toggle-guides':
      prefs.updatePrefs({ guidesVisible: !prefs.prefs.guidesVisible });
      return true;
    case 'toggle-layout-grids':
      prefs.updatePrefs({ layoutGridsVisible: !prefs.prefs.layoutGridsVisible });
      return true;
    case 'toggle-grid':
      prefs.updatePrefs({ showGrid: !prefs.prefs.showGrid });
      return true;
    case 'lock-guides':
      guidesStore.toggleAllLocked();
      return true;
    case 'toggle-snap-guide':
      prefs.updatePrefs({ snapToGuide: !prefs.prefs.snapToGuide });
      return true;
    case 'toggle-snap-grid':
      prefs.updatePrefs({ snapToGrid: !prefs.prefs.snapToGrid });
      return true;
    case 'command-palette':
      ui.setCommandPaletteOpen(true);
      return true;
    case 'shortcut-sheet':
      ui.setShortcutSheetOpen(true);
      return true;
    case 'toggle-left':
      ui.toggleLeftCollapse();
      return true;
    case 'toggle-right':
      ui.toggleRightCollapse();
      return true;
    case 'open-assets':
      ui.openAssetsPanel();
      return true;
    case 'toggle-focus':
      ui.toggleFocusMode();
      return true;
    case 'toggle-perf':
      ui.togglePerfPanel();
      return true;
    case 'toggle-naming-lint':
      ui.toggleNamingLint();
      return true;
    case 'toggle-text-overflow-lint':
      ui.toggleTextOverflowLint();
      return true;
    case 'toggle-quality-panel':
      ui.toggleQualityPanel();
      return true;
    case 'toggle-event-debug':
      ui.toggleEventDebug();
      return true;
    case 'toggle-event-hit-viz':
      ui.toggleEventHitViz();
      return true;
    case 'toggle-lowcode':
      ui.toggleLowcode();
      return true;
    default:
      return false;
  }
}

function runArrangeCommand(id: string): boolean {
  switch (id) {
    case 'align-left':
      onAlign('left');
      return true;
    case 'align-right':
      onAlign('right');
      return true;
    case 'align-top':
      onAlign('top');
      return true;
    case 'align-bottom':
      onAlign('bottom');
      return true;
    case 'align-hcenter':
      onAlign('hcenter');
      return true;
    case 'align-vcenter':
      onAlign('vcenter');
      return true;
    case 'distribute-h':
      onDistribute('horizontal');
      return true;
    case 'distribute-v':
      onDistribute('vertical');
      return true;
    case 'bool-union':
      onBoolean('union');
      return true;
    case 'bool-subtract':
      onBoolean('subtract');
      return true;
    case 'bool-intersect':
      onBoolean('intersect');
      return true;
    case 'bool-exclude':
      onBoolean('exclude');
      return true;
    case 'use-as-mask':
      document.setNodeMask(selectedIds(), true);
      return true;
    case 'release-mask':
      document.setNodeMask(selectedIds(), false);
      return true;
    case 'convert-vector':
      document.convertToVector(selectedIds());
      return true;
    case 'vector-pen':
      tool.setTool('select');
      vectorEdit.armPen();
      return true;
    case 'refit-vector': {
      const id = vectorEdit.nodeId ?? selectedIds()[0];
      if (id) document.refitVector(id);
      return true;
    }
    case 'simplify-vector': {
      const id = vectorEdit.nodeId ?? selectedIds()[0];
      if (id) document.simplifyVector(id);
      return true;
    }
    case 'reverse-vector': {
      const id = vectorEdit.nodeId ?? selectedIds()[0];
      if (id) document.reverseVector(id);
      return true;
    }
    case 'close-vector': {
      const id = vectorEdit.nodeId ?? selectedIds()[0];
      if (id) document.closeVector(id);
      return true;
    }
    // 路径编辑下轮换选中端点类型（角点/平滑/对称）。20260924-chenweihua（D3.20）
    case 'cycle-anchor-kind': {
      const nid = vectorEdit.nodeId;
      if (!nid || vectorEdit.anchorIds.length === 0) return false;
      document.cycleVectorAnchorKinds(nid, vectorEdit.anchorIds);
      return true;
    }
    // 变换：每节点独立映射角度（P1-T26-21）；并记 lastTransform（D2.30）
    case 'flip-h': {
      const ids = selectedIds();
      if (ids.length === 0) return false;
      document.mapNodeRotate(ids, r => -r);
      rememberFlip('horizontal');
      return true;
    }
    case 'flip-v': {
      const ids = selectedIds();
      if (ids.length === 0) return false;
      document.mapNodeRotate(ids, r => r + 180);
      rememberFlip('vertical');
      return true;
    }
    case 'rotate-90-cw': {
      const ids = selectedIds();
      if (ids.length === 0) return false;
      document.mapNodeRotate(ids, r => r + 90);
      rememberRotate(90);
      return true;
    }
    case 'rotate-90-ccw': {
      const ids = selectedIds();
      if (ids.length === 0) return false;
      document.mapNodeRotate(ids, r => r - 90);
      rememberRotate(-90);
      return true;
    }
    default:
      return false;
  }
}

function runSelectionCommand(id: string): boolean {
  switch (id) {
    case 'escape':
    case 'clear-selection':
      if (vectorEdit.nodeId || vectorEdit.penArmed) {
        vectorEdit.exit();
        return true;
      }
      // 图片裁剪模式：Esc 放弃草稿退出（D3-3.18）。20260929-chenweihua
      if (cropsEdit.nodeId) {
        cropsEdit.exit();
        return true;
      }
      // Esc 逐级：清选中 → 退容器（文档 11 §7.1 2.33）。20260922-chenweihua
      if (selection.selectedIds.length > 0 || guidesStore.selectedIds.length > 0) {
        selection.clear();
        guidesStore.clearSelection();
        return true;
      }
      if (selection.exitDepth()) return true;
      return true;
    case 'bring-front':
      document.moveLayer(selectedIds(), 'front');
      return true;
    case 'send-back':
      document.moveLayer(selectedIds(), 'back');
      return true;
    case 'selection-history-back':
      selection.historyBack();
      return true;
    case 'selection-history-forward':
      selection.historyForward();
      return true;
    case 'bring-forward':
      document.moveLayer(selectedIds(), 'up');
      return true;
    case 'send-backward':
      document.moveLayer(selectedIds(), 'down');
      return true;
    case 'mindmap-child': {
      // Tab 生子后进编辑；视口跟进子便签，避免贴边落在屏外。20260923-chenweihua（T28-06）
      const ids = selectedIds();
      if (ids.length !== 1) return true;
      const childId = document.spawnMindmapChild(ids[0]);
      if (childId) {
        selection.set([childId]);
        const child = document.findComponent(childId);
        if (child) {
          viewport.ensureWorldRectVisible({
            left: child.left,
            top: child.top,
            width: child.width,
            height: child.height
          });
        }
        void nextTick(() => requestTextEdit(childId));
      }
      return true;
    }
    case 'mindmap-sibling': {
      // Enter 同级（无父则回退生子）；与 Tab 同后续：选中、视口、进编辑。20260923-chenweihua
      const ids = selectedIds();
      if (ids.length !== 1) return true;
      const childId = document.spawnMindmapSibling(ids[0]);
      if (childId) {
        selection.set([childId]);
        const child = document.findComponent(childId);
        if (child) {
          viewport.ensureWorldRectVisible({
            left: child.left,
            top: child.top,
            width: child.width,
            height: child.height
          });
        }
        void nextTick(() => requestTextEdit(childId));
      }
      return true;
    }
    case 'select-all': {
      // 全选可选节点（深度内）。20260923-chenweihua（P2-T35-03）
      selection.set(planSelectAll(document.orderedComponents, selection.depthTop));
      return true;
    }
    case 'invert-selection': {
      selection.set(planInvertSelection(document.orderedComponents, selection.selectedIds, selection.depthTop));
      return true;
    }
    case 'select-parent': {
      const parentId = planSelectParent(document.orderedComponents, selection.selectedIds);
      if (parentId) selection.set([parentId]);
      return true;
    }
    case 'select-siblings': {
      selection.set(planSelectSiblings(document.orderedComponents, selection.selectedIds, selection.depthTop));
      return true;
    }
    case 'select-same-type': {
      selection.set(planSelectSameType(document.orderedComponents, selection.selectedIds, selection.depthTop));
      return true;
    }
    case 'edit-table':
      requestTableEdit();
      return true;
    case 'add-comment': {
      const id = document.addCommentPin(contextMenu.worldX.value, contextMenu.worldY.value);
      if (id) {
        focusComment(id);
        ui.setLeftTab('comments');
      }
      return true;
    }
    default:
      return false;
  }
}

function runCommand(id: string) {
  if (runEditCommand(id)) return;
  if (runViewCommand(id)) return;
  if (runArrangeCommand(id)) return;
  runSelectionCommand(id);
}

/** 快捷键命中后：preventDefault + 跑命令 */
const onShortcut: ShortcutHandler = (event, def) => {
  event.preventDefault();
  runCommand(def.id);
};

/** 排列类：无选中时不吞 Alt（留给浏览器菜单） */
const onArrangeShortcut: ShortcutHandler = (event, def) => {
  if (selectedIds().length === 0) return;
  event.preventDefault();
  runCommand(def.id);
};

/**
 * Tab 子级 / Enter 同级：只在单选可编辑便签时吞键。
 * 20260919-chenweihua；锁定/隐藏不吞。Enter 同级 20260923-chenweihua
 */
const onMindmapShortcut: ShortcutHandler = (event, def) => {
  const ids = selectedIds();
  if (ids.length !== 1) return;
  const node = document.findComponent(ids[0]);
  if (!node || node.type !== 'sticky' || node.locked || node.hidden) return;
  event.preventDefault();
  runCommand(def.id);
};

/**
 * Ctrl+S：与工具栏「保存」同一条路（显式落库 + 等服务器确认）。
 * 必须 preventDefault，否则浏览器会抢先弹「保存网页」。20260930-chenweihua
 */
const onSaveShortcut: ShortcutHandler = event => {
  event.preventDefault();
  saveNow().catch(() => undefined);
};

/**
 * 工具字母：表里 id 为 tool-xxx，直接 setTool。
 */
function bindToolHandlers(): Record<string, ShortcutHandler> {
  const ids: StudioToolId[] = [
    'select',
    'scale',
    'hand',
    'sticky',
    'text',
    'shape',
    'pen',
    'eraser',
    'connector',
    'frame',
    'image',
    'laser',
    'comment',
    'table'
  ];
  const map: Record<string, ShortcutHandler> = {};
  for (const toolId of ids) {
    map[`tool-${toolId}`] = event => {
      event.preventDefault();
      tool.setTool(toolId);
    };
  }
  return map;
}

useShortcuts({
  handlers: {
    undo: onShortcut,
    redo: onShortcut,
    'redo-y': onShortcut,
    save: onSaveShortcut,
    delete: onShortcut,
    copy: onShortcut,
    cut: onShortcut,
    paste: onShortcut,
    duplicate: onShortcut,
    'transform-again': onShortcut,
    group: onShortcut,
    'wrap-in-frame': onShortcut,
    ungroup: onShortcut,
    lock: onShortcut,
    hide: onShortcut,
    'rename-layer': onShortcut,
    'toggle-ruler': onShortcut,
    'toggle-guides': onShortcut,
    'toggle-layout-grids': onShortcut,
    'command-palette': onShortcut,
    'shortcut-sheet': onShortcut,
    // 与底栏/顶栏按钮、双击输入框同一语义（100% + 居中），命令 id 与快捷键 id 同名。20261002-chenweihua
    'zoom-reset': onShortcut,
    'zoom-fit-canvas': onShortcut,
    'zoom-fit-selection': onShortcut,
    'zoom-in': onShortcut,
    'zoom-out': onShortcut,
    'toggle-left': onShortcut,
    'toggle-right': onShortcut,
    'toggle-focus': onShortcut,
    'toggle-perf': onShortcut,
    escape: onShortcut,
    'bring-front': onShortcut,
    'send-back': onShortcut,
    'selection-history-back': onShortcut,
    'selection-history-forward': onShortcut,
    'select-all': onShortcut,
    'invert-selection': onShortcut,
    'select-parent': onShortcut,
    'select-siblings': onShortcut,
    'select-same-type': onShortcut,
    eyedropper: onShortcut,
    'mindmap-child': onMindmapShortcut,
    'mindmap-sibling': onMindmapShortcut,
    'align-left': onArrangeShortcut,
    'align-right': onArrangeShortcut,
    'align-top': onArrangeShortcut,
    'align-bottom': onArrangeShortcut,
    'align-hcenter': onArrangeShortcut,
    'align-vcenter': onArrangeShortcut,
    'distribute-h': onArrangeShortcut,
    'distribute-v': onArrangeShortcut,
    // 路径编辑端点类型；不绑 onArrangeShortcut（依赖 vector 锚点选中非节点选中）。20260924-chenweihua
    'cycle-anchor-kind': onShortcut,
    ...bindToolHandlers()
  },
  beforeMatch: event => {
    // 面板打开时 Esc 只关面板，不走清选中
    if (event.code === 'Escape') {
      if (contextMenu.open.value) {
        contextMenu.close();
        event.preventDefault();
        return true;
      }
      if (ui.commandPaletteOpen) {
        ui.setCommandPaletteOpen(false);
        event.preventDefault();
        return true;
      }
      if (ui.shortcutSheetOpen) {
        ui.setShortcutSheetOpen(false);
        event.preventDefault();
        return true;
      }
      if (ui.helpMenuOpen) {
        ui.setHelpMenuOpen(false);
        event.preventDefault();
        return true;
      }
    }
    // 浮层打开时吞掉其它快捷键，交给面板自己处理
    if (ui.commandPaletteOpen || ui.shortcutSheetOpen || ui.helpMenuOpen || contextMenu.open.value) {
      return true;
    }
    // 选中单个可编辑文本时 Enter 进入就地编辑（文档 10 §6.11.4）；
    // sticky 除外：Enter 走思维导图同级（快捷键 mindmap-sibling / miro 口径）。20260923-chenweihua
    // 否则 Enter 进容器 / 扩编组（P1-T26-03）。20260922-chenweihua
    if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
      const ids = selection.selectedIds;
      if (ids.length === 1) {
        const node = document.orderedComponents.find(item => item.id === ids[0]);
        const textual =
          node &&
          node.type !== 'sticky' &&
          !node.locked &&
          !inheritOf(buildInheritMap(document.orderedComponents), node.id).dragBlocked &&
          (['text', 'button', 'badge', 'tag', 'comment', 'checkbox', 'radio'].includes(node.type) ||
            node.type.startsWith('shape'));
        if (textual) {
          requestTextEdit(ids[0]);
          event.preventDefault();
          return true;
        }
      }
      const plan = planEnter(ids, document.orderedComponents);
      if (plan?.kind === 'depth') {
        selection.enterDepth(plan.containerId);
        event.preventDefault();
        return true;
      }
      if (plan?.kind === 'group') {
        selection.set(plan.ids);
        event.preventDefault();
        return true;
      }
    }
    return handleNudgeKey(event);
  }
});

// ============================================================
// 本地草稿上推（20260929-chenweihua）
// ============================================================

/** 上推进度：进行中 / 失败。成功态不在此渲染 —— 届时本组件已被换到在线项目地址 */
const syncStatus = computed(() => localDraftSyncState.value.status);
const syncText = computed(() => localDraftSyncState.value.text);
const syncVisible = computed(() => syncStatus.value === 'syncing' || syncStatus.value === 'error');

/**
 * 迁移完成后离开当前地址。
 *
 * 内存里这份文档仍然带着本地 id 与本地 revision，服务器上并不存在这些 id；
 * 若留在原地，下一次自动保存就会拿本地 id 去写服务器，必然报错。
 * 服务端那侧是全新项目（新 id），因此必须换到新地址让会话层重新拉一次。
 */
watch(
  () => localDraftSyncState.value.status,
  status => {
    if (status !== 'success') return;
    const localId = projectId.value;
    if (!localId) return;
    const serverId = lastSyncedProjectId(localId);
    if (serverId && serverId !== localId) {
      router.replace(studioEditorPath(serverId)).catch(() => undefined);
      return;
    }
    // 迁移里没有这个项目（本地库里查无此 id）：回首页，别让用户对着无法保存的画布继续画
    router.push(STUDIO_HOME_PATH).catch(() => undefined);
  }
);

// ============================================================
// 生命周期
// ============================================================

/**
 * 数值输入变化闪现：捕获阶段监听 input，给 .studio-input--num 打 is-changed 标记，
 * CSS 里用 animation 做一次视觉闪动；动画结束后移除标记（一次性触发）。
 * 20260930-chenweihua（面板UI精致化 T8）
 */
function onNumInputFlash(event: Event) {
  const el = (event.target as HTMLElement | null)?.closest?.('.studio-input--num');
  if (!el || !(el instanceof HTMLElement)) return;
  el.classList.remove('is-changed');
  // 强制回流，保证连续输入时动画能重新触发
  void el.offsetWidth;
  el.classList.add('is-changed');
}

onMounted(() => {
  themeMedia = window.matchMedia(THEME_MEDIA_QUERY);
  prefs.setSystemDark(themeMedia.matches);
  themeMedia.addEventListener('change', handleSystemThemeChange);
  // 本地草稿上推：自动探测 + 把内存改动落进本地库。
  // 不注册 flush 钩子的话，迁移读到的只是上一次防抖落库的旧快照，用户最后一段编辑会丢。
  startLocalDraftAutoSync();
  registerLocalDraftFlushHook(() => autosave.flush());
  // 数值输入变化闪现反馈（面板UI精致化 T8）：span 包裹数值变化即短暂高亮，
  // 让「数字被改过」有可感知的过渡，而非无声跳变。
  window.addEventListener('input', onNumInputFlash, true);
});

onBeforeUnmount(() => {
  themeMedia?.removeEventListener('change', handleSystemThemeChange);
  themeMedia = null;
  window.removeEventListener('input', onNumInputFlash, true);
  // 钩子持有本组件的闭包，卸载后必须摘掉，否则迁移会去调已销毁会话的 flush
  registerLocalDraftFlushHook(null);
  // 离开编辑器前把手头的改动落库。flush 是异步的，这里只负责发起：
  // 请求一旦发出就会完成，组件卸载不影响已发出的 PUT。
  // flush() 内部已吞掉异常（失败文案由 useDocumentSession 写到 errorText），
  // catch 只为满足 no-floating-promises
  autosave.flush().catch(() => undefined);
});

/** 返回首页。编辑器是全屏页，没有浏览器的「返回」可用，必须自带出口 */
function backToHome() {
  router.push(STUDIO_HOME_PATH);
}

/**
 * 工具栏「保存」/ Ctrl+S：立刻把改动落到服务器，并等到服务器确认。
 *
 * 20260930-chenweihua：成败都以服务器返回为准 —— 后台没回执就算失败（底栏红色「保存失败」由
 * useDocumentSession 写入 saveErrorText），成功才给一句明确提示，
 * 避免协作模式下「点保存其实什么都没发」却显示成已保存。
 *
 * 20261001-chenweihua：反馈形式换成会自动消失的轻提示（window.$message）。
 * 原先写 noticeText 走画布顶部横幅，必须点「知道了」才消失，按钮上却只有一句话要说，太重。
 * 失败也一并提示（文案取 saveErrorText），底栏红色「保存失败」仍保留，作为可点重试的常驻入口。
 */
async function saveNow() {
  const ok = await flushToServer();
  if (ok) {
    window.$message?.success(localDraftMode.value ? '已保存到本地草稿' : '已保存到服务器');
    return;
  }
  window.$message?.error(saveErrorText.value || '保存失败，改动仍保留在内存中');
}

/**
 * 打开当前页永久预览链（新标签；可配菜单）。
 *
 * 20260930-chenweihua：预览页是全新上下文，只会重新拉服务端（本地草稿模式拉 localStorage）的
 * **已落库**内容，内存里的预览快照跨标签不共享 —— 不等落库就打开，看到的是上一次落库的版本。
 * 但仍要保住弹窗手势：window.open 必须同步发起，await 之后再开会被拦截，
 * 所以先同步开一个空白窗占位，落库完成后再把地址写进去；没存成（服务器未确认）就关掉占位窗，
 * 并明确告诉用户「为什么没开」，不给他看一份内容不全的预览。
 * 占位窗不能带 noopener —— 带 noopener 时 window.open 返回 null，拿不到句柄就没法改地址；
 * 这里换成同源内部只读页，代价只是新标签能读到 window.opener，可以接受。
 */
async function openPreview() {
  const id = projectId.value;
  if (!id) return;
  const placeholder = window.open('about:blank', '_blank');
  const page = document.doc?.currentPageId ?? '';
  const path = studioPreviewPath(id, page || undefined);
  // 显式落库（协作中会要求服务端立即压实），拿到服务器确认再开预览
  const saved = await flushToServer();
  if (!saved) {
    placeholder?.close();
    noticeText.value = '保存未获服务器确认，已取消预览：预览读的是服务器内容，现在打开会看到旧版本';
    return;
  }
  if (placeholder && !placeholder.closed) placeholder.location.replace(path);
  // 占位窗被拦截器吃掉时兜底；此时已落库，直接正常开窗即可
  else window.open(path, '_blank', 'noopener,noreferrer');
}

/**
 * 浏览器全屏（文档 11 §7.16 18.19 的 F11 侧）。
 * 与专注模式独立：全屏只占显示器，专注只藏壳；菜单可分别点。
 * 必须在用户手势栈内同步发起 requestFullscreen，勿先 await。20260922-chenweihua
 */
function toggleBrowserFullscreen() {
  // 20260930-修复：本文件 'document' 被 studio-document store 同名常量遮蔽（见上方 useDocumentStore），
  // 全屏 API 必须显式走全局 document；原先直接写 document 会打到 store 上，
  // store 没有 querySelector/fullscreenElement，调用即抛 TypeError，F11 全屏一直是坏的。
  const globalDoc = window.document as Document & {
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => void;
  };
  const active = globalDoc.fullscreenElement ?? globalDoc.webkitFullscreenElement ?? null;
  if (active) {
    if (globalDoc.exitFullscreen) void globalDoc.exitFullscreen();
    else globalDoc.webkitExitFullscreen?.();
    return;
  }
  const root = (globalDoc.querySelector('.studio-app') as HTMLElement | null) ?? globalDoc.documentElement;
  const el = root as HTMLElement & {
    requestFullscreen?: () => Promise<void>;
    webkitRequestFullscreen?: () => void;
  };
  if (el.requestFullscreen) void el.requestFullscreen();
  else el.webkitRequestFullscreen?.();
}
</script>

<template>
  <div
    class="studio-app"
    :class="{ 'is-focus': focusMode, 'is-viewport-blocked': viewportBlocked }"
    :data-theme="resolvedTheme"
    :style="shellStyle"
  >
    <!-- 外壳边界：顶栏/面板崩溃时整壳降级，仍可重试，不白屏 -->
    <StudioErrorBoundary title="编辑器遇到问题">
      <div v-if="viewportBlocked" class="studio-viewport-guard" role="alert">
        <span class="i-lucide-monitor" />
        <p>{{ viewportBlockMessage }}</p>
      </div>
      <Toolbar
        v-show="!viewportBlocked"
        :theme="theme"
        :doc-name="docName"
        :left-visible="!leftCollapsed"
        :right-visible="!rightCollapsed"
        :focus-mode="focusMode"
        :perf-panel-open="perfPanelOpen"
        :naming-lint-open="namingLintOpen"
        :text-overflow-lint-open="textOverflowLintOpen"
        :quality-panel-open="qualityPanelOpen"
        @update:theme="prefs.setTheme($event)"
        @back="backToHome"
        @rename="name => renameProject(name).catch(() => undefined)"
        @toggle-left-panel="ui.toggleLeftCollapse()"
        @toggle-right-panel="ui.toggleRightCollapse()"
        @toggle-focus="ui.toggleFocusMode()"
        @toggle-perf="ui.togglePerfPanel()"
        @toggle-naming-lint="ui.toggleNamingLint()"
        @toggle-text-overflow-lint="ui.toggleTextOverflowLint()"
        @toggle-quality-panel="ui.toggleQualityPanel()"
        @toggle-browser-fullscreen="toggleBrowserFullscreen"
        @share="onShare"
        @preview="openPreview"
        @save="saveNow"
      />

      <div v-show="!viewportBlocked" class="studio-body">
        <PanelLeft
          :active-tab="leftTab"
          :collapsed="leftCollapsed"
          :floating="leftFloating"
          :style="leftFloating ? leftFloatStyle : undefined"
          @update:active-tab="ui.setLeftTab($event)"
          @toggle-collapse="ui.toggleLeftCollapse()"
          @toggle-float="toggleLeftFloat"
          @resize-start="startResize('left', $event)"
          @resize-reset="resetWidth('left')"
          @float-drag-start="startFloatDrag('left', $event)"
        />

        <main class="studio-canvas" :class="{ 'is-workspace-grid': prefs.prefs.workspaceGridVisible }">
          <!-- 加载骨架：网格呼吸，替代纯文案（D19.14）。20260924-chenweihua -->
          <div v-if="loading" class="studio-canvas__skeleton" role="status" aria-live="polite" aria-label="加载项目中">
            <div class="studio-canvas__skeleton-artboard" />
            <div class="studio-canvas__skeleton-grid" aria-hidden="true">
              <span v-for="i in 12" :key="i" class="studio-canvas__skeleton-cell" />
            </div>
            <p class="studio-canvas__skeleton-label">加载项目中…</p>
          </div>

          <div v-else-if="errorText" class="studio-canvas__state is-error">
            <p>
              <span class="i-lucide-triangle-alert" />
              {{ errorText }}
            </p>
            <button class="studio-text-btn" type="button" @click="reload">重试</button>
          </div>

          <!-- 画布边界：画布崩了顶栏/左右栏仍可用 -->
          <template v-else>
            <p v-if="pageHydrating" class="studio-canvas__notice is-page-hydrate" role="status">
              <span class="studio-spin i-lucide-loader-circle" />
              正在加载页面内容…
            </p>
            <p v-if="localDraftMode" class="studio-canvas__notice is-local-draft" role="status">
              <span class="i-lucide-hard-drive" />
              {{ LOCAL_DRAFT_BANNER }}
            </p>
            <!-- 偏好同步冲突：本机未同步值与后台不同，交用户选择（20260930-chenweihua 文档 35 §8.1） -->
            <PreferenceConflictBanner />
            <!-- 本地草稿上推：同步中 / 失败（成功后直接换到在线项目地址，不在此停留）20260929-chenweihua -->
            <p
              v-if="syncVisible"
              class="studio-canvas__notice"
              :class="{ 'is-sync-error': syncStatus === 'error' }"
              role="status"
            >
              <span
                :class="syncStatus === 'syncing' ? 'studio-spin i-lucide-loader-circle' : 'i-lucide-triangle-alert'"
              />
              {{ syncText }}
            </p>
            <p v-if="noticeText" class="studio-canvas__notice" role="status">
              <span class="i-lucide-info" />
              {{ noticeText }}
              <button class="studio-text-btn" type="button" @click="dismissNotice">知道了</button>
            </p>
            <p v-if="peerSaveNotice" class="studio-canvas__notice is-peer-save" role="status">
              <span class="i-lucide-refresh-cw" />
              {{ peerSaveNotice }}
              <button class="studio-text-btn" type="button" @click="onPeerSaveReload().catch(() => undefined)">
                刷新
              </button>
              <button class="studio-text-btn" type="button" @click="dismissPeerSaveNotice">稍后</button>
            </p>
            <p v-if="pwaUpdateNotice" class="studio-canvas__notice is-pwa-update" role="status">
              <span class="i-lucide-download" />
              {{ pwaUpdateNotice }}
              <button class="studio-text-btn" type="button" @click="onApplyPwaUpdate().catch(() => undefined)">
                更新
              </button>
              <button class="studio-text-btn" type="button" @click="dismissPwaUpdate">稍后</button>
            </p>
            <StudioErrorBoundary title="画布遇到问题">
              <RulerArea>
                <StudioCanvas2D v-if="useCanvas2d" ref="canvas2dRef" />
                <StudioCanvasDom v-else ref="canvasDomRef" :debug="studioDebug" />
              </RulerArea>
              <Minimap />
              <CollabPresence />
            </StudioErrorBoundary>
          </template>
        </main>

        <PanelRight
          :collapsed="rightCollapsed"
          :floating="rightFloating"
          :style="rightFloating ? rightFloatStyle : undefined"
          :selected-count="selectedNodes.length"
          :selected-type="selectedType"
          :selected-types="selectedTypes"
          :node-head="nodeHead"
          :has-parent="hasParent"
          :all-locked="allLocked"
          :all-hidden="allHidden"
          :can-bool="canBool"
          :can-create-component="canCreateComponent"
          @toggle-collapse="ui.toggleRightCollapse()"
          @toggle-float="toggleRightFloat"
          @resize-start="startResize('right', $event)"
          @resize-reset="resetWidth('right')"
          @float-drag-start="startFloatDrag('right', $event)"
          @set-locked="onSetLocked"
          @set-hidden="onSetHidden"
          @move-layer="onMoveLayer"
          @align="onAlign"
          @distribute="onDistribute"
          @boolean="onBoolean"
          @create-component="onCreateComponent"
        />
      </div>

      <footer v-show="!viewportBlocked" class="studio-statusbar">
        <span class="studio-statusbar__slot">
          <span class="i-lucide-file-text" aria-hidden="true" />
          页面 {{ pageLabel }}
        </span>
        <span v-if="hoverLabel" class="studio-statusbar__slot studio-statusbar__hover" :title="hoverLabel">
          {{ hoverLabel }}
        </span>
        <span v-if="saving" class="studio-statusbar__slot">{{ localDraftMode ? '本地保存中…' : '保存中…' }}</span>
        <button
          v-else-if="saveErrorText"
          type="button"
          class="studio-statusbar__slot studio-statusbar__save-fail"
          :title="saveErrorText"
          @click="retrySave().catch(() => undefined)"
        >
          保存失败 · 点击重试
        </button>
        <span v-else-if="lastSavedAt > 0" class="studio-statusbar__slot studio-statusbar__saved">
          {{ localDraftMode ? '本地已保存' : '已保存' }}
        </span>
        <span class="studio-statusbar__spacer" />
        <HelpMenu />
        <TokenModeSwitch />
        <StatusBreakpoint />
        <StatusCanvasSize />
        <StatusZoom />
      </footer>

      <button
        v-if="focusMode"
        type="button"
        class="studio-focus-exit"
        title="退出专注模式 Ctrl+\\"
        @click="ui.toggleFocusMode()"
      >
        <span class="i-lucide-panel-top" />
        退出专注
        <kbd>Ctrl+\</kbd>
      </button>

      <PerfPanel v-if="perfPanelOpen" :snapshot="perfSnapshot" @close="ui.setPerfPanelOpen(false)" />
      <QualityPanel v-if="qualityPanelOpen" @close="ui.setQualityPanelOpen(false)" />
      <NamingLintPanel v-if="namingLintOpen" @close="ui.setNamingLintOpen(false)" />
      <TextOverflowLintPanel v-if="textOverflowLintOpen" @close="ui.setTextOverflowLintOpen(false)" />
      <EventDebugPanel v-if="eventDebugOpen" @close="ui.setEventDebugOpen(false)" />

      <CommandPalette @run="runCommand" />
      <ContextMenu @run="runCommand" />
      <ShortcutCheatSheet />
      <ShareDialog :open="shareOpen" :project-id="projectId" @close="shareOpen = false" />
    </StudioErrorBoundary>
  </div>
</template>
