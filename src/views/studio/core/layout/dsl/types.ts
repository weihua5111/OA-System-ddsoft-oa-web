/**
 * STUDIO-AI-04-WP1：布局 DSL（Layout DSL → ComponentSchema）类型定义。
 *
 * 设计口径（对齐规划文档 STUDIO-AI-04）：
 *   1. 语义容器：page（page shell）/ stack / row / grid / split / card / tabs；
 *   2. 叶子节点：text / button / image / table / chart / input 等常用组件的最小表达，
 *      映射为既有 `ComponentType` + `props` 透传；`widget` 作为通用叶子，仅允许 Catalog 可生成类型；
 *   3. DSL 全部为纯 JSON / TS 对象（可序列化、可存库、可被模型直接产出），不持有函数或类实例；
 *   4. 默认产出 autoLayout 友好结构（horizontal/vertical/wrap、gap/pad、sizeH/sizeV hug/fill/fixed）；
 *      父容器开启 autoLayout 时，流内子节点不得携带绝对 `x/y`（最终 `left/top` 由 core/layout/solver 求解）；
 *      仅 `position: 'absolute'` 或 `layout: 'absolute'` 的非 autoLayout 容器保留坐标。
 *
 * 20261227-chenweihua
 */

import type { Constraints, CrossAlign, LayoutGrid, PrimaryAlign, SizeMode } from '../../../types/layout';
import type { ComponentStyle } from '../../../types/paint';
import type { ComponentSchema, ComponentType } from '../../../types/schema';
import type { UiDocumentMeta, UiDocumentV2 } from '../../document';

/** 容器内边距输入：数字=四边同值；对象=按边覆盖 */
export type DslPaddingInput =
  | number
  | {
      top?: number;
      right?: number;
      bottom?: number;
      left?: number;
    };

/** 语义容器类型（page 即 page shell） */
export type DslContainerType = 'page' | 'stack' | 'row' | 'grid' | 'split' | 'card' | 'tabs';

/** 叶子节点类型（widget 为通用叶子，需配合 component 字段） */
export type DslLeafType =
  | 'text'
  | 'button'
  | 'image'
  | 'table'
  | 'chart'
  | 'input'
  | 'textarea'
  | 'select'
  | 'checkbox'
  | 'radio'
  | 'switch'
  | 'date'
  | 'divider'
  | 'tag'
  | 'avatar'
  | 'badge'
  | 'icon'
  | 'progress'
  | 'steps'
  | 'timeline'
  | 'tree'
  | 'richText'
  | 'upload'
  | 'slider'
  | 'rate'
  | 'cascader'
  | 'treeSelect'
  | 'transfer'
  | 'popover'
  | 'notification'
  | 'nav'
  | 'scroll'
  | 'modal'
  | 'drawer'
  | 'collapse'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'widget';

/** DSL 节点类型全集 */
export type DslNodeType = DslContainerType | DslLeafType;

/** 所有 DSL 节点共有字段 */
export interface DslBase {
  /** 显式节点 id（生成链路用于引用/补丁）；缺省由编译器生成，重复会报 DSL_DUPLICATE_ID */
  id?: string;
  /** 图层名；缺省按节点语义/文本推导 */
  name?: string;
  /** 固定宽（px）；缺省按父级可用宽度（纵向 stretch 容器）或类型默认尺寸推导 */
  width?: number;
  /** 固定高（px）；容器缺省 hug 内容，page 缺省 900 */
  height?: number;
  /** 主轴/交叉轴尺寸模式（覆盖编译器默认推导） */
  sizeH?: SizeMode;
  sizeV?: SizeMode;
  /** 主轴填满剩余空间（等价于在父布局主轴方向使用 fill） */
  grow?: boolean;
  /**
   * 绝对定位坐标（相对父容器左上角）：
   * - 仅在 `position: 'absolute'` 或父容器 `layout: 'absolute'`（无 autoLayout）时生效；
   * - 在 autoLayout 父容器下对流内子节点写 x/y 会被编译器剥离并记违规（AUTO_LAYOUT_CHILD_XY_STRIPPED），
   *   最终坐标由 core/layout/solver 求解。
   */
  x?: number;
  y?: number;
  /** 'flow'（默认）参与父 autoLayout 流；'absolute' 脱离布局流并保留 x/y */
  position?: 'flow' | 'absolute';
  /** false → hidden=true（不渲染、不参与流） */
  visible?: boolean;
  /** 0~1，缺省 1 */
  opacity?: number;
  /** 圆角；缺省按组件类型默认值 */
  radius?: number | [number, number, number, number];
  /** 外观覆盖（合并到类型默认 style 之上） */
  style?: Partial<ComponentStyle>;
  /** 非 autoLayout 父容器 resize 时子项约束；仅对 layout='absolute' 父容器的直接子项有意义 */
  constraints?: Constraints;
  /** 容器级布局网格元数据（LayoutGrid.metadata，见 types/layout.ts） */
  layoutGrids?: LayoutGrid[];
  /** 同级布局排序权重（layoutOrder）；缺省按 children 顺序 0..n-1 */
  order?: number;
  /** grid 子项跨列数（clamp 到 1..columns） */
  span?: number;
}

