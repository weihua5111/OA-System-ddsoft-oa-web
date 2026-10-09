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
 *      **例外**：`panels/` 下的属性面板自己读 store。它们要读写十几项数据，
 *      全部经本组件中转会让这里退化成一个几十项 props 的纯管道；
 *      本组件仍然只负责「选中与否决定显示哪个面板」，职责没有被破坏。
 *   2. 未选中时给的是「画布背景面板」而不是空白：Figma 也是这个行为 ——
 *      没选对象时右面板就是文档/画布属性的位置。空白会被误读成加载失败。
 *   3. 属性编辑（填充、描边、圆角、阴影、透明度）自 M6 起由 StylePanel 承载；
 *      自动布局自 M8 起由 AutoLayoutPanel 承载；约束自 M8 二期由 ConstraintPanel 承载；
 *      组件/变体自 M10 起由 ComponentInspector 承载；
 *      本文件只保留需求明确要求的锁定 / 隐藏（第 9 条）与层级、排列（第 7 条）。
 *   4. **不设「设计 / 原型」形态页签**（2026-09-17 用户裁定）：三种形态共用同一份外观属性。
 *      20260923-chenweihua：**外观 | 事件** 为内容分区 Tab（对齐参考图）；事件区内按选中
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
const StylePanel = defineAsyncComponent(() => import('./panels/StylePanel.vue'));
const AutoLayoutPanel = defineAsyncComponent(() => import('./panels/AutoLayoutPanel.vue'));
const ConstraintPanel = defineAsyncComponent(() => import('./panels/ConstraintPanel.vue'));
const LinkPanel = defineAsyncComponent(() => import('./panels/LinkPanel.vue'));
const LayoutGridPanel = defineAsyncComponent(() => import('./panels/LayoutGridPanel.vue'));
const ComponentInspector = defineAsyncComponent(() => import('./panels/ComponentInspector.vue'));
const ConnectorPanel = defineAsyncComponent(() => import('./panels/ConnectorPanel.vue'));
const StickySection = defineAsyncComponent(() => import('./panels/StickySection.vue'));
const TablePanel = defineAsyncComponent(() => import('./panels/TablePanel.vue'));
const TextPanel = defineAsyncComponent(() => import('./panels/TextPanel.vue'));
const SpecificPanel = defineAsyncComponent(() => import('./panels/SpecificPanel.vue'));
const EventPanel = defineAsyncComponent(() => import('./panels/EventPanel.vue'));
const RuntimeVariablePanel = defineAsyncComponent(() => import('./panels/RuntimeVariablePanel.vue'));
const DataPanel = defineAsyncComponent(() => import('./panels/DataPanel.vue'));

/**
 * 分组 id → 面板组件（与 core/attributeRegistry.ts 的注册表一一对应）。
 * 渲染层不做能力判断，只按 sectionsForSelection 的结果映射组件：
 * 「什么类型显示什么面板」的唯一真源在注册表，此处只是装订。
 */
const REGISTRY: Record<AttrSectionId, Component> = {
  inspector: ComponentInspector,
  specific: SpecificPanel,
  data: DataPanel,
  text: TextPanel,
  connector: ConnectorPanel,
  sticky: StickySection,
  table: TablePanel,
  autoLayout: AutoLayoutPanel,
  layoutGrid: LayoutGridPanel,
  constraint: ConstraintPanel,
  link: LinkPanel,
  style: StylePanel
};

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
              <!-- 快速操作栏：锁定 / 隐藏 / 层级 / 排列 -->
              <div class="studio-quick-bar">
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
                <div class="studio-quick-bar__sep" />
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
                <div class="studio-quick-bar__sep" />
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
              <p v-if="selectedCount < 3" class="studio-panel__hint">等距分布需要选中 3 个以上对象。</p>
              <p v-if="selectedCount >= 2 && !boolEnabled" class="studio-panel__hint">
                布尔运算需要选中的对象均可转曲（矩形、椭圆、多边形、矢量等）；入口在标题栏。
              </p>

              <component :is="REGISTRY[section]" v-for="section in visibleSections" :key="section" />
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
