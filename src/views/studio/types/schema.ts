/**
 * 20260916-chenweihua
 * Studio 数据模型的唯一真源：节点、页面、文档、模板。
 *
 * 依赖：types/paint.ts（外观）、types/geometry.ts（几何）
 * 被依赖：core/、stores/、repository/、engine/、components/ 全层
 * 约束：
 *   1. 所有坐标与尺寸都是「世界坐标」，不随画布缩放/平移变化；
 *   2. components 数组的元素保持普通对象，不得整体转 reactive —— 2000 节点下
 *      深层代理会让拖拽帧耗时翻数倍（文档 01 §5.2）；
 *   3. 新增节点类型必须同时补 ComponentType、materials/ 工厂与渲染分支，缺一不可。
 */

import type { ComponentDef, ComponentSetDef, PageAccessFlags } from './component';
import type { TokenBinding, TokenCollection } from './token';
import type { AutoLayout, BaselineGrid, Constraints, LayoutGrid, SizeMode } from './layout';
import type { CanvasBackground, ComponentStyle } from './paint';
import type { Axis, Point, Rect } from './geometry';
import type { ElementLink } from './link';
import type { StudioEvent, VariableDef } from './event';
import type { DataBinding, DataSource, RenderCondition, RepeatConfig } from './datasource';
import type { ContainerQuery, DesignBreakpoint, FrameResponsiveMeta } from './breakpoints';
import type { TextStyleDef } from './textStyle';

/** 事件类型 re-export，避免调用方散落 import（文档 34 §12） */
export type {
  ComponentEventConfig,
  EventAction,
  EventActionType,
  EventTrigger,
  EventTransition,
  VariableDef,
  VariableScope,
  VariableType
} from './event';
export type { StudioEvent } from './event';

/** 子路径锚点的手柄方向，用于平滑锚点的切线联动。 */
export interface PathAnchor {
  id: string;
  x: number;
  y: number;
  /** 进入该锚点的控制手柄（相对锚点的偏移）。null 表示该侧为直线段 */
  hIn: Point | null;
  /** 离开该锚点的控制手柄（相对锚点的偏移） */
  hOut: Point | null;
  /** 平滑：拖一侧手柄时另一侧按切线反向联动 */
  smooth: boolean;
  /**
   * 对称：在 smooth 基础上两侧手柄等长（Illustrator 对称点）。
   * 缺省 false；仅 smooth=true 时有意义。20260924-chenweihua（D3.20）
   */
  symmetric?: boolean;
}

/** 一条子路径。closed 时最后一个锚点的 hOut 连回第一个锚点的 hIn。 */
export interface SubPath {
  id: string;
  anchors: PathAnchor[];
  closed: boolean;
}

/** 布尔运算类型（文档 07 §1.4）。 */
export type BoolOp = 'union' | 'subtract' | 'intersect' | 'exclude';

/** 连线的进出边。 */
export type PortSide = 'top' | 'right' | 'bottom' | 'left';

/**
 * 节点类型枚举。
 * 白板类以 shape 前缀与设计类区分，便于按模式过滤素材与分流渲染内核。
 * vector 为「参数化图形转曲」后的结果（文档 07 §1.1.3），不是可直接创建的素材。
 */