/** 容器节点共有字段 */
export interface DslContainerBase extends DslBase {
  children?: DslNode[];
  /** 内边距；缺省 page 0 / stack 0 / row 0 / grid 0 / split 0 / card 16 / tabs 12 */
  padding?: DslPaddingInput;
  /** 主轴子项间距；缺省 page 0 / 其余容器 12 */
  gap?: number;
  /** wrap 行距；缺省同 gap */
  gapCross?: number;
  /** 主轴对齐；缺省 'start' */
  primary?: PrimaryAlign;
  /** 交叉轴对齐；缺省 page/stack/card/tabs 'stretch'，row 'center'，grid/split 'start' */
  cross?: CrossAlign;
  /** wrap 行块对齐；缺省 'start' */
  wrapAlign?: 'start' | 'center' | 'end';
  /** 背景色（写入 style.fill = solid） */
  background?: string;
  /** 描边（写入 style.stroke） */
  stroke?: { color: string; width: number };
  /**
   * 容器布局模式：
   * - 'auto'（默认）→ 输出 autoLayout（vertical / horizontal / wrap），子项坐标由 solver 求解；
   * - 'absolute' → 不写 autoLayout，子项坐标按 x/y 直接保留（绝对定位画布场景，配合 constraints）。
   */
  layout?: 'auto' | 'absolute';
}

/** page shell 语义容器（根节点，默认 1440×900、纵向 autoLayout、交叉轴 stretch） */
export interface DslPageNode extends DslContainerBase {
  type: 'page';
}

/** 纵向堆叠（stack，vertical autoLayout） */
export interface DslStackNode extends DslContainerBase {
  type: 'stack';
}

/** 横向行（row，horizontal autoLayout） */
export interface DslRowNode extends DslContainerBase {
  type: 'row';
}

/** 响应式栅格（grid，wrap autoLayout；子项宽度编译期按列宽固定，容器宽度变化时由 wrap 重排） */
export interface DslGridNode extends DslContainerBase {
  type: 'grid';
  /** 固定列数；缺省由 minColumnWidth 推导，都缺省为 2 */
  columns?: number;
  /** 最小列宽（px）：给出且未给 columns 时按容器内宽推导列数 */
  minColumnWidth?: number;
  /** 子项统一高度（px）；缺省按子项自身高度（容器 hug、叶子默认尺寸） */
  rowHeight?: number;
}

/** 分栏（split：两栏，起始侧按 ratio 固定，另一侧 fill 占满剩余） */
export interface DslSplitNode extends DslContainerBase {
  type: 'split';
  /** 起始侧占比 0~1，缺省 0.3 */
  ratio?: number;
  /** 分栏方向，缺省 'horizontal' */
  direction?: 'horizontal' | 'vertical';
}

/** 卡片（card，纵向 autoLayout，默认白底 + 描边 + 圆角 12 + 内边距 16） */
export interface DslCardNode extends DslContainerBase {
  type: 'card';
  title?: string;
  desc?: string;
  extra?: string;
}

/** 页签容器（tabs，props.items 声明页签，children 为当前页签内容区） */
export interface DslTabsNode extends DslContainerBase {
  type: 'tabs';
  items?: Array<Record<string, unknown>>;
  active?: number;
  variant?: string;
}

