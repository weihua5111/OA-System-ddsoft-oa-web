<script setup lang="ts">
/**
 * 20260916-chenweihua
 * 右面板：单一纵向属性面板（无形态页签）。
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
 *   4. **不设「设计 / 原型」页签**（2026-09-17 用户裁定）：三种形态共用同一份属性面板，
 *      共用属性恒显示，组件特有属性由选中对象的「能力」决定（core/capabilities.ts）。
 *      原先的分段控件只切换高亮、不参与内容渲染，属幽灵控件，已删除。
 *      分组可见性的完整设计见文档 10 §3.3 / §4.3 / §10.1。
 *   5. 20260922-chenweihua: 拖宽分隔条 + 浮动/停靠（P1-T26-16）。
 *   6. 20260922-chenweihua: 折叠后只留右 rail，展开钮沉底（与左栏对称，避免顶栏挤没）。
 */

import { type Component, computed } from 'vue';
import type { AlignMode, DistributeAxis } from '../core/arrange';
import type { ComponentType } from '../types/schema';
import { type AttrSectionId, sectionsForSelection } from '../core/attributeRegistry';
import BackgroundPanel from './panels/BackgroundPanel.vue';
import PreviewSettingsPanel from './panels/PreviewSettingsPanel.vue';
import StylePanel from './panels/StylePanel.vue';
import AutoLayoutPanel from './panels/AutoLayoutPanel.vue';
import ConstraintPanel from './panels/ConstraintPanel.vue';
import ComponentInspector from './panels/ComponentInspector.vue';
import ConnectorPanel from './panels/ConnectorPanel.vue';
import TablePanel from './panels/TablePanel.vue';
import TextPanel from './panels/TextPanel.vue';
import SpecificPanel from './panels/SpecificPanel.vue';
import EventPanel from './panels/EventPanel.vue';
import RuntimeVariablePanel from './panels/RuntimeVariablePanel.vue';
const props = defineProps<{
  collapsed: boolean;
  /** 是否浮动在画布之上 */
  floating?: boolean;
  /** 当前选中对象数。为 0 时展示空态 */
  selectedCount: number;
  /** 第一个选中对象的类型，用于标题展示中文类型名 */
  selectedType: string;
  /** 全部选中对象的类型（能力注册表据此推导可见分组） */
  selectedTypes: ComponentType[];
  /** 选中对象是否处于父容器内（约束面板是否激活） */
  hasParent: boolean;
  /** 选中对象是否全部处于锁定态（全锁才显示「已锁定」） */
  allLocked: boolean;
  /** 选中对象是否全部隐藏 */
  allHidden: boolean;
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
}>();

/** 层级按钮。图标与快捷键一并声明，避免模板里散落魔法字符串 */
const LAYER_ACTIONS: { value: 'front' | 'up' | 'down' | 'back'; icon: string; title: string }[] = [
  { value: 'front', icon: 'i-lucide-chevrons-up', title: '置顶 Ctrl+Shift+]' },
  { value: 'up', icon: 'i-lucide-chevron-up', title: '上移一层 Ctrl+]' },
  { value: 'down', icon: 'i-lucide-chevron-down', title: '下移一层 Ctrl+[' },
  { value: 'back', icon: 'i-lucide-chevrons-down', title: '置底 Ctrl+Shift+[' }
];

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

/** 节点类型 → 中文名，用于面板标题。与素材库 label 保持一致 */
const TYPE_NAMES: Record<string, string> = {
  rect: '矩形',
  ellipse: '椭圆',
  line: '直线',
  polygon: '多边形',
  star: '星形',
  text: '文本',
  button: '按钮',
  input: '输入框',
  textarea: '文本域',
  select: '下拉框',
  checkbox: '复选框',
  radio: '单选框',
  switch: '开关',
  image: '图片',
  icon: '图标',
  divider: '分割线',
  avatar: '头像',
  badge: '徽章',
  tag: '标签',
  progress: '进度条',
  table: '表格',
  frame: '画框',
  group: '分组',
  scroll: '滚动容器',
  modal: '弹窗',
  tabs: '页签',
  nav: '导航',
  card: '卡片',
  vector: '矢量',
  sticky: '便签',
  pen: '画笔',
  connector: '连接线',
  comment: '评论',
  shapeRect: '矩形',
  shapeRound: '圆角矩形',
  shapeEllipse: '椭圆',
  shapeTriangle: '三角形',
  shapeDiamond: '菱形',
  shapeArrow: '箭头',
  shapeLine: '直线',
  shapeStar: '星形',
  shapeSpeech: '对话气泡'
};

/** 面板标题：多选显示数量，单选显示对象类型中文名 */
const panelTitle = computed(() => {
  if (props.selectedCount === 0) return '文档';
  if (props.selectedCount > 1) return `${props.selectedCount} 个对象`;
  return TYPE_NAMES[props.selectedType] ?? '对象';
});

/**
 * 分组 id → 面板组件（与 core/attributeRegistry.ts 的注册表一一对应）。
 * 渲染层不做能力判断，只按 sectionsForSelection 的结果映射组件：
 * 「什么类型显示什么面板」的唯一真源在注册表，此处只是装订。
 */
const REGISTRY: Record<AttrSectionId, Component> = {
  inspector: ComponentInspector,
  specific: SpecificPanel,
  text: TextPanel,
  connector: ConnectorPanel,
  table: TablePanel,
  autoLayout: AutoLayoutPanel,
  constraint: ConstraintPanel,
  style: StylePanel
};

/**
 * 当前选中集对应的可见分组：由注册表推导，含多选并集 / 多选能力位 / 父容器标记。
 * 分组面板仍保留各自的内部 v-if 兜底，二者叠加不会出现回归。
 */
const visibleSections = computed(() => sectionsForSelection(props.selectedTypes, { hasParent: props.hasParent }));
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
        class="studio-panel__head"
        :class="{ 'is-float-drag': floating }"
        @pointerdown="floating ? emit('floatDragStart', $event) : undefined"
      >
        <!-- 未选中时显示「文档」，选中时显示对象类型中文标题 -->
        <span class="studio-panel__title">{{ panelTitle }}</span>
        <div class="studio-panel__head-actions">
          <button v-if="selectedCount > 0" type="button" class="studio-icon-btn" title="创建组件">
            <span class="i-lucide-component" />
          </button>
          <button v-if="selectedCount > 1" type="button" class="studio-icon-btn" title="布尔运算">
            <span class="i-lucide-figma" />
          </button>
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

          <!-- 锁定/层级之后：运行期变量 + 事件（文档 34 §9.1 / E6） -->
          <RuntimeVariablePanel />
          <EventPanel />

          <component :is="REGISTRY[section]" v-for="section in visibleSections" :key="section" />
        </template>

        <template v-else>
          <RuntimeVariablePanel />
          <EventPanel />
          <BackgroundPanel />
          <PreviewSettingsPanel />
        </template>
      </div>
    </template>
  </aside>
</template>