export type ComponentType =
  // —— 设计/原型类 ——
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'polygon'
  | 'star'
  | 'text'
  | 'button'
  | 'input'
  | 'textarea'
  | 'select'
  | 'checkbox'
  | 'radio'
  | 'switch'
  | 'slider'
  | 'rate'
  | 'date'
  | 'upload'
  | 'cascader'
  | 'treeSelect'
  | 'image'
  | 'icon'
  | 'divider'
  | 'avatar'
  | 'badge'
  | 'tag'
  | 'progress'
  | 'steps'
  | 'timeline'
  | 'table'
  | 'frame'
  | 'group'
  | 'scroll'
  | 'modal'
  | 'drawer'
  | 'tabs'
  | 'nav'
  | 'card'
  | 'collapse'
  | 'notification'
  | 'tree'
  | 'transfer'
  | 'popover'
  | 'richText'
  // 20261227：图表统一组件（ECharts；props.chartType 覆盖 line/bar/pie/... 共 12 类）
  | 'chart'
  // 20261227-chenweihua（STUDIO-AI-02-B1-WP2）：Naive UI 常用展示/反馈组件
  | 'pagination'
  | 'breadcrumb'
  | 'descriptions'
  | 'empty'
  | 'result'
  | 'skeleton'
  | 'alert'
  | 'statistic'
  | 'list'
  | 'pageHeader'
  | 'popconfirm'
  | 'spin'
  | 'tooltip'
  // 20261227-chenweihua（STUDIO-AI-02-B1-WP2）：Naive UI 常用表单/输入组件
  | 'inputNumber'
  | 'colorPicker'
  | 'time'
  | 'dateRange'
  | 'autoComplete'
  | 'dynamicInput'
  | 'dynamicTags'
  // 20261227-chenweihua（STUDIO-AI-02-B1-WP2）：Naive UI 常用布局/导航组件
  | 'dropdown'
  | 'segmented'
  | 'grid'
  | 'space'
  | 'flex'
  | 'split'
  // 20261227-chenweihua（STUDIO-AI-02-B1-WP2）：代码 / 文档展示组件
  | 'codeBlock'
  | 'markdown'
  // 20261227-chenweihua（STUDIO-AI-02-B2-WP3）：Naive UI B2 缺件（展示 / 反馈 / 表单 / 导航）
  | 'popselect'
  | 'scrollbar'
  | 'ellipsis'
  | 'qrcode'
  | 'watermark'
  | 'anchor'
  | 'backTop'
  | 'floatButton'
  | 'affix'
  | 'mention'
  | 'inputOtp'
  | 'menu'
  | 'carousel'
  // —— 矢量路径（转曲后） ——
  | 'vector'
  // —— 白板类 ——
  | 'sticky'
  | 'pen'
  | 'connector'
  | 'comment'
  | 'shapeRect'
  | 'shapeRound'
  | 'shapeEllipse'
  | 'shapeTriangle'
  | 'shapeDiamond'
  | 'shapeHexagon'
  | 'shapePentagon'
  | 'shapeStar'
  | 'shapeCross'
  | 'shapeArrow'
  | 'shapeTerminator'
  | 'shapeParallelogram'
  | 'shapeDocument'
  | 'shapeDatabase'
  | 'shapeCallout'
  | 'shapeCloud'
  // 20260929-chenweihua（D3-3.17 形状快速预设）：胶囊与心形为文档 11 §7.2
  // 点名的常见参数化形状，补齐后 12 种快速预设全覆盖
  | 'shapeCapsule'
  | 'shapeHeart'
  | 'frameBoard'
  | 'textBoard'
  // —— 业务组件（design/editor → studio 迁移，2026-10-06 chenweihua）——
  | 'biz-businessContainer'
  | 'biz-layoutContainer'
  | 'biz-page'
  | 'biz-menu'
  | 'biz-carousel'
  | 'biz-app'
  | 'biz-folder'
  | 'biz-articleList'
  | 'biz-search'
  | 'biz-banShiTong'
  | 'biz-userInfoOne'
  | 'biz-userInfoTwo'
  | 'biz-userInfoThree'
  | 'biz-quickApp'
  | 'biz-quickApp2'
  | 'biz-quickApp3'
  | 'biz-recentApp'
  | 'biz-businessPanel'
  | 'biz-processStart'
  | 'biz-flowReport'
  | 'biz-messagePanel1'
  | 'biz-messagePanel2'
  | 'biz-newsPanel'
  | 'biz-newsPanel2'
  | 'biz-noticePanel'
  | 'biz-noticePanel2'
  | 'biz-calendar'
  | 'biz-calendar1'
  | 'biz-calendar2'
  | 'biz-conferencePanel'
  | 'biz-conferencePanel2'
  | 'biz-projectPanel'
  | 'biz-projectPanel2'
  | 'biz-taskPanel'
  | 'biz-taskPanel1'
  | 'biz-taskPanel2'
  | 'biz-taskPanel3'
  | 'biz-backlogPanel'
  | 'biz-backlogPanel2'
  | 'biz-workGroup'
  | 'biz-keyTask'
  | 'biz-fliePanel'
  | 'biz-checkIn'
  | 'biz-checkIn2'
  | 'biz-checkIn3'
  | 'biz-checkIn4'
  | 'biz-checkInPanel1'
  | 'biz-weather'
  | 'biz-dataSelector'
  | 'biz-tableComponent'
  | 'biz-rankingList'
  | 'biz-dataCenter'
  | 'biz-statistical'
  | 'biz-slideshow'
  | 'biz-carouselPanel'
  | 'biz-mindmap'
  | 'biz-addressBook'
  | 'biz-addressBook2'
  | 'biz-addressBook3'
  | 'biz-mealPanel'
  | 'biz-dutyManagement'
  | 'biz-affairsTopic'
  | 'biz-newFlow'
  | 'biz-affairsPlatformNav'
  | 'biz-carouselBanner'
  | 'biz-solidBanner'
  | 'biz-dynamicData'
  // 20261215-chenweihua：个人面板（工作台顶部问候横幅搬进画布，设置项见 PersonalPanelConfigBlock）
  | 'biz-personalPanel'
  // 20261217-chenweihua：个人面板2（浅色横幅 + 可上传配图/自定义文案 + 四张统计卡，设置项见 PersonalPanel2ConfigBlock）
  | 'biz-personalPanel2'
  | 'biz-todoData'
  | 'biz-noticeColumn'
  | 'biz-quickEntry'
  | 'biz-systemApps'
  | 'biz-commonMaterials'
  | 'biz-comment'
  // 20261008-chenweihua：登录页面（把系统当前版登录页整体搬进画布，设置项见 LoginPageConfigBlock）
  | 'biz-loginPage'
  // 20261101-chenweihua：办事平台（把 /wecom/hall/home 政务办事大厅整页搬进画布，设置项见 AffairsHallConfigBlock）
  | 'biz-affairsHall'
  // 20261101-chenweihua：综合应用（把 /wecom 的【应用】模块整块搬进画布）
  | 'biz-appsHub';