/** 叶子节点：映射为既有 ComponentType + props 透传（id 等公共字段见 DslBase） */
export interface DslLeafNode extends DslBase {
  type: DslLeafType;
  /** type='widget' 时必填：既有 ComponentType（仅允许 Catalog 可生成类型，否则抛 DSL_UNKNOWN_COMPONENT） */
  component?: ComponentType;
  /** 透传到 ComponentSchema.props（合并到类型默认 props 之上） */
  props?: Record<string, unknown>;
  /** 文本快捷写法 → props.text */
  text?: string;
  /** 图片地址快捷写法 → props.src */
  src?: string;
  /** 表格数据（table）→ ComponentSchema.cells */
  cells?: string[][];
}

/** DSL 节点联合类型 */
export type DslNode =
  DslPageNode | DslStackNode | DslRowNode | DslGridNode | DslSplitNode | DslCardNode | DslTabsNode | DslLeafNode;

/** 编译选项 */
export interface DslCompileOptions {
  /** 根节点画布原点（缺省 0,0；根节点自身 dsl.x/y 优先） */
  origin?: { x: number; y: number };
  /** 未显式给尺寸时的 page 默认宽高 */
  defaultWidth?: number;
  defaultHeight?: number;
  /** 自动 id 前缀（缺省 'dsl'） */
  idPrefix?: string;
  /** 是否在编译后立即用 core/layout/solver 求解坐标（默认 true） */
  solve?: boolean;
  /** 求解收敛最大遍数（嵌套 fill/hug 需要多遍直至稳定，缺省 5） */
  solvePasses?: number;
}

/** 违规类型枚举 */
export type LayoutViolationCode =
  /** DSL 输入：autoLayout 父容器下的流内子节点写了 x/y，已剥离并交由 solver 定位 */
  | 'AUTO_LAYOUT_CHILD_XY_STRIPPED'
  /** 结果校验：autoLayout 父容器下的非 absolute 子节点带有与 solver 结果不一致的绝对 left/top，已归一化 */
  | 'AUTO_LAYOUT_ABSOLUTE_MIXED';

/** 违规记录（含修复路径说明与修复前后坐标） */
export interface LayoutViolation {
  code: LayoutViolationCode;
  /** JSON 路径（DSL 路径如 $.children[0].children[1] 或节点数组路径 $.nodes[3]） */
  path: string;
  nodeId?: string;
  parentId?: string;
  message: string;
  /** 可修复路径 / 修复动作说明 */
  repair: string;
  before?: { left?: number; top?: number; x?: number; y?: number };
  after?: { left?: number; top?: number };
}

/** 编译结果 */
export interface CompiledLayout {
  rootId: string;
  nodes: ComponentSchema[];
  violations: LayoutViolation[];
}

/** 归一化结果（对入参不改写，返回浅拷贝后的节点数组） */
export interface NormalizeAutoLayoutResult {
  nodes: ComponentSchema[];
  violations: LayoutViolation[];
  changed: boolean;
}

/** 几何检测问题（块级：越界 / 兄弟重叠） */
export interface LayoutGeometryIssue {
  code: 'OUT_OF_BOUNDS' | 'SIBLING_OVERLAP';
  nodeId: string;
  parentId: string | null;
  message: string;
}

/** 几何检测报告 */
export interface LayoutGeometryReport {
  ok: boolean;
  issues: LayoutGeometryIssue[];
}

/** 几何检测选项 */
export interface LayoutGeometryOptions {
  /** 浮点容差（px），缺省 0.01 */
  epsilon?: number;
  /** 是否检测兄弟重叠（缺省 true，仅检查 autoLayout 父容器下的流内子项） */
  checkOverlap?: boolean;
  /** 是否检测越界（缺省 true） */
  checkBounds?: boolean;
}

/** 生成 v2 文档时使用的元信息（可选） */
export type DslDocumentMeta = UiDocumentMeta;

/** 重新导出文档类型，便于消费方只从 dsl barrel 引入 */
export type { UiDocumentV2 };

/** 布局网格元数据类型别名（与 ComponentSchema.layoutGrids 对齐） */
export type DslLayoutGrid = LayoutGrid;
