/**
 * STUDIO-AI-04-WP1：布局 DSL 模块统一出口（Layout DSL → ComponentSchema）。
 *
 * 消费方只从本 barrel 引入：
 *   - 类型：DslNode / DslCompileOptions / CompiledLayout / LayoutViolation 等；
 *   - 编译：compileDsl / compileToUiDocument / toUiDocument / DslCompileError；
 *   - 归一化与校验：detectAutoLayoutMix / normalizeAutoLayout / validateLayoutGeometry；
 *   - 响应式：relayoutAtWidth；
 *   - 骨架与原型：PageShell / Header / Sidebar / Content / FilterBar / FormGrid / StatsRow /
 *     TwoColumn / TabsSection，PAGE_PROTOTYPES / buildPrototype / PROTOTYPE_IDS；
 *   - 叶子规格：LEAF_SPECS / DSL_ALLOWED_COMPONENTS / CHART_TYPES。
 *
 * 20261227-chenweihua
 */

export type {
  CompiledLayout,
  DslBase,
  DslCardNode,
  DslCompileOptions,
  DslContainerBase,
  DslContainerType,
  DslDocumentMeta,
  DslGridNode,
  DslLayoutGrid,
  DslLeafNode,
  DslLeafType,
  DslNode,
  DslNodeType,
  DslPageNode,
  DslPaddingInput,
  DslRowNode,
  DslSplitNode,
  DslStackNode,
  DslTabsNode,
  LayoutGeometryIssue,
  LayoutGeometryOptions,
  LayoutGeometryReport,
  LayoutViolation,
  LayoutViolationCode,
  NormalizeAutoLayoutResult
} from './types';

export {
  CHART_TYPES,
  CONTAINER_LABELS,
  DSL_ALLOWED_COMPONENTS,
  DSL_ALLOWED_COMPONENT_SET,
  LEAF_SPECS,
  WIDGET_DEFAULT_HEIGHT,
  WIDGET_DEFAULT_WIDTH
} from './components';
export type { ChartType, LeafSpec } from './components';

export { DslCompileError, compileDsl, compileToUiDocument, toUiDocument } from './compile';

export { detectAutoLayoutMix, normalizeAutoLayout, validateLayoutGeometry } from './validate';

export { relayoutAtWidth } from './responsive';
export type { RelayoutOptions } from './responsive';

export {
  BLOCK_FACTORIES,
  BUILTIN_BLOCK_NAMES,
  Content,
  FilterBar,
  FormGrid,
  Header,
  PageShell,
  Sidebar,
  StatsRow,
  TabsSection,
  TwoColumn
} from './blocks';
export type {
  BuiltinBlockName,
  ContentOptions,
  FilterBarOptions,
  FormGridOptions,
  HeaderOptions,
  PageShellOptions,
  SidebarOptions,
  StatItem,
  StatsRowOptions,
  TabsSectionOptions,
  TwoColumnOptions
} from './blocks';

export {
  PAGE_PROTOTYPES,
  PROTOTYPE_IDS,
  buildApprovalPrototype,
  buildCalendarPrototype,
  buildCrudListPrototype,
  buildDashboardPrototype,
  buildDetailPrototype,
  buildFormPrototype,
  buildKanbanPrototype,
  buildLoginPrototype,
  buildPrototype,
  buildReportPrototype,
  buildSettingsPrototype,
  buildTreeTablePrototype,
  buildWorkbenchPrototype,
  collectDslTypes
} from './prototypes';
export type { PrototypeId, PrototypeSpec } from './prototypes';