/**
 * 画布节点基类型。
 * 文档 07 称其为 BaseNode，语义完全相同；此处沿用文档 02 的命名，
 * 避免同一实体出现两个名字导致接手时判断不出是否同一类型。
 */
export interface ComponentSchema {
  /** 全局唯一 ID，由 core/id.ts 生成，带类型前缀（如 rc_a1b2c3） */
  id: string;
  type: ComponentType;

  // —— 几何（世界坐标）——
  left: number;
  top: number;
  width: number;
  height: number;
  /** 旋转角度，顺时针为正，单位度 */
  rotate: number;
  /**
   * 旋转原点（相对宽高 0~1）。缺省 0.5/0.5 = 几何中心。
   * es-drager 仍绕中心转；提交时校正 left/top 使该点世界坐标固定。20260924-chenweihua（D2.29）
   */
  transformOriginX?: number;
  transformOriginY?: number;
  /**
   * 锁定宽高比：缩放 / 面板改一边尺寸时另一边按当前比联动。
   * 缺省 false；与 sizeH/sizeV 的 hug/fill 无关（文档 11 §7.3 4.37 固定比例另开）。
   * 20260922-chenweihua
   */
  aspectLock?: boolean;

  /**
   * 原型事件（文档 34）；预览端运行时读取。缺省无交互。
   * 20260922-chenweihua（P1-T27-04）；类型全集 20260923 升文档 34 §8
   */
  events?: StudioEvent[];

  /**
   * 元素超链接（types/link.ts）；预览端点击即跳转，优先于同节点的 click 事件。
   * 缺省无链接。20261005-chenweihua
   */
  link?: ElementLink;

