<script setup lang="ts">
/**
 * 20260916-chenweihua
 * 顶栏：文件信息 / 工具条 / 缩放与主题控制。
 *
 * 依赖：route.ts（ThemeMode）、core/constants.ts（缩放范围）、stores/tool.ts（工具状态）
 * 被依赖：index.vue
 * 约束：
 *   1. 本组件不持有缩放/主题状态 —— 值全部来自 props，操作全部 emit 上抛。
 *      顶栏若自持一份缩放值，就会出现「顶栏显示 100% 而画布是 80%」的双真源问题。
 *   2. **工具是唯一例外**：当前工具是跨组件会话态（顶栏点完、画布要响应、快捷键要切），
 *      放进共享 store 而不是本地 ref —— 缩放的「每次重进编辑器回 100%」不适用于工具，
 *      工具应当记住用户上次用的是什么（Figma / miro 都如此）。
 *   3. 这里没有形态切换（2026-09-17 移除）：设计 / 原型 / 白板是融合的同一个工具，
 *      顶栏一旦出现「三选一」控件，用户就会以为三者互斥，与融合口径相悖。
 */

import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { MAX_ZOOM, MIN_ZOOM } from '../core/constants';
import type { ThemeMode } from '../route';
import {
  SHAPE_ICONS,
  SHAPE_IDS,
  SHAPE_LABELS,
  type StudioToolId,
  TOOL_GROUPS,
  TOOL_ICONS,
  TOOL_LABELS,
  TOOL_SHORTCUTS,
  useToolStore
} from '../stores/tool';
import { useHistoryActions } from '../composables/useHistoryActions';
import PageSwitcher from './PageSwitcher.vue';

const props = defineProps<{
  /** 文档名。未落库时由外壳传入占位名 */
  docName: string;
  /** 当前缩放比，1 表示 100% */
  zoom: number;
  /** 主题偏好 */
  theme: ThemeMode;
  /** 左面板是否可见 */
  leftVisible: boolean;
  /** 右面板是否可见 */
  rightVisible: boolean;
}>();

// emit 名统一用 camelCase：模板里的 @zoom-in 会被 Vue 归一化为 onZoomIn 匹配到 'zoomIn'，
// 写成 kebab-case 则会触发 vue/custom-event-name-casing
const emit = defineEmits<{
  (e: 'back'): void;
  (e: 'update:theme', value: ThemeMode): void;
  (e: 'zoomIn'): void;
  (e: 'zoomOut'): void;
  (e: 'zoomReset'): void;
  (e: 'toggleLeftPanel'): void;
  (e: 'toggleRightPanel'): void;
}>();

// 组件名必须多词：单字名在 Vue Devtools 与递归组件场景下容易撞名
defineOptions({ name: 'StudioToolbar' });

const toolStore = useToolStore();
const { canUndo, canRedo, undo, redo } = useHistoryActions();

const zoomPercent = computed(() => `${Math.round(props.zoom * 100)}%`);
/** 到达两端时禁用按钮，避免用户点了没反应以为卡住 */
const canZoomOut = computed(() => props.zoom > MIN_ZOOM + 1e-6);
const canZoomIn = computed(() => props.zoom < MAX_ZOOM - 1e-6);

/** 主题按钮在 auto / light / dark 之间轮转，顺序与 Figma 的习惯一致 */
function cycleTheme() {
  if (props.theme === 'auto') {
    emit('update:theme', 'light');
  } else if (props.theme === 'light') {
    emit('update:theme', 'dark');
  } else {
    emit('update:theme', 'auto');
  }
}

const themeTitle = computed(() => {
  const map: Record<ThemeMode, string> = { auto: '主题：跟随系统', light: '主题：浅色', dark: '主题：深色' };
  return map[props.theme];
});

// ============================================================
// 工具条
// ============================================================

/** 按钮的 title = 工具名 + 快捷键，与 miro 的提示风格一致 */
function toolTitle(id: StudioToolId): string {
  const shortcut = TOOL_SHORTCUTS[id];
  return shortcut ? `${TOOL_LABELS[id]} (${shortcut.toUpperCase()})` : TOOL_LABELS[id];
}

/** 图形弹出菜单开关。点击舞台外 / Escape 关闭，逻辑见下方事件监听 */
const shapeMenuOpen = ref(false);
const menuRef = ref<HTMLElement | null>(null);

/**
 * 图形按钮点击：与 miro 一致的「再点一次弹菜单」交互。
 * 首次点（当前不是图形工具）只是切工具；当前已是图形再点才弹出形状菜单。
 */
function onToolClick(id: StudioToolId) {
  if (id === 'shape') {
    if (toolStore.tool === 'shape') {
      shapeMenuOpen.value = !shapeMenuOpen.value;
      return;
    }
    shapeMenuOpen.value = false;
    toolStore.setTool('shape');
    return;
  }
  shapeMenuOpen.value = false;
  toolStore.setTool(id);
}

/** 形状菜单里选一个形状：切图形工具并记下子类型，然后收起菜单 */
function pickShape(id: (typeof SHAPE_IDS)[number]) {
  toolStore.pickShape(id);
  shapeMenuOpen.value = false;
}

/** 「其他 → 插入表格」。miro 的形状菜单里表格入口，迁移后指向表格工具 */
function insertTable() {
  toolStore.setTool('table');
  shapeMenuOpen.value = false;
}

function onMenuMouseDown(event: MouseEvent) {
  if (menuRef.value && !menuRef.value.contains(event.target as Node)) {
    shapeMenuOpen.value = false;
  }
}

function onWindowKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') shapeMenuOpen.value = false;
}

