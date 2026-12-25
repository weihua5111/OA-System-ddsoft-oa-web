<script setup lang="ts">
/**
 * 20260916-chenweihua
 * 顶栏：文件信息 / 工具条 / 缩放与主题控制。
 *
 * 依赖：route.ts（ThemeMode）、stores/tool.ts、ZoomControl（SB-03）
 * 被依赖：index.vue
 * 约束：
 *   1. 缩放不经 props —— 与底栏共用 ZoomControl → viewport store，避免双真源；
 *   2. 工具是唯一例外：当前工具是跨组件会话态，放进共享 store；
 *   3. 这里没有形态切换（2026-09-17 移除）：设计 / 原型 / 白板是融合的同一个工具。
 */

import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import type { ResolvedTheme, ThemeMode } from '../route';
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
import stTooltip, { type StTipValue } from '../directives/stTooltip';
import PageSwitcher from './PageSwitcher.vue';
import ZoomControl from './ZoomControl.vue';

const props = defineProps<{
  /** 项目名。未落库时由外壳传入占位名 */
  docName: string;
  /** 主题偏好 */
  theme: ThemeMode;
  /** 当前实际生效的明/暗主题（用于点击时直接取反，避免 auto 导致多点一次） */
  resolvedTheme?: ResolvedTheme;
  /** 左面板是否可见 */
  leftVisible: boolean;
  /** 右面板是否可见 */
  rightVisible: boolean;
  /** 专注模式（隐藏壳） */
  focusMode?: boolean;
  /** 性能面板是否打开 */
  perfPanelOpen?: boolean;
  /** 命名规范检查浮层是否打开（P1-T27-06） */
  namingLintOpen?: boolean;
  /** 文字溢出检查浮层是否打开（P1-T27-07） */
  textOverflowLintOpen?: boolean;
  /** 质量检查面板是否打开（P2-T37-01） */
  qualityPanelOpen?: boolean;
  /** 本页只读（自锁 / 被他人占用 / 角色无写权限）：保存按钮出禁用态。20261216-chenweihua */
  saveDisabled?: boolean;
}>();

const emit = defineEmits<{
  (e: 'back'): void;
  (e: 'update:theme', value: ThemeMode): void;
  (e: 'toggleLeftPanel'): void;
  (e: 'toggleRightPanel'): void;
  (e: 'toggleFocus'): void;
  (e: 'togglePerf'): void;
  (e: 'toggleNamingLint'): void;
  (e: 'toggleTextOverflowLint'): void;
  (e: 'toggleQualityPanel'): void;
  (e: 'toggleBrowserFullscreen'): void;
  (e: 'share'): void;
  /** 打开站内只读预览（P1-T27-01） */
  (e: 'preview'): void;
  /** 立刻落库当前改动（不等自动保存防抖）；外壳负责执行 */
  (e: 'save'): void;
  /** 双击改名提交；外壳负责落库 */
  (e: 'rename', name: string): void;
}>();

/** v-st-tip：自定义 Tooltip（延迟 400ms、三角箭头、快捷键 kbd 高亮）。20260930-chenweihua（面板UI精致化 T9） */
const vStTip = stTooltip;

// 组件名必须多词：单字名在 Vue Devtools 与递归组件场景下容易撞名
defineOptions({ name: 'StudioToolbar' });

const toolStore = useToolStore();
const { canUndo, canRedo, undo, redo } = useHistoryActions();

/** 20261229-chenweihua：主题按钮点击一次直接切换明/暗，不再经过 auto 三态轮转 */
function cycleTheme() {
  const current = props.resolvedTheme ?? (props.theme === 'dark' ? 'dark' : 'light');
  emit('update:theme', current === 'dark' ? 'light' : 'dark');
}

const themeTitle = computed(() => {
  const map: Record<ThemeMode, string> = { auto: '主题：跟随系统', light: '主题：浅色', dark: '主题：深色' };
  return map[props.theme];
});

// 工具条