  // —— 结构 ——
  /** 图层名，默认取素材 label */
  name: string;
  /** 同页内层级，越大越靠上 */
  zIndex: number;
  /** 锁定后不可拖拽/缩放/旋转 */
  locked: boolean;
  /** 隐藏后不渲染、不参与对齐候选 */
  hidden: boolean;
  /**
   * 用作蒙版（P3-T39-01 / Figma Use as Mask）。
   * 同 parent 下、zIndex 更高的兄弟被本节点轮廓裁切，直到再遇到下一个蒙版。
   * 缺省 false；不可转曲类型即使写了 true 也不生效。
   * 20260923-chenweihua
   */
  isMask?: boolean;
  groupId: string | null;
  /** 所属容器（frame / scroll / group） */
  parentId: string | null;

  // —— 自动布局 / 约束（文档 07 §2；缺省兼容老文档）——
  /** 容器开启自动布局时的配置；mode=none 或未设 = 关闭 */
  autoLayout?: AutoLayout;
  /** 自身在父级主轴/交叉轴上的尺寸模式 */
  sizeH?: SizeMode;
  sizeV?: SizeMode;
  /** 脱离布局流（Absolute position） */
  absolute?: boolean;
  /** 同级布局排序权重；相等时回退 zIndex 升序 */
  layoutOrder?: number;
  /** 父无 autoLayout 时，父 resize 的子项约束 */
  constraints?: Constraints;
  /** 容器级布局网格（可叠多条；P2-T31-01） */
  layoutGrids?: LayoutGrid[];
  /** 容器级基线网格（P2-T31-01） */
  baselineGrid?: BaselineGrid;
  /**
   * 响应式画板组标记（P2-T34-01）。仅 frame / frameBoard 根使用。
   * 20260923-chenweihua
   */
  responsive?: FrameResponsiveMeta;

  /**
   * 最近容器的宽度查询；不改变节点几何，只决定当前设备布局是否渲染。
   * 20260923-chenweihua（P3-T39-08）
   */
  containerQuery?: ContainerQuery;

  // —— 组件实例（文档 07 §3；缺省 = 普通节点）——
  /** 指向 ComponentDef.id；有值则为实例根 */
  componentId?: string;
  /** 变体轴选择（二期） */
  variantValues?: Record<string, string>;
  /** 组件属性覆盖（二期） */
  propValues?: Record<string, unknown>;
  /** 路径 → 字段 diff；展开时叠加，不写回主树 */
  overrides?: Record<string, Record<string, unknown>>;
  /** 变量绑定。渲染时解析，不把色值写回 style */
  tokenBindings?: TokenBinding;

  // —— 低代码数据层（文档 10 §8 / P2-T33-01；缺省兼容旧文档）——
  /** 数据绑定列表 */
  bindings?: DataBinding[];
  /** 条件渲染 */
  condition?: RenderCondition;
  /** 循环渲染（编辑器不展开） */
  repeat?: RepeatConfig;

  // —— 外观 ——
  style: ComponentStyle;
  /** 圆角（世界坐标 px）。number 为四角统一；数组顺序 [左上, 右上, 右下, 左下] */
  radius: number | [number, number, number, number];
  /** 整体透明度 0~1 */
  opacity: number;

  /** 类型专属属性。用宽泛类型容纳各节点差异，避免为每个字段单开列 */
  props: Record<string, unknown>;

  // —— 白板类专属（按 type 选用）——
  /**
   * 画笔路径：[x0,y0,x1,y1,...] 世界坐标。
   * 压感（D3-3.22）约定：props.pressure 为与点数一一对应的 0~1 数组
   * （pressure[i] 对应第 i 个采样点，即扁平 points[2i]、points[2i+1]）；
   * 全 1（鼠标/触屏）不落库，缺省即固定宽，兼容旧数据。20260930-chenweihua
   */
  points?: number[];
  /** 连线起点：引用另一节点 id，或直接给自由坐标 */
  from?: { id?: string; x?: number; y?: number; port?: PortSide };
  /** 连线终点 */
  to?: { id?: string; x?: number; y?: number; port?: PortSide };
  /** 表格数据 */
  cells?: string[][];
}

