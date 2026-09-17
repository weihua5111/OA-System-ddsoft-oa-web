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
 *      本文件只消费它给出的状态（loading / errorText / docName / pageLabel / canvasLabel），
 *      不直接触碰节点数据 —— 外壳保持「装配 + 壳状态」的定位。
 */

import { computed, onBeforeUnmount, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import PanelLeft from '../components/PanelLeft.vue';
import PanelRight from '../components/PanelRight.vue';
import RulerArea from '../components/RulerArea.vue';
import Toolbar from '../components/Toolbar.vue';
import StudioCanvasDom from '../engine/dom/CanvasDom.vue';
import {
  useDocumentStore,
  useGuidesStore,
  usePrefsStore,
  useSelectionStore,
  useToolStore,
  useUiStore,
  useViewportStore
} from '../stores';
import type { ComponentGeometry } from '../stores';
import { STUDIO_HOME_PATH } from '../route';
import { TOOL_SHORTCUTS } from '../stores/tool';
import { useDocumentSession } from '../composables/useDocumentSession';
import { useHistoryActions } from '../composables/useHistoryActions';
import { alignItems, distributeItems, unionRect } from '../core/arrange';
import type { AlignMode, ArrangeItem, DistributeAxis, RectMove } from '../core/arrange';
import { buildAlignIndex } from '../core/align';
import { guidesToAlignCandidates } from '../core/guides';
import { quantizeBoxForDom } from '../core/geometry';
import { arrowDirection, nudgeDelta, resolveNudgeSnap } from '../core/nudge';
import { DEFAULT_CANVAS_HEIGHT, DEFAULT_CANVAS_WIDTH } from '../core/constants';
import type { Rect } from '../types/geometry';
import '../styles/studio.css';

defineOptions({ name: 'StudioEditor' });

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
const { theme, resolvedTheme } = storeToRefs(prefs);
const { leftTab, leftCollapsed, rightCollapsed } = storeToRefs(ui);

/**
 * 路由参数可能是数组（同名参数重复时 vue-router 给数组）。
 * 这里统一取第一个，缺失给空串 —— 会话层会据此报「缺少项目 id」而不是抛异常。
 */
const projectId = computed(() => {
  const value = route.params.projectId;
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
});

// 文档会话：载入、自动保存、底栏文案都在这里，外壳只消费
const { loading, errorText, autosave, docName, pageLabel, canvasLabel, reload } = useDocumentSession(projectId);
const { saving } = autosave;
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
 * 三个缩放动作都转发给 viewport store。
 * 外壳不再自持 zoom —— 画布与顶栏各持一份会出现「顶栏 100% 而画布 80%」的双真源，
 * 且滚轮缩放（画布内）与按钮缩放（顶栏）必须落到同一份状态上。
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

// ============================================================
// 选中对象的操作（锁定 / 隐藏 / 层级）
// ============================================================

/** 当前选中的节点，用于判断「是否全部锁定/隐藏」 */
const selectedNodes = computed(() => document.orderedComponents.filter(node => selection.isSelected(node.id)));

/** 全锁才显示「已锁定」：部分锁定按未锁定处理，此时点击即把其余的一并锁定 */
const allLocked = computed(() => selectedNodes.value.length > 0 && selectedNodes.value.every(node => node.locked));
const allHidden = computed(() => selectedNodes.value.length > 0 && selectedNodes.value.every(node => node.hidden));

/** 第一个选中节点的类型，传给右面板标题显示中文类型名 */
const selectedType = computed(() => selectedNodes.value[0]?.type ?? '');

function selectedIds(): string[] {
  return [...selection.selectedIds];
}

function onSetLocked(locked: boolean) {
  document.setLocked(selectedIds(), locked);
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
  const ids = selectedIds();
  if (ids.length === 0) return;
  document.removeComponents(ids);
  selection.clear();
}

// ============================================================
// 对齐与分布（需求 P1-M3-10；快捷键 Alt + 字母）
// ============================================================

/** Alt + 字母 → 对齐方式。不带 Shift 的 H / V 是居中，见 CENTER_BY_CODE */
const ALIGN_BY_CODE: Record<string, AlignMode> = {
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'top',
  KeyS: 'bottom'
};

/** Alt + H / Alt + V：把选中项在水平/竖直方向居中 */
const CENTER_BY_CODE: Record<string, AlignMode> = {
  KeyH: 'hcenter',
  KeyV: 'vcenter'
};

/** Alt + Shift + H / V：等间距分布。与居中共用同一对字母，符合 Figma 的键位直觉 */
const DISTRIBUTE_BY_CODE: Record<string, DistributeAxis> = {
  KeyH: 'horizontal',
  KeyV: 'vertical'
};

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

/**
 * 把 Alt 组合键解析成一次排列动作。
 *
 * 解析与执行分开是为了让「未命中」这件事能被显式判断：
 * Alt 是系统菜单键，按错了不该被这里吞掉（吞掉会让浏览器的 Alt 菜单失效）。
 */
function resolveArrangeKey(event: KeyboardEvent): { mode?: AlignMode; axis?: DistributeAxis } {
  if (event.shiftKey) return { axis: DISTRIBUTE_BY_CODE[event.code] };
  return { mode: ALIGN_BY_CODE[event.code] ?? CENTER_BY_CODE[event.code] };
}

function handleArrangeKey(event: KeyboardEvent): void {
  const { mode, axis } = resolveArrangeKey(event);
  if (!mode && !axis) return;
  event.preventDefault();
  if (mode) onAlign(mode);
  if (axis) onDistribute(axis);
}

/** 焦点在输入类元素里、或没有选中项时，一律不拦截组合键 */
function isTypingTarget(event: KeyboardEvent): boolean {
  const target = event.target;
  return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA'].includes(target.tagName));
}

/**
 * Ctrl / Cmd 组合键分支。
 *
 * 单独拆出来是为了控制 handleKeyDown 的分支数 —— 排列键加进来后
 * 整个函数的分支复杂度会越过项目上限，拆一层比放宽门限更合理。
 */
function handleModifierKey(event: KeyboardEvent) {
  const ids = selectedIds();
  if (ids.length === 0) return;

  // 20260917-chenweihua: 括号键必须用 event.code 而非 event.key。
  // 按下 Shift 时 '[' / ']' 会变成 '{' / '}'，按 event.key 比较会让 Ctrl+Shift+[ / ]（置顶置底）
  // 静默失效 —— browser 实测排到过：普通 Ctrl+] 正常，带 Shift 的一点反应没有。
  // event.code 表示物理按键，与 shift 状态和键盘布局都无关。
  //
  // 20260917: BracketRight/Left 改为面板显隐（用户需求），层级调整改走菜单。
  if (event.code === 'BracketRight') {
    event.preventDefault();
    ui.toggleRightCollapse();
    return;
  }
  if (event.code === 'BracketLeft') {
    event.preventDefault();
    ui.toggleLeftCollapse();
    return;
  }
  if (event.key === 'G' || event.key === 'g') {
    event.preventDefault();
    if (event.shiftKey) document.ungroupSelected(ids);
    else document.groupSelected(ids);
    return;
  }

  if (!event.shiftKey) return;

  if (event.key === 'L' || event.key === 'l') {
    event.preventDefault();
    document.setLocked(ids, !allLocked.value);
    return;
  }
  if (event.key === 'H' || event.key === 'h') {
    event.preventDefault();
    document.setHidden(ids, !allHidden.value);
  }
}

/**
 * Ctrl/Cmd + Z/Y：撤销重做。单独拆出以控制 handleKeyDown 复杂度。
 * 用 event.code，避免 Shift 把 key 变成别的字符。
 */
function handleHistoryKey(event: KeyboardEvent): boolean {
  if (!(event.ctrlKey || event.metaKey)) return false;
  if (event.code === 'KeyZ') {
    event.preventDefault();
    if (event.shiftKey) historyActions.redo();
    else historyActions.undo();
    return true;
  }
  if (event.code === 'KeyY' && !event.shiftKey) {
    event.preventDefault();
    historyActions.redo();
    return true;
  }
  return false;
}

/**
 * 全局快捷键。
 *
 * 挂在 window 上而不是画布上：画布未必有焦点（刚点过面板），挂在画布上会「按了没反应」。
 * 命中输入框时不拦截 —— 否则在搜索框里按 Ctrl+] 会莫名其妙改层级。
 */
/**
 * Shift+R 标尺 / Ctrl+; 参考线。单独拆出以控制 handleKeyDown 复杂度。
 * 命中返回 true（调用方应 stop）。
 */
function handleViewChromeKey(event: KeyboardEvent): boolean {
  if (event.shiftKey && event.code === 'KeyR' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    prefs.updatePrefs({ rulerVisible: !prefs.prefs.rulerVisible });
    event.preventDefault();
    return true;
  }
  if ((event.ctrlKey || event.metaKey) && event.code === 'Semicolon' && !event.shiftKey && !event.altKey) {
    prefs.updatePrefs({ guidesVisible: !prefs.prefs.guidesVisible });
    event.preventDefault();
    return true;
  }
  return false;
}

/**
 * 全局快捷键。
 *
 * 挂在 window 上而不是画布上：画布未必有焦点（刚点过面板），挂在画布上会「按了没反应」。
 * 命中输入框时不拦截 —— 否则在搜索框里按 Ctrl+] 会莫名其妙改层级。
 */
/**
 * 方向键微移选中组件；靠近参考线/对象时吸附（与拖拽同决议）。
 * Shift = 大步；Alt = 强制不吸附（精确移出）。
 * 20260918-chenweihua
 */
function handleNudgeKey(event: KeyboardEvent): boolean {
  const dir = arrowDirection(event.code);
  if (!dir) return false;
  if (event.ctrlKey || event.metaKey) return false;
  // Alt+字母排列已在上游处理；此处 Alt+方向键 = 关吸附微移
  const ids = selectedIds();
  if (ids.length === 0) return false;
  const nodes = selectedNodes.value.filter(n => !n.locked && !n.hidden);
  if (nodes.length === 0) return false;

  event.preventDefault();
  const delta = nudgeDelta(dir, event.shiftKey);
  const bounds = unionRect(nodes.map(n => ({ left: n.left, top: n.top, width: n.width, height: n.height })));
  if (!bounds) return true;

  const own = new Set(nodes.map(n => n.id));
  const pool = document.orderedComponents
    .filter(n => !n.hidden && !own.has(n.id))
    .map(n => ({ id: n.id, left: n.left, top: n.top, width: n.width, height: n.height }));
  const pageGuides = prefs.prefs.guidesVisible && prefs.prefs.snapToGuide ? [...guidesStore.pageGuides] : [];
  const guideIndex = pageGuides.length ? guidesToAlignCandidates(pageGuides) : [];
  const elementIndex = buildAlignIndex({
    nodes: pool,
    draggingIds: [...own],
    dragBox: bounds,
    viewSize: viewport.size
  });

  const snapEnabled = prefs.prefs.snapToGuide && !event.altKey;
  const result = resolveNudgeSnap({
    bounds,
    delta,
    alignIndex: [...guideIndex, ...elementIndex],
    view: viewport.view,
    snapEnabled,
    gridEnabled: prefs.prefs.snapToGrid && !event.altKey,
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
  return true;
}

function handleKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    selection.clear();
    guidesStore.clearSelection();
    return;
  }
  if (isTypingTarget(event)) return;
  if (handleViewChromeKey(event)) return;
  if (handleToolLetterKey(event)) return;

  if (event.altKey && !event.ctrlKey && !event.metaKey) {
    // Alt+方向键走微移（关吸附）；Alt+字母走排列
    if (arrowDirection(event.code)) {
      handleNudgeKey(event);
      return;
    }
    if (selectedIds().length > 0) handleArrangeKey(event);
    return;
  }

  if (handleNudgeKey(event)) return;

  if ((event.key === 'Delete' || event.key === 'Backspace') && !event.ctrlKey && !event.metaKey) {
    onDeleteSelected();
    event.preventDefault();
    return;
  }

  if (handleHistoryKey(event)) return;
  if (!(event.ctrlKey || event.metaKey)) return;
  if (handleViewChromeKey(event)) return;
  handleModifierKey(event);
}

/** 无修饰键工具字母切换 */
function handleToolLetterKey(event: KeyboardEvent): boolean {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false;
  const next = TOOL_SHORTCUTS[event.key.toLowerCase()];
  if (!next) return false;
  tool.setTool(next);
  return true;
}

// ============================================================
// 生命周期
// ============================================================

onMounted(() => {
  themeMedia = window.matchMedia(THEME_MEDIA_QUERY);
  prefs.setSystemDark(themeMedia.matches);
  themeMedia.addEventListener('change', handleSystemThemeChange);
  window.addEventListener('keydown', handleKeyDown);
});

onBeforeUnmount(() => {
  themeMedia?.removeEventListener('change', handleSystemThemeChange);
  themeMedia = null;
  window.removeEventListener('keydown', handleKeyDown);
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
</script>

<template>
  <div class="studio-app" :data-theme="resolvedTheme">
    <Toolbar
      :theme="theme"
      :doc-name="docName"
      :zoom="viewport.view.zoom"
      :left-visible="!leftCollapsed"
      :right-visible="!rightCollapsed"
      @update:theme="prefs.setTheme($event)"
      @zoom-in="zoomIn"
      @zoom-out="zoomOut"
      @zoom-reset="zoomReset"
      @back="backToHome"
      @toggle-left-panel="ui.toggleLeftCollapse()"
      @toggle-right-panel="ui.toggleRightCollapse()"
    />

    <div class="studio-body">
      <PanelLeft
        :active-tab="leftTab"
        :collapsed="leftCollapsed"
        @update:active-tab="ui.setLeftTab($event)"
        @toggle-collapse="ui.toggleLeftCollapse()"
      />

      <main class="studio-canvas">
        <!-- 加载 / 出错优先于形态提示：这两种状态下画布没有数据，展示提示反而误导 -->
        <p v-if="loading" class="studio-canvas__state">加载文档中…</p>

        <div v-else-if="errorText" class="studio-canvas__state is-error">
          <p>
            <span class="i-lucide-triangle-alert" />
            {{ errorText }}
          </p>
          <button class="studio-text-btn" type="button" @click="reload">重试</button>
        </div>

        <!-- 加载完成后才挂载画布：没有文档时画布尺寸为 0，挂载了也只是空白 -->
        <RulerArea v-else>
          <StudioCanvasDom />
        </RulerArea>
      </main>

      <PanelRight
        :collapsed="rightCollapsed"
        :selected-count="selectedNodes.length"
        :selected-type="selectedType"
        :all-locked="allLocked"
        :all-hidden="allHidden"
        @toggle-collapse="ui.toggleRightCollapse()"
        @set-locked="onSetLocked"
        @set-hidden="onSetHidden"
        @move-layer="onMoveLayer"
        @align="onAlign"
        @distribute="onDistribute"
      />
    </div>

    <footer class="studio-statusbar">
      <span class="studio-statusbar__slot">页面 {{ pageLabel }}</span>
      <!-- 只在保存进行中出现，避免常驻一个多数时间无意义的「已保存」 -->
      <span v-if="saving" class="studio-statusbar__slot">保存中…</span>
      <span class="studio-statusbar__spacer" />
      <span class="studio-statusbar__slot">画布 {{ canvasLabel }}</span>
      <span class="studio-statusbar__slot">缩放 {{ viewport.zoomPercent }}%</span>
    </footer>
  </div>
</template>