/** 工具按钮的 Tip = 工具名 + 快捷键。20260930-chenweihua（面板UI精致化 T9）：由 title 字符串升级为结构化 Tip */
function toolTip(id: StudioToolId): StTipValue {
  if (id === 'laser') return { text: TOOL_LABELS[id], shortcut: 'Shift+K' };
  const entry = Object.entries(TOOL_SHORTCUTS).find(([, tool]) => tool === id);
  return entry ? { text: TOOL_LABELS[id], shortcut: entry[0]!.toUpperCase() } : { text: TOOL_LABELS[id] };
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

// 面板显隐菜单

const panelMenuOpen = ref(false);
const panelMenuRef = ref<HTMLElement | null>(null);

function onPanelMenuMouseDown(event: MouseEvent) {
  if (panelMenuRef.value && !panelMenuRef.value.contains(event.target as Node)) {
    panelMenuOpen.value = false;
  }
}

/** 菜单项点选：关菜单并上抛。勾选框勿 stop，否则点方框无效。20260922-chenweihua */
function onPanelMenuToggle(
  kind: 'left' | 'right' | 'focus' | 'perf' | 'naming' | 'overflow' | 'quality' | 'fullscreen'
) {
  if (kind === 'left') emit('toggleLeftPanel');
  else if (kind === 'right') emit('toggleRightPanel');
  else if (kind === 'focus') emit('toggleFocus');
  else if (kind === 'perf') emit('togglePerf');
  else if (kind === 'naming') emit('toggleNamingLint');
  else if (kind === 'overflow') emit('toggleTextOverflowLint');
  else if (kind === 'quality') emit('toggleQualityPanel');
  else emit('toggleBrowserFullscreen');
  panelMenuOpen.value = false;
}

onMounted(() => {
  document.addEventListener('mousedown', onPanelMenuMouseDown);
});

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onPanelMenuMouseDown);
});

// 项目名双击改名（与左栏画布/页面 rename 同交互）
// 20260918-chenweihua

const renaming = ref(false);
const editName = ref('');
const renameInputRef = ref<HTMLInputElement | null>(null);

function startRename() {
  editName.value = props.docName;
  renaming.value = true;
  nextTick(() => {
    renameInputRef.value?.focus();
    renameInputRef.value?.select();
  }).catch(() => undefined);
}

function commitRename() {
  if (!renaming.value) return;
  renaming.value = false;
  const next = editName.value.trim();
  if (!next || next === props.docName) return;
  emit('rename', next);
}

function cancelRename() {
  renaming.value = false;
}
</script>

