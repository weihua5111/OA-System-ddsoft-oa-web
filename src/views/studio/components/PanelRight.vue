<script setup lang="ts">
/**
 * 20260916-chenweihua
 * 右面板：外观属性 + 统一事件 Tab（选组件→组件事件，未选/页面→页面事件）。
 *
 * 依赖：panels/StylePanel.vue、panels/BackgroundPanel.vue、panels/AutoLayoutPanel.vue、panels/ConstraintPanel.vue、panels/ComponentInspector.vue
 * 被依赖：editor/index.vue
 * 约束：
 *   1. 本组件不直接访问 store —— 选中数与开关状态由外壳以 props 传入，操作以 emit 上抛。
 *      与 PanelLeft 保持同一风格，也让本组件可以在没有 pinia 的环境下渲染。
 *      例外：`panels/` 下的属性面板自己读 store。它们要读写十几项数据，
 *      全部经本组件中转会让这里退化成一个几十项 props 的纯管道；
 *      本组件仍然只负责「选中与否决定显示哪个面板」，职责没有被破坏。
 *   2. 未选中时给的是「画布背景面板」而不是空白：Figma 也是这个行为 ——
 *      没选对象时右面板就是文档/画布属性的位置。空白会被误读成加载失败。
 *   3. 属性编辑（填充、描边、圆角、阴影、透明度）自 M6 起由 StylePanel 承载；
 *      自动布局自 M8 起由 AutoLayoutPanel 承载；约束自 M8 二期由 ConstraintPanel 承载；
 *      组件/变体自 M10 起由 ComponentInspector 承载；
 *      本文件只保留需求明确要求的锁定 / 隐藏（第 9 条）与层级、排列（第 7 条）。
 *   4. 不设「设计 / 原型」形态页签（2026-09-17 用户裁定）：三种形态共用同一份外观属性。
 *      20260923-chenweihua：外观 | 事件 为内容分区 Tab（对齐参考图）；事件区内按选中
 *      自动切换组件事件 / 页面事件，不再拆两个事件 Tab。
 *   5. 20260922-chenweihua: 拖宽分隔条 + 浮动/停靠（P1-T26-16）。
 *   6. 20260922-chenweihua: 折叠后只留右 rail，展开钮沉底（与左栏对称，避免顶栏挤没）。
 *   7. 20260924-chenweihua: 标题栏接通布尔四运算 + 创建组件；快速栏不重复布尔图标，避免挤占。
 */