onMounted(() => {
  document.addEventListener('mousedown', onMenuMouseDown);
  window.addEventListener('keydown', onWindowKeyDown);
});

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onMenuMouseDown);
  window.removeEventListener('keydown', onWindowKeyDown);
});

// ============================================================
// 面板显隐菜单
// ============================================================

const panelMenuOpen = ref(false);
const panelMenuRef = ref<HTMLElement | null>(null);

function onPanelMenuMouseDown(event: MouseEvent) {
  if (panelMenuRef.value && !panelMenuRef.value.contains(event.target as Node)) {
    panelMenuOpen.value = false;
  }
}

onMounted(() => {
  document.addEventListener('mousedown', onPanelMenuMouseDown);
});

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onPanelMenuMouseDown);
});
</script>

<template>
  <header class="studio-topbar">
    <div class="studio-topbar__left">
      <!-- 编辑器是全屏页，没有浏览器的「返回」可用，必须自带出口 -->
      <button type="button" class="studio-icon-btn" title="返回文档列表" @click="emit('back')">
        <span class="i-lucide-arrow-left" />
      </button>
      <span class="studio-logo i-lucide-pen-tool" />
      <span class="studio-file-name">{{ docName }}</span>
      <!-- U2：页面切换入口，仿 Figma 页名位置 -->
      <PageSwitcher />
    </div>

    <!-- 中部工具条：13 工具按 miro-whiteboard 的分组排布（选择类 | 创建类 | 关系与演示类） -->
    <div class="studio-topbar__center">
      <div class="studio-toolbar">
        <!-- Vue3：template v-for 的 key 必须挂在 template 上，不能挂在子节点 -->
        <template v-for="(group, groupIndex) in TOOL_GROUPS" :key="`group-${groupIndex}`">
          <div v-if="groupIndex > 0" class="studio-toolbar__sep" />
          <div class="studio-toolbar__group">
            <button
              v-for="id in group"
              :key="id"
              type="button"
              class="studio-tool"
              :class="{ 'is-active': toolStore.tool === id, 'has-menu': id === 'shape' }"
              :title="toolTitle(id)"
              @click="onToolClick(id)"
            >
              <span :class="TOOL_ICONS[id]" />
            </button>
          </div>
        </template>

        <!-- 图形弹出菜单：16 形状 grid + 其他（插入表格），结构照搬 miro 的 shapePop -->
        <div v-if="shapeMenuOpen" ref="menuRef" class="studio-tool-menu" @mousedown.stop>
          <div class="studio-tool-menu__title">选择图形</div>
          <div class="studio-tool-menu__grid">
            <button
              v-for="id in SHAPE_IDS"
              :key="id"
              type="button"
              class="studio-tool-menu__cell"
              :class="{ 'is-on': toolStore.shape === id }"
              :title="SHAPE_LABELS[id]"
              @click="pickShape(id)"
            >
              <span :class="SHAPE_ICONS[id]" />
              <span class="studio-tool-menu__cell-label">{{ SHAPE_LABELS[id] }}</span>
            </button>
          </div>
          <div class="studio-tool-menu__title">其他</div>
          <div class="studio-tool-menu__row">
            <button type="button" class="studio-tool-menu__chip" @click="insertTable">插入表格</button>
          </div>
        </div>
      </div>
    </div>

    <div class="studio-topbar__right">
      <button type="button" class="studio-icon-btn" title="撤销 (Ctrl+Z)" :disabled="!canUndo" @click="undo">
        <span class="i-lucide-undo-2" />
      </button>
      <button type="button" class="studio-icon-btn" title="重做 (Ctrl+Shift+Z)" :disabled="!canRedo" @click="redo">
        <span class="i-lucide-redo-2" />
      </button>

      <div class="studio-topbar__sep" />

      <button type="button" class="studio-icon-btn" title="缩小" :disabled="!canZoomOut" @click="emit('zoomOut')">
        <span class="i-lucide-zoom-out" />
      </button>
      <span class="studio-zoom-text" title="点击恢复 100%" @click="emit('zoomReset')">{{ zoomPercent }}</span>
      <button type="button" class="studio-icon-btn" title="放大" :disabled="!canZoomIn" @click="emit('zoomIn')">
        <span class="i-lucide-zoom-in" />
      </button>

      <div class="studio-topbar__sep" />

      <!-- 面板显隐菜单 -->
      <div class="studio-dropdown">
        <button type="button" class="studio-icon-btn" title="视图" @click="panelMenuOpen = !panelMenuOpen">
          <span class="i-lucide-layout-template" />
        </button>
        <div v-if="panelMenuOpen" ref="panelMenuRef" class="studio-dropdown__menu" @mousedown.stop>
          <label
            class="studio-dropdown__item"
            @click="
              emit('toggleLeftPanel');
              panelMenuOpen = false;
            "
          >
            <input type="checkbox" :checked="leftVisible" @click.stop />
            <span>显示左侧面板</span>
            <span class="studio-shortcut">Ctrl + [</span>
          </label>
          <label
            class="studio-dropdown__item"
            @click="
              emit('toggleRightPanel');
              panelMenuOpen = false;
            "
          >
            <input type="checkbox" :checked="rightVisible" @click.stop />
            <span>显示右侧面板</span>
            <span class="studio-shortcut">Ctrl + ]</span>
          </label>
        </div>
      </div>

      <div class="studio-topbar__sep" />

      <button type="button" class="studio-icon-btn" :title="themeTitle" @click="cycleTheme">
        <span v-if="theme === 'auto'" class="i-lucide-monitor" />
        <span v-else-if="theme === 'light'" class="i-lucide-sun" />
        <span v-else class="i-lucide-moon" />
      </button>
    </div>
  </header>
</template>
