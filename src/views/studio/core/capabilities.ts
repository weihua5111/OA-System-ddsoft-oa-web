/**
 * 对象能力定义与 51 种组件类型 → 能力集合的静态映射。
 *
 * 意图：
 *   这是「什么对象有什么属性」的唯一真源（文档 10 §4.3）。
 *   右面板显示哪些分组、素材库如何归类，都从这里推导，
 *   面板自身不得再写散落的类型/形态判断。
 * 20260922-chenweihua
 */
import type { ComponentType } from '../types/schema';

/**
 * 对象能力。由「组件类型」推导，不由「当前形态」决定。
 * 与文档 10 §4.3.1 的定义逐项对应。
 */
export type CapabilityId =
  // —— 通用能力（几乎所有对象都具备）——
  | 'identity' // 有名称/锁定/隐藏（所有对象）
  | 'arrange' // 可对齐分布（所有对象；多选时增强）
  | 'geometry' // 有位置尺寸（所有对象）
  | 'appearance' // 有不透明度/混合模式/圆角（所有对象）
  // —— 外观能力 ——
  | 'fillable' // 可填充
  | 'strokeable' // 可描边
  | 'effectable' // 可加效果（阴影/模糊）
  // —— 结构能力 ——
  | 'container' // 能做容器（自动布局/布局网格）
  | 'childOfContainer' // 有父容器（约束）
  | 'scrollable' // 可滚动溢出
  // —— 内容能力 ——
  | 'textual' // 含文本（有排版属性）
  | 'imageBearing' // 含图片
  | 'iconLike' // 是图标
  | 'parametric' // 有形状参数（边数/角数/内径比）
  | 'linear' // 是线性元素（端点/箭头/粗细）
  | 'tabular' // 是表格
  | 'vectorPath' // 是矢量路径（节点编辑）
  | 'stickyOwned' // 是白板便签
  | 'commentable' // 是评论钉
  | 'formControl' // 是表单控件（有状态/校验）
  // —— 行为能力 ——
  | 'interactive' // 可挂交互事件
  | 'bindable' // 可绑数据（低代码能力开关开启时才有）
  | 'componentized'; // 是组件/实例

/** 多选时的特殊能力（不属于任何单个对象） */
export type SelectionCapabilityId = 'multiSelection';

/** 所有对象都具备的基础能力。与文档 10 §4.5 的「隐含项」一致。 */
const BASE_CAPABILITIES: readonly CapabilityId[] = ['identity', 'arrange', 'geometry', 'appearance'];