/**
 * 矢量路径节点。
 * 双击参数化图形经「转曲」生成（文档 07 §1.1.3）：老图形继续走参数化渲染，
 * 只有用户真的要编辑节点时才付出路径化的性能代价。
 */
export interface VectorNode extends ComponentSchema {
  type: 'vector';
  /** 局部坐标系下的子路径集合，渲染时叠加节点的 left/top/rotate */
  subPaths: SubPath[];
  /** 填充规则，默认 nonzero */
  fillRule: 'nonzero' | 'evenodd';
  /** 布尔来源追溯，用于「分离回原始形状」 */
  boolFrom?: { op: BoolOp; nodeIds: string[] };
}

/**
 * 画布中的任一节点。
 * 当前所有节点都以 ComponentSchema 承载；保留别名是为后续可能出现
 * 不共享基础字段的节点类型留出扩展位（文档 07 已使用该名称）。
 */
export type StudioNode = ComponentSchema;

/** 编辑模式。原型是设计模式下的面板页签，不是独立模式，故不在此枚举内。 */
export type StudioMode = 'design' | 'whiteboard';

/** 每页独立记忆的视图状态。 */
export interface ViewState {
  /** 平移量（屏幕 px） */
  x: number;
  y: number;
  /** 缩放比，允许范围见 core/constants.ts */
  zoom: number;
}

/** 评论钉。replies 仅前端组装用，不落库。 */
export interface CommentPin {
  id: string;
  x: number;
  y: number;
  pageId: string;
  authorId: string | null;
  authorName: string;
  authorColor: string;
  content: string;
  resolved: boolean;
  /** 回复所属的父评论 id，顶层评论为 null */
  parentId: string | null;
  createdAt: number;
  replies?: CommentPin[];
}

/**
 * 页面级持久参考线（文档 11 §4.5）。
 * 挂在页面 content JSON，零 DDL；不属于节点。
 */
export interface Guide {
  id: string;
  /** x = 垂直线（固定世界 x）；y = 水平线（固定世界 y） */
  axis: Axis;
  /** 世界坐标 px */
  position: number;
  locked?: boolean;
  color?: string;
}

/** 预览内容范围：整页（含 page.view）| 仅画布（适配画板）。20260923-chenweihua */
export type PreviewContentMode = 'page' | 'canvas';

/** 预览布局：全屏 | 居中 | 指定高宽。fixedWidth/fixedHeight 仅兼容旧落库。20260923-chenweihua */
export type PreviewLayoutMode = 'fullscreen' | 'centered' | 'fixedSize' | 'fixedWidth' | 'fixedHeight';

export type PreviewLengthUnit = 'px' | '%';

/** 预览尺寸：px 或百分比。20260923-chenweihua */
export interface PreviewLength {
  value: number;
  unit: PreviewLengthUnit;
}

/**
 * 页级预览设置（进 PageContent；永久预览链按页生效）。
 * 20260923-chenweihua
 */
export interface PagePreviewSettings {
  contentMode: PreviewContentMode;
  layout: PreviewLayoutMode;
  /** layout 为 fixedSize（及旧 fixedWidth/fixedHeight）时使用 */
  width?: PreviewLength;
  height?: PreviewLength;
}

/**
 * 画布（文档 17 方案 B）：属某一项目；项目内可多份；持有逻辑尺寸与默认背景。
 * 持久层另有 projectId；内存树挂在 StudioDocument.canvases。
 * 20260918-chenweihua
 */