import { type Component, computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { AlignMode, DistributeAxis } from '../core/arrange';
import type { BoolOp, ComponentType } from '../types/schema';
import { type AttrSectionId, sectionsForSelection } from '../core/attributeRegistry';
import { useUiStore } from '../stores';
// 20260930-性能优化：右栏默认态是「未选中 → 背景 / 预览设置」，这两个首屏就要渲染，保留静态。
// ../stores 需排在 ./panels 之前（import/order 要求父目录组先于同目录组）。
import BackgroundPanel from './panels/BackgroundPanel.vue';
import PreviewSettingsPanel from './panels/PreviewSettingsPanel.vue';

/** 右栏内容分区：外观 | 事件。20260923-chenweihua */
type RightPanelTab = 'appearance' | 'event';

const props = defineProps<{
  collapsed: boolean;
  /** 是否浮动在画布之上 */
  floating?: boolean;
  /** 当前选中对象数。为 0 时展示空态 */
  selectedCount: number;
  /** 第一个选中对象的类型，用于标题展示中文类型名 */
  // eslint-disable-next-line vue/no-unused-properties -- 父组件传入的 prop（删除会使透传 attr 落到根元素 DOM）。20261007
  selectedType: string;
  /** 全部选中对象的类型（能力注册表据此推导可见分组） */
  selectedTypes: ComponentType[];
  /** 组件头文案：「名称(id)」，多选给数量；未传或空串则不渲染该行 */
  nodeHead?: string;
  /** 选中对象是否处于父容器内（约束面板是否激活） */
  hasParent: boolean;
  /** 选中对象是否全部处于锁定态（全锁才显示「已锁定」） */
  allLocked: boolean;
  /** 选中对象是否全部隐藏 */
  allHidden: boolean;
  /**
   * 当前选中是否可做布尔（≥2 且均可转曲）。
   * 由外壳按 canConvertToVector 计算，与右键菜单同口径。20260924-chenweihua
   */
  canBool?: boolean;
  /** 当前选中是否可「创建组件」。与右键同口径。20260924-chenweihua */
  canCreateComponent?: boolean;
  /**
   * 20261010-chenweihua：项目加载中。
   * 与画布骨架同一口径：整页数据未就绪时内容区显示骨架，避免闪一下空面板。
   */
  loading?: boolean;
}>();

const emit = defineEmits<{
  // emit 名用 camelCase，模板端写作 @toggle-collapse 由 Vue 归一化匹配
  (e: 'toggleCollapse'): void;
  (e: 'toggleFloat'): void;
  (e: 'resizeStart', event: PointerEvent): void;
  (e: 'resizeReset'): void;
  (e: 'floatDragStart', event: PointerEvent): void;
  (e: 'setLocked', locked: boolean): void;
  (e: 'setHidden', hidden: boolean): void;
  (e: 'moveLayer', direction: 'up' | 'down' | 'front' | 'back'): void;
  (e: 'align', mode: AlignMode): void;
  (e: 'distribute', axis: DistributeAxis): void;
  /** 矢量布尔：多选可转曲形状。20260924-chenweihua */
  (e: 'boolean', op: BoolOp): void;
  /** 将选区作成主组件。20260924-chenweihua */
  (e: 'createComponent'): void;
}>();

const RIGHT_TABS: { id: RightPanelTab; label: string }[] = [
  { id: 'appearance', label: '外观' },
  { id: 'event', label: '事件' }
];

const activeTab = ref<RightPanelTab>('appearance');
/** 标题栏布尔菜单开合。点击外部关闭。20260924-chenweihua */
const boolMenuOpen = ref(false);
/** 与右键 canBool 同口径；缺省按选中数兜底，避免旧调用方漏传。20260924-chenweihua */
const boolEnabled = computed(() => props.canBool ?? props.selectedCount > 1);

/** 层级按钮。图标与快捷键一并声明，避免模板里散落魔法字符串 */
const LAYER_ACTIONS: { value: 'front' | 'up' | 'down' | 'back'; icon: string; title: string }[] = [
  { value: 'front', icon: 'i-lucide-chevrons-up', title: '置顶 Ctrl+Shift+]' },
  { value: 'up', icon: 'i-lucide-chevron-up', title: '上移一层 Ctrl+]' },
  { value: 'down', icon: 'i-lucide-chevron-down', title: '下移一层 Ctrl+[' },
  { value: 'back', icon: 'i-lucide-chevrons-down', title: '置底 Ctrl+Shift+[' }
];

/** 布尔四运算：与命令面板 / 右键菜单同口径。20260924-chenweihua */
const BOOL_ACTIONS: { op: BoolOp; icon: string; title: string; label: string }[] = [
  { op: 'union', icon: 'i-lucide-squares-unite', title: '并集', label: '并集' },
  { op: 'subtract', icon: 'i-lucide-squares-subtract', title: '差集（上层减下层）', label: '差集' },
  { op: 'intersect', icon: 'i-lucide-squares-intersect', title: '交集', label: '交集' },
  { op: 'exclude', icon: 'i-lucide-squares-exclude', title: '排除（异或）', label: '排除' }
];

function onBoolean(op: BoolOp) {
  if (!boolEnabled.value) return;
  boolMenuOpen.value = false;
  emit('boolean', op);
}

function onDocPointerDown(event: PointerEvent) {
  if (!boolMenuOpen.value) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (target.closest('.studio-bool-menu')) return;
  boolMenuOpen.value = false;
}

/** 选区不足或面板折叠时关掉菜单，避免 v-if 卸掉后状态残留再弹开。20260924-chenweihua */
watch(
  () => [props.selectedCount, props.collapsed, boolEnabled.value] as const,
  ([count, collapsed, enabled]) => {
    if (collapsed || count < 2 || !enabled) boolMenuOpen.value = false;
  }
);

/** 2026-10-07 chenweihua：选中对象时自动切回「外观」Tab，保证属性面板可见 */
watch(
  () => props.selectedCount,
  (newCount, oldCount) => {
    if (newCount > 0 && oldCount === 0) activeTab.value = 'appearance';
  }
);

onMounted(() => {
  window.document.addEventListener('pointerdown', onDocPointerDown, true);
});

onBeforeUnmount(() => {
  window.document.removeEventListener('pointerdown', onDocPointerDown, true);
});

/**
 * 排列按钮。按「先水平后竖直」分两行排布，与 Figma 的排列面板一致，
 * 每行末尾放该方向的等距分布 —— 分布与对齐在同一方向上，放在一起才好找。
 */
const ALIGN_ACTIONS: { mode: AlignMode; icon: string; title: string }[] = [
  { mode: 'left', icon: 'i-lucide-align-start-vertical', title: '左对齐 Alt+A' },
  { mode: 'hcenter', icon: 'i-lucide-align-center-vertical', title: '水平居中 Alt+H' },
  { mode: 'right', icon: 'i-lucide-align-end-vertical', title: '右对齐 Alt+D' },
  { mode: 'top', icon: 'i-lucide-align-start-horizontal', title: '顶对齐 Alt+W' },
  { mode: 'vcenter', icon: 'i-lucide-align-center-horizontal', title: '垂直居中 Alt+V' },
  { mode: 'bottom', icon: 'i-lucide-align-end-horizontal', title: '底对齐 Alt+S' }
];

/** 等间距分布。需要至少三个对象才有自由度，少于三个时按钮禁用 */
const DISTRIBUTE_ACTIONS: { axis: DistributeAxis; icon: string; title: string }[] = [
  { axis: 'horizontal', icon: 'i-lucide-align-horizontal-distribute-center', title: '水平等距分布 Alt+Shift+H' },
  { axis: 'vertical', icon: 'i-lucide-align-vertical-distribute-center', title: '竖直等距分布 Alt+Shift+V' }
];

/**
 * 20260930-性能优化：以下属性面板只在选中对象后按类型出现，事件面板只在「事件」页出现，
 * 统一改为按需异步加载——首访未选中任何对象时不再为它们付出下载与解析成本。
 * UX 不变：REGISTRY 的值换成异步组件后，<component :is> + v-for 的渲染方式完全兼容。
 * 位置受两条规则约束：import/first（须在全部 import 之后）、
 * vue/define-macros-order（须在 defineProps/defineEmits 之后）。
 */
/*
 * 20261030-性能优化：import 工厂先命名，再同时喂给 defineAsyncComponent 与下方的空闲预取。
 * 命名而不是内联箭头函数，是为了让预取复用「同一个函数引用」，
 * 而不是复制一份等价清单后随时间漂移（漏登记一个面板，预取就对它白做）。
 */
const loadStylePanel = () => import('./panels/StylePanel.vue');
const loadAutoLayoutPanel = () => import('./panels/AutoLayoutPanel.vue');
const loadConstraintPanel = () => import('./panels/ConstraintPanel.vue');
const loadLinkPanel = () => import('./panels/LinkPanel.vue');
const loadLayoutGridPanel = () => import('./panels/LayoutGridPanel.vue');
const loadComponentInspector = () => import('./panels/ComponentInspector.vue');
const loadConnectorPanel = () => import('./panels/ConnectorPanel.vue');
const loadStickySection = () => import('./panels/StickySection.vue');
const loadTablePanel = () => import('./panels/TablePanel.vue');
const loadTextPanel = () => import('./panels/TextPanel.vue');
const loadSpecificPanel = () => import('./panels/SpecificPanel.vue');
// 20261227-chenweihua（STUDIO-AI-02-B1-WP2）：B1 Naive UI 常用组件属性面板
const loadBasicUiPanel = () => import('./panels/BasicUiPanel.vue');
// 20261227-chenweihua（STUDIO-AI-02-B2-WP3）：B2 Naive UI 缺件属性面板
const loadB2UiPanel = () => import('./panels/B2UiPanel.vue');
const loadEventPanel = () => import('./panels/EventPanel.vue');
const loadRuntimeVariablePanel = () => import('./panels/RuntimeVariablePanel.vue');
const loadDataPanel = () => import('./panels/DataPanel.vue');
const loadChartPanel = () => import('./panels/ChartPanel.vue');

const StylePanel = defineAsyncComponent(loadStylePanel);
const AutoLayoutPanel = defineAsyncComponent(loadAutoLayoutPanel);
const ConstraintPanel = defineAsyncComponent(loadConstraintPanel);
const LinkPanel = defineAsyncComponent(loadLinkPanel);
const LayoutGridPanel = defineAsyncComponent(loadLayoutGridPanel);
const ComponentInspector = defineAsyncComponent(loadComponentInspector);
const ConnectorPanel = defineAsyncComponent(loadConnectorPanel);
const StickySection = defineAsyncComponent(loadStickySection);
const TablePanel = defineAsyncComponent(loadTablePanel);
const TextPanel = defineAsyncComponent(loadTextPanel);
const SpecificPanel = defineAsyncComponent(loadSpecificPanel);
const BasicUiPanel = defineAsyncComponent(loadBasicUiPanel);
const B2UiPanel = defineAsyncComponent(loadB2UiPanel);
const EventPanel = defineAsyncComponent(loadEventPanel);
const RuntimeVariablePanel = defineAsyncComponent(loadRuntimeVariablePanel);
const DataPanel = defineAsyncComponent(loadDataPanel);
const ChartPanel = defineAsyncComponent(loadChartPanel);

/**
 * 分组 id → 面板组件（与 core/attributeRegistry.ts 的注册表一一对应）。
 * 渲染层不做能力判断，只按 sectionsForSelection 的结果映射组件：
 * 「什么类型显示什么面板」的唯一真源在注册表，此处只是装订。
 * 例外：LinkPanel 不在表内 —— 超链接已不是独立分组，改经 StylePanel 的 `link`
 * 插槽注入到「位置之后、效果之前」。20261030-chenweihua
 */
const REGISTRY: Record<AttrSectionId, Component> = {
  inspector: ComponentInspector,
  specific: SpecificPanel,
  basicUi: BasicUiPanel,
  b2Ui: B2UiPanel,
  chart: ChartPanel,
  data: DataPanel,
  text: TextPanel,
  connector: ConnectorPanel,
  sticky: StickySection,
  table: TablePanel,
  autoLayout: AutoLayoutPanel,
  layoutGrid: LayoutGridPanel,
  constraint: ConstraintPanel,
  style: StylePanel
};

/** 空闲预取清单：与上面 14 个异步组件一一对应（含「事件」页的两个面板）。 */
const PANEL_LOADERS: (() => Promise<unknown>)[] = [
  loadStylePanel,
  loadAutoLayoutPanel,
  loadConstraintPanel,
  loadLinkPanel,
  loadLayoutGridPanel,
  loadComponentInspector,
  loadConnectorPanel,
  loadStickySection,
  loadTablePanel,
  loadTextPanel,
  loadSpecificPanel,
  loadBasicUiPanel,
  loadB2UiPanel,
  loadEventPanel,
  loadRuntimeVariablePanel,
  loadDataPanel,
  loadChartPanel
];

/** 预取排期句柄（requestIdleCallback / setTimeout 二选一，取决于浏览器支持） */
let panelPrefetchHandle: number | null = null;
let panelPrefetchTimer: ReturnType<typeof setTimeout> | null = null;
/** 只排期一次：文档就绪后 props.loading 还会因切页等场景翻转，无需重复触发 */
let panelPrefetchScheduled = false;

/**
 * 浏览器空闲期把按需面板的 chunk 拉回来并执行。
 *
 * 为什么要预取（右栏「加载有点慢」的主因）：这 14 个面板全是动态 import 边，
 * 而 Vite 的 server.warmup 只沿「静态依赖图」预热，追不到动态边 ——
 * 于是首次点选对象时才现场转译 SpecificPanel（5700+ 行）连同它的 read/icons 依赖链，
 * 每个模块一次 HTTP 往返；用户感知就是「点一下，右栏空白一下再突然填上」。
 * 生产态同理，只是把「转译」换成「下载 + 解析」。
 *
 * 为什么等文档就绪、且落在空闲帧：编辑器首屏要同时拉文档与渲染画布，
 * 挤在同一条时间线上会把首屏拖慢。等 props.loading 落回 false 且主线程空闲再动手，
 * 成本就从「点选时的等待」挪到了「本来就空着的空闲时间」。
 *
 * 为什么复用同一批 loader：Vite/Rollup 按 specifier 记录模块，同一个动态 import
 * 只有一份 Promise。预取一旦成功，真实选中时异步组件调用的是同一个已 resolve 的结果，
 * 所以这里不是「多下一遍」，而是「把唯一那一遍提前」。
 *
 * 为什么吞掉异常：预取只是锦上添花。某个 chunk 拉不到（弱网、发版后旧 hash 404）
 * 不该惊动用户；真正用到时异步组件自会重试或报错，行为与改动前完全一致。
 */
function prefetchPanels() {
  for (const load of PANEL_LOADERS) load().catch(() => undefined);
}

/** 排期一次空闲预取；无 requestIdleCallback 的浏览器退化为 32ms 延时（与 useDocumentSession 的 nextIdle 同策略）。 */
function schedulePanelPrefetch() {
  if (panelPrefetchScheduled) return;
  panelPrefetchScheduled = true;
  const ric = (globalThis as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
    .requestIdleCallback;
  if (typeof ric === 'function') {
    // timeout 兜底：长时间不空闲（例如画布一直在动）也保证最迟 1.5s 后执行
    panelPrefetchHandle = ric(
      () => {
        panelPrefetchHandle = null;
        prefetchPanels();
      },
      { timeout: 1500 }
    );
    return;
  }
  panelPrefetchTimer = setTimeout(() => {
    panelPrefetchTimer = null;
    prefetchPanels();
  }, 32);
}

/** 取消尚未执行的排期（预取已发出的模块请求不必回滚，模块缓存对组件卸载无害）。 */
function cancelPanelPrefetch() {
  if (panelPrefetchHandle !== null) {
    const cic = (globalThis as { cancelIdleCallback?: (handle: number) => void }).cancelIdleCallback;
    if (typeof cic === 'function') cic(panelPrefetchHandle);
    panelPrefetchHandle = null;
  }
  if (panelPrefetchTimer !== null) {
    clearTimeout(panelPrefetchTimer);
    panelPrefetchTimer = null;
  }
}

/**
 * 文档就绪 = 首屏关键路径走完，此刻才开始预取。
 * immediate 是为了覆盖「外壳未传 loading / 挂载时已就绪」这两种初值为 falsy 的情况。
 */
watch(
  () => props.loading,
  isLoading => {
    if (!isLoading) schedulePanelPrefetch();
  },
  { immediate: true }
);

// 单独注册一次清理，与上方布尔菜单的 onBeforeUnmount 互不干扰（Vue 允许同名钩子多次注册）。
onBeforeUnmount(cancelPanelPrefetch);

/**
 * 当前选中集对应的可见分组：由注册表推导，含多选并集 / 多选能力位 / 父容器标记 / 低代码。
 * 分组面板仍保留各自的内部 v-if 兜底，二者叠加不会出现回归。
 */
const ui = useUiStore();
const visibleSections = computed(() =>
  sectionsForSelection(props.selectedTypes, {
    hasParent: props.hasParent,
    lowcode: ui.lowcodeEnabled
  })
);
</script>

<template>
  <aside class="studio-panel studio-panel--right" :class="[{ 'is-collapsed': collapsed, 'is-floating': floating }]">
    <!-- 折叠态：窄条 + 底端展开，与左栏 rail 沉底对称。20260922-chenweihua -->
    <nav
      v-if="collapsed"
      class="studio-rail studio-rail--right"
      aria-label="右面板"
      @pointerdown="floating ? emit('floatDragStart', $event) : undefined"
    >
      <div class="studio-rail__spacer" />
      <button
        type="button"
        class="studio-icon-btn"
        :title="floating ? '停靠面板' : '浮动面板'"
        @click="emit('toggleFloat')"
      >
        <span :class="floating ? 'i-lucide-panel-right' : 'i-lucide-app-window'" />
      </button>
      <button type="button" class="studio-icon-btn" title="展开面板" @click="emit('toggleCollapse')">
        <span class="studio-rail__collapse is-rotated i-lucide-chevron-right" />
      </button>
    </nav>

    <template v-else>
      <!-- 左侧分隔条：拖宽 / 双击复位 -->
      <div
        class="studio-panel-resizer studio-panel-resizer--right"
        title="拖动调整宽度，双击复位"
        @pointerdown="emit('resizeStart', $event)"
        @dblclick.prevent="emit('resizeReset')"
      />

      <div
        class="studio-panel__head studio-panel__head--tabs"
        :class="{ 'is-float-drag': floating }"
        @pointerdown="floating ? emit('floatDragStart', $event) : undefined"
      >
        <!--
 外观 | 事件 进标题栏。勿对整块 nav/actions 做 pointerdown.stop，
             否则浮动时标题栏拖位会被吃掉（startFloatDrag 已自行跳过 button）。20260923-chenweihua
-->
        <nav class="studio-right-tabs" aria-label="右栏分区">
          <button
            v-for="tab in RIGHT_TABS"
            :key="tab.id"
            type="button"
            class="studio-right-tabs__item"
            :class="{ 'is-active': activeTab === tab.id }"
            @click="activeTab = tab.id"
          >
            {{ tab.label }}
          </button>
        </nav>
        <div class="studio-panel__head-actions">
          <button
            v-if="selectedCount > 0"
            type="button"
            class="studio-icon-btn"
            title="创建组件"
            :disabled="!canCreateComponent"
            @click="emit('createComponent')"
          >
            <span class="i-lucide-component" />
          </button>
          <div v-if="selectedCount > 1" class="studio-dropdown studio-bool-menu">
            <button
              type="button"
              class="studio-icon-btn"
              :class="{ 'is-active': boolMenuOpen }"
              title="布尔运算"
              aria-haspopup="menu"
              :aria-expanded="boolMenuOpen"
              :disabled="!boolEnabled"
              @click="boolMenuOpen = !boolMenuOpen"
            >
              <span class="i-lucide-squares-intersect" />
            </button>
            <div v-if="boolMenuOpen && boolEnabled" class="studio-dropdown__menu" role="menu" @mousedown.stop>
              <button
                v-for="action in BOOL_ACTIONS"
                :key="action.op"
                type="button"
                class="studio-dropdown__item"
                role="menuitem"
                :title="action.title"
                @click="onBoolean(action.op)"
              >
                <span :class="action.icon" />
                <span>{{ action.label }}</span>
              </button>
            </div>
          </div>
          <button
            type="button"
            class="studio-icon-btn"
            :title="floating ? '停靠面板' : '浮动面板'"
            @click="emit('toggleFloat')"
          >
            <span :class="floating ? 'i-lucide-panel-right' : 'i-lucide-app-window'" />
          </button>
          <button type="button" class="studio-icon-btn" title="折叠面板" @click="emit('toggleCollapse')">
            <span class="i-lucide-chevron-right" />
          </button>
        </div>
      </div>

      <div class="studio-panel__content">
        <!-- 20261010-chenweihua：加载骨架（label + 控件行），与画布骨架同一呼吸节奏 -->
        <div v-if="loading" class="studio-panel__skeleton" role="status" aria-live="polite" aria-label="面板内容加载中">
          <div v-for="i in 7" :key="i" class="studio-panel__skeleton-row">
            <span class="studio-panel__skeleton-line is-label" />
            <span class="studio-panel__skeleton-line is-control" />
          </div>
        </div>
        <template v-else>
          <!-- 组件头：选中上下文的「名称(id)」，外观与事件两个分区都要显示，故放在分区切换之外。20260929-chenweihua -->
          <p v-if="nodeHead" class="studio-panel__node-head" :title="nodeHead">{{ nodeHead }}</p>
          <template v-if="activeTab === 'appearance'">
            <template v-if="selectedCount > 0">
              <!--
                快速操作栏：锁定 / 隐藏 / 层级 / 排列
                20261030-布局优化：按钮按功能簇包成 .studio-quick-bar__group。
                栏本身是 flex-wrap，右栏可拖宽、还会折叠浮动，宽度不固定；
                原先 14 个按钮 + 2 根分隔条平铺在一行里，换行点会落在按钮之间，
                分隔条可能被甩到行尾（一根孤零零的竖线）。
                成组之后换行只发生在簇与簇之间，分隔条改为组的前缘伪元素、
                跟着自己那一组走，永远不可能单独悬在行首/行尾。按钮顺序与快捷键不变。
              -->
              <div class="studio-quick-bar">
                <div class="studio-quick-bar__group">
                  <button
                    type="button"
                    class="studio-icon-btn"
                    :class="[{ 'is-active': allLocked }]"
                    :title="allLocked ? '解锁 Ctrl+Shift+L' : '锁定 Ctrl+Shift+L'"
                    @click="emit('setLocked', !allLocked)"
                  >
                    <span :class="allLocked ? 'i-lucide-lock' : 'i-lucide-lock-open'" />
                  </button>
                  <button
                    type="button"
                    class="studio-icon-btn"
                    :class="[{ 'is-active': allHidden }]"
                    :title="allHidden ? '显示 Ctrl+Shift+H' : '隐藏 Ctrl+Shift+H'"
                    @click="emit('setHidden', !allHidden)"
                  >
                    <span :class="allHidden ? 'i-lucide-eye-off' : 'i-lucide-eye'" />
                  </button>
                </div>
                <div class="studio-quick-bar__group">
                  <button
                    v-for="action in LAYER_ACTIONS"
                    :key="action.value"
                    type="button"
                    class="studio-icon-btn"
                    :title="action.title"
                    @click="emit('moveLayer', action.value)"
                  >
                    <span :class="action.icon" />
                  </button>
                </div>
                <div class="studio-quick-bar__group">
                  <button
                    v-for="action in ALIGN_ACTIONS"
                    :key="action.mode"
                    type="button"
                    class="studio-icon-btn"
                    :title="action.title"
                    @click="emit('align', action.mode)"
                  >
                    <span :class="action.icon" />
                  </button>
                  <button
                    v-for="action in DISTRIBUTE_ACTIONS"
                    :key="action.axis"
                    type="button"
                    class="studio-icon-btn"
                    :title="action.title"
                    :disabled="selectedCount < 3"
                    @click="emit('distribute', action.axis)"
                  >
                    <span :class="action.icon" />
                  </button>
                </div>
              </div>
              <p v-if="selectedCount >= 2 && !boolEnabled" class="studio-panel__hint">
                布尔运算需要选中的对象均可转曲（矩形、椭圆、多边形、矢量等）；入口在标题栏。
              </p>

              <!--
                `link` 插槽：把超链接面板塞进外观面板内部，落在「位置之后、效果之前」
                （20261030 用户指定的纵向顺序）。注册表已不再把 link 当独立分组，
                在这里显式补挂，避免外观 Tab 凭空少一组。
                其余面板不声明具名插槽，未匹配的插槽内容不会被渲染，无副作用。
              -->
              <component :is="REGISTRY[section]" v-for="section in visibleSections" :key="section">
                <template #link>
                  <LinkPanel />
                </template>
              </component>
            </template>

            <template v-else>
              <BackgroundPanel />
              <PreviewSettingsPanel />
            </template>
          </template>

          <template v-else>
            <EventPanel />
            <RuntimeVariablePanel />
          </template>
        </template>
      </div>
    </template>
  </aside>
</template>