/** 类型 → 独有能力（除隐含基础能力外）。文档 10 §4.5 的完整映射表。 */
const TYPE_SPECIFIC: Record<ComponentType, readonly CapabilityId[]> = {
  // 设计/原型类 —— 基础形状
  rect: ['fillable', 'strokeable', 'effectable'],
  ellipse: ['fillable', 'strokeable', 'effectable', 'parametric'],
  line: ['strokeable', 'effectable', 'linear'],
  polygon: ['fillable', 'strokeable', 'effectable', 'parametric'],
  star: ['fillable', 'strokeable', 'effectable', 'parametric'],
  // 文本与表单控件
  text: ['textual', 'fillable', 'strokeable', 'effectable'],
  button: ['textual', 'fillable', 'strokeable', 'effectable', 'formControl'],
  input: ['textual', 'fillable', 'strokeable', 'effectable', 'formControl'],
  textarea: ['textual', 'fillable', 'strokeable', 'effectable', 'formControl'],
  select: ['textual', 'fillable', 'strokeable', 'effectable', 'formControl'],
  checkbox: ['textual', 'fillable', 'strokeable', 'effectable', 'formControl'],
  radio: ['textual', 'fillable', 'strokeable', 'effectable', 'formControl'],
  switch: ['fillable', 'strokeable', 'effectable', 'formControl'],
  slider: ['fillable', 'strokeable', 'effectable', 'formControl'],
  rate: ['fillable', 'strokeable', 'effectable', 'formControl'],
  date: ['textual', 'fillable', 'strokeable', 'effectable', 'formControl'],
  upload: ['fillable', 'strokeable', 'effectable', 'formControl'],
  cascader: ['textual', 'fillable', 'strokeable', 'effectable', 'formControl'],
  treeSelect: ['textual', 'fillable', 'strokeable', 'effectable', 'formControl'],
  // 媒体与展示
  image: ['fillable', 'strokeable', 'effectable', 'imageBearing'],
  icon: ['fillable', 'strokeable', 'effectable', 'iconLike'],
  divider: ['strokeable', 'effectable', 'linear'],
  avatar: ['fillable', 'strokeable', 'effectable', 'imageBearing'],
  badge: ['fillable', 'strokeable', 'effectable', 'textual'],
  tag: ['fillable', 'strokeable', 'effectable', 'textual'],
  progress: ['fillable', 'strokeable', 'effectable'],
  steps: ['fillable', 'strokeable', 'effectable', 'textual'],
  timeline: ['fillable', 'strokeable', 'effectable', 'textual'],
  notification: ['fillable', 'strokeable', 'effectable', 'textual'],
  tree: ['fillable', 'strokeable', 'effectable', 'textual'],
  transfer: ['fillable', 'strokeable', 'effectable', 'textual', 'formControl'],
  popover: ['fillable', 'strokeable', 'effectable', 'textual'],
  richText: ['textual', 'fillable', 'strokeable', 'effectable'],
  table: ['fillable', 'strokeable', 'effectable', 'textual', 'tabular'],
  // 20261227 STUDIO-AI-02：图表统一组件（12 类 chartType，可填充/描边/效果/交互点击）
  chart: ['fillable', 'strokeable', 'effectable', 'interactive'],
  // 20261227-chenweihua（STUDIO-AI-02-B1-WP2）：Naive UI 常用展示/反馈组件
  pagination: ['fillable', 'strokeable', 'effectable', 'interactive'],
  breadcrumb: ['fillable', 'strokeable', 'effectable', 'textual'],
  descriptions: ['fillable', 'strokeable', 'effectable', 'textual'],
  empty: ['fillable', 'strokeable', 'effectable', 'textual'],
  result: ['fillable', 'strokeable', 'effectable', 'textual'],
  skeleton: ['fillable', 'strokeable', 'effectable'],
  alert: ['fillable', 'strokeable', 'effectable', 'textual'],
  statistic: ['fillable', 'strokeable', 'effectable', 'textual'],
  list: ['fillable', 'strokeable', 'effectable', 'textual'],
  pageHeader: ['fillable', 'strokeable', 'effectable', 'textual'],
  popconfirm: ['fillable', 'strokeable', 'effectable', 'textual', 'interactive'],
  spin: ['fillable', 'strokeable', 'effectable', 'textual'],
  tooltip: ['fillable', 'strokeable', 'effectable', 'textual'],
  // 20261227-chenweihua（STUDIO-AI-02-B1-WP2）：Naive UI 常用表单/输入组件
  inputNumber: ['fillable', 'strokeable', 'effectable', 'textual', 'formControl'],
  colorPicker: ['fillable', 'strokeable', 'effectable', 'textual', 'formControl'],
  time: ['fillable', 'strokeable', 'effectable', 'textual', 'formControl'],
  dateRange: ['fillable', 'strokeable', 'effectable', 'textual', 'formControl'],
  autoComplete: ['fillable', 'strokeable', 'effectable', 'textual', 'formControl'],
  dynamicInput: ['fillable', 'strokeable', 'effectable', 'textual', 'formControl'],
  dynamicTags: ['fillable', 'strokeable', 'effectable', 'textual', 'formControl'],
  // 20261227-chenweihua（STUDIO-AI-02-B1-WP2）：Naive UI 常用布局/导航组件
  dropdown: ['fillable', 'strokeable', 'effectable', 'textual', 'interactive'],
  segmented: ['fillable', 'strokeable', 'effectable', 'textual', 'interactive', 'formControl'],
  grid: ['fillable', 'strokeable', 'effectable', 'container'],
  space: ['fillable', 'strokeable', 'effectable', 'container'],
  flex: ['fillable', 'strokeable', 'effectable', 'container'],
  split: ['fillable', 'strokeable', 'effectable', 'container'],
  // 20261227-chenweihua（STUDIO-AI-02-B1-WP2）：代码 / 文档展示组件
  codeBlock: ['fillable', 'strokeable', 'effectable', 'textual'],
  markdown: ['fillable', 'strokeable', 'effectable', 'textual'],
  // 20261227-chenweihua（STUDIO-AI-02-B2-WP3）：Naive UI B2 缺件
  popselect: ['fillable', 'strokeable', 'effectable', 'textual', 'formControl', 'interactive'],
  scrollbar: ['fillable', 'strokeable', 'effectable', 'textual'],
  ellipsis: ['fillable', 'strokeable', 'effectable', 'textual'],
  qrcode: ['fillable', 'strokeable', 'effectable', 'textual', 'imageBearing'],
  watermark: ['fillable', 'strokeable', 'effectable', 'textual'],
  anchor: ['fillable', 'strokeable', 'effectable', 'textual', 'interactive'],
  backTop: ['fillable', 'strokeable', 'effectable', 'textual', 'interactive'],
  floatButton: ['fillable', 'strokeable', 'effectable', 'textual', 'interactive'],
  affix: ['fillable', 'strokeable', 'effectable', 'textual'],
  mention: ['fillable', 'strokeable', 'effectable', 'textual', 'formControl'],
  inputOtp: ['fillable', 'strokeable', 'effectable', 'textual', 'formControl'],
  menu: ['fillable', 'strokeable', 'effectable', 'textual', 'interactive'],
  carousel: ['fillable', 'strokeable', 'effectable', 'imageBearing', 'interactive'],
  // 容器与结构
  frame: ['fillable', 'strokeable', 'effectable', 'container', 'scrollable'],
  group: [],
  scroll: ['fillable', 'strokeable', 'effectable', 'container', 'scrollable'],
  modal: ['fillable', 'strokeable', 'effectable', 'container', 'scrollable'],
  drawer: ['fillable', 'strokeable', 'effectable', 'container', 'scrollable'],
  tabs: ['fillable', 'strokeable', 'effectable', 'textual', 'container'],
  nav: ['fillable', 'strokeable', 'effectable', 'textual', 'container'],
  card: ['fillable', 'strokeable', 'effectable', 'container', 'scrollable'],
  collapse: ['fillable', 'strokeable', 'effectable', 'textual', 'container'],
  // 矢量路径（转曲后）
  vector: ['fillable', 'strokeable', 'effectable', 'vectorPath'],
  // 白板类 —— 对象
  sticky: ['textual', 'fillable', 'strokeable', 'effectable', 'stickyOwned', 'container'],
  pen: ['strokeable', 'effectable', 'linear'],
  connector: ['strokeable', 'effectable', 'linear'],
  // comment 必须含 textual：TextPanel 的 TEXTUAL 集合含 comment（评论钉的正文可编辑字号/颜色）
  comment: ['commentable', 'textual'],
  // 白板类 —— 16 种流程图形状
  shapeRect: ['fillable', 'strokeable', 'effectable', 'textual'],
  shapeRound: ['fillable', 'strokeable', 'effectable', 'textual'],
  shapeEllipse: ['fillable', 'strokeable', 'effectable', 'textual', 'parametric'],
  shapeTriangle: ['fillable', 'strokeable', 'effectable', 'textual'],
  shapeDiamond: ['fillable', 'strokeable', 'effectable', 'textual'],
  shapeHexagon: ['fillable', 'strokeable', 'effectable', 'textual'],
  shapePentagon: ['fillable', 'strokeable', 'effectable', 'textual'],
  shapeStar: ['fillable', 'strokeable', 'effectable', 'textual', 'parametric'],
  shapeCross: ['fillable', 'strokeable', 'effectable', 'textual'],
  shapeArrow: ['fillable', 'strokeable', 'effectable', 'textual'],
  shapeTerminator: ['fillable', 'strokeable', 'effectable', 'textual'],
  shapeParallelogram: ['fillable', 'strokeable', 'effectable', 'textual'],
  shapeDocument: ['fillable', 'strokeable', 'effectable', 'textual'],
  shapeDatabase: ['fillable', 'strokeable', 'effectable', 'textual'],
  shapeCallout: ['fillable', 'strokeable', 'effectable', 'textual'],
  shapeCloud: ['fillable', 'strokeable', 'effectable', 'textual'],
  // 20260929-chenweihua（D3-3.17 形状快速预设）：新增胶囊/心形，能力与其他流程图形状一致
  shapeCapsule: ['fillable', 'strokeable', 'effectable', 'textual'],
  shapeHeart: ['fillable', 'strokeable', 'effectable', 'textual'],
  // 白板类 —— 框架与文本
  frameBoard: ['fillable', 'strokeable', 'effectable', 'container', 'scrollable'],
  textBoard: ['textual', 'fillable', 'strokeable', 'effectable'],
  // —— 业务组件（design/editor → studio 迁移，2026-10-06 chenweihua）——
  'biz-businessContainer': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-layoutContainer': ['fillable', 'strokeable', 'effectable', 'interactive', 'container'],
  'biz-page': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-menu': ['fillable', 'strokeable', 'effectable', 'interactive', 'container'],
  'biz-carousel': ['fillable', 'strokeable', 'effectable', 'interactive', 'imageBearing'],
  'biz-app': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-folder': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-articleList': ['fillable', 'strokeable', 'effectable', 'interactive', 'textual'],
  'biz-search': ['fillable', 'strokeable', 'effectable', 'interactive', 'formControl'],
  'biz-banShiTong': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-userInfoOne': ['fillable', 'strokeable', 'effectable', 'interactive', 'imageBearing'],
  'biz-userInfoTwo': ['fillable', 'strokeable', 'effectable', 'interactive', 'imageBearing'],
  'biz-userInfoThree': ['fillable', 'strokeable', 'effectable', 'interactive', 'imageBearing'],
  'biz-quickApp': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-quickApp2': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-quickApp3': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-recentApp': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-businessPanel': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-processStart': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-flowReport': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-messagePanel1': ['fillable', 'strokeable', 'effectable', 'interactive', 'textual'],
  'biz-messagePanel2': ['fillable', 'strokeable', 'effectable', 'interactive', 'textual'],
  'biz-newsPanel': ['fillable', 'strokeable', 'effectable', 'interactive', 'textual'],
  'biz-newsPanel2': ['fillable', 'strokeable', 'effectable', 'interactive', 'textual'],
  'biz-noticePanel': ['fillable', 'strokeable', 'effectable', 'interactive', 'textual'],
  'biz-noticePanel2': ['fillable', 'strokeable', 'effectable', 'interactive', 'textual'],
  'biz-calendar': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-calendar1': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-calendar2': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-conferencePanel': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-conferencePanel2': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-projectPanel': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-projectPanel2': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-taskPanel': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-taskPanel1': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-taskPanel2': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-taskPanel3': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-backlogPanel': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-backlogPanel2': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-workGroup': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-keyTask': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-fliePanel': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-checkIn': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-checkIn2': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-checkIn3': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-checkIn4': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-checkInPanel1': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-weather': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-dataSelector': ['fillable', 'strokeable', 'effectable', 'interactive', 'formControl'],
  'biz-tableComponent': ['fillable', 'strokeable', 'effectable', 'interactive', 'tabular'],
  'biz-rankingList': ['fillable', 'strokeable', 'effectable', 'interactive', 'textual'],
  'biz-dataCenter': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-statistical': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-slideshow': ['fillable', 'strokeable', 'effectable', 'interactive', 'imageBearing'],
  'biz-carouselPanel': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-mindmap': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-addressBook': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-addressBook2': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-addressBook3': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-mealPanel': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-dutyManagement': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-affairsTopic': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-newFlow': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-affairsPlatformNav': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-carouselBanner': ['fillable', 'strokeable', 'effectable', 'interactive', 'imageBearing'],
  'biz-solidBanner': ['fillable', 'strokeable', 'effectable', 'interactive', 'imageBearing'],
  'biz-dynamicData': ['fillable', 'strokeable', 'effectable', 'interactive'],
  // 20261215-chenweihua：个人面板 = 工作台顶部问候横幅，底色由【设置】的配色决定，可填充 + 描边 + 特效 + 可交互
  'biz-personalPanel': ['fillable', 'strokeable', 'effectable', 'interactive'],
  // 20261217-chenweihua：个人面板2 = 浅色横幅 + 四张统计卡，横幅带上传配图，故额外给 imageBearing（同轮播/纯色横幅口径）
  'biz-personalPanel2': ['fillable', 'strokeable', 'effectable', 'interactive', 'imageBearing'],
  'biz-todoData': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-noticeColumn': ['fillable', 'strokeable', 'effectable', 'interactive', 'textual'],
  'biz-quickEntry': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-systemApps': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-commonMaterials': ['fillable', 'strokeable', 'effectable', 'interactive'],
  'biz-comment': ['fillable', 'strokeable', 'effectable', 'interactive', 'textual'],
  // 登录页面自带真实登录表单，按表单控件口径给能力（预览态可输入、可提交）
  'biz-loginPage': ['fillable', 'strokeable', 'effectable', 'interactive', 'formControl'],
  // 20261101-chenweihua：办事平台是整页大厅（含搜索框/按钮/链接/图片），按表单控件口径给能力
  'biz-affairsHall': ['fillable', 'strokeable', 'effectable', 'interactive', 'formControl', 'imageBearing'],
  // 20261101-chenweihua：综合应用自带搜索框与可点分类/应用卡片，按表单控件口径给能力
  'biz-appsHub': ['fillable', 'strokeable', 'effectable', 'interactive', 'formControl']
};