export interface StudioCanvas {
  id: string;
  name: string;
  sortOrder: number;
  /** null = 根级；归属 studio_folder.id */
  folderId: string | null;
  width: number;
  height: number;
  /** null = 继承项目背景 */
  background: CanvasBackground | null;
  /**
   * 非画布区域底色（本画布下各页兜底）。CSS 颜色；缺省继承项目。
   * 落库进 libraryJson.canvasWorkspaceBackground。20260923-chenweihua
   */
  workspaceBackground?: string;
  /** 非 null = 已进回收站 */
  deletedAt: number | null;
  pages: StudioPage[];
}

/**
 * 画布文件夹（文档 17 C9）：项目内一层分组，不嵌套。
 * 20260918-chenweihua
 */
export interface StudioFolder {
  id: string;
  name: string;
  sortOrder: number;
}

export interface StudioPage extends PageAccessFlags {
  /** 页面独立 id（与画布 id / 项目 id 均不共用） */
  id: string;
  /** 必填：归属画布；页不能悬空（文档 17：页挂在画布下） */
  canvasId: string;
  name: string;
  /** 同画布内排序 */
  sortOrder?: number;
  /** 组件列表。保持普通对象数组，不整体转 reactive（见文件头约束 2） */
  components: ComponentSchema[];
  comments: CommentPin[];
  view: ViewState;
  /** null 表示继承画布，再否则继承文档背景 */
  background: CanvasBackground | null;
  /** 页面级参考线；缺省视为 [] */
  guides?: Guide[];
  /** 非 null = 已进回收站。20260922-chenweihua */
  deletedAt?: number | null;
  /**
   * 页面级原型事件（文档 34）。20260922-chenweihua（P1-T27-04）
   */
  events?: StudioEvent[];
  /**
   * 页面作用域变量（文档 34 §6）。缺省视为 []。
   * 20260923-chenweihua
   */
  variables?: VariableDef[];
  /**
   * 页级预览排版：内容范围 + 布局（全屏/居中/定宽高）。缺省按 resolve 默认。
   * 20260923-chenweihua
   */
  preview?: PagePreviewSettings;
  /**
   * 非画布区域底色（仅本页）。CSS 颜色；缺省继承画布再项目。
   * 落库进 PageContent。20260923-chenweihua
   */
  workspaceBackground?: string;
  /**
   * 页级设计断点表（P2-T34-01）。缺省用内置 Mobile/Tablet/Desktop。
   * 20260923-chenweihua
   */
  breakpoints?: DesignBreakpoint[];
  /**
   * 当前编辑断点 id（会话可持久）。缺省按选中画板宽匹配。
   * 20260923-chenweihua
   */
  activeBreakpointId?: string;
  /**
   * 页内容是否已水合。`false` = 仅元数据壳（打开时懒加载非当前页）；
   * 缺省 / `true` = 可编辑完整内容。20260924-chenweihua（D19.14）
   */
  contentReady?: boolean;
}

/**
 * 编辑器内存模型 = 一个项目（路由 `/studio/editor/:projectId` 的整棵树）。
 * 类型名历史叫 Document，产品/UI 一律称「项目」；勿与「页面」混淆。
 * 从属：项目 → 画布（projectId）→ 页面（canvasId）；见 docs/Studio 从属关系说明。
 * 20260918-chenweihua
 */