<template>
  <header class="studio-topbar">
    <div class="studio-topbar__left">
      <!-- 编辑器是全屏页，没有浏览器的「返回」可用，必须自带出口 -->
      <button v-st-tip="'返回项目列表'" type="button" class="studio-icon-btn" @click="emit('back')">
        <span class="i-lucide-arrow-left" />
      </button>
      <span class="studio-logo i-lucide-pen-tool" />
      <input
        v-if="renaming"
        ref="renameInputRef"
        v-model="editName"
        class="studio-file-name studio-file-name--edit"
        type="text"
        maxlength="120"
        aria-label="项目名称"
        @keydown.enter.prevent="commitRename"
        @keydown.esc.prevent="cancelRename"
        @blur="commitRename"
      />
      <button v-else type="button" class="studio-file-name" :title="`${docName}（双击重命名）`" @dblclick="startRename">
        {{ docName }}
      </button>
      <!-- Q3：只读当前页名；切页在左栏结构导航器 -->
      <PageSwitcher />
    </div>

    <!-- 中部工具条：选择/Scale/手型 | 创建 | 关系与演示（含激光 Shift+K） -->
    <div class="studio-topbar__center">
      <div class="studio-toolbar">
        <div v-for="(group, groupIndex) in TOOL_GROUPS" :key="`group-${groupIndex}`" class="studio-toolbar__block">
          <div v-if="groupIndex > 0" class="studio-toolbar__sep" />
          <div class="studio-toolbar__group">
            <button
              v-for="id in group"
              :key="id"
              v-st-tip="toolTip(id)"
              type="button"
              class="studio-tool"
              :class="{ 'is-active': toolStore.tool === id, 'has-menu': id === 'shape' }"
              :aria-pressed="toolStore.tool === id"
              @click="onToolClick(id)"
            >
              <span :class="TOOL_ICONS[id]" />
            </button>
          </div>
        </div>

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
      <button
        v-st-tip="{ text: '撤销', shortcut: 'Ctrl+Z' }"
        type="button"
        class="studio-icon-btn"
        :disabled="!canUndo"
        @click="undo"
      >
        <span class="i-lucide-undo-2" />
      </button>
      <button
        v-st-tip="{ text: '重做', shortcut: 'Ctrl+Shift+Z' }"
        type="button"
        class="studio-icon-btn"
        :disabled="!canRedo"
        @click="redo"
      >
        <span class="i-lucide-redo-2" />
      </button>

      <div class="studio-topbar__sep" />

      <!-- SB-03：与底栏同构；真源 viewport，不再经 props 传 zoom -->
      <ZoomControl variant="topbar" />

      <div class="studio-topbar__sep" />

      <!-- 面板显隐菜单 -->
      <div class="studio-dropdown">
        <button v-st-tip="'视图'" type="button" class="studio-icon-btn" @click="panelMenuOpen = !panelMenuOpen">
          <span class="i-lucide-layout-template" />
        </button>
        <div v-if="panelMenuOpen" ref="panelMenuRef" class="studio-dropdown__menu" @mousedown.stop>
          <!-- click.prevent：统一点文字/勾选；阻止 checkbox 原生翻转与 :checked 打架 -->
          <label class="studio-dropdown__item" @click.prevent="onPanelMenuToggle('left')">
            <input type="checkbox" :checked="leftVisible" tabindex="-1" />
            <span>显示左侧面板</span>
            <span class="studio-shortcut">Ctrl + [</span>
          </label>
          <label class="studio-dropdown__item" @click.prevent="onPanelMenuToggle('right')">
            <input type="checkbox" :checked="rightVisible" tabindex="-1" />
            <span>显示右侧面板</span>
            <span class="studio-shortcut">Ctrl + ]</span>
          </label>
          <label class="studio-dropdown__item" @click.prevent="onPanelMenuToggle('focus')">
            <input type="checkbox" :checked="focusMode" tabindex="-1" />
            <span>专注模式</span>
            <span class="studio-shortcut">Ctrl + \</span>
          </label>
          <label class="studio-dropdown__item" @click.prevent="onPanelMenuToggle('perf')">
            <input type="checkbox" :checked="perfPanelOpen" tabindex="-1" />
            <span>性能面板</span>
            <span class="studio-shortcut">Shift + 3</span>
          </label>
          <label class="studio-dropdown__item" @click.prevent="onPanelMenuToggle('quality')">
            <input type="checkbox" :checked="qualityPanelOpen" tabindex="-1" />
            <span>质量检查</span>
          </label>
          <label class="studio-dropdown__item" @click.prevent="onPanelMenuToggle('naming')">
            <input type="checkbox" :checked="namingLintOpen" tabindex="-1" />
            <span>命名检查</span>
          </label>
          <label class="studio-dropdown__item" @click.prevent="onPanelMenuToggle('overflow')">
            <input type="checkbox" :checked="textOverflowLintOpen" tabindex="-1" />
            <span>文字溢出检查</span>
          </label>
          <button type="button" class="studio-dropdown__item" @click="onPanelMenuToggle('fullscreen')">
            <span>浏览器全屏</span>
            <span class="studio-shortcut">F11</span>
          </button>
        </div>
      </div>

      <div class="studio-topbar__sep" />

      <button v-st-tip="'站内预览（只读）'" type="button" class="studio-text-btn" @click="emit('preview')">
        <span class="i-lucide-play" />
        预览
      </button>

      <!--
        20261216-chenweihua：只读页（自锁 / 被他人占用 / 角色无写权限）要出禁用态。
        此前按钮永远可点，而写入在 store 里被静默拦掉、脏标记压根没置上，
        于是点保存反而回一句「已保存到服务器」，与「本页暂不能编辑」的横幅互相打脸。
      -->
      <button
        v-st-tip="saveDisabled ? '本页只读，无法保存（请先解锁，或等待对方释放编辑权）' : '立即保存到服务器'"
        type="button"
        class="studio-text-btn"
        :disabled="saveDisabled"
        @click="emit('save')"
      >
        <span class="i-lucide-save" />
        保存
      </button>

      <button v-st-tip="'分享'" type="button" class="studio-text-btn is-primary" @click="emit('share')">
        <span class="i-lucide-share-2" />
        分享
      </button>

      <button v-st-tip="themeTitle" type="button" class="studio-icon-btn" @click="cycleTheme">
        <span v-if="theme === 'auto'" class="i-lucide-monitor" />
        <span v-else-if="theme === 'light'" class="i-lucide-sun" />
        <span v-else class="i-lucide-moon" />
      </button>
    </div>
  </header>
</template>