/**
 * 类型 → 能力集合的构建结果缓存。启动时构建一次，
 * 能力判定不进入每帧渲染路径（文档 10 §4.3.5）。
 */
const cache = new Map<ComponentType, ReadonlySet<CapabilityId>>();

/**
 * 由组件类型推导能力集合（含隐含基础能力）。
 * 纯函数、结果按类型缓存。这是「什么对象有什么属性」的唯一答案。
 * 20260922-chenweihua
 */
export function capabilitiesOf(type: ComponentType): ReadonlySet<CapabilityId> {
  const hit = cache.get(type);
  if (hit) return hit;
  const specific = TYPE_SPECIFIC[type] ?? [];
  const set = new Set<CapabilityId>(BASE_CAPABILITIES);
  for (const cap of specific) set.add(cap);
  cache.set(type, set);
  return set;
}

/**
 * 类型 → 能力全集的只读表（单测用，避免反复走缓存判定）。
 * 20260922-chenweihua
 */
export function capabilityTable(): ReadonlyMap<ComponentType, ReadonlySet<CapabilityId>> {
  const table = new Map<ComponentType, ReadonlySet<CapabilityId>>();
  for (const type of Object.keys(TYPE_SPECIFIC) as ComponentType[]) {
    table.set(type, capabilitiesOf(type));
  }
  return table;
}