export interface StudioDocument {
  /** 项目 id（= 路由 projectId / studio_project.id） */
  id: string;
  /**
   * 业务编号，形如 ST202609160001。
   * @deprecated 未实现：`studio_project` 没有 doc_no 列，documentMapper 恒填空串，
   * 生产代码无任何读取点（只有测试夹具在填充）。20261006-chenweihua
   */
  docNo: string;
  name: string;
  mode: StudioMode;
  /** 项目级兜底尺寸：新建画布默认值 */
  width: number;
  height: number;
  background: CanvasBackground;
  /**
   * 非画布区域底色（项目级兜底：编辑器视口 chrome / 预览 letterbox）。
   * CSS 颜色；缺省用主题。页 → 画布 → 本字段。随 libraryJson 落库。20260923-chenweihua
   */
  workspaceBackground?: string;
  /** 本项目下全部画布；页面挂在各画布下 */
  canvases: StudioCanvas[];
  /** 画布文件夹（文档 17 C9）；一层，属本项目 */
  folders: StudioFolder[];
  /** 项目级主组件定义（M10） */
  componentDefs: ComponentDef[];
  /** 组件集（变体矩阵） */
  componentSets: ComponentSetDef[];
  /** Design Token 集合（M10 二期） */
  tokenCollections: TokenCollection[];
  /**
   * 全局作用域运行期变量（文档 34 §6；区别于 Token）。
   * 缺省视为 []。20260923-chenweihua
   */
  variables?: VariableDef[];
  /**
   * 项目级数据源（文档 10 §8.2 / P2-T33-01；落 libraryJson）。
   * 缺省 []；编辑态只用 mock/static。20260923-chenweihua
   */
  dataSources?: DataSource[];
  /**
   * 命名文本样式（P3-T39-02；落 libraryJson.textStyles）。
   * 缺省 []。节点通过 props.textStyleId 引用。20260923-chenweihua
   */
  textStyles?: TextStyleDef[];
  currentCanvasId: string;
  /**
   * 扁平页列表：与活跃画布内 pages 同一对象引用，供旧调用方遍历。
   * 变更画布树后须 syncFlatPages / ensureDocumentCanvasTree。
   */
  pages: StudioPage[];
  currentPageId: string;
  /** 缩略图：本地为 dataURL，远程为 URL */
  thumbnail: string;
  starred: boolean;
  ownerId: string | null;
  /** 冗余统计，列表页直接展示，避免为了显示数量而加载全部组件 */
  pageCount: number;
  componentCount: number;
  createdAt: number;
  updatedAt: number;
}

/**
 * @deprecated 已被 `templates/catalog`（BoardTemplate）与 `templates/pageTemplates`（PageTemplate）取代，
 * 本接口当前无任何读写方（TemplatePanel 用的是上面两套类型）。
 * 20261006-chenweihua：保留仅为避免误删他处引用，新增模板能力请勿再往这里加字段。
 */
export interface StudioTemplate {
  id: string;
  name: string;
  category: string;
  mode: StudioMode;
  cover: string;
  /** 模板内容：一个完整页面的可复用部分 */
  content: Pick<StudioPage, 'components' | 'background'>;
  builtin: boolean;
  /**
   * @deprecated 从未实现：全仓无任何读写点，模板使用次数没有落库也没有本地记录。
   * 20261006-chenweihua
   */
  useCount: number;
}

/** 页面内容在库中的落库形态（studio_page.content 列）。 */
export interface PageContent {
  nodes: ComponentSchema[];
  comments: CommentPin[];
  view: ViewState;
  background: CanvasBackground | null;
  /** 缺省 []；旧数据无此字段 */
  guides?: Guide[];
  /**
   * 页面级原型事件（文档 34）。20260922-chenweihua（P1-T27-04）
   */
  events?: StudioEvent[];
  /**
   * 页面作用域变量。缺省 []。20260923-chenweihua
   */
  variables?: VariableDef[];
  /**
   * 页级预览排版。缺省按 resolve 默认，有才落库。20260923-chenweihua
   */
  preview?: PagePreviewSettings;
  /**
   * 非画布区域底色（仅本页）。有才落库。20260923-chenweihua
   */
  workspaceBackground?: string;
  /**
   * 页级设计断点。有才落库。20260923-chenweihua（P2-T34-01）
   */
  breakpoints?: DesignBreakpoint[];
  /** 当前断点 id。有才落库。20260923-chenweihua */
  activeBreakpointId?: string;
}

/**
 * 非画布区域底色写入范围。默认 page（仅本页面）。20260923-chenweihua
 */
export type WorkspaceBackgroundScope = 'page' | 'canvas' | 'project';
export interface NodeBox extends Rect {
  id: string;
  /** 编组 id。同组相邻缝不参与等间距。20260921-chenweihua */
  groupId?: string | null;
}
