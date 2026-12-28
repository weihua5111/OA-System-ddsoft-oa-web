<script setup lang="ts">
/**
 * 20260917-chenweihua
 * 画布内的单个节点：es-drager 外壳 + 按类型渲染的内容。
 *
 * 依赖：es-drager、types/schema.ts、types/paint.ts、core/constants.ts
 * 被依赖：engine/dom/CanvasDom.vue
 * 约束：
 *   1. 拖拽期一次都不写 store：只在 `*-end` 时提交一次几何（document.commitGeometry）。
 *      在 `change` 里写会每帧触发全量重渲染，300 组件直接掉到 15fps（文档 01 §5.2-①）。
 *   2. `scaleRatio` 必须传当前 zoom：es-drager 内部按 `屏幕位移 / scaleRatio + 起始值` 算世界坐标，
 *      不传或传 1 会让缩放下拖拽速度与光标不一致（表现为"拖不动"/"拖飞"）。
 *   3. M4 阶段不启用吸附与参考线：那是 M5 的自研引擎职责，
 *      内置 markline 只画一条线且 resize 完全不吸附，接进来只会得到一个残废的实现。
 *   4. 本组件是画布内唯一绑定 es-drager 的地方。左侧素材卡片绑的是 pragmatic D&D，
 *      两者不得出现在同一个 DOM 上。
 *   5. 根元素上的 `draggable="true"` + `@dragstart.prevent` 是一对，两个都不能删：
 *      仓里存在一条外部编辑器遗留的规则
 *      `.es-drager:not([draggable="true"]) { left: 0 !important; top: 0 !important }`，
 *      缺了属性，节点的 left/top 会被 !important 归零 —— 表现为「拖进去的组件全堆在画布左上角」，
 *      而且内联样式里明明写着正确的 left/top，从 DOM 上极难看出问题。
 *      但原生 draggable 会抢占 mousedown→mousemove 序列，让 es-drager 的鼠标拖拽失效
 *      （实测位移只剩 7px），所以必须再 prevent 掉 dragstart。
 *   6. 20260924-chenweihua：开启 rotatable；Shift 旋转按 ROTATE_SNAP_STEP（15°）吸附（D2.28）。
 *   7. 20260924-chenweihua：自定义旋转原点手柄 + 旋转校正 left/top（D2.29）。
 *   8. 根元素上的 `data-node-type` 是 20261013-chenweihua 加的，给自动化验证提供
 *      「这页声明了哪些节点类型」的判据来源：没有它就无法区分「该控件没渲染出来」（缺陷）
 *      与「这页压根没这种控件」（正常），后者会让验证脚本在普通页上大量误报。
 *  模板属性附近不能写 HTML 注释：注释里的「模板里只能写 HTML 注释」这类
 *      说明文字会被 Vue 的属性解析器当成属性名的一部分（报 unexpected-character-in-attribute-name），
 *      更早一版还因为在注释里写了斜杠而报 Illegal slash in tags —— 两种都让整个模块返回 500、
 *      预览页整页白屏。所以这段说明放在这里（script 上方的文件头注释），不放模板里。
 */

import { computed, defineAsyncComponent, inject, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue';
import type { ComponentPublicInstance } from 'vue';
import { ESDrager } from 'es-drager';
import 'es-drager/lib/style.css';
import { SNAP_THRESHOLD_SCREEN } from '../../core/constants';
import { isShiftPressed } from '../../core/modifierKeys';
import { snapRotateDegrees } from '../../core/rotateSnap';
import { adjustBoxForRotate, clampOrigin, isCenterOrigin, resolveOrigin } from '../../core/transformOrigin';
import { rotatePoint } from '../../core/geometry';
import { PROTOTYPE_OVERRIDE_KEY } from '../../core/event/prototypeContext';
import { capabilityOf } from '../../core/event/triggers';
import { canConvertToVector } from '../../core/geom';
import { subPathsToD } from '../../core/geom/pathSvg';
import { findMaskFor, isActiveMask, maskClipPathCss } from '../../core/mask';
import { isVirtualInstanceChildId } from '../../core/component/model';
import { hasElementLink } from '../../core/elementLink';
import { nodeVisualStyle, paintToCss, textGradientStyle } from '../../core/paint';
import { applyTokenPaintToCss, resolveTokenPaint } from '../../core/token/applyBindings';
import { resolveToken } from '../../core/token/resolve';
import { isShapePathType, shapePathD } from '../../core/shapePath';
import { commentClipPath, ellipseArcPath, lineDraw, polygonPath, starPath } from '../../core/specific/geom';
import {
  CARD_COVER_HEIGHT,
  CHECK_CONTROL_SIZE,
  CONTROL_SIZE,
  SWITCH_SIZE,
  type SelectOptionItem,
  TABS_SIZE,
  TAG_SIZE,
  type TreeLabelNode,
  UPLOAD_FORMATS,
  ancestorClipPath,
  avatarStatusColor,
  badgeCountText,
  buttonGhostChrome,
  flattenSelectLeaves,
  getSelectOptionAt,
  imageObjectPosition,
  isDateRangeType,
  optionIconRender,
  parentClipsChildren,
  progressBarColor,
  readArrowDirection,
  readAuthor,
  readAvatarShape,
  readAvatarStatus,
  readAvatarText,
  readBadgeCount,
  readBadgeOffset,
  readBadgeOverflow,
  readBadgeVariant,
  readBool,
  readButtonIcon,
  readButtonIconPlacement,
  readButtonShape,
  readButtonTone,
  readCardActions,
  readCardBordered,
  readCardCover,
  readCardDesc,
  readCardExtra,
  readCardHoverable,
  readCardTitle,
  readCarouselActive,
  readCarouselInterval,
  readCheckControlSize,
  readCheckDirection,
  readCheckGap,
  readCheckOptions,
  readCheckboxFlags,
  readCollapseActive,
  readCollapseItems,
  readConnectorLabel,
  readControlSize,
  readDash,
  readDateRangeParts,
  readDateType,
  readDividerDirection,
  readDividerOrientationMargin,
  readDividerPlain,
  readDividerText,
  readDrawerPlacement,
  readEllipseArc,
  readFormAffix,
  readFormStatus,
  readFrameShowLabel,
  readHttpUrl,
  readIconId,
  readIconStrokeWidth,
  readImageFit,
  readImagePositionAxis,
  readImageSources,
  readInnerRatio,
  readLineCap,
  readListActive,
  readMaxLength,
  readModalCancelText,
  readModalOkText,
  readModalShowFooter,
  readModalTitle,
  readMultiLine,
  readNavCollapsed,
  readNavItemWidth,
  readNavMode,
  readNavTheme,
  readNotifyType,
  readPathLabels,
  readPoints,
  readPolygonRotate,
  readPopoverPlacement,
  readProgressColor,
  readProgressStatus,
  readProgressStrokeWidth,
  readProgressType,
  readProgressValue,
  readRadioIndex,
  readRadioOptionType,
  readRateCount,
  readRateValue,
  readScrollOverflow,
  readSelectOptionTree,
  readShapeStar,
  readShowInfo,
  readSides,
  readSingleLine,
  readSliderMax,
  readSliderMin,
  readSliderValue,
  readStepsCurrent,
  readStepsItems,
  readStringList,
  readSwitchLabel,
  readSwitchSize,
  readTabsCentered,
  readTabsPosition,
  readTabsSize,
  readTabsVariant,
  readTagActive,
  readTagBordered,
  readTagItems,
  readTagMode,
  readTagSize,
  readTimelineItems,
  readTreeLabelNodes,
  readUploadFormat,
  readUploadMaxCount,
  readUploadMaxSize,
  selectDisplayFromProps
} from '../../core/specific/read';
import {
  buildRuntimeIndexPatch,
  buildRuntimeTextPatch,
  formControlKind,
  indicesByLabels,
  resolveRuntimeChecked,
  resolveRuntimeIndices,
  resolveRuntimeText,
  toggleRuntimeIndex
} from '../../core/interactive/formControl';
import { checkUploadFiles, uploadAcceptAttr } from '../../core/specific/uploadRules';
import { resolveButtonLinkJump } from '../../core/interactive/linkJump';
import { sanitizeRichTextHtml } from '../../core/sanitizeHtml';
import { cropToObjectViewBox, readImageCrop } from '../../core/specific/crop';
import { imageClipShapePathD, readImageClipShape } from '../../core/specific/clipShape';
import { buildPenWidthSegments, readPenPressures } from '../../core/specific/penPressure';
import { resolveStudioMediaUrl } from '../../core/specific/imageUpload';
import {
  hasActiveImageFilters,
  imageFilterFallbackCss,
  imageFilterKey,
  peekFilteredImage,
  prepareFilteredImage,
  readImageFilters
} from '../../core/imageFilters';
import { findIcon } from '../../core/specific/icons';
import {
  arrowPathD,
  connectorLabelPoint,
  inferSide,
  readRouteKind,
  routePathD,
  routePoints
} from '../../core/connector/route';
import { type TableFrame, buildTableFrame, dragColWidths, setCell } from '../../core/table/cells';
import { textEditRequest } from '../../core/text/intent';
import { clearTextCaretRange, syncTextCaretFromTextarea } from '../../core/text/selection';
import {
  createImeEditGate,
  imeCancel,
  imeComposeEnd,
  imeComposeStart,
  imeRequestCommit,
  imeReset
} from '../../core/text/imeEdit';
import { resolveTextOverflow, splitMiddleEllipsis } from '../../core/text/overflow';
import { DEFAULT_TEXT_FONT, cssFontFamily } from '../../core/text/fontStack';
import { wrapCached } from '../../core/text/wrapCached';
import { readTextRuns, resolveSpanVisual, textToSegments } from '../../core/text/runs';
import { resolveNodeTextStyle } from '../../core/text/styles';
import { useDocumentStore } from '../../stores/document';
import { confirmStudioDanger } from '../../core/confirmDanger';
import type { DragPayload } from '../../composables/useBatchDrag';
import type { ComponentSchema, VectorNode } from '../../types/schema';
import BusinessContainerViewer from '../../components/biz/businessContainer/BusinessContainerViewer.vue';
import StudioChart from '../../components/charts/StudioChart.vue';
import StudioBasicUi from '../../components/ui/StudioBasicUi.vue';
import StudioB2Ui from '../../components/ui/StudioB2Ui.vue';
import { isB2UiType, isBasicUiType } from '../../core/ui/types';
import type { BusinessComponentConfig } from '../../types/business';
import { STUDIO_RUNTIME_KEY } from '../../core/runtime/context';
import type { StudioRuntimeContext } from '../../core/runtime/context';
import { nodeRegistry } from './nodeRegistry';

const props = defineProps<{
  node: ComponentSchema;
  selected: boolean;
  /** 当前缩放比，用于 es-drager 的位移换算 */
  zoom: number;
  /** 框选进行中、该节点已进入框选范围。用于实时反馈（尚未提交到选中集） */
  marqueeHit: boolean;
  /**
   * 文档版本号，用作重渲染锚点。
   *
   * 节点是普通对象（文档 01 §5.2-① 的性能前提），改它的字段（locked / style / radius …）
   * 不会触发任何响应式更新 —— 表现为「点了锁定，面板显示已锁定，但节点还能拖」。
   * 所以这里接收 store 的 version：结构性变更推进它 → props 变化 → 本组件重渲染。
   * 配合下面把 visual / text 写成普通函数（computed 会因为依赖没变而返回缓存），
   * 字段变更才能真正反映到界面。
   */
  revision: number;
  /** 路径编辑中：关掉 es-drager，避免和锚点抢指针（文档 07 §1.2.4） */
  pathEditing?: boolean;
  /** 图片裁剪中：关掉 es-drager，避免和裁剪框抢指针（D3-3.18）。20260929-chenweihua */
  cropEditing?: boolean;
  /** 祖先锁定：画布不可选，pointer-events 穿透。P1-T26-04 */
  selectBlocked?: boolean;
  /** 自身或祖先锁定：不可拖放缩。P1-T26-04 */
  dragBlocked?: boolean;
  /** 预览只读：禁止一切写文档/选中/变换；勿据此设 es-drager.disabled（会 opacity:.4 洗色）。20260923-chenweihua */
  readonly?: boolean;
}>();

const emit = defineEmits<{
  (
    e: 'transformEnd',
    node: ComponentSchema,
    data: { left: number; top: number; width: number; height: number; angle: number }
  ): void;
  (e: 'select', id: string, additive: boolean, ctrlDeepReverse?: boolean): void;
  /** 拖拽三段：起手建批次、拖动广播位移、结束统一提交（批量移动，见 useBatchDrag） */
  (e: 'dragStart', node: ComponentSchema): void;
  (e: 'drag', node: ComponentSchema, payload: DragPayload): void;
  (e: 'dragEnd', node: ComponentSchema, payload: DragPayload): void;
  /**
   * 缩放两段。es-drager 在写完内部 dragData 之后才 emit，且传出的是活引用，
   * 所以父级在回调里改 payload 就能改变最终渲染结果 —— 这是自研 resize 吸附的落点
   * （库本身完全不做 resize 对齐，见文档 09 §1）。
   */
  (e: 'resizeStart', node: ComponentSchema, payload: DragPayload): void;
  (e: 'resize', node: ComponentSchema, payload: DragPayload): void;
  /**
   * 缩放结束。
   *
   * 20260917-chenweihua: 必须在这里显式声明，不能省。
   * 未声明的事件不会被 Vue 当作组件事件，而是作为 attrs 透传到根元素（ESDrager），
   * 与根元素上原有的 `@resize-end` 监听合并 —— 结果父组件的处理函数被调用两次，
   * 且其中一次只收到库传出的裸 dragData，拿不到本组件包装的 (node, payload)，
   * 表现为 `payload` 为 undefined、读 `.left` 直接抛异常（本轮 resize 实测踩到）。
   * 同类问题对 dragStart / drag / dragEnd / resizeStart / resize 都不存在 —— 它们都已声明。
   */
  (e: 'resizeEnd', node: ComponentSchema, payload: DragPayload): void;
  (e: 'enterPathEdit', id: string): void;
  /** 双击图片进入裁剪模式（D3-3.18）。带上当前轮播索引，裁剪按图独立记录。20260929-chenweihua */
  (e: 'enterCropEdit', id: string, sourceIndex: number): void;
}>();

/** 预览运行期覆写（showHide/opacity/text…）；编辑器无 provide → null */
const protoOverrides = inject(PROTOTYPE_OVERRIDE_KEY, null);

function runtimeOverride() {
  if (!props.readonly || !protoOverrides?.value) return undefined;
  // 读 tick 建立依赖，动作 patch 后重渲染
  void protoOverrides.value.tick; // eslint-disable-line no-void
  return protoOverrides.value.get(props.node.id);
}

/** changeVariant 覆写优先于文档 props。20260923-chenweihua */
function nodeVariantSource(): unknown {
  return runtimeOverride()?.variant ?? props.node.props?.variant;
}

/** 把自己登记到 DOM 注册表：批量移动需要按 id 直接改其他成员的 style */
const rootRef = ref<ComponentPublicInstance | null>(null);

/** 拖拽中：半透明 + 跟随阴影（Figma 式拖拽反馈）。20260930-chenweihua（面板UI精致化 T7） */
const isDragging = ref(false);

// 业务容器悬停工具条（20261006-chenweihua）
const showBizToolbar = ref(false);
const bizToolbarHover = ref(false);

// 2026-10-07 chenweihua：业务容器「设置/标题」弹窗状态（恢复 design 交互）
const showBizConfigDialog = ref(false);
const bizDialogTab = ref<'settings' | 'title'>('settings');

/** 鼠标进入节点根：显示工具条 */
function handlePointerEnter() {
  if (!isBizNode()) return;
  // 20261215-chenweihua：悬停即预热配置弹窗 chunk（此刻工具条正要出现，用户马上会点「设置」）。
  // 只读态不预热：预览页根本渲染不出工具条，拉这 3.6 MB 纯属浪费——保持 20261014 的收益。
  if (!props.readonly) warmBizConfigDialog(true);
  showBizToolbar.value = true;
}
/** 鼠标离开节点根：延迟隐藏，给移向工具条留窗口 */
function handlePointerLeave() {
  if (!isBizNode()) return;
  setTimeout(() => {
    if (!bizToolbarHover.value) showBizToolbar.value = false;
  }, 120);
}
/** 鼠标移入/移出工具条自身 */
function onBizToolbarEnter() {
  // 20261009-chenweihua：只读态（预览页）不响应悬停。模板已用 v-if 挡住工具条渲染，
  // 这里再守一道——事件处理器不该依赖模板条件才能正确工作。
  if (props.readonly) return;
  bizToolbarHover.value = true;
}
function onBizToolbarLeave() {
  bizToolbarHover.value = false;
  showBizToolbar.value = false;
}

function onBizSettings() {
  // 2026-10-07 chenweihua：恢复 design 弹窗交互，「设置」打开 BizConfigDialog 设置 Tab，不再驱动右栏
  emit('select', props.node.id, false);
  bizDialogTab.value = 'settings';
  nextTick(() => {
    showBizConfigDialog.value = true;
  });
}

function onBizTitle() {
  // 2026-10-07 chenweihua：恢复 design 弹窗交互，「标题」打开 BizConfigDialog 标题 Tab，不再驱动右栏
  emit('select', props.node.id, false);
  bizDialogTab.value = 'title';
  nextTick(() => {
    showBizConfigDialog.value = true;
  });
}

function onBizDelete() {
  confirmStudioDanger({ title: '删除业务容器', content: '确定要删除该业务容器吗？' }).then(ok => {
    if (ok) useDocumentStore().removeComponents([props.node.id]);
  });
}

onMounted(() => {
  const el = rootRef.value?.$el;
  if (el instanceof HTMLElement) nodeRegistry.register(props.node.id, el);
  // 20261215-chenweihua：编辑态下空闲预取配置弹窗 chunk，别等到用户悬停/点击才开始下载。
  // 判据与工具条的 v-if 完全一致（业务节点 + 非只读），预览页不会因此多拉一个字节。
  if (isBizNode() && !props.readonly) warmBizConfigDialog(false);
});

onBeforeUnmount(() => {
  // 必须注销：漏掉这一步，反复进出编辑器会让注册表单调增长
  nodeRegistry.unregister(props.node.id);
});

function onDragStart() {
  if (props.readonly) return;
  isDragging.value = true;
  emit('dragStart', props.node);
}

function onDrag(payload: DragPayload) {
  if (props.readonly) return;
  emit('drag', props.node, payload);
}

function onDragEnd(payload: DragPayload) {
  if (props.readonly) return;
  isDragging.value = false;
  emit('dragEnd', props.node, payload);
}

function onResizeStart(payload: DragPayload) {
  if (props.readonly) return;
  emit('resizeStart', props.node, payload);
}

function onResize(payload: DragPayload) {
  if (props.readonly) return;
  emit('resize', props.node, payload);
}

/**
 * 缩放结束：只发 resizeEnd，不再同时发 transformEnd。
 * 父组件在 resizeEnd 里做吸附收尾并提交几何，两条路都发会让同一次缩放提交两遍。
 */
function onResizeEnd(payload: DragPayload) {
  if (props.readonly) return;
  emit('resizeEnd', props.node, payload);
}

/** 需要显示文案的节点类型。其余按纯色块渲染 */
const TEXTUAL_TYPES = new Set(['text', 'button', 'badge', 'tag', 'sticky', 'comment', 'checkbox', 'radio']);
/**
 * 矩形家族：基础矩形 + 白板 shapeRect/shapeRound。
 * miro 的矩形同样带文字（矩形里可以直接打字），故与文本类同口径参与「渲染文案 / 双击改字」，
 * 只是不进 TEXTUAL_TYPES —— 那是文本组件的集合，矩形本质仍是形状（能力表里也不含 textual）。
 * 20260929-chenweihua
 */
const RECT_TEXT_TYPES = new Set(['rect', 'shapeRect', 'shapeRound']);

defineOptions({ name: 'StudioDomNode' });

/**
 * 业务组件配置弹窗 —— 懒加载（20261014-chenweihua，首访性能优化）。
 *
 * 为什么必须异步化：这个弹窗的静态依赖闭包有 391 个模块 / 3.6 MB，是 DomNode 自身
 * 闭包（423 模块）的九成。里面最重的一条链是「配置面板 → LoginPageViewer → 整个登录页
 * → router → store/modules/route → defaultMenu → MenuIconUploader → iconify-icons-data
 * （181 KB 图标数据）」——也就是说，**预览页首访为了一个只读页面永远不会打开的
 * 弹窗，把整个登录页、路由表和图标数据集全下载了一遍**。
 *
 * 为什么安全：showBizConfigDialog 只有两个写入点（onBizSettings / onBizTitle），
 * 二者都由悬停工具条的「设置」「标题」按钮触发，而该工具条带 `v-if="isBizNode() && !readonly"`
 * 守卫 —— 预览态根本不渲染，DOM 与按钮都不存在，不存在「元素迟到」的可能。
 *
 * 代价只有一处：编辑器里第一次点「设置」会多一个 chunk 的加载，
 * 换预览页首访少 391 个模块请求。这是明确的取舍，不是等价改造。
 * （20261215-chenweihua：这个代价由下面的 warmBizConfigDialog 预热掉，见文件说明。）
 */
const loadBizConfigDialog = () => import('../../components/BizConfigDialog.vue');

/**
 * 20261215-chenweihua：预热弹窗 chunk，把「点设置后等 3.6 MB 下载」挪到用户还没点的时候。
 *
 * <p>异步化的代价在构建版上被放大了：dev 下 chunk 命中本地缓存只要 100~200ms，
 * 构建版要走一次真实 HTTP + 解析求值，用户实测「点了设置要很久才弹出来」。
 * 这里不撤销懒加载（预览态那 391 个模块仍然不下载），只是把加载时机提前：</p>
 * <ul>
 *   <li>挂载后趁空闲预取一次 —— 编辑器里这个弹窗迟早要用，闲时拉掉最划算；</li>
 *   <li>鼠标悬停到业务节点（工具条即将出现）时立刻预取 —— 从悬停到点到「设置」有几百毫秒
 *       人工延迟，够把 chunk 拉完，覆盖「首屏还没闲下来用户就动手」的情况。</li>
 * </ul>
 *
 * <p>两处都只认 {@code readonly=false} 的编辑态，与工具条的渲染条件一致，预览页依旧零额外开销。
 * loader 与 defineAsyncComponent 用的是同一个动态 import 表达式，命中的是同一份模块缓存，
 * 预热过一次，真正打开就是同步的。标志位是模块级的：几百个 DomNode 也只发一次请求。</p>
 */
let bizDialogWarm = false;
function warmBizConfigDialog(now: boolean) {
  if (bizDialogWarm) return;
  if (!now) {
    // 闲时预热不抢首屏带宽；timeout 兜底：一直不闲也终归要拉
    const ric = window.requestIdleCallback;
    if (typeof ric === 'function') {
      ric(() => warmBizConfigDialog(true), { timeout: 4000 });
    } else {
      setTimeout(() => warmBizConfigDialog(true), 3000);
    }
    return;
  }
  bizDialogWarm = true;
  // 预热失败要放行重试（点设置时 defineAsyncComponent 自己会再拉一次），不能让标志位卡死
  loadBizConfigDialog().catch(() => {
    bizDialogWarm = false;
  });
}

const BizConfigDialog = defineAsyncComponent(loadBizConfigDialog);

/**
 * 外观样式 → 行内样式。
 *
 * 映射本身在 `core/paint.ts`：画布背景层、缩略图、预览态都要用同一套规则，
 * 各写一份时「组件上的渐变与画布上的渐变颜色不同」这类问题会极难定位。
 *
 * 这里写成普通函数而不是 computed：节点是普通对象，computed 的依赖不会因字段变化而失效，
 * 会一直返回第一次算出的缓存。普通函数在每次重渲染时重新执行，
 * 配合 `revision` prop 才能让「改外观」立即生效。
 *
 * 形状节点（shape* 的 SVG path 类）特殊处理：CSS background/border 会画出矩形
 * 底色与矩形边框，把 SVG 路径盖住。此时外观由 SVG 的 fill/stroke 承载，
 * 这里只保留透明度与阴影 —— background 改 transparent、border 不输出。
 */
const documentStore = useDocumentStore();

function applyTokenBindings(style: Record<string, string>): Record<string, string> {
  const bindings = props.node.tokenBindings;
  if (!bindings) return style;
  const collections = documentStore.tokenCollections();
  if (collections.length === 0) return style;
  return applyTokenPaintToCss(style, resolveTokenPaint(bindings, collections, documentStore.tokenMode));
}

/**
 * 节点是否设了「盒外」阴影（右侧【效果】分组 → style.shadow）。
 *
 * 为什么要单独问这一次、并落到 class 上：
 * .studio-node 带 contain: layout style paint，paint containment 相当于给节点盒加了一层
 * overflow:clip，它裁掉的是「后代画到盒外的墨迹」；而外阴影正是 .studio-node__body 盒外的
 * box-shadow —— 画在盒内就等于永远被自己的节点盒裁掉。业务节点悬停时 is-biz-toolbar-open
 * 会临时去掉 paint containment，阴影这才冒出来，用户看到的现象就是「【效果】要鼠标经过才生效」。
 * 解法见 studio.css 的 .studio-node.is-shadow-bleed：给真的设了外阴影的节点常态解除 paint。
 *
 * 判定只看 style.shadow 的层数，不复用 visualStyle() 的结果：后者每帧要做 token 覆写与命名
 * 文本样式合并，为拿一个布尔值再算一遍不划算。而 paint.ts 里 body 的 boxShadow 只有两个来源
 * —— style.shadow（盒外，会被裁）与 style.innerShadow 加 inset 前缀（盒内，不受裁切），
 * 文本样式字段表（core/text/styles.ts 的 PAYLOAD_KEYS）不含 shadow，变量覆写
 * （applyTokenPaintToCss）也只处理填充/描边/文本/圆角/间距，所以 style.shadow 就是完备判据。
 * 20261214-chenweihua
 */
function hasOuterShadow(): boolean {
  return (props.node.style?.shadow?.length ?? 0) > 0;
}

// eslint-disable-next-line complexity -- 多节点类型视觉样式聚合（文档 D-11），拆分即改渲染结构。20261007
function visualStyle(): Record<string, string> {
  // 命名文本样式作底，节点 style 覆盖。20260923-chenweihua（P3-T39-02）
  const textStyleId = typeof props.node.props?.textStyleId === 'string' ? props.node.props.textStyleId : undefined;
  const mergedStyle =
    textStyleId && (documentStore.doc?.textStyles?.length ?? 0) > 0
      ? resolveNodeTextStyle(props.node.style, textStyleId, documentStore.doc?.textStyles)
      : props.node.style;
  const style = applyTokenBindings(
    nodeVisualStyle({
      style: mergedStyle,
      radius: props.node.radius,
      opacity: props.node.opacity
    })
  );
  if (props.node.type === 'ellipse') {
    // 有弧参数时走 SVG path，不再用 CSS 整圆。20260924-chenweihua（D3.15）
    if (readEllipseArc(props.node.props).legacy) style.borderRadius = '50%';
  }
  if (props.node.type === 'comment') {
    const radius = typeof props.node.radius === 'number' ? props.node.radius : 8;
    style.clipPath = commentClipPath(props.node.width, props.node.height, radius);
    // 尾角占底部，文案略上移。20260920-chenweihua
    style.paddingBottom = '14px';
    style.boxSizing = 'border-box';
    if (readAuthor(props.node.props?.author)) {
      style.paddingTop = '18px';
    }
  }
  if (props.node.type === 'sticky' && readAuthor(props.node.props?.author)) {
    style.paddingBottom = '18px';
    style.boxSizing = 'border-box';
  }
  if (props.node.type === 'frame' && readFrameShowLabel(props.node.props?.showLabel)) {
    style.overflow = 'visible';
  }
  if (props.node.type === 'button') {
    const size = readControlSize(props.node.props?.size);
    const pad = CONTROL_SIZE[size];
    const shape = readButtonShape(props.node.props?.shape);
    const ghost = readBool(props.node.props?.ghost, false);
    const tone = readButtonTone(props.node.props?.tone);
    style.padding = `${pad.padV}px ${pad.padH}px`;
    style.gap = '6px';
    style.boxSizing = 'border-box';
    style.display = 'flex';
    style.alignItems = 'center';
    style.justifyContent = 'center';
    if (readButtonIconPlacement(props.node.props?.iconPlacement) === 'right') {
      style.flexDirection = 'row-reverse';
    } else {
      style.flexDirection = 'row';
    }
    if (readBool(props.node.props?.block, false)) {
      style.width = '100%';
    }
    if (shape === 'circle') {
      style.borderRadius = '50%';
      style.padding = `${pad.padV}px`;
    } else if (shape === 'round') {
      style.borderRadius = `${Math.max(props.node.height, pad.height) / 2}px`;
    }
    if (tone === 'dashed') {
      style.borderStyle = 'dashed';
    }
    if (ghost) {
      const g = buttonGhostChrome(tone);
      style.background = 'transparent';
      style.color = g.color;
      if (g.stroke) {
        style.borderWidth = `${g.stroke.width}px`;
        style.borderColor = g.stroke.color;
        style.borderStyle = tone === 'dashed' ? 'dashed' : 'solid';
      } else {
        delete style.borderWidth;
        delete style.borderStyle;
        delete style.borderColor;
      }
    }
    if (readBool(props.node.props?.disabled, false)) style.opacity = '0.45';
  }
  if (props.node.type === 'card') {
    // 边框/悬停阴影档：专属开关压过外观组描边与阴影。20260922-chenweihua
    if (!readCardBordered(props.node.props?.bordered)) {
      delete style.borderWidth;
      delete style.borderStyle;
      delete style.borderColor;
    }
    if (readCardHoverable(props.node.props?.hoverable)) {
      style.boxShadow = '0 12px 28px rgb(15 23 42 / 16%)';
    }
  }
  if (props.node.type === 'badge') {
    const variant = readBadgeVariant(nodeVariantSource());
    if (variant === 'dot' || (variant === 'count' && readBadgeCount(props.node.props?.count) <= 0)) {
      style.background = 'transparent';
      delete style.borderWidth;
      delete style.borderStyle;
      delete style.borderColor;
    }
  }
  // 路径、线段、表单控件自己画填充描边，清掉矩形 CSS 底
  if (!isPathNode() && !isChromeNode() && props.node.type !== 'vector') return style;
  style.background = 'transparent';
  delete style.borderWidth;
  delete style.borderStyle;
  delete style.borderColor;
  return style;
}

function isPathNode(): boolean {
  if (isShape() || props.node.type === 'polygon' || props.node.type === 'star') return true;
  // 椭圆写过弧参数后走 path。20260924-chenweihua（D3.15）
  if (props.node.type === 'ellipse' && !readEllipseArc(props.node.props).legacy) return true;
  return false;
}

/** 20261227-chenweihua（STUDIO-AI-02-B1-WP2）：B1 Naive UI 常用组件走独立渲染器分支 */
function isBasicUiNode(): boolean {
  return isBasicUiType(props.node.type);
}

/** 20261227-chenweihua（STUDIO-AI-02-B2-WP3）：B2 Naive UI 缺件走独立渲染器分支 */
function isB2UiNode(): boolean {
  return isB2UiType(props.node.type);
}

/**
 * 需要清掉节点盒背景 / 描边的类型。
 *
 * 20261216-chenweihua（容器外观统一交给右侧【样式】面板）：原先这里把 15 类「自绘外壳」的类型
 * 一律清底，导致 tabs / nav / checkbox / radio / icon 在面板里配了背景、描边，画布上毫无反应
 * ——面板显示有值但渲染拿不到，属于死配置。按新约定只保留「style.fill 已被解释成组件自身配色」
 * 的类型，其余全部交还给节点样式：
 *   line / divider   —— 组件本身就是那条线，没有容器概念
 *   progress         —— fill 即轨道色（trackFill）
 *   switch           —— 胶囊轨道自带配色，再铺一层只会露边
 *   image / avatar   —— fill 即媒体 / 占位底色（trackFill）
 *   tag              —— fill 即标签底色（--tag-bg），铺到容器上会把整组染色
 *   input / textarea / select —— fill 即控件本体底色（formControlStyle）
 * 放开的是 checkbox / radio / icon / tabs / nav 这 5 类盒子型元件；它们内部的自绘轨道
 * （分段页签、按钮式选项组）另见 shellBg —— 节点没配填充才兜底，配了就让面板的颜色透出来。
 */
function isChromeNode(): boolean {
  return (
    props.node.type === 'line' ||
    props.node.type === 'divider' ||
    props.node.type === 'progress' ||
    props.node.type === 'input' ||
    props.node.type === 'textarea' ||
    props.node.type === 'select' ||
    props.node.type === 'switch' ||
    props.node.type === 'image' ||
    props.node.type === 'avatar' ||
    props.node.type === 'tag'
  );
}

/**
 * 盒子型元件内部那层铺满节点盒的外壳（导航条、分段页签轨道、按钮式选项组轨道）的兜底色。
 * 节点配了容器填充就返回空对象 —— body 上的面板底色会直接透出来；没配才补一层中性色，
 * 否则分段 / 按钮式控件会丢轨道形状，看着像没渲染。
 */
function shellBg(fallback: string): Record<string, string> {
  const fill = shapeFill();
  return fill === 'transparent' || fill === '' ? { background: fallback } : {};
}

/** 导航条外壳底色：浅色兜白、深色主题兜深灰，两者都在节点配了填充时让位给【样式】面板 */
function navShellStyle(): Record<string, string> {
  const c = navChrome();
  if (!c) return {};
  return shellBg(c.theme === 'dark' ? '#111827' : '#ffffff');
}

/** 分段（segment）页签的轨道底色；其它形态的页签本来就没有底板，不兜色 */
function tabsShellStyle(): Record<string, string> {
  return tabsChrome()?.variant === 'segment' ? shellBg('#f3f4f6') : {};
}

function isCheckControl(): boolean {
  return props.node.type === 'checkbox' || props.node.type === 'radio';
}

/** 文本节点出厂占位，只有正在输入或已换成用户文字时才不显示。20260920-chenweihua */
function isTextPlaceholder(value: string): boolean {
  if (props.node.type !== 'text') return false;
  return value === '' || value === '文本内容' || value === '文字内容';
}

function rawText(): string {
  const value = props.node.props?.text ?? props.node.props?.placeholder ?? props.node.props?.title;
  return typeof value === 'string' ? value : '';
}

/** 节点文案。与 visualStyle 同理写成普通函数，保证改 props.text 后立即反映 */
function textContent(): string {
  // 预览 setText 覆写优先。
  //
  // 例外：预览态「值型控件」input/textarea/select/date/rate/slider 的 override.text
  // 存的是用户敲进真控件的值，不是节点文案。这里若照常返回，节点会在
  // .studio-node__body 里额外长出一个 .studio-node__text span，与输入框成为兄弟；
  // 而 body 是 flex 行、两个子项都 flex:0 1 auto，于是打字后二者按比例一起收缩 ——
  // 表现为「输入框宽度塌掉 + 文字跑到框外面」（实测 256px → 124.97px）。
  // 控件的值另有 liveValue() 读同一个 override.text 渲染进控件内部，文案这边必须跳过。
  //
  // checkbox/radio/switch 刻意不在守卫内：它们的覆写是 checked/选中索引而非文案，
  // 且模板已用 !isCheckControl() 抑制文案 span，保持原行为零变化。20261028-chenweihua
  if (!isLiveValueControl()) {
    const ovText = runtimeOverride()?.text;
    if (typeof ovText === 'string') return ovText;
  }
  if (props.node.type === 'badge') {
    const variant = readBadgeVariant(nodeVariantSource());
    if (variant === 'dot') return '';
    if (variant === 'count') {
      return badgeCountText(readBadgeCount(props.node.props?.count), readBadgeOverflow(props.node.props?.overflow));
    }
  }
  // 白板参数化形状也允许携带文本（miro 的 shape 均支持文字），
  // 文本渲染在形状路径之上、居中显示；矩形家族同口径。20260929-chenweihua
  const textual = TEXTUAL_TYPES.has(props.node.type) || isShape() || RECT_TEXT_TYPES.has(props.node.type);
  if (!textual) return '';
  const value = rawText();
  if (isTextPlaceholder(value)) return '文字内容';
  return value;
}

function buttonIconClass(): string {
  if (props.node.type !== 'button') return '';
  if (readBool(props.node.props?.loading, false)) return '';
  const id = readButtonIcon(props.node.props?.icon);
  return findIcon(id)?.className ?? '';
}

function buttonIsLoading(): boolean {
  return props.node.type === 'button' && readBool(props.node.props?.loading, false);
}

function tagView(): {
  mode: string;
  active: number;
  items: { text: string; closable: boolean }[];
  bordered: boolean;
  style: Record<string, string>;
} | null {
  if (props.node.type !== 'tag') return null;
  const items = readTagItems(props.node.props);
  const fill = props.node.style?.fill;
  const bg = fill && fill.type === 'solid' ? fill.color : '#dbeafe';
  const color = props.node.style?.color ?? '#1d4ed8';
  const radius = typeof props.node.radius === 'number' ? props.node.radius : 4;
  const size = readTagSize(props.node.props?.size);
  const metrics = TAG_SIZE[size];
  const bordered = readTagBordered(props.node.props?.bordered);
  return {
    mode: readTagMode(props.node.props?.mode),
    active: readTagActive(props.node.props?.active, items.length),
    items,
    bordered,
    style: {
      '--tag-bg': bordered ? 'transparent' : bg,
      '--tag-color': color,
      '--tag-radius': `${radius}px`,
      '--tag-size': `${metrics.fontSize}px`,
      '--tag-pad-h': `${metrics.padH}px`
    }
  };
}

function badgeIsDot(): boolean {
  return props.node.type === 'badge' && readBadgeVariant(nodeVariantSource()) === 'dot';
}

function badgeHidden(): boolean {
  return (
    props.node.type === 'badge' &&
    readBadgeVariant(nodeVariantSource()) === 'count' &&
    readBadgeCount(props.node.props?.count) <= 0
  );
}

function badgeDotStyle(): Record<string, string> {
  const fill = props.node.style?.fill;
  const color = fill && fill.type === 'solid' ? fill.color : '#ef4444';
  return { background: color, ...badgeOffsetStyle() };
}

/** 圆点/数字相对节点中心偏移。20260922-chenweihua */
function badgeOffsetStyle(): Record<string, string> {
  if (props.node.type !== 'badge') return {};
  const x = readBadgeOffset(props.node.props?.offsetX);
  const y = readBadgeOffset(props.node.props?.offsetY);
  if (x === 0 && y === 0) return {};
  return { transform: `translate(${x}px, ${y}px)` };
}

// 双击内联编辑文本

/** 编辑中：显示居中 textarea 覆盖层，blur 提交、Esc 取消（blur 与 Esc 竞态见 cancelEditing） */
const editingText = ref(false);
const textDraft = ref('');
/**
 * 编辑态 hug 预览尺寸：只改 ESDrager 宽高，不写 store（避免每键入一条撤销）。
 * blur 提交 text 后 reflow 落盘。文档 10 §6.11.4。20260922-chenweihua
 */
const editHugBox = ref<{ width: number; height: number } | null>(null);
/** 表格单元格编辑：null = 未编 */
const editingCell = ref<{ row: number; col: number } | null>(null);
const cellDraft = ref('');
/** 按 Esc 后 textarea 随之失焦，blur 处理器要用这个标志区分「取消」与「正常失焦提交」 */
let cancelledByEsc = false;
/** IME 组合门闩：组合期不写 store，失焦延后到 compositionend。P1-T26-06。20260922-chenweihua */
const imeGate = createImeEditGate();
const textAreaRef = ref<HTMLTextAreaElement | null>(null);
const cellInputRef = ref<HTMLInputElement | null>(null);

/** 哪些类型允许双击输入文字：文本类组件 + 白板参数化形状 + 矩形家族（miro 的形状都带文字） */
function canEditText(): boolean {
  if (props.dragBlocked || props.node.locked) return false;
  if (props.node.type === 'badge' && readBadgeVariant(nodeVariantSource()) !== 'text') return false;
  // 标签、多选项勾选类文案在专属面板改，不在画布双击
  if (props.node.type === 'tag') return false;
  if (isCheckControl() && readCheckOptions(props.node.props).length > 1) return false;
  return TEXTUAL_TYPES.has(props.node.type) || isShape() || RECT_TEXT_TYPES.has(props.node.type);
}

/** 拖列宽中的草稿；松手再写 store。20260921-chenweihua */
const draftColWidths = ref<number[] | null>(null);
let colResizeCleanup: (() => void) | null = null;

/**
 * 同一 revision、同一格子引用、同一列宽草稿只算一帧。
 * 不用 computed：节点是普通对象，字段变化靠 revision 推进重渲染。
 * 20260921-chenweihua
 */
let tableFrameCache: {
  revision: number;
  cells: unknown;
  merges: unknown;
  colWidths: unknown;
  header: unknown;
  draft: number[] | null;
  frame: TableFrame;
} | null = null;

function tableFrame(): TableFrame {
  const draft = draftColWidths.value;
  const nodeProps = props.node.props;
  const hit = tableFrameCache;
  if (
    hit &&
    hit.revision === props.revision &&
    hit.cells === props.node.cells &&
    hit.merges === nodeProps?.merges &&
    hit.colWidths === nodeProps?.colWidths &&
    hit.header === nodeProps?.header &&
    hit.draft === draft
  ) {
    return hit.frame;
  }
  const frame = buildTableFrame(props.node.cells, nodeProps, draft);
  tableFrameCache = {
    revision: props.revision,
    cells: props.node.cells,
    merges: nodeProps?.merges,
    colWidths: nodeProps?.colWidths,
    header: nodeProps?.header,
    draft,
    frame
  };
  return frame;
}

function tableGrid() {
  return tableFrame().grid;
}

function tableHeaderOn(): boolean {
  return tableFrame().header;
}

function tableCellRole(row: number, col: number) {
  const frame = tableFrame();
  const cols = frame.grid[0]?.length ?? 1;
  const bind = frame.binds[row * cols + col];
  if (!bind) return { kind: 'covered' as const };
  if (bind.rowspan || bind.colspan) return { kind: 'anchor' as const, rs: bind.rowspan ?? 1, cs: bind.colspan ?? 1 };
  return { kind: 'normal' as const };
}

/** 画布 td 属性；covered 返回 null 表示不渲染。 */
function tableTdBind(row: number, col: number): { rowspan?: number; colspan?: number } | null {
  const frame = tableFrame();
  const cols = frame.grid[0]?.length ?? 1;
  return frame.binds[row * cols + col] ?? null;
}

function tableColWidths(): number[] {
  return tableFrame().widths;
}

function colHandleLeft(border: number): string {
  return tableFrame().handleLeft[border] ?? '0%';
}

/** 列缝下标 0..n-2，供模板 v-for。 */
function tableColBorders(): number[] {
  return tableFrame().borders;
}

function onColResizeDown(border: number, event: PointerEvent) {
  if (props.readonly || props.dragBlocked || props.node.locked || !props.selected || props.node.type !== 'table')
    return;
  if (event.button !== 0) return;
  event.stopPropagation();
  event.preventDefault();
  const startX = event.clientX;
  const startWidths = tableColWidths().slice();
  const tableW = Math.max(8, props.node.width);
  const zoom = Math.max(0.01, props.zoom);
  draftColWidths.value = startWidths;

  const onMove = (move: PointerEvent) => {
    const delta = (move.clientX - startX) / zoom / tableW;
    draftColWidths.value = dragColWidths(startWidths, border, delta);
  };
  const onUp = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    colResizeCleanup = null;
    const next = draftColWidths.value;
    draftColWidths.value = null;
    if (next) documentStore.setNodeColWidths([props.node.id], next);
  };
  colResizeCleanup?.();
  colResizeCleanup = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
}

onBeforeUnmount(() => {
  colResizeCleanup?.();
  colResizeCleanup = null;
});

function startCellEdit(row: number, col: number) {
  if (props.readonly || props.dragBlocked || props.node.locked || props.node.type !== 'table') return;
  if (tableCellRole(row, col).kind === 'covered') return;
  const grid = tableGrid();
  cellDraft.value = grid[row]?.[col] ?? '';
  editingCell.value = { row, col };
  cancelledByEsc = false;
  // eslint-disable-next-line no-void -- nextTick 聚焦不等待
  void nextTick(() => {
    cellInputRef.value?.focus();
    cellInputRef.value?.select();
  });
}

function onCellInput(event: Event) {
  cellDraft.value = (event.target as HTMLInputElement).value;
}

function commitCellEdit() {
  if (props.readonly) {
    editingCell.value = null;
    return;
  }
  if (cancelledByEsc) {
    cancelledByEsc = false;
    return;
  }
  const slot = editingCell.value;
  if (!slot) return;
  const next = setCell(tableGrid(), slot.row, slot.col, cellDraft.value);
  const prev = tableGrid();
  if (next[slot.row][slot.col] !== prev[slot.row][slot.col]) {
    documentStore.setNodeCells([props.node.id], next);
  }
  editingCell.value = null;
}

/** Esc：回滚单元格草稿、退出编辑；置 cancelledByEsc 防 blur 处理器重复提交 */
function cancelCellEdit() {
  cancelledByEsc = true;
  editingCell.value = null;
}

function startTextEdit() {
  if (props.readonly) return;
  const stored = rawText();
  textDraft.value = isTextPlaceholder(stored) ? '' : stored;
  editingText.value = true;
  cancelledByEsc = false;
  imeReset(imeGate);
  syncEditHugBox();
  // eslint-disable-next-line no-void -- nextTick 聚焦不等待
  void nextTick(() => {
    const el = textAreaRef.value;
    if (el) {
      el.focus();
      el.select();
      syncTextCaretFromTextarea(props.node.id, el);
    }
  });
}

function onDblClick() {
  if (props.readonly) return;
  // 图片：双击进入非破坏式裁剪（D3-3.18）；carouselIndex 定位当前图
  if (props.node.type === 'image') {
    if (props.node.locked) return;
    emit('enterCropEdit', props.node.id, carouselIndex.value); // eslint-disable-line @typescript-eslint/no-use-before-define -- 事件回调运行时才访问，setup 已完成初始化
    return;
  }
  if (props.node.type === 'vector' && !props.dragBlocked && !props.node.locked) {
    emit('enterPathEdit', props.node.id);
    return;
  }
  // 文本类 / 白板形状：内联改字优先
  if (canEditText()) {
    startTextEdit();
    return;
  }
  // 设计类可转曲图形：双击直接转曲（文档 20 一期：无确认框）
  if (props.node.type !== 'vector' && canConvertToVector(props.node)) {
    documentStore.convertToVector([props.node.id]);
  }
}

/** 按草稿量测 hug 预览盒；非 hug 或未编辑时清空。20260922-chenweihua */
function syncEditHugBox() {
  if (!editingText.value) {
    editHugBox.value = null;
    return;
  }
  const hugH = props.node.sizeH === 'hug';
  const hugV = props.node.sizeV === 'hug';
  if (!hugH && !hugV) {
    editHugBox.value = null;
    return;
  }
  const style = props.node.style ?? {};
  const result = wrapCached({
    text: textDraft.value.length > 0 ? textDraft.value : ' ',
    style: {
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      fontStyle: style.fontStyle,
      lineHeight: style.lineHeight,
      letterSpacing: style.letterSpacing
    },
    maxWidth: hugH ? undefined : props.node.width
  });
  editHugBox.value = {
    width: Math.max(8, hugH ? result.width : props.node.width),
    height: Math.max(8, hugV ? result.height : props.node.height)
  };
}

/** 键盘输入实时同步草稿；Enter 默认换行（多行文本），点外部 blur 提交 */
function onEditInput(event: Event) {
  const el = event.target as HTMLTextAreaElement;
  textDraft.value = el.value;
  syncTextCaretFromTextarea(props.node.id, el);
  syncEditHugBox();
}

function onEditSelect(event: Event) {
  syncTextCaretFromTextarea(props.node.id, event.target as HTMLTextAreaElement);
}

/** Esc：回滚草稿、退出编辑；置 cancelledByEsc 防 blur 处理器重复提交 */
function cancelEditing() {
  cancelledByEsc = true;
  imeCancel(imeGate);
  editingText.value = false;
  editHugBox.value = null;
  clearTextCaretRange(props.node.id);
}

function onCompositionStart() {
  imeComposeStart(imeGate);
}

function onCompositionEnd(event: CompositionEvent) {
  textDraft.value = (event.target as HTMLTextAreaElement).value;
  syncEditHugBox();
  if (imeComposeEnd(imeGate)) commitEditing();
}

/** 失焦提交：有变化才写 store；IME 组合中延后到 compositionend。P1-T26-06 */
function commitEditing() {
  if (props.readonly) {
    editingText.value = false;
    editHugBox.value = null;
    return;
  }
  if (imeRequestCommit(imeGate) === 'defer') return;
  if (cancelledByEsc) {
    cancelledByEsc = false;
    return;
  }
  const value = textDraft.value;
  const stored = rawText();
  if (isTextPlaceholder(stored) && value === '') {
    if (stored !== '文字内容') {
      documentStore.setNodeProps([props.node.id], { text: '文字内容' });
    }
    editingText.value = false;
    editHugBox.value = null;
    return;
  }
  if (value !== stored) {
    documentStore.setNodeProps([props.node.id], { text: value });
  }
  editingText.value = false;
  editHugBox.value = null;
}

function commitByChord() {
  if (imeGate.composing) return;
  const el = textAreaRef.value;
  el?.blur();
  commitEditing();
}

watch(textEditRequest, request => {
  if (props.readonly) return;
  if (!request || request.id !== props.node.id || !canEditText() || editingText.value) return;
  startTextEdit();
});

function textOverflowMode() {
  return resolveTextOverflow(props.node.style?.textOverflow);
}

/**
 * 文本盒 CSS class。
 * is-hug-wrap 仅自动高度（定宽折行）：自动宽度是单行量测，保持 nowrap。
 * 20260922-chenweihua
 */
function textSpanClass(): Record<string, boolean> {
  const mode = textOverflowMode();
  const baseline = props.node.props?.baseline;
  const hugH = props.node.sizeH === 'hug';
  const hugV = props.node.sizeV === 'hug';
  const hugAny = hugH || hugV;
  return {
    'is-hug-wrap': hugV && !hugH,
    'is-wrap': !hugAny && mode === 'wrap',
    'is-cut': !hugAny && mode === 'cut',
    'is-visible': !hugAny && mode === 'visible',
    'is-ellipsis-middle': !hugAny && mode === 'middle',
    'is-justify': props.node.style?.textAlign === 'justify',
    'is-super': baseline === 'super',
    'is-sub': baseline === 'sub'
  };
}

function paraBlocks(): string[] {
  const gap = props.node.style?.paragraphSpacing ?? 0;
  const text = textContent();
  if (gap <= 0 || !text.includes('\n\n')) return [];
  return text.split(/\n\n/);
}

/** 区间样式分段；无 runs 时返回空（走纯文本分支）。20260923-chenweihua（P3-T39-02） */
function richSegments(): { key: string; text: string; style: Record<string, string>; href?: string }[] {
  const text = textContent();
  if (!text) return [];
  const runs = readTextRuns(props.node.props?.runs, text.length);
  if (runs.length === 0) return [];
  const base = props.node.style ?? {};
  const textStyleId = typeof props.node.props?.textStyleId === 'string' ? props.node.props.textStyleId : undefined;
  const merged =
    textStyleId && (documentStore.doc?.textStyles?.length ?? 0) > 0
      ? resolveNodeTextStyle(base, textStyleId, documentStore.doc?.textStyles)
      : base;
  return textToSegments(text, runs).map((seg, i) => {
    const v = resolveSpanVisual(merged, seg.style);
    const css: Record<string, string> = {
      fontFamily: cssFontFamily(v.fontFamily),
      fontSize: `${v.fontSize}px`,
      fontWeight: String(v.fontWeight),
      fontStyle: v.fontStyle,
      color: v.color,
      letterSpacing: `${v.letterSpacing}px`
    };
    if (v.textDecoration && v.textDecoration !== 'none') css.textDecoration = v.textDecoration;
    if (v.href) {
      css.textDecoration = css.textDecoration ? `${css.textDecoration} underline` : 'underline';
      css.cursor = 'pointer';
    }
    return { key: `${seg.start}-${i}`, text: seg.text, style: css, href: v.href };
  });
}

function textHalves(): { start: string; end: string } {
  return splitMiddleEllipsis(textContent());
}

function paraStyle(index: number): Record<string, string> | undefined {
  if (index === 0) return undefined;
  const gap = props.node.style?.paragraphSpacing ?? 0;
  return gap > 0 ? { marginTop: `${gap}px` } : undefined;
}

/**
 * 编辑浮层的垂直居中内边距。
 * 渲染态文本由 .studio-node__body 的 flex 居中，而 textarea 的内文只能自顶向下排版，
 * 铺满节点时文字会贴顶、与双击前的画面错位（便签这类高盒最明显）。
 * 这里按「盒高 − 文本块高」的一半做 padding-top，把文本块压回中线，与渲染态一致。
 * 盒高取 hug 预览盒（编辑中随草稿变）或节点自身高；文本块高沿用 wrapCached（与 hug 量测同源）。
 * 20260929-chenweihua
 */
function editorPadTop(): number {
  // 与 .studio-node__editor 的上下内边距同值：文本超出盒子时退化为常规顶排版
  const PAD = 4;
  if (!editingText.value) return PAD;
  const boxH = editHugBox.value?.height ?? props.node.height;
  const boxW = editHugBox.value?.width ?? props.node.width;
  const s = props.node.style ?? {};
  const textH = wrapCached({
    // 空文本按一个空格量：行数 1，避免除以零式的抖动
    text: textDraft.value.length > 0 ? textDraft.value : ' ',
    style: {
      fontFamily: s.fontFamily,
      fontSize: s.fontSize,
      fontWeight: s.fontWeight,
      fontStyle: s.fontStyle,
      lineHeight: s.lineHeight,
      letterSpacing: s.letterSpacing
    },
    // 折行宽度对齐 textarea 的内容宽（左右各 6px 内边距），保证行数与编辑框内一致
    maxWidth: Math.max(1, boxW - 12)
  }).height;
  return Math.max(PAD, Math.round((boxH - textH) / 2));
}

/** 编辑浮层样式：透明底 + 继承节点文本样式，输入时所见即所得 */
function textEditStyle(): Record<string, string> {
  const s = props.node.style ?? {};
  return {
    fontFamily: cssFontFamily(s.fontFamily ?? DEFAULT_TEXT_FONT),
    fontSize: `${s.fontSize ?? 14}px`,
    fontWeight: String(s.fontWeight ?? 400),
    fontStyle: s.fontStyle ?? 'normal',
    lineHeight: String(s.lineHeight ?? 1.5),
    letterSpacing: `${s.letterSpacing ?? 0}px`,
    textAlign: s.textAlign ?? 'center',
    color: s.color ?? '#1e1e1e'
  };
}

/**
 * 画笔折线：points 是 [x0, y0, x1, y1, …] 的扁平数组，全部相对节点原点。
 * 由 CanvasDom 的画笔拖拽生成，这里只负责把轨迹画出来。
 */
function penPointsAttr(): string {
  return (props.node.points ?? []).join(' ');
}

/**
 * 画笔压感分段（D3-3.22）：props.pressure 与点一一对应时，
 * 按连续同宽段切成多个 polyline（每段固定 stroke-width），形成粗细变化；
 * 无/非法压力返回 null，走原单条 polyline 渲染（旧数据兼容）。
 * 段宽量化 0.5px，相邻细节差小于半步长自然合并，段数受控。20260930-chenweihua
 */
function penSegments(): { pts: string; width: number }[] | null {
  const node = props.node;
  const points = node.points;
  if (!points || points.length < 4) return null;
  const pointCount = points.length / 2;
  const pressures = readPenPressures(node.props?.pressure, pointCount);
  if (!pressures) return null;
  const segs = buildPenWidthSegments(pressures, vectorStrokeWidth());
  if (!segs) return null;
  return segs.map(seg => {
    const coords: string[] = [];
    for (let i = 0; i < seg.count; i += 1) {
      const idx = (seg.start + i) * 2;
      coords.push(`${points[idx]!},${points[idx + 1]!}`);
    }
    // 单点段（count===1）：SVG polyline 单点不渲染会导致笔画断缺；
    // 重复一次成零长线段，配合 stroke-linecap=round 画成圆点，与 canvas2d 的 arc 口径一致。20261001-chenweihua
    if (seg.count === 1) coords.push(coords[0]!);
    return { pts: coords.join(' '), width: seg.width };
  });
}

/** 连线锚点：from/to 相对节点原点；缺省时退化为「左上角 → 右下角」 */
function connAnchor(): { from: { x: number; y: number }; to: { x: number; y: number } } {
  const node = props.node;
  return {
    from: { x: node.from?.x ?? 0, y: node.from?.y ?? 0 },
    to: { x: node.to?.x ?? node.width, y: node.to?.y ?? node.height }
  };
}

/** 矢量描边。样式缺失时给中性默认值 —— 画笔/连线是纯描边对象，没有描边就什么都看不见 */
function vectorStroke(): string {
  return props.node.style?.stroke?.color ?? '#1e1e1e';
}

function vectorStrokeWidth(): number {
  return props.node.style?.stroke?.width ?? 2;
}

/**
 * 白板参数化形状：当前节点类型是否走 SVG path 渲染。
 * 与 shapePath 模块约定一致：shapeRect / shapeRound 由 CSS border-radius 处理，
 * 其余 14 种形状一律由 <path> 绘制，否则会退化成矩形色块。
 */
function isShape(): boolean {
  return isShapePathType(props.node.type);
}

/**
 * 2026-10-06 chenweihua
 * 判定当前节点是否为业务组件类型。
 * 统一前缀 `biz-`，与 schema.ts 的 ComponentType 注册对齐。
 */
function isBizNode(): boolean {
  return typeof props.node.type === 'string' && props.node.type.startsWith('biz-');
}

/**
 * 2026-10-08 chenweihua
 * 为 BusinessContainerViewer 构造 config 对象。
 * 节点 type 为 `biz-<name>`，config.type 取 `<name>` 供 viewerMap 分发。
 * 关键：通过 documentStore.componentById 读取节点，建立对 store 的响应式依赖。
 * setNodeProps 修改节点后 componentById 会重算，bizConfig 随之更新，画布实时刷新。
 * 不能直接用 props.node.props.config，因为 props.node 是普通对象，Vue 无法追踪其内部属性变更。
 */
const bizConfig = computed((): BusinessComponentConfig => {
  const live = documentStore.componentById.get(props.node.id) ?? props.node;
  const raw = live.type;
  const name = typeof raw === 'string' && raw.startsWith('biz-') ? raw.slice(4) : '';
  return (live.props?.config as BusinessComponentConfig) ?? { type: name as any };
});

/**
 * 20261013-chenweihua：向子树注入运行时上下文。
 *
 * 背景：74 个 biz Viewer 此前只能靠 props 拿值，拿不到 nodeId / 页 id / 运行模式，
 * 想做「点击写回运行时」「读本页数据源」都得改上游签名（一次要动 DomNode +
 * BusinessContainerViewer + 目标组件三处）。改成 provide/inject 后，
 * 环境相关能力由祖先注入，组件保持纯渲染。
 *
 * 为什么 provide 而不是继续加 props：DomNode 每个节点都渲染一次，
 * props 是逐层透传的必然产物；而这里的值对 74 个组件是同一份，
 * 属于「上下文」而非「参数」，provide 才是它对应的语义。
 *
 * 只对业务组件所在子树有意义，因此包在单独的计算里，
 * 非业务节点不会白白多出一个 provider。
 */
const bizRuntimeContext = computed<StudioRuntimeContext>(() => ({
  mode: props.readonly ? 'preview' : 'editor',
  // interactive 语义是「是否预览态」（见下方模板处注释），不要写成 !readonly
  interactive: Boolean(props.readonly),
  pageId: documentStore.doc?.currentPageId ?? '',
  nodeId: props.node.id,
  node: props.node
}));

// InjectionKey 标注为纯上下文，但本组件实际提供响应式 ComputedRef（消费方用 unref 兼容）；
// context.ts 不在本分区改动范围，边界处保持运行时对象不变，仅做类型收敛。
provide(STUDIO_RUNTIME_KEY, bizRuntimeContext as unknown as StudioRuntimeContext);

/** 形状的 SVG path d 字符串；节点尺寸异常时返回 null（模板按 v-if 跳过） */
function shapeD(): string | null {
  const node = props.node;
  if (node.type === 'polygon') {
    return polygonPath(node.width, node.height, readSides(node.props?.sides), readPolygonRotate(node.props?.rotate));
  }
  if (node.type === 'star') {
    return starPath(node.width, node.height, readPoints(node.props?.points), readInnerRatio(node.props?.innerRatio));
  }
  if (node.type === 'shapeStar') {
    const star = readShapeStar(node.props);
    if (!star.legacy) return starPath(node.width, node.height, star.points, star.innerRatio);
  }
  // 椭圆弧/扇形。20260924-chenweihua（D3.15）
  if (node.type === 'ellipse') {
    const arc = readEllipseArc(node.props);
    if (arc.legacy) return null;
    return ellipseArcPath(node.width, node.height, arc.startAngle, arc.endAngle, arc.innerRatio);
  }
  if (node.type === 'shapeEllipse') {
    const arc = readEllipseArc(node.props);
    if (!arc.legacy) {
      return shapePathD(node.type, node.width, node.height, {
        ellipseArc: {
          startAngle: arc.startAngle,
          endAngle: arc.endAngle,
          innerRatio: arc.innerRatio
        }
      });
    }
  }
  if (!isShape()) return null;
  return shapePathD(node.type, node.width, node.height, {
    arrowDirection: node.type === 'shapeArrow' ? readArrowDirection(node.props?.direction) : undefined
  });
}

function lineFigure() {
  const node = props.node;
  return lineDraw(
    node.width,
    node.height,
    vectorStrokeWidth(),
    readDash(node.props?.dash),
    readLineCap(node.props?.startCap, 'none'),
    readLineCap(node.props?.endCap, 'none'),
    false
  );
}

function dividerText(): string {
  return readDividerText(props.node.props?.text);
}

function dividerVertical(): boolean {
  return readDividerDirection(props.node.props?.direction) === 'vertical';
}

function dividerPlain(): boolean {
  return readDividerPlain(props.node.props?.plain);
}

/** 分割线文字间隙：比例留白优先，否则默认 8。20260922-chenweihua */
function dividerGapPx(): number {
  const margin = readDividerOrientationMargin(props.node.props?.orientationMargin);
  if (margin <= 0) return 8;
  const axis = dividerVertical() ? props.node.height : props.node.width;
  return Math.max(2, Math.round(axis * margin));
}

function dividerLineStyle(): Record<string, string> {
  const width = Math.max(1, vectorStrokeWidth());
  const color = vectorStroke();
  const dashed = readDash(props.node.props?.dash) === 'dashed';
  const size = Math.max(4, width * 3);
  const gap = Math.max(3, width * 2);
  const vertical = dividerVertical();
  const background = dashed
    ? `repeating-linear-gradient(${vertical ? 'to bottom' : 'to right'}, ${color} 0 ${size}px, transparent ${size}px ${size + gap}px)`
    : color;
  if (vertical) return { width: `${width}px`, flex: '1', background };
  return { height: `${width}px`, flex: '1', background };
}

function dividerBoxStyle(): Record<string, string> {
  return { gap: `${dividerGapPx()}px` };
}

/** 画框名条：框外上方，仅编辑态。20260922-chenweihua */
function frameLabelChrome(): string | null {
  if (props.node.type !== 'frame') return null;
  if (!readFrameShowLabel(props.node.props?.showLabel)) return null;
  const name = typeof props.node.name === 'string' ? props.node.name.trim() : '';
  return name || '画框';
}

/** 便签/评论作者。20260922-chenweihua */
function authorChrome(): { text: string; kind: 'sticky' | 'comment' } | null {
  const type = props.node.type;
  if (type !== 'sticky' && type !== 'comment') return null;
  const text = readAuthor(props.node.props?.author);
  if (!text) return null;
  return { text, kind: type };
}

function mediaFit(): ReturnType<typeof readImageFit> {
  return readImageFit(props.node.props?.fit);
}

/** 仅填充模式用焦点位置。20260922-chenweihua */
function mediaObjectPosition(): string | undefined {
  if (props.node.type !== 'image') return undefined;
  if (readImageFit(props.node.props?.fit) !== 'cover') return undefined;
  const x = readImagePositionAxis(props.node.props?.positionX, 50);
  const y = readImagePositionAxis(props.node.props?.positionY, 50);
  return imageObjectPosition(x, y);
}

/**
 * 非破坏式裁剪（D3-3.18）：当前轮播图有裁剪矩形时输出 object-view-box inset，
 * 只显示取景框内的原图；无裁剪返回 undefined（保持现有全图渲染）。
 * 百分比相对原图自身，与 fit / positionX 焦点天然组合。20260929-chenweihua
 */
function mediaViewBox(): string | undefined {
  if (props.node.type !== 'image') return undefined;
  const rect = readImageCrop(props.node.props, carouselIndex.value); // eslint-disable-line @typescript-eslint/no-use-before-define -- 渲染时才访问，setup 已完成初始化
  return rect ? cropToObjectViewBox(rect) : undefined;
}

/**
 * 图片形状裁剪（D3-3.19）：clip-path path(...) 只作用于 <img> 元素本身，
 * 容器背景、轮播箭头/圆点不被裁剪（与 canvas2d 只 clip 图片的口径一致）；
 * 'none'/非法值返回 undefined（保持原渲染）。与 border-radius 叠加时
 * clip-path 优先于圆角（形状即图片最终可见区）。20260930-chenweihua
 */
function mediaClipPath(): string | undefined {
  if (props.node.type !== 'image') return undefined;
  const d = imageClipShapePathD(readImageClipShape(props.node.props?.clipShape), props.node.width, props.node.height);
  return d ? `path('${d}')` : undefined;
}

/** 进度条派生视图。字段与读函数一一对应，供缓存对象复用。20261006-chenweihua */
interface ProgressView {
  value: number;
  color: string;
  showInfo: boolean;
  /** 取读函数的返回类型而非手写联合类型：手写会与 readProgressType 漂移 */
  type: ReturnType<typeof readProgressType>;
  strokeWidth: number;
  track: string;
}

function trackFill(): string {
  // shapeFill() 走 style 解析，同一次求值取一次即可：原实现调了两次，
  // 两次结果必等，重复调用只是白跑一遍读函数。20261006-chenweihua
  const fill = shapeFill();
  return fill === 'transparent' ? '#e5e7eb' : fill;
}

/**
 * 进度条派生视图的单槽缓存。
 *
 * 模板里一次渲染要问 19 次 progressView()（含 progressRingPath(progressView().type)
 * 这类嵌套），每次都重跑 6 个 read* 并新建一个对象。线型 1 个节点尚可，
 * 但进度节点一多就是几十倍的对象分配。
 *
 * 缓存键覆盖全部输入：props 引用与 style 引用（字段变化靠 revision 推进，
 * 引用变化则本槽直接失效），这样拖动进度值 / 改颜色都能正确失效。
 * 20261006-chenweihua
 */
let progressViewCache: {
  revision: number;
  node: ComponentSchema;
  propsRef: unknown;
  styleRef: unknown;
  view: ProgressView;
} | null = null;

function progressView(): ProgressView {
  const node = props.node;
  const nodeProps = node.props;
  const style = node.style;
  const hit = progressViewCache;
  if (
    hit &&
    hit.revision === props.revision &&
    hit.node === node &&
    hit.propsRef === nodeProps &&
    hit.styleRef === style
  ) {
    return hit.view;
  }
  const value = readProgressValue(nodeProps?.value);
  const status = readProgressStatus(nodeProps?.status);
  const color = progressBarColor(status, readProgressColor(nodeProps?.color));
  const view: ProgressView = {
    value,
    color,
    showInfo: readShowInfo(nodeProps?.showInfo),
    type: readProgressType(nodeProps?.type),
    strokeWidth: readProgressStrokeWidth(nodeProps?.strokeWidth),
    track: trackFill()
  };
  progressViewCache = { revision: props.revision, node, propsRef: nodeProps, styleRef: style, view };
  return view;
}

/** 环形/仪表盘 SVG 路径。dashboard 缺右下约 1/4。20260922-chenweihua */
function progressRingPath(type: 'circle' | 'dashboard'): string {
  const w = props.node.width;
  const h = props.node.height;
  const size = Math.max(8, Math.min(w, h));
  const sw = readProgressStrokeWidth(props.node.props?.strokeWidth);
  const r = Math.max(1, (size - sw) / 2);
  const cx = w / 2;
  const cy = h / 2;
  if (type === 'circle') {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.001} ${cy - r}`;
  }
  // 仪表盘：从 135° 到 45°（缺右下）
  const start = (Math.PI * 3) / 4;
  const end = Math.PI / 4;
  const x1 = cx + r * Math.cos(start);
  const y1 = cy + r * Math.sin(start);
  const x2 = cx + r * Math.cos(end);
  const y2 = cy + r * Math.sin(end);
  return `M ${x1} ${y1} A ${r} ${r} 0 1 1 ${x2} ${y2}`;
}

/** 环形进度分支（模板 v-else 已排除 line）：与 progressRingPath/Len 的 else 口径一致，非 circle 即 dashboard */
function progressRingKind(): 'circle' | 'dashboard' {
  return progressView().type === 'circle' ? 'circle' : 'dashboard';
}

function progressRingLen(type: 'circle' | 'dashboard'): number {
  const size = Math.max(8, Math.min(props.node.width, props.node.height));
  const sw = readProgressStrokeWidth(props.node.props?.strokeWidth);
  const r = Math.max(1, (size - sw) / 2);
  if (type === 'circle') return 2 * Math.PI * r;
  return (2 * Math.PI * r * 270) / 360;
}

/** 滑块静态稿。20260923-chenweihua */
function sliderView() {
  const min = readSliderMin(props.node.props?.min);
  const max = Math.max(min + 1, readSliderMax(props.node.props?.max));
  const value = readSliderValue(props.node.props?.value, min, max);
  const pct = ((value - min) / (max - min)) * 100;
  return { value, pct, showValue: props.node.props?.showValue !== false };
}

/** 评分星。20260923-chenweihua */
function rateView() {
  const count = readRateCount(props.node.props?.count);
  const value = readRateValue(props.node.props?.value, count);
  return { count, value };
}

/** 步骤条。20260923-chenweihua */
function stepsView() {
  const items = readStepsItems(props.node.props?.items);
  const current = readStepsCurrent(props.node.props?.current, items.length);
  return { items, current };
}

/** 抽屉标题栏。20260923-chenweihua */
function drawerChrome() {
  if (props.node.type !== 'drawer') return null;
  return {
    title: typeof props.node.props?.title === 'string' ? props.node.props.title : '抽屉',
    showClose: props.node.props?.showClose !== false,
    placement: readDrawerPlacement(props.node.props?.placement)
  };
}

/** 折叠面板。20260923-chenweihua */
function collapseView() {
  const items = readCollapseItems(props.node.props?.items);
  const active = new Set(readCollapseActive(props.node.props?.active));
  return { items, active };
}

/** 通知条。20260923-chenweihua */
function notifyView() {
  const type = readNotifyType(props.node.props?.type);
  const colors: Record<string, string> = {
    info: '#2563eb',
    success: '#16a34a',
    warning: '#d97706',
    error: '#dc2626'
  };
  return {
    title: typeof props.node.props?.title === 'string' ? props.node.props.title : '通知',
    description: typeof props.node.props?.description === 'string' ? props.node.props.description : '',
    accent: colors[type] ?? colors.info!
  };
}

/** 日期显示。20260923-chenweihua */
function dateLabel(): string {
  const v = props.node.props?.value;
  if (typeof v === 'string' && v.trim()) return v.trim();
  const ph = props.node.props?.placeholder;
  return typeof ph === 'string' && ph.trim() ? ph.trim() : '选择日期';
}

/** 上传区文案。20260923-chenweihua */
function uploadView() {
  return {
    text: typeof props.node.props?.text === 'string' ? props.node.props.text : '点击或拖拽上传',
    tip: typeof props.node.props?.tip === 'string' ? props.node.props.tip : ''
  };
}

/** 级联/树选触发器文案。20260923-chenweihua */
function pathSelectLabel(placeholder = '请选择'): string {
  const shown = readPathLabels(props.node.props?.value);
  if (shown) return shown;
  const ph = props.node.props?.placeholder;
  return typeof ph === 'string' && ph.trim() ? ph.trim() : placeholder;
}

/** 时间轴。20260923-chenweihua */
function timelineView() {
  return { items: readTimelineItems(props.node.props?.items) };
}

/** 树形扁平行（仅两级静态稿）。20260923-chenweihua */
function treeRows(): { label: string; depth: number }[] {
  const roots = readTreeLabelNodes(props.node.props?.treeData ?? props.node.props?.options);
  const out: { label: string; depth: number }[] = [];
  for (const n of roots) {
    out.push({ label: n.label, depth: 0 });
    for (const c of n.children ?? []) out.push({ label: c.label, depth: 1 });
  }
  return out.slice(0, 24);
}

/** 穿梭框。20260923-chenweihua */
function transferView() {
  const titles = readStringList(props.node.props?.titles, ['待选', '已选']);
  return {
    source: readStringList(props.node.props?.source, ['选项 A', '选项 B']),
    target: readStringList(props.node.props?.target, []),
    leftTitle: titles[0] ?? '待选',
    rightTitle: titles[1] ?? '已选'
  };
}

/** 气泡卡片。20260923-chenweihua */
function popoverView() {
  return {
    title: typeof props.node.props?.title === 'string' ? props.node.props.title : '提示',
    content: typeof props.node.props?.content === 'string' ? props.node.props.content : '',
    placement: readPopoverPlacement(props.node.props?.placement)
  };
}

/** 富文本 HTML（消毒后静态展示）。20260923-chenweihua */
function richTextHtml(): string {
  const html = props.node.props?.html;
  if (typeof html === 'string' && html.trim()) return sanitizeRichTextHtml(html);
  return '<p>富文本内容</p>';
}

function formDisabled(): boolean {
  return readBool(props.node.props?.disabled, false);
}

function formError(): boolean {
  return !formDisabled() && readFormStatus(props.node.props?.status) === 'error';
}

function formLabel(): string {
  return readSingleLine(props.node.props?.label, '');
}

function formRequired(): boolean {
  return (
    (props.node.type === 'input' || props.node.type === 'textarea' || props.node.type === 'select') &&
    readBool(props.node.props?.required, false)
  );
}

function formReadonly(): boolean {
  return (props.node.type === 'input' || props.node.type === 'textarea') && readBool(props.node.props?.readonly, false);
}

function formPrefix(): string {
  if (props.node.type !== 'input' && props.node.type !== 'textarea') return '';
  return readFormAffix(props.node.props?.prefix);
}

function formSuffix(): string {
  if (props.node.type !== 'input' && props.node.type !== 'textarea') return '';
  return readFormAffix(props.node.props?.suffix);
}

function formAllowClear(): boolean {
  if (props.node.type === 'input' || props.node.type === 'textarea') {
    return readBool(props.node.props?.allowClear, false) && !formFieldText().placeholder;
  }
  if (props.node.type === 'select') {
    return readBool(props.node.props?.allowClear, false) && !formFieldText().placeholder;
  }
  return false;
}

function formSize() {
  return CONTROL_SIZE[readControlSize(props.node.props?.size)];
}

function formControlStyle(): Record<string, string> {
  const size = formSize();
  const fill = props.node.style?.fill;
  const stroke = props.node.style?.stroke;
  const radius = props.node.radius;
  const borderColor = formError() ? '#dc2626' : (stroke?.color ?? '#9ca3af');
  const borderWidth = Math.max(1, stroke?.width ?? 1);
  let bg: string;
  if (formReadonly()) {
    bg = '#f3f4f6';
  } else if (paintToCss(fill) === 'transparent') {
    bg = '#ffffff';
  } else {
    bg = paintToCss(fill);
  }
  return {
    background: bg,
    border: `${borderWidth}px solid ${borderColor}`,
    borderRadius: typeof radius === 'number' ? `${radius}px` : '6px',
    padding: `${size.padV}px ${size.padH}px`,
    fontSize: `${size.fontSize}px`,
    color: props.node.style?.color ?? '#111827',
    opacity: formDisabled() ? '0.45' : '1'
  };
}

function formFieldText(): { text: string; placeholder: boolean; color?: string } {
  const type = props.node.type;
  if (type === 'select') {
    return selectDisplayFromProps(props.node.props, readSingleLine(props.node.props?.placeholder, '请选择'));
  }
  const raw =
    type === 'textarea' ? readMultiLine(props.node.props?.value, '') : readSingleLine(props.node.props?.value, '');
  if (raw) {
    if (type === 'input' && readBool(props.node.props?.password, false)) {
      return { text: '•'.repeat(Math.min(raw.length, 32)), placeholder: false };
    }
    return { text: raw, placeholder: false };
  }
  return {
    text: readSingleLine(props.node.props?.placeholder, '请输入'),
    placeholder: true
  };
}

function formCounter(): string {
  const max = readMaxLength(props.node.props?.maxLength);
  if (max <= 0) return '';
  const value = readSingleLine(props.node.props?.value, '', props.node.type === 'textarea' ? 2000 : 200);
  return `${value.length}/${max}`;
}

function formCounterOver(): boolean {
  const max = readMaxLength(props.node.props?.maxLength);
  if (max <= 0) return false;
  return readSingleLine(props.node.props?.value, '', 2000).length > max;
}

function checkOptions(): string[] {
  return readCheckOptions(props.node.props);
}

// 预览态真控件（20261013-chenweihua）
// 此前 input/textarea/select/checkbox/switch/rate/slider 全是 div+span 画的假控件
// （.studio-node__form-control），页面上根本没有真<input>，因此无论 readonly 与否都不可输入。
// 预览态改渲染真HTML 控件：状态交给浏览器管，JS 侧响应式开销归零 —— 真控件反而更快。
// 编辑态保持假控件不变（红线：编辑器视觉零差异）。

/**
 * 三个精确的分支判定。
 * 不用统一的 isLiveControl() 宽条件 —— 那会让后续分支被 ESLint 判为
 * 「条件重复、永远不可达」，也让读模板的人看不出哪个分支管哪类控件。
 */
function isLiveCheck(): boolean {
  return props.readonly && (props.node.type === 'checkbox' || props.node.type === 'radio');
}

function isLiveSwitch(): boolean {
  return props.readonly && props.node.type === 'switch';
}

function isLiveValueControl(): boolean {
  if (!props.readonly) return false;
  const t = props.node.type;
  // 级联/树选退化成原生 select，上传退化成原生 file input，穿梭框是一组搬运按钮 ——
  // 它们和输入框一样把值写进 override.text，因此必须进这个集合：
  // textContent() 靠它判断「override.text 是控件的值、不是节点文案」，
  // 漏掉的话值会在 .studio-node__body 里多长出一个文案 span，把控件挤窄（20261028 塌缩 bug 同款成因）。
  return (
    t === 'input' ||
    t === 'textarea' ||
    t === 'select' ||
    t === 'date' ||
    t === 'rate' ||
    t === 'slider' ||
    t === 'cascader' ||
    t === 'treeSelect' ||
    t === 'upload' ||
    t === 'transfer'
  );
}

function liveKind() {
  return formControlKind(props.node.type);
}

/** 真控件的 value：runtime override 优先，落placeholder 归HTML 属性管。 */
function liveValue(): string {
  const kind = liveKind();
  if (!kind) return '';
  const doc =
    props.node.type === 'textarea'
      ? readMultiLine(props.node.props?.value, '')
      : readSingleLine(props.node.props?.value, '');
  return resolveRuntimeText(doc, runtimeOverride());
}

/** input 的type：密码型交给浏览器掩码，其余单行文本。 */
function liveInputType(): string {
  return readBool(props.node.props?.password, false) ? 'password' : 'text';
}

function livePlaceholder(): string {
  if (props.node.type === 'select') return readSingleLine(props.node.props?.placeholder, '请选择');
  return readSingleLine(props.node.props?.placeholder, '请输入');
}

function liveOptions(): string[] {
  return selectLeavesForMenu().map(leaf => leaf.text);
}

/** 滑块/评分的取值范围。真 input 靠 min/max/step 表达，不自己算百分比。 */
function liveRange(): { min: number; max: number; step: number } {
  const min = Number(props.node.props?.min ?? 0);
  const max = Number(props.node.props?.max ?? 100);
  const step = Number(props.node.props?.step ?? 1);
  return {
    min: Number.isFinite(min) ? min : 0,
    // max<=min 会让浏览器拒绝渲染滑块，兜成 min+1 保证控件可用。
    max: Number.isFinite(max) && max > min ? max : min + 1,
    step: Number.isFinite(step) && step > 0 ? step : 1
  };
}

/**
 * 写入运行时覆写，绝不写文档。
 * 值未变化时 patch 为 null，跳过 bump tick —— 否则每次按键都会让整棵画布重渲染。
 */
function writeRuntimeControl(value: string | boolean): void {
  const bridge = protoOverrides?.value;
  if (!bridge) return;
  const patch = buildRuntimeTextPatch(liveKind(), value, bridge.get(props.node.id));
  if (!patch) return;
  bridge.set(props.node.id, patch);
}

// 真控件的事件与派生值
// 表单事件不在这里 emit：CanvasDom 已在视口上用原生 focusin/input/change 委托
// 统一转prototypeForm（CanvasDom.vue:2152-2155），冒泡阶段已覆盖真控件。
// 再 emit 一次会让同一次按键派发两遍 change —— 动作跑两次，接口打两次。

function onLiveInput(event: Event) {
  const el = event.target;
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) {
    return;
  }
  writeRuntimeControl(el.value);
}

/**
 * 勾选/单选的运行时选中态。
 *
 * radio 必须读运行时索引，不能直接用 checkItemOn()：后者只读 props.index，
 * 用户点选后 Vue 会按文档值把选中态复位回去，表现为「点一下弹回去，永远选不上」。
 * 索引存text（字符串），与 checkbox 的布尔 checked 分开，避免两种语义混在一个字段。
 *
 * checkbox 同理，但它要的是「哪几项」而不是「第几项」——override.checked 只有一个布尔，
 * 整组共享，点任一项会把所有项一起点亮（20261028 反馈的「多选框点一个选中一片」）。
 * 因此 checkbox 走 resolveRuntimeIndices：text 里存选中项的下标列表。
 */
function checkLiveOn(index: number): boolean {
  if (liveKind() === 'radio') {
    const ov = runtimeOverride()?.text;
    return ov !== undefined ? Number(ov) === index : checkItemOn(index);
  }
  if (liveKind() === 'checkbox') return liveCheckSelected().includes(index);
  return resolveRuntimeChecked(checkItemOn(index), runtimeOverride());
}

/** checkbox 组的选中下标（文档态回落）。选项数组就是模板里那份 checkOptions()。 */
function liveCheckSelected(): number[] {
  const options = checkOptions();
  return resolveRuntimeIndices(options.length, readCheckboxFlags(props.node.props, options.length), runtimeOverride());
}

function onLiveCheck(index: number) {
  const kind = liveKind();
  if (kind === 'radio') {
    writeRuntimeControl(String(index));
    return;
  }
  if (kind === 'checkbox') {
    writeRuntimeList(toggleRuntimeIndex(liveCheckSelected(), index));
    return;
  }
  writeRuntimeControl(!checkItemOn(index));
}

/**
 * 写入列表型运行时值（多选框组、穿梭框），同样不写文档、未变化不 bump tick。
 * 与 writeRuntimeControl 分开是因为补丁构造器不同：列表要按 kind 校验 valueType。
 */
function writeRuntimeList(selected: number[]): void {
  const bridge = protoOverrides?.value;
  if (!bridge) return;
  const patch = buildRuntimeIndexPatch(liveKind(), selected, bridge.get(props.node.id));
  if (!patch) return;
  bridge.set(props.node.id, patch);
}

function switchLiveOn(): boolean {
  return resolveRuntimeChecked(switchOn(), runtimeOverride());
}

function onLiveSwitch(event: Event) {
  const el = event.target;
  if (!(el instanceof HTMLInputElement)) return;
  writeRuntimeControl(el.checked);
}

/** select 与 input 走同一条写入路径：DOM 值就是字符串。 */
function onLiveSelect(event: Event) {
  onLiveInput(event);
}

/** 滑块的值：没有运行时值时落在区间中点，避免 range 渲染成空的。 */
function liveRangeValue(): number {
  const ov = runtimeOverride()?.text;
  const n = Number(ov);
  if (ov !== undefined && Number.isFinite(n)) return n;
  const { min, max } = liveRange();
  return Math.round((min + max) / 2);
}

/**
 * 评分：星星数 + 当前分值。20261028-chenweihua
 *
 * 预览态不再用 `type=range` 冒充评分 —— 那会渲染成一条 4px 高的滑杆，
 * 既不是一排星星也看不出分值（用户反馈的「评分不显示」）。改回星星，
 * 与编辑态同一份 count/value 口径，只在有 override 时用 override 覆盖分值。
 */
function liveRate(): { count: number; value: number } {
  const count = readRateCount(props.node.props?.count);
  const ov = runtimeOverride()?.text;
  if (ov === undefined) return { count, value: readRateValue(props.node.props?.value, count) };
  const n = Number(ov);
  const value = Number.isFinite(n) ? Math.min(Math.max(Math.round(n), 0), count) : 0;
  return { count, value };
}

/** 点第 index 颗星；已是该值再点归零（清空比分值更低好退出）。 */
function onLiveRate(index: number) {
  writeRuntimeControl(String(liveRate().value === index ? 0 : index));
}

// 预览态日期类型（20261028-chenweihua）
// 类型来自右栏【外观】tab 的 dateType。单值型的 id 刻意与原生 `<input type>` 同名
// （date/time/week），少一层映射表；区间型再映射一次（datetimerange → datetime-local）。

/** 当前日期类型（缺省与非法值都按「选择日期」）。 */
function liveDateType() {
  return readDateType(props.node.props?.dateType);
}

/** 是否区间型：渲染起止两个原生控件。 */
function liveDateIsRange(): boolean {
  return isDateRangeType(liveDateType());
}

/** 区间型每一侧的原生 type。 */
function liveRangePartType(): string {
  const type = liveDateType();
  if (type === 'datetimerange') return 'datetime-local';
  return type === 'timerange' ? 'time' : 'date';
}

/** 区间值：`开始,结束`（原生取值不含逗号，分隔无歧义）。 */
function liveDateRange(): [string, string] {
  const ov = runtimeOverride()?.text;
  return readDateRangeParts(ov ?? props.node.props?.value);
}

/**
 * 改区间的一侧，另一侧原样带上。
 * 起 > 止时把越界那一侧对齐 —— 原生控件不拦反序输入，留着 start>end 是废区间。
 */
function onLiveDateRange(side: 0 | 1, event: Event) {
  const el = event.target;
  if (!(el instanceof HTMLInputElement)) return;
  const [start, end] = liveDateRange();
  const next: [string, string] = side === 0 ? [el.value, end] : [start, el.value];
  if (next[0] && next[1] && next[0] > next[1]) next[side === 0 ? 1 : 0] = next[side];
  writeRuntimeControl(next.join(','));
}

// 预览态级联 / 树选择（20261028-chenweihua）
// 两者在预览态退化成原生 `<select>`：级联把层级摊成 `省 / 市` 全路径，树选用缩进前缀。
// 自绘下拉面板要额外的浮层、点击外部关闭、键盘导航，在画布这种 transform 缩放容器里
// 还要处理坐标换算 —— 收益不如直接用原生控件，后者天生可聚焦、可键盘选、由浏览器管浮层。

/** 级联与树选共用的选项树（cascader 存 options，treeSelect 存 treeData）。 */
function pathOptionTree(): TreeLabelNode[] {
  return readTreeLabelNodes(props.node.props?.treeData ?? props.node.props?.options);
}

/** 级联只列叶子（选中叶子才算选完一条路径），值为 ` / ` 连接的全路径，与假控件展示同口径。 */
function cascaderLeaves(): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  const walk = (nodes: TreeLabelNode[], prefix: string[]) => {
    for (const n of nodes) {
      const path = [...prefix, n.label];
      if (n.children?.length) walk(n.children, path);
      else out.push({ value: path.join(' / '), label: path.join(' / ') });
    }
  };
  walk(pathOptionTree(), []);
  return out;
}

/** 树选列全部节点（中间节点也可选），用不间断空格缩进表达层级。 */
function treeSelectRows(): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  const walk = (nodes: TreeLabelNode[], depth: number) => {
    for (const n of nodes) {
      out.push({ value: n.label, label: `${'\u00A0'.repeat(depth * 2)}${n.label}` });
      if (n.children?.length) walk(n.children, depth + 1);
    }
  };
  walk(pathOptionTree(), 0);
  return out;
}

/** `<select>` 的选项列表：两种控件共用一个分支，差别只在这里分派。 */
function pathOptions(): { value: string; label: string }[] {
  return props.node.type === 'cascader' ? cascaderLeaves() : treeSelectRows();
}

/**
 * 级联/树选的选中值。
 * 文档里 cascader 的 value 是路径数组、treeSelect 是单个字符串，
 * 统一走 readPathLabels 摊成同一个展示串，直接当 `<select>` 的 value。
 */
function pathSelectValue(): string {
  const ov = runtimeOverride()?.text;
  if (ov !== undefined) return ov;
  return readPathLabels(props.node.props?.value);
}

// 预览态穿梭框（20261028-chenweihua）
/** 已搬到右栏的条目 = source 里下标在选中集合中的那些；集合为「下标列表」，见 formControl。 */
function transferSelected(): number[] {
  const tv = transferView();
  const ov = runtimeOverride()?.text;
  if (ov !== undefined) return resolveRuntimeIndices(tv.source.length, [], runtimeOverride());
  // 没交互过时按文档 target 的标签回落成下标；改名后匹配不到的条目自然消失，符合预期。
  return indicesByLabels(tv.source, tv.target);
}

/** 左栏（待选）：source 去掉已搬走的。 */
function transferLeft(): { index: number; label: string }[] {
  const selected = transferSelected();
  return transferView()
    .source.map((label, index) => ({ index, label }))
    .filter(item => !selected.includes(item.index));
}

/** 右栏（已选）。 */
function transferRight(): { index: number; label: string }[] {
  const selected = transferSelected();
  return transferView()
    .source.map((label, index) => ({ index, label }))
    .filter(item => selected.includes(item.index));
}

/** 点一次即搬运：左 → 右加入集合，右 → 左移出集合。 */
function onLiveTransfer(index: number) {
  writeRuntimeList(toggleRuntimeIndex(transferSelected(), index));
}

// 预览态上传（20261028-chenweihua）
// 落区上盖一个 opacity:0 的原生 `<input type=file>`：文件对话框交给操作系统，
// JS 只做「校验 + 留名」。自己画按钮再调 showPicker() 在缩放画布里没有收益，还多一处兼容坑。

/** 已接纳的文件名。存 override.text，换行分隔 —— 文件名可以含逗号，不能含换行。 */
function uploadPicked(): string[] {
  const ov = runtimeOverride()?.text;
  if (!ov) return [];
  return ov.split('\n').filter(Boolean);
}

/**
 * 已选附件的原始 File，按下标与 uploadPicked() 的名单一一对应。
 *
 * 20261029-chenweihua（用户要求：附件列在【上传】组件下方，点了要能下到本地）：
 * 预览态没有真上传通道，能把内容还原给用户的只有文件选择框给的那个 File 对象，
 * 所以这里分两处存 —— 表单值（override.text）只存名字，提交时带得走、也存得进缓存；
 * blob 留在本组件实例上，只服务于「点名字下载」。切页/组件卸载即随实例释放。
 * 用普通数组而不是 ref：blob 不参与渲染，包一层响应式只是每次重渲染多拷一遍引用。
 */
const uploadFiles: Array<{ name: string; file: File }> = [];

/** 取第 index 条附件的原始 File；名单与 blob 对不上时返回 undefined。 */
function uploadBlobAt(index: number): File | undefined {
  const row = uploadFiles[index];
  // 名字对不上 = 这条名单不是本组件写进去的（动作改了控件文本、预览重置）。
  // 宁可让这一条点不出东西，也不能把另一个文件当成它下载给用户。
  if (!row || row.name !== uploadPicked()[index]) return undefined;
  return row.file;
}

/** 单文件上限（MB）。 */
function uploadMaxSizeMB(): number {
  return readUploadMaxSize(props.node.props?.maxSize);
}

/** 附件总数上限，0 = 不限。 */
function uploadMaxCount(): number {
  return readUploadMaxCount(props.node.props?.maxCount);
}

/** 格式预设 id。 */
function uploadFormat() {
  return readUploadFormat(props.node.props?.format);
}

/** `<input accept>`：不限格式时不写该属性，让系统文件框默认展示全部文件。 */
function uploadAccept(): string | undefined {
  return uploadAcceptAttr(uploadFormat()) || undefined;
}

/** 落区下的限制提示，把设计器里配的上限直接摊给用户看，省一次「选了才发现超限」。 */
function uploadHint(): string {
  const parts = [`单个 ≤ ${uploadMaxSizeMB()}MB`];
  if (uploadMaxCount() > 0) parts.push(`最多 ${uploadMaxCount()} 个`);
  const label = UPLOAD_FORMATS.find(item => item.value === uploadFormat())?.label;
  if (label && label !== '不限格式') parts.push(`仅${label}`);
  return parts.join(' · ');
}

/** 最近一次拒绝原因。组件内瞬态，不进 override —— 它不是表单值，提交时不该带上。 */
const uploadError = ref('');

function onLiveUpload(event: Event) {
  const el = event.target;
  if (!(el instanceof HTMLInputElement)) return;
  const files = Array.from(el.files ?? []);
  // 立刻清掉 input 的值：否则再选同一个文件浏览器认为 value 未变、不派发 change。
  el.value = '';
  if (!files.length) return;
  const result = checkUploadFiles(files, {
    maxSizeMB: uploadMaxSizeMB(),
    maxCount: uploadMaxCount(),
    already: uploadPicked().length,
    format: uploadFormat()
  });
  uploadError.value = result.error;
  if (!result.names.length) return;
  const bridge = protoOverrides?.value;
  if (!bridge) return;
  const patch = buildRuntimeTextPatch(
    'upload',
    [...uploadPicked(), ...result.names].join('\n'),
    bridge.get(props.node.id)
  );
  if (!patch) return;
  bridge.set(props.node.id, patch);
  // blob 与名字同批入账，且只在名单真的写进去之后才加：
  // 校验器回带的 indexes 是入参 files 的下标，与 names 一一对应，
  // 所以这里按下标取到的 File 必然就是 names 里同位置那个，不必再按名字反查（同名会串行）。
  uploadFiles.push(...result.indexes.map(idx => ({ name: files[idx].name, file: files[idx] })));
}

/** 移除某个已选附件（数量上限配死后，没有删除口就是死路）。 */
function onLiveUploadRemove(index: number) {
  const names = uploadPicked();
  if (index < 0 || index >= names.length) return;
  uploadError.value = '';
  // 名单与 blob 同下标，删名字必须同时删 blob，否则后面每条都对不上位。
  uploadFiles.splice(index, 1);
  writeRuntimeControl(names.filter((_, i) => i !== index).join('\n'));
}

/** objectURL 回收延迟（一个宏任务足够浏览器把 blob 取走）。 */
const UPLOAD_URL_REVOKE_MS = 1000;

/**
 * 点附件名把原文件下载到本地。
 *
 * 20261029-chenweihua（用户要求：点了要能下到本地）：预览态不上传服务器，
 * 内容只在内存里，下载源只能是选文件时拿到的那个 File。
 * 每次点击现造 objectURL、派发完立刻安排回收：单个附件上限 50MB，
 * 提前造好或漏了 revoke，就是按点击次数累积的内存占用（浏览器要到页面卸载才自己放）。
 * a[download] 带建议文件名；锚点得先挂进文档，Firefox 才认这次程序化点击。
 */
function downloadUploadFile(index: number, name: string): void {
  const file = uploadBlobAt(index);
  if (!file) {
    uploadError.value = `「${name}」的原文件已不在本次预览中，重新选择后可下载`;
    return;
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), UPLOAD_URL_REVOKE_MS);
}

/** 字数统计要跟着运行时值走，否则输入后计数停在文档值上。 */
function liveCounter(): string {
  const max = readMaxLength(props.node.props?.maxLength);
  if (max <= 0) return '';
  return `${liveValue().length}/${max}`;
}

function checkFlags(): boolean[] {
  return readCheckboxFlags(props.node.props, checkOptions().length);
}

function checkItemOn(index: number): boolean {
  if (props.node.type === 'radio') return readRadioIndex(props.node.props, checkOptions().length) === index;
  return checkFlags()[index] === true;
}

function checkHalf(): boolean {
  return (
    props.node.type === 'checkbox' && checkOptions().length <= 1 && readBool(props.node.props?.indeterminate, false)
  );
}

function checkIsButton(): boolean {
  return props.node.type === 'radio' && readRadioOptionType(props.node.props?.optionType) === 'button';
}

function checkMarkSize(): { mark: number; font: number } {
  return CHECK_CONTROL_SIZE[readCheckControlSize(props.node.props?.size)];
}

function checkGroupStyle(): Record<string, string> {
  const gap = readCheckGap(props.node.props?.gap);
  const vertical = readCheckDirection(props.node.props?.direction) === 'v';
  const sz = checkMarkSize();
  return {
    gap: `${gap}px`,
    flexDirection: vertical ? 'column' : 'row',
    flexWrap: vertical ? 'nowrap' : 'wrap',
    alignItems: vertical ? 'flex-start' : 'center',
    alignContent: 'flex-start',
    fontSize: `${sz.font}px`,
    opacity: formDisabled() ? '0.45' : '1',
    // 按钮式选项组的轨道底色改由这里给：studio.css 里 .is-button 不再自带 #f3f4f6，
    // 否则节点盒的面板底色会被这层铺满的轨道盖住。20261216-chenweihua
    ...(checkIsButton() ? shellBg('#f3f4f6') : {})
  };
}

/** 下拉设计态展开。20260922-chenweihua */
const selectMenuOpen = ref(false);

function selectExpandEnabled(): boolean {
  return props.node.type === 'select' && readBool(props.node.props?.expandPreview, false);
}

function selectLeavesForMenu(): { text: string; icon?: string }[] {
  const tree = readSelectOptionTree(props.node.props?.options);
  return flattenSelectLeaves(tree).map(leaf => {
    const node = getSelectOptionAt(tree, leaf.path);
    return { text: leaf.text, icon: node?.icon };
  });
}

function onSelectControlPointer(event: Event) {
  if (props.readonly || !selectExpandEnabled()) return;
  stopListPointer(event);
  selectMenuOpen.value = !selectMenuOpen.value;
  if (selectMenuOpen.value) listMenuOpen.value = -1; // eslint-disable-line @typescript-eslint/no-use-before-define -- 事件回调运行时才访问，setup 已完成初始化
}

function onSelectMenuDocPointer(event: PointerEvent) {
  if (!selectMenuOpen.value) return;
  const t = event.target;
  if (!(t instanceof Element)) {
    selectMenuOpen.value = false;
    return;
  }
  if (t.closest('.studio-node__form-control, .studio-node__list-menu')) return;
  selectMenuOpen.value = false;
}

watch(selectMenuOpen, open => {
  if (open) {
    nextTick(() => {
      if (selectMenuOpen.value) {
        document.addEventListener('pointerdown', onSelectMenuDocPointer, true);
      }
    });
  } else {
    document.removeEventListener('pointerdown', onSelectMenuDocPointer, true);
  }
});

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onSelectMenuDocPointer, true);
});

function switchOn(): boolean {
  return readBool(props.node.props?.checked, false);
}

/**
 * 开关外壳尺寸/底色。`on` 默认取文档态，预览态传真值进来 ——
 * 假控件的几何（宽高等比、滑块位移）只在这里算一次，编辑态与预览态共用同一份形状。
 */
function switchBoxStyle(on = switchOn()): Record<string, string> {
  const size = SWITCH_SIZE[readSwitchSize(props.node.props?.size)];
  return {
    width: `${size.width}px`,
    height: `${size.height}px`,
    background: on ? '#2563eb' : '#9ca3af',
    opacity: formDisabled() ? '0.45' : '1'
  };
}

function switchTrackText(on = switchOn()): string {
  return on ? readSwitchLabel(props.node.props?.checkedText) : readSwitchLabel(props.node.props?.uncheckedText);
}

function switchIsLoading(): boolean {
  return readBool(props.node.props?.loading, false);
}

function avatarRadius(): string {
  return readAvatarShape(props.node.props?.shape) === 'square' ? '6px' : '50%';
}

const mediaBroken = ref(false);
const carouselIndex = ref(0);
const carouselPaused = ref(false);
let carouselTimer: number | null = null;

function imageSourcesList(): string[] {
  if (props.node.type !== 'image') {
    const src = readHttpUrl(props.node.props?.src);
    return src ? [src] : [];
  }
  return readImageSources(props.node.props);
}

function clearCarouselTimer() {
  if (carouselTimer !== null) {
    window.clearInterval(carouselTimer);
    carouselTimer = null;
  }
}

/** 自动播放只改本机索引，不写文档，避免撤销被刷。20260920-chenweihua */
function armCarouselTimer() {
  clearCarouselTimer();
  if (props.node.type !== 'image') return;
  const sources = readImageSources(props.node.props);
  if (sources.length < 2) return;
  if (!readBool(props.node.props?.autoplay, true)) return;
  const ms = readCarouselInterval(props.node.props?.interval);
  carouselTimer = window.setInterval(() => {
    if (carouselPaused.value) return;
    const list = readImageSources(props.node.props);
    if (list.length < 2) return;
    const loop = readBool(props.node.props?.loop, true);
    let next = carouselIndex.value + 1;
    if (next >= list.length) next = loop ? 0 : list.length - 1;
    if (next === carouselIndex.value) return;
    carouselIndex.value = next;
    mediaBroken.value = false;
  }, ms);
}

watch(
  () =>
    [
      props.node.id,
      props.node.type,
      props.node.props?.src,
      props.node.props?.sources,
      props.node.props?.active,
      props.node.props?.autoplay,
      props.node.props?.interval,
      props.node.props?.loop
    ] as const,
  () => {
    mediaBroken.value = false;
    const list = imageSourcesList();
    carouselIndex.value = readCarouselActive(props.node.props?.active, list.length);
    armCarouselTimer();
  },
  { immediate: true, deep: true }
);

onBeforeUnmount(() => {
  clearCarouselTimer();
});

function mediaSrc(): string {
  if (props.node.type === 'image') {
    const list = readImageSources(props.node.props);
    if (list.length === 0) return '';
    const idx = Math.min(carouselIndex.value, list.length - 1);
    return resolveStudioMediaUrl(list[idx] ?? '');
  }
  return readHttpUrl(props.node.props?.src);
}

/**
 * 图片滤镜（A3，20261005-chenweihua）。
 *
 * 参数一变就异步去取滤镜位图：命中缓存立即换；未就绪先显示原图，
 * 光栅化失败（跨域图）改用 CSS 近似，不至于让用户以为功能坏了。
 * token 用于丢弃过期结果：连续拖滑杆时只有最后一次能写回，避免闪回旧参数的效果。
 */
const filteredSrc = ref('');
const filterFallback = ref('');
let filterToken = 0;

/** 仅当图片节点、有图源且参数非中性时返回非空签名，其余一律走原图路径 */
function imageFilterWatchKey(): string {
  if (props.node.type !== 'image') return '';
  const src = mediaSrc();
  if (!src) return '';
  const state = readImageFilters(props.node.props);
  return hasActiveImageFilters(state) ? imageFilterKey(src, state) : '';
}

watch(
  imageFilterWatchKey,
  async key => {
    if (!key) {
      filteredSrc.value = '';
      filterFallback.value = '';
      return;
    }
    const src = mediaSrc();
    const state = readImageFilters(props.node.props);
    const cached = peekFilteredImage(src, state);
    if (cached) {
      filteredSrc.value = cached.dataUrl;
      filterFallback.value = '';
      return;
    }
    filterToken += 1;
    const token = filterToken;
    const ok = await prepareFilteredImage(src, state);
    if (token !== filterToken) return;
    const ready = ok ? peekFilteredImage(src, state) : null;
    filteredSrc.value = ready?.dataUrl ?? '';
    filterFallback.value = ready ? '' : imageFilterFallbackCss(state);
  },
  { immediate: true }
);

function mediaRadius(): string {
  if (props.node.type === 'avatar') return avatarRadius();
  const radius = props.node.radius;
  return typeof radius === 'number' ? `${radius}px` : '0';
}

function onMediaError() {
  mediaBroken.value = true;
}

function imageIsCarousel(): boolean {
  return props.node.type === 'image' && readImageSources(props.node.props).length > 1;
}

function imageShowArrows(): boolean {
  return imageIsCarousel() && readBool(props.node.props?.showArrows, true);
}

function imageShowDots(): boolean {
  return imageIsCarousel() && readBool(props.node.props?.showDots, true);
}

function onCarouselEnter() {
  if (props.node.type === 'image' && readBool(props.node.props?.pauseOnHover, true)) {
    carouselPaused.value = true;
  }
}

function onCarouselLeave() {
  carouselPaused.value = false;
}

function stepCarousel(delta: number, event: Event) {
  event.stopPropagation();
  event.preventDefault();
  if (props.readonly) return;
  const list = readImageSources(props.node.props);
  if (list.length < 2) return;
  const loop = readBool(props.node.props?.loop, true);
  let next = carouselIndex.value + delta;
  if (next < 0) next = loop ? list.length - 1 : 0;
  if (next >= list.length) next = loop ? 0 : list.length - 1;
  carouselIndex.value = next;
  mediaBroken.value = false;
  documentStore.setNodeProps([props.node.id], { active: next });
}

function goCarousel(index: number, event: Event) {
  event.stopPropagation();
  event.preventDefault();
  if (props.readonly) return;
  const list = readImageSources(props.node.props);
  const next = readCarouselActive(index, list.length);
  carouselIndex.value = next;
  mediaBroken.value = false;
  documentStore.setNodeProps([props.node.id], { active: next });
}

function iconView(): { known: boolean; className: string; strokeWidth: number } {
  const id = readIconId(props.node.props?.icon);
  const item = findIcon(id);
  const strokeWidth = readIconStrokeWidth(props.node.props?.strokeWidth);
  if (!item) return { known: false, className: '', strokeWidth };
  return { known: true, className: item.className, strokeWidth };
}

function avatarStatusStyle(): Record<string, string> | null {
  const status = readAvatarStatus(props.node.props?.status);
  const color = avatarStatusColor(status);
  if (!color) return null;
  return { background: color };
}

/**
 * 形状填充色。
 * 直接复用 paintToCss：它输出的颜色 / 渐变字符串对 SVG 的 fill 属性同样有效
 * （fill 接受 CSS 颜色与渐变函数）。none 类型返回 transparent，与节点外观一致。
 */
function shapeFill(): string {
  const fillId = props.node.tokenBindings?.fillTokenId;
  if (fillId) {
    const value = resolveToken(documentStore.tokenCollections(), fillId, documentStore.tokenMode);
    if (typeof value === 'string') return value;
  }
  const fill = props.node.style?.fill;
  if (!fill || fill.type === 'none') return 'transparent';
  return paintToCss(fill);
}

/**
 * 形状描边样式。
 * 与原 render.js 的 drawShape 对齐：fill + stroke 都画在 path 上。
 * stroke 的 align（inside/outside）用 SVG 难以精确表达，这里统一按 center 处理 ——
 * 白板形状的描边默认居中，差异只在视觉上缩小/放大半个线宽，可接受。
 */
function shapeStrokeStyle(): Record<string, string> {
  const stroke = props.node.style?.stroke;
  if (!stroke || stroke.width <= 0) return { stroke: 'none' };
  let color = stroke.color ?? '#1e1e1e';
  const strokeId = props.node.tokenBindings?.strokeTokenId;
  if (strokeId) {
    const value = resolveToken(documentStore.tokenCollections(), strokeId, documentStore.tokenMode);
    if (typeof value === 'string') color = value;
  }
  const result: Record<string, string> = {
    stroke: color,
    strokeWidth: String(stroke.width),
    // 拐角缺省仍为 round（与加入本字段前的渲染完全一致），仅当用户显式选择才覆盖。B13，20261005-chenweihua
    strokeLinejoin: stroke.lineJoin ?? 'round'
  };
  if (stroke.dash && stroke.dash.length > 0) result.strokeDasharray = stroke.dash.join(' ');
  return result;
}

/** 转曲后的 vector 节点 path d */
function vectorPathD(): string | null {
  if (props.node.type !== 'vector') return null;
  const v = props.node as VectorNode;
  if (!v.subPaths?.length) return null;
  const d = subPathsToD(v.subPaths);
  return d || null;
}

type SvgFillRule = 'inherit' | 'evenodd' | 'nonzero';

function vectorFillRule(): SvgFillRule {
  if (props.node.type !== 'vector') return 'nonzero';
  return ((props.node as VectorNode).fillRule as SvgFillRule | undefined) ?? 'nonzero';
}

function connectorLocals() {
  const from = connAnchor().from;
  const to = connAnchor().to;
  const fromSide = props.node.from?.port ?? inferSide(from, to);
  const toSide = props.node.to?.port ?? inferSide(to, from);
  return routePoints(from, fromSide, to, toSide, readRouteKind(props.node.props?.route));
}

function connectorPathD(): string {
  return routePathD(connectorLocals(), readRouteKind(props.node.props?.route));
}

/** 连线虚线。与直线同一套间隔算法。20260920-chenweihua */
function connectorDashArray(): string | undefined {
  if (readDash(props.node.props?.dash) !== 'dashed') return undefined;
  const thickness = Math.max(1, vectorStrokeWidth());
  return `${Math.max(4, thickness * 3)} ${Math.max(3, thickness * 2)}`;
}

function connectorStartArrow(): string {
  if (readLineCap(props.node.props?.startCap, 'none') !== 'arrow') return '';
  const kind = readRouteKind(props.node.props?.route);
  return arrowPathD(connectorLocals(), 'start', kind);
}

/** 终点缺省箭头，与素材默认一致。 */
function connectorEndArrow(): string {
  if (readLineCap(props.node.props?.endCap, 'arrow') !== 'arrow') return '';
  const kind = readRouteKind(props.node.props?.route);
  return arrowPathD(connectorLocals(), 'end', kind);
}

/** 连线中点白底标签。空文案不画。曲线落弧中。20260922/20260923-chenweihua */
function connectorLabelChrome(): { text: string; x: number; y: number } | null {
  if (props.node.type !== 'connector') return null;
  const text = readConnectorLabel(props.node.props?.label);
  if (!text) return null;
  const kind = readRouteKind(props.node.props?.route);
  const mid = connectorLabelPoint(connectorLocals(), kind);
  return { text, x: mid.x, y: mid.y };
}

/**
 * 变换结束：把几何提交上去。
 * 三个事件都传同一份 DragData，因此共用一个处理器 ——
 * 分开写三个函数只会让「忘了提交 angle」这类疏漏更容易发生。
 */
function onTransformEnd(data: { left: number; top: number; width: number; height: number; angle: number }) {
  if (props.readonly) return;
  emit('transformEnd', props.node, data);
}

/**
 * Shift 旋转吸附（D2.28）+ 自定义原点校正 left/top（D2.29）。
 * 改 payload（es-drager dragData 活引用）即时反映到 DOM。20260924-chenweihua
 */
function applyRotateSnap(data: DragPayload) {
  if (!isShiftPressed()) return;
  data.angle = snapRotateDegrees(data.angle);
}

/** 旋转起手快照：全程相对起手角校正。20260924-chenweihua（D2.29） */
let rotateGesture: {
  left: number;
  top: number;
  width: number;
  height: number;
  angle: number;
  ox: number;
  oy: number;
} | null = null;

function applyOriginRotateAdjust(data: DragPayload) {
  const g = rotateGesture;
  if (!g || isCenterOrigin({ x: g.ox, y: g.oy })) return;
  const adj = adjustBoxForRotate(
    { left: g.left, top: g.top, width: g.width, height: g.height },
    { x: g.ox, y: g.oy },
    g.angle,
    data.angle
  );
  data.left = adj.left;
  data.top = adj.top;
}

function onRotateStart(data: DragPayload) {
  if (props.readonly) return;
  const origin = resolveOrigin(props.node);
  rotateGesture = {
    left: data.left,
    top: data.top,
    width: data.width,
    height: data.height,
    angle: data.angle,
    ox: origin.x,
    oy: origin.y
  };
}

function onRotate(data: DragPayload) {
  if (props.readonly) return;
  applyRotateSnap(data);
  applyOriginRotateAdjust(data);
}

function onRotateEnd(data: DragPayload) {
  applyRotateSnap(data);
  applyOriginRotateAdjust(data);
  rotateGesture = null;
  onTransformEnd(data);
}

/** 原点手柄：拖中用 draft，松手一次写入。20260924-chenweihua（D2.29） */
const originDraft = ref<{ x: number; y: number } | null>(null);
let originDrag: { lastX: number; lastY: number } | null = null;

function originHandleStyle(): Record<string, string> {
  const o = originDraft.value ?? resolveOrigin(props.node);
  return { left: `${o.x * 100}%`, top: `${o.y * 100}%` };
}

function showOriginHandle(): boolean {
  return (
    props.selected &&
    !props.readonly &&
    !props.node.locked &&
    !props.dragBlocked &&
    !props.pathEditing &&
    !editingText.value &&
    editingCell.value === null
  );
}

function onOriginPointerDown(event: PointerEvent) {
  if (!showOriginHandle()) return;
  event.stopPropagation();
  event.preventDefault();
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  originDrag = { lastX: event.clientX, lastY: event.clientY };
  originDraft.value = resolveOrigin(props.node);
}

function onOriginPointerMove(event: PointerEvent) {
  if (!originDrag || !originDraft.value) return;
  const zoom = props.zoom || 1;
  const dx = (event.clientX - originDrag.lastX) / zoom;
  const dy = (event.clientY - originDrag.lastY) / zoom;
  originDrag.lastX = event.clientX;
  originDrag.lastY = event.clientY;
  const local = rotatePoint({ x: dx, y: dy }, { x: 0, y: 0 }, -(props.node.rotate ?? 0));
  const w = Math.max(1, props.node.width);
  const h = Math.max(1, props.node.height);
  originDraft.value = clampOrigin(originDraft.value.x + local.x / w, originDraft.value.y + local.y / h);
}

function onOriginPointerUp(event: PointerEvent) {
  if (!originDrag) return;
  originDrag = null;
  const draft = originDraft.value;
  originDraft.value = null;
  if (!draft) return;
  const cur = resolveOrigin(props.node);
  if (Math.abs(draft.x - cur.x) < 1e-6 && Math.abs(draft.y - cur.y) < 1e-6) return;
  documentStore.setNodeField([props.node.id], {
    transformOriginX: draft.x,
    transformOriginY: draft.y
  });
  try {
    (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
  } catch {
    /* already released */
  }
}

function nodeChrome(): string {
  if (isVirtualInstanceChildId(props.node.id)) return 'is-instance-child';
  if (props.node.componentId) return 'is-instance';
  if (documentStore.isMainComponent(props.node.id)) return 'is-main-component';
  return '';
}

function onPointerDown(event: PointerEvent) {
  // 预览态与编辑态的按钮链接判定走同一纯函数（core/interactive/linkJump.ts）。
  // 差异只有一处：编辑态要 Alt 才跳（不与选中/拖拽冲突），预览态普通点击即跳。
  // 20261013-chenweihua
  const jump = resolveButtonLinkJump(
    { type: props.node.type, props: props.node.props },
    { readonly: props.readonly, altKey: event.altKey }
  );
  if (jump.open) {
    if (jump.newTab) window.open(jump.url, '_blank', 'noopener,noreferrer');
    else window.location.assign(jump.url);
  }
  if (props.readonly) return;
  // 祖先锁定：事件穿透到父容器，本节点不抢选中。P1-T26-04。20260922-chenweihua
  if (props.selectBlocked) return;
  // 页签/导航/下拉展开项与轮播点等：只做内部交互，不选中节点。20260922-chenweihua
  if (
    event.target instanceof Element &&
    event.target.closest(
      '.studio-node__tabs-item, .studio-node__nav-item, .studio-node__list-menu, .studio-node__form-control.is-select-expand, .studio-node__carousel-arrow, .studio-node__carousel-dot'
    )
  ) {
    return;
  }
  emit('select', props.node.id, event.shiftKey, event.ctrlKey || event.metaKey);
}

/** 向上收集会裁子节点的祖先，供 clip-path。20260920-chenweihua */
function clippingAncestors(): Array<{ left: number; top: number; width: number; height: number }> {
  const out: Array<{ left: number; top: number; width: number; height: number }> = [];
  let walk = props.node.parentId;
  while (walk) {
    const parent = documentStore.componentById.get(walk);
    if (!parent) break;
    if (parentClipsChildren(parent.type, parent.props)) {
      out.push({ left: parent.left, top: parent.top, width: parent.width, height: parent.height });
    }
    walk = parent.parentId;
  }
  return out;
}

/**
 * 同级蒙版 clip-path（P3-T39-01）。与祖先 inset 冲突时优先蒙版 path。
 * 20260923-chenweihua
 */
function siblingMaskClipPath(boxW: number, boxH: number): string | null {
  if (isActiveMask(props.node)) return null;
  const mask = findMaskFor(props.node, documentStore.orderedComponents);
  if (!mask) return null;
  return maskClipPathCss(mask, {
    left: props.node.left,
    top: props.node.top,
    width: boxW,
    height: boxH,
    rotate: props.node.rotate
  });
}

// eslint-disable-next-line complexity -- 根节点样式聚合（预览覆写/蒙版/遮罩分支），拆分即改渲染结构。20261007
function nodeRootStyle(): Record<string, string> {
  const style: Record<string, string> = {};
  const boxW = editHugBox.value?.width ?? props.node.width;
  const boxH = editHugBox.value?.height ?? props.node.height;
  // 蒙版 path 优先于祖先矩形 inset（Figma：形状蒙版压过 frame clip）
  const maskClip = siblingMaskClipPath(boxW, boxH);
  if (maskClip) {
    style.clipPath = maskClip;
  } else {
    const path = ancestorClipPath(
      { left: props.node.left, top: props.node.top, width: boxW, height: boxH },
      clippingAncestors()
    );
    if (path) style.clipPath = path;
  }
  if (props.node.type === 'modal' && readBool(props.node.props?.mask, false) && props.node.parentId) {
    style.overflow = 'visible';
  }
  // 预览态：挂了元素超链接的节点给手型光标，提示可点。
  // 只认 link，不扩展到 events —— 事件节点现行的光标表现不属于本次改动范围。20261005-chenweihua
  if (props.readonly && hasElementLink(props.node.link)) style.cursor = 'pointer';
  // 预览动作覆写：隐藏 / 透明度 / 位移尺寸 / 浮层抬升（文档 34 E5）。20260923-chenweihua
  const ov = runtimeOverride();
  if (ov) {
    if (ov.hidden) style.display = 'none';
    if (ov.opacity !== null && ov.opacity !== undefined) style.opacity = String(ov.opacity);
    if (ov.x !== null && ov.x !== undefined) style.left = `${ov.x}px`;
    if (ov.y !== null && ov.y !== undefined) style.top = `${ov.y}px`;
    if (ov.width !== null && ov.width !== undefined) style.width = `${ov.width}px`;
    if (ov.height !== null && ov.height !== undefined) style.height = `${ov.height}px`;
    if (ov.rotate !== null && ov.rotate !== undefined) style.transform = `rotate(${ov.rotate}deg)`;
    // openOverlay：抬升 z-index，保证压在同页节点之上
    if (ov.overlayLayer !== null && ov.overlayLayer !== undefined) {
      style.zIndex = String(9000 + ov.overlayLayer);
      if (ov.hidden !== true) style.display = '';
    }
  }
  return style;
}

function scrollShowsBar(): boolean {
  return props.node.type === 'scroll' && readScrollOverflow(props.node.props?.overflow) === 'scroll';
}

/**
 * 弹层遮罩样式的单槽缓存。
 *
 * 遮罩几何只取决于本节点与父节点的位置尺寸，而模板里同一个元素要问两次
 * （v-if 判存在、:style 取值），不缓存就是两次对象分配 + 两次计算。
 * 用单槽而非 Map：只有一个节点会遮罩，且模板连续两次取，命中率高。
 * 校验键取 node / parent 引用 + revision：父节点被拖动时 parentId 不变但引用变了，
 * 只比 parentId 会漏判，20261006-chenweihua
 */
let modalMaskCache: {
  revision: number;
  node: ComponentSchema;
  parent: ComponentSchema | undefined;
  style: Record<string, string> | null;
} | null = null;

function modalMaskStyle(): Record<string, string> | null {
  const node = props.node;
  const parent = node.parentId ? documentStore.componentById.get(node.parentId) : undefined;
  const hit = modalMaskCache;
  if (hit && hit.revision === props.revision && hit.node === node && hit.parent === parent) {
    return hit.style;
  }
  let style: Record<string, string> | null = null;
  if (node.type === 'modal') {
    if (readBool(node.props?.mask, false) && parent) {
      style = {
        left: `${parent.left - node.left}px`,
        top: `${parent.top - node.top}px`,
        width: `${parent.width}px`,
        height: `${parent.height}px`
      };
    }
  }
  modalMaskCache = { revision: props.revision, node, parent, style };
  return style;
}

function modalChrome(): {
  title: string;
  showClose: boolean;
  showFooter: boolean;
  cancelText: string;
  okText: string;
} | null {
  if (props.node.type !== 'modal') return null;
  return {
    title: readModalTitle(props.node.props?.title),
    showClose: readBool(props.node.props?.showClose, true),
    showFooter: readModalShowFooter(props.node.props?.showFooter),
    cancelText: readModalCancelText(props.node.props?.cancelText),
    okText: readModalOkText(props.node.props?.okText)
  };
}

function cardChrome(): {
  showHead: boolean;
  title: string;
  extra: string;
  desc: string;
  cover: string;
  actions: string[];
} | null {
  if (props.node.type !== 'card') return null;
  const rawTitle = props.node.props?.title;
  const title = rawTitle === undefined ? '卡片标题' : readCardTitle(rawTitle);
  const extra = readCardExtra(props.node.props?.extra);
  const rawDesc = props.node.props?.desc;
  const desc = rawDesc === undefined ? '卡片描述' : readCardDesc(rawDesc);
  return {
    showHead: Boolean(title || extra),
    title,
    extra,
    desc,
    cover: resolveStudioMediaUrl(readCardCover(props.node.props?.cover)),
    actions: readCardActions(props.node.props?.actions)
  };
}

/** 画布页签/导航项：含一级子树，供下拉预览。20260922-chenweihua */
type ListChromeItem = {
  text: string;
  icon?: string;
  hasKids: boolean;
  children: SelectOptionItem[];
};

function tabsChrome(): {
  items: ListChromeItem[];
  active: number;
  variant: string;
  position: string;
  size: string;
  centered: boolean;
  fontSize: number;
  padH: number;
} | null {
  if (props.node.type !== 'tabs') return null;
  const tree = readSelectOptionTree(props.node.props?.items, [
    { text: '页签一' },
    { text: '页签二' },
    { text: '页签三' }
  ]);
  const size = readTabsSize(props.node.props?.size);
  const metrics = TABS_SIZE[size];
  return {
    items: tree.map(item => ({
      text: item.text,
      icon: item.icon,
      hasKids: Boolean(item.children?.length),
      children: item.children ?? []
    })),
    active: readListActive(props.node.props?.active, tree.length),
    variant: readTabsVariant(nodeVariantSource()),
    position: readTabsPosition(props.node.props?.tabPosition),
    size,
    centered: readTabsCentered(props.node.props?.centered),
    fontSize: metrics.fontSize,
    padH: metrics.padH
  };
}

function navChrome(): {
  items: ListChromeItem[];
  active: number;
  itemWidth: number;
  mode: string;
  theme: string;
  collapsed: boolean;
} | null {
  if (props.node.type !== 'nav') return null;
  const tree = readSelectOptionTree(props.node.props?.items, [{ text: '首页' }, { text: '产品' }, { text: '关于' }]);
  return {
    items: tree.map(item => ({
      text: item.text,
      icon: item.icon,
      hasKids: Boolean(item.children?.length),
      children: item.children ?? []
    })),
    active: readListActive(props.node.props?.active, tree.length),
    itemWidth: readNavItemWidth(props.node.props?.itemWidth),
    mode: readNavMode(props.node.props?.mode),
    theme: readNavTheme(props.node.props?.theme),
    collapsed: readNavCollapsed(props.node.props?.collapsed)
  };
}

/** 导航项外壳尺寸：折叠固 48；纵向时 itemWidth 当下限高。20260922-chenweihua */
function navItemWrapStyle(chrome: NonNullable<ReturnType<typeof navChrome>>) {
  if (chrome.collapsed) {
    return chrome.mode === 'vertical' ? { width: '100%', minHeight: '48px', height: '48px' } : { width: '48px' };
  }
  if (chrome.mode === 'vertical') {
    return { width: '100%', minHeight: `${chrome.itemWidth}px` };
  }
  return { width: `${chrome.itemWidth}px` };
}

/** 折叠态无图标时画文案首字。20260922-chenweihua */
function navCollapsedGlyph(item: ListChromeItem): string {
  const text = item.text.trim();
  return text ? text.slice(0, 1) : '·';
}

function listItemIcon(icon: string | undefined) {
  return optionIconRender(icon);
}

/** 当前展开的一级项下标；-1 关闭。仅设计态预览，不写 props。20260922-chenweihua */
const listMenuOpen = ref(-1);
/** 二级子菜单悬停路径（子项下标）。 */
const listSubOpen = ref(-1);

function stopListPointer(event: Event) {
  event.stopPropagation();
  event.preventDefault();
  if (typeof (event as PointerEvent).stopImmediatePropagation === 'function') {
    (event as PointerEvent).stopImmediatePropagation();
  }
}

function closeListMenu() {
  listMenuOpen.value = -1;
  listSubOpen.value = -1;
}

function onListMenuDocPointer(event: PointerEvent) {
  if (listMenuOpen.value < 0) return;
  const t = event.target;
  if (!(t instanceof Element)) {
    closeListMenu();
    return;
  }
  if (t.closest('.studio-node__list-wrap, .studio-node__list-menu')) return;
  closeListMenu();
}

watch(
  () => props.node.id,
  () => closeListMenu()
);

watch(listMenuOpen, open => {
  if (open >= 0) {
    // 下一帧再挂外点关闭，避免同一次 pointerdown 立刻关掉。20260922-chenweihua
    nextTick(() => {
      if (listMenuOpen.value >= 0) {
        document.addEventListener('pointerdown', onListMenuDocPointer, true);
      }
    });
  } else {
    document.removeEventListener('pointerdown', onListMenuDocPointer, true);
  }
});

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onListMenuDocPointer, true);
});

function setListActive(index: number, event: Event) {
  // 捕获阶段拦截，避免 es-drager / 父级选中。20260922-chenweihua
  stopListPointer(event);
  if (props.readonly) return;
  if (props.node.type !== 'tabs' && props.node.type !== 'nav') return;
  const fallback: SelectOptionItem[] =
    props.node.type === 'nav'
      ? [{ text: '首页' }, { text: '产品' }, { text: '关于' }]
      : [{ text: '页签一' }, { text: '页签二' }, { text: '页签三' }];
  const tree = readSelectOptionTree(props.node.props?.items, fallback);
  documentStore.setNodeProps([props.node.id], { active: readListActive(index, tree.length) });
  const kids = tree[index]?.children;
  if (kids?.length) {
    if (listMenuOpen.value === index) closeListMenu();
    else {
      listMenuOpen.value = index;
      listSubOpen.value = -1;
    }
  } else {
    closeListMenu();
  }
}

/** 点子项：只预览/关菜单，不改 active（active 仍是一级）。20260922-chenweihua */
function onListChildPointer(event: Event) {
  stopListPointer(event);
  closeListMenu();
}

function onListSubEnter(index: number) {
  listSubOpen.value = index;
}
</script>

<template>
  <ESDrager
    ref="rootRef"
    :left="node.left"
    :top="node.top"
    :width="editHugBox?.width ?? node.width"
    :height="editHugBox?.height ?? node.height"
    :angle="node.rotate"
    :scale-ratio="zoom"
    :equal-proportion="Boolean(node.aspectLock)"
    :resizable="!readonly"
    :rotatable="!readonly"
    :snap="false"
    :markline="false"
    :border="false"
    :snap-threshold="SNAP_THRESHOLD_SCREEN / zoom"
    :boundary="true"
    :disabled-key-event="true"
    :disabled="
      readonly ||
      Boolean(dragBlocked) ||
      node.locked ||
      pathEditing ||
      cropEditing ||
      editingText ||
      editingCell !== null ||
      draftColWidths !== null ||
      isVirtualInstanceChildId(node.id)
    "
    :selected="selected"
    :min-width="8"
    :min-height="8"
    class="studio-node"
    :class="[
      {
        'is-selected': selected,
        'is-dragging': isDragging,
        'is-locked': node.locked || dragBlocked,
        'is-select-blocked': selectBlocked,
        'is-editing-text': editingText,
        'is-text-overflow-visible': textOverflowMode() === 'visible',
        'is-marquee-hit': marqueeHit,
        'is-list-menu-open': listMenuOpen >= 0 || selectMenuOpen,
        // 业务容器悬停工具条伸出盒外：解除 paint containment。20261006-chenweihua
        'is-biz-toolbar-open': isBizNode() && showBizToolbar,
        // 设了外阴影：常态解除 paint containment，否则阴影被节点盒自身裁掉。20261214-chenweihua
        'is-shadow-bleed': hasOuterShadow(),
        'is-frame-label': Boolean(frameLabelChrome()),
        'is-mask': isActiveMask(node),
        'is-frame': node.type === 'frame',
        'is-group': node.type === 'group'
      },
      nodeChrome()
    ]"
    :style="nodeRootStyle()"
    :data-node-id="node.id"
    :data-node-type="node.type"
    :data-interactive="capabilityOf(node) ? '1' : undefined"
    :data-revision="revision"
    draggable="true"
    @dragstart.prevent
    @drag-start="onDragStart"
    @drag="onDrag"
    @drag-end="onDragEnd"
    @resize-start="onResizeStart"
    @resize="onResize"
    @resize-end="onResizeEnd"
    @rotate-start="onRotateStart"
    @rotate="onRotate"
    @rotate-end="onRotateEnd"
    @pointerdown="onPointerDown"
    @dblclick="onDblClick"
    @pointerenter="handlePointerEnter"
    @pointerleave="handlePointerLeave"
  >
    <div v-if="modalMaskStyle()" class="studio-node__modal-mask" :style="modalMaskStyle()!" />
    <div
      class="studio-node__body"
      :class="{ 'is-shape': isPathNode() || node.type === 'vector' }"
      :style="visualStyle()"
    >
      <!-- 画笔/连线是矢量对象，不能按色块渲染：pen 画折线（压感分段），connector 画带箭头的线段 -->
      <!--
        penSegments() 模板内出现两次（v-if + v-for），这是有意设计：
        1) penSegments 是普通函数而非 computed——节点是普通对象（非响应式 Proxy），
           computed 缓存依赖不会因 node.props.pressure / node.points 字段变化而失效，
           改 computed 会导致节点更新后渲染旧缓存，引入 bug；
        2) 两次调用间隔极短（同一 render tick），JS 引擎 inline cache 命中率高；
        3) 单点段已被重复坐标处理，polyline 字符串拼接量极小，二次调用 cost 可忽略。
        最佳实践 = 保持函数调用，不硬套 computed 缓存。20261001-chenweihua
      -->
      <svg
        v-if="node.type === 'pen'"
        class="studio-node__vector"
        :viewBox="`0 0 ${node.width} ${node.height}`"
        preserveAspectRatio="none"
      >
        <template v-if="penSegments()">
          <polyline
            v-for="(seg, i) in penSegments()!"
            :key="i"
            :points="seg.pts"
            fill="none"
            :stroke="vectorStroke()"
            :stroke-width="seg.width"
            stroke-linejoin="round"
            stroke-linecap="round"
          />
        </template>
        <polyline
          v-else
          :points="penPointsAttr()"
          fill="none"
          :stroke="vectorStroke()"
          :stroke-width="vectorStrokeWidth()"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
      </svg>
      <div v-else-if="node.type === 'connector'" class="studio-node__connector">
        <svg class="studio-node__vector" :viewBox="`0 0 ${node.width} ${node.height}`" preserveAspectRatio="none">
          <path
            :d="connectorPathD()"
            fill="none"
            :stroke="vectorStroke()"
            :stroke-width="vectorStrokeWidth()"
            :stroke-dasharray="connectorDashArray()"
            stroke-linejoin="round"
            stroke-linecap="round"
          />
          <path v-if="connectorStartArrow()" :d="connectorStartArrow()" :fill="vectorStroke()" />
          <path v-if="connectorEndArrow()" :d="connectorEndArrow()" :fill="vectorStroke()" />
        </svg>
        <span
          v-if="connectorLabelChrome()"
          class="studio-node__connector-label"
          :style="{ left: `${connectorLabelChrome()!.x}px`, top: `${connectorLabelChrome()!.y}px` }"
        >
          {{ connectorLabelChrome()!.text }}
        </span>
      </div>
      <svg v-else-if="node.type === 'line'" class="studio-node__vector" :viewBox="`0 0 ${node.width} ${node.height}`">
        <line
          :x1="lineFigure().x1"
          :y1="lineFigure().y1"
          :x2="lineFigure().x2"
          :y2="lineFigure().y2"
          fill="none"
          :stroke="vectorStroke()"
          :stroke-width="vectorStrokeWidth()"
          :stroke-dasharray="lineFigure().dash || undefined"
          stroke-linecap="round"
        />
        <polygon v-if="lineFigure().start" :points="lineFigure().start ?? undefined" :fill="vectorStroke()" />
        <polygon v-if="lineFigure().end" :points="lineFigure().end ?? undefined" :fill="vectorStroke()" />
      </svg>
      <div
        v-else-if="node.type === 'divider'"
        class="studio-node__divider"
        :class="{ 'is-vertical': dividerVertical(), 'is-plain': dividerPlain() }"
        :style="dividerBoxStyle()"
      >
        <i :style="dividerLineStyle()" />
        <span v-if="dividerText()" class="studio-node__divider-text">{{ dividerText() }}</span>
        <i v-if="dividerText()" :style="dividerLineStyle()" />
      </div>
      <div v-else-if="node.type === 'progress'" class="studio-node__progress" :class="`is-${progressView().type}`">
        <template v-if="progressView().type === 'line'">
          <div
            class="studio-node__progress-track"
            :style="{
              background: progressView().track,
              height: `${progressView().strokeWidth}px`,
              borderRadius: typeof node.radius === 'number' ? `${node.radius}px` : '5px'
            }"
          >
            <i
              class="studio-node__progress-bar"
              :style="{
                width: `${progressView().value}%`,
                background: progressView().color,
                borderRadius: typeof node.radius === 'number' ? `${node.radius}px` : '5px'
              }"
            />
          </div>
          <span v-if="progressView().showInfo" class="studio-node__progress-info">{{ progressView().value }}%</span>
        </template>
        <div v-else class="studio-node__progress-ring">
          <svg
            class="studio-node__progress-svg"
            :viewBox="`0 0 ${node.width} ${node.height}`"
            preserveAspectRatio="xMidYMid meet"
          >
            <path
              :d="progressRingPath(progressRingKind())"
              fill="none"
              :stroke="progressView().track"
              :stroke-width="progressView().strokeWidth"
              stroke-linecap="round"
            />
            <path
              :d="progressRingPath(progressRingKind())"
              fill="none"
              :stroke="progressView().color"
              :stroke-width="progressView().strokeWidth"
              stroke-linecap="round"
              :stroke-dasharray="`${(progressView().value / 100) * progressRingLen(progressRingKind())} ${progressRingLen(progressRingKind())}`"
            />
          </svg>
          <span v-if="progressView().showInfo" class="studio-node__progress-ring-info">
            {{ progressView().value }}%
          </span>
        </div>
      </div>
      <div v-else-if="node.type === 'slider' && !readonly" class="studio-node__slider">
        <div class="studio-node__slider-track">
          <i class="studio-node__slider-fill" :style="{ width: `${sliderView().pct}%` }" />
          <i class="studio-node__slider-thumb" :style="{ left: `${sliderView().pct}%` }" />
        </div>
        <span v-if="sliderView().showValue" class="studio-node__slider-val">{{ sliderView().value }}</span>
      </div>
      <div v-else-if="node.type === 'rate' && !readonly" class="studio-node__rate">
        <span
          v-for="i in rateView().count"
          :key="i"
          class="studio-node__rate-star"
          :class="{ 'is-on': i <= Math.floor(rateView().value) }"
        >
          ★
        </span>
      </div>
      <div v-else-if="node.type === 'steps'" class="studio-node__steps">
        <div
          v-for="(label, i) in stepsView().items"
          :key="i"
          class="studio-node__step"
          :class="{
            'is-done': i < stepsView().current,
            'is-current': i === stepsView().current
          }"
        >
          <i class="studio-node__step-dot">{{ i < stepsView().current ? '✓' : i + 1 }}</i>
          <span class="studio-node__step-label">{{ label }}</span>
          <i v-if="i < stepsView().items.length - 1" class="studio-node__step-line" />
        </div>
      </div>
      <div v-else-if="drawerChrome()" class="studio-node__drawer" :data-place="drawerChrome()!.placement">
        <div class="studio-node__drawer-bar">
          <span class="studio-node__drawer-title">{{ drawerChrome()!.title }}</span>
          <span v-if="drawerChrome()!.showClose" class="studio-node__drawer-x" aria-hidden="true">×</span>
        </div>
        <div class="studio-node__drawer-body" />
      </div>
      <div v-else-if="node.type === 'collapse'" class="studio-node__collapse">
        <div v-for="(item, i) in collapseView().items" :key="i" class="studio-node__collapse-item">
          <div class="studio-node__collapse-head">
            <span>{{ item.title }}</span>
            <span>{{ collapseView().active.has(i) ? '−' : '+' }}</span>
          </div>
          <div v-if="collapseView().active.has(i)" class="studio-node__collapse-body">{{ item.content }}</div>
        </div>
      </div>
      <div v-else-if="node.type === 'notification'" class="studio-node__notify">
        <i class="studio-node__notify-bar" :style="{ background: notifyView().accent }" />
        <div class="studio-node__notify-main">
          <strong>{{ notifyView().title }}</strong>
          <p v-if="notifyView().description">{{ notifyView().description }}</p>
        </div>
      </div>
      <div v-else-if="node.type === 'date' && !readonly" class="studio-node__date">
        <span class="studio-node__date-icon i-lucide-calendar" />
        <span>{{ dateLabel() }}</span>
      </div>
      <div v-else-if="node.type === 'upload' && !readonly" class="studio-node__upload">
        <span class="studio-node__upload-icon i-lucide-upload" />
        <strong>{{ uploadView().text }}</strong>
        <span v-if="uploadView().tip" class="studio-node__upload-tip">{{ uploadView().tip }}</span>
      </div>
      <div
        v-else-if="(node.type === 'cascader' || node.type === 'treeSelect') && !readonly"
        class="studio-node__path-select"
      >
        <span class="studio-node__path-select-text">{{ pathSelectLabel() }}</span>
        <span class="studio-node__path-select-caret">▾</span>
      </div>
      <div v-else-if="node.type === 'timeline'" class="studio-node__timeline">
        <div v-for="(item, i) in timelineView().items" :key="i" class="studio-node__timeline-item">
          <i class="studio-node__timeline-dot" />
          <div class="studio-node__timeline-main">
            <strong>{{ item.title }}</strong>
            <span v-if="item.time">{{ item.time }}</span>
          </div>
        </div>
      </div>
      <div v-else-if="node.type === 'tree'" class="studio-node__tree">
        <div
          v-for="(row, i) in treeRows()"
          :key="i"
          class="studio-node__tree-row"
          :style="{ paddingLeft: `${8 + row.depth * 14}px` }"
        >
          {{ row.depth ? '└ ' : '' }}{{ row.label }}
        </div>
      </div>
      <!-- 单次求值，避免同帧多次分配。20260923-chenweihua -->
      <div v-else-if="node.type === 'transfer' && !readonly" class="studio-node__transfer">
        <template v-for="(tv, tvIdx) in [transferView()]" :key="`T-${tvIdx}`">
          <div class="studio-node__transfer-pane">
            <header>{{ tv.leftTitle }}</header>
            <div v-for="(t, i) in tv.source" :key="`s${i}`" class="studio-node__transfer-row">{{ t }}</div>
          </div>
          <div class="studio-node__transfer-mid">↔</div>
          <div class="studio-node__transfer-pane">
            <header>{{ tv.rightTitle }}</header>
            <div v-for="(t, i) in tv.target" :key="`t${i}`" class="studio-node__transfer-row">{{ t }}</div>
          </div>
        </template>
      </div>
      <div v-else-if="node.type === 'popover'">
        <template v-for="(pv, pvIdx) in [popoverView()]" :key="`P-${pvIdx}`">
          <div class="studio-node__popover" :data-place="pv.placement">
            <strong>{{ pv.title }}</strong>
            <p v-if="pv.content">{{ pv.content }}</p>
          </div>
        </template>
      </div>
      <!-- eslint-disable-next-line vue/no-v-html, v-html-sanitize/require-sanitized-v-html -- richTextHtml() 先经 sanitizeRichTextHtml 消毒（见 1572 行注释） -->
      <div v-else-if="node.type === 'richText'" class="studio-node__richtext" v-html="richTextHtml()" />
      <div
        v-else-if="node.type === 'switch' && !readonly"
        class="studio-node__switch"
        :class="{ 'is-on': switchOn(), 'is-loading': switchIsLoading() }"
        :style="switchBoxStyle()"
      >
        <span v-if="switchTrackText()" class="studio-node__switch-text">{{ switchTrackText() }}</span>
        <i class="studio-node__switch-knob">
          <i v-if="switchIsLoading()" class="studio-node__btn-spin studio-node__switch-spin" aria-hidden="true" />
        </i>
      </div>
      <div
        v-else-if="node.type === 'image'"
        class="studio-node__media"
        :class="{ 'is-carousel': imageIsCarousel() }"
        :style="{ borderRadius: mediaRadius(), background: trackFill() }"
        @pointerenter="onCarouselEnter"
        @pointerleave="onCarouselLeave"
      >
        <img
          v-if="mediaSrc() && !mediaBroken"
          class="studio-node__media-img"
          :src="filteredSrc || mediaSrc()"
          :style="{
            objectFit: mediaFit(),
            objectPosition: mediaObjectPosition(),
            objectViewBox: mediaViewBox(),
            clipPath: mediaClipPath(),
            filter: filterFallback || undefined
          }"
          alt=""
          draggable="false"
          @error="onMediaError"
        />
        <div v-else class="studio-node__media-ph">
          <span class="studio-node__media-ph-icon i-lucide-image" />
          <span>图片</span>
        </div>
        <button
          v-if="imageShowArrows()"
          type="button"
          class="studio-node__carousel-arrow is-prev"
          aria-label="上一张"
          @pointerdown.stop="stepCarousel(-1, $event)"
        >
          ‹
        </button>
        <button
          v-if="imageShowArrows()"
          type="button"
          class="studio-node__carousel-arrow is-next"
          aria-label="下一张"
          @pointerdown.stop="stepCarousel(1, $event)"
        >
          ›
        </button>
        <div v-if="imageShowDots()" class="studio-node__carousel-dots">
          <button
            v-for="(_, index) in imageSourcesList()"
            :key="index"
            type="button"
            class="studio-node__carousel-dot"
            :class="{ 'is-active': index === carouselIndex }"
            :aria-label="`第 ${index + 1} 张`"
            @pointerdown.stop="goCarousel(index, $event)"
          />
        </div>
      </div>
      <div
        v-else-if="node.type === 'avatar'"
        class="studio-node__avatar"
        :style="{ background: trackFill(), borderRadius: avatarRadius() }"
      >
        <img
          v-if="mediaSrc() && !mediaBroken"
          class="studio-node__avatar-img"
          :src="mediaSrc()"
          alt=""
          draggable="false"
          @error="onMediaError"
        />
        <span v-else class="studio-node__avatar-text">{{ readAvatarText(node.props?.text) }}</span>
        <i v-if="avatarStatusStyle()" class="studio-node__avatar-dot" :style="avatarStatusStyle()!" />
      </div>
      <div
        v-else-if="node.type === 'icon'"
        class="studio-node__glyph"
        :style="{
          color: node.style?.color ?? '#111827',
          '--un-icon-stroke-width': String(iconView().strokeWidth)
        }"
      >
        <span
          v-if="iconView().known"
          :class="iconView().className"
          class="studio-node__glyph-icon"
          :style="{ strokeWidth: String(iconView().strokeWidth) }"
        />
        <span v-else class="studio-node__glyph-unknown">?</span>
      </div>
      <div
        v-else-if="isCheckControl() && !readonly"
        class="studio-node__check-group"
        :class="{ 'is-button': checkIsButton(), [`is-${readCheckControlSize(node.props?.size)}`]: true }"
        :style="checkGroupStyle()"
      >
        <div
          v-for="(label, index) in checkOptions()"
          :key="index"
          class="studio-node__check"
          :class="{ 'is-on': checkItemOn(index) }"
        >
          <span
            v-if="!checkIsButton()"
            class="studio-node__check-mark"
            :class="{
              'is-radio': node.type === 'radio',
              'is-on': checkHalf() || checkItemOn(index),
              'is-half': checkHalf() && index === 0
            }"
            :style="{ width: `${checkMarkSize().mark}px`, height: `${checkMarkSize().mark}px` }"
          />
          <span class="studio-node__check-label">{{ label }}</span>
        </div>
      </div>
      <!--
        20261013-chenweihua：预览态真 HTML 控件。
        与下面的 div+span 假控件并存，互斥条件是 readonly。
        真控件的价值不只是「能打字」：状态由浏览器管，JS 侧不再需要事件模拟 + 类名切换，
        每次按键省掉一次响应式更新与重排，大页上这个差值最明显。
        事件一律 stop 冒泡，否则会被节点的 onPointerDown 当成「点空白画布」而清掉选中态。

        分支顺序即优先级：①勾选组 ②开关 ③其余取值类。
         模板里的注释必须用 HTML 注释语法，写成 CSS 注释会被 Vue 当文本节点，
        打断 v-if/v-else-if 链的相邻性，编译报「no adjacent v-if」，
        该模块返回 500、预览页整页白屏，且这个报错只在浏览器里出现、vitest 与 lint 都测不到。
         上游五处存量假控件分支（slider 2974 / rate 2981 / date 3029 / switch 3086 /
        isCheckControl 3186）必须各自带 `&& !readonly`：v-else-if 是短路的，
        谁在前谁先命中。真控件分支统一挂在下游，只靠「插在假控件之后」是脆弱的顺序假设，
        漏加守卫的表现是该类控件在预览态仍渲染成 div+span、点不动且没有任何报错。
      -->
      <div v-else-if="isLiveCheck()" class="studio-node__check-group" :style="checkGroupStyle()">
        <label
          v-for="(label, index) in checkOptions()"
          :key="index"
          class="studio-node__check studio-node__check--live"
        >
          <input
            class="studio-node__check-input"
            :type="node.type === 'radio' ? 'radio' : 'checkbox'"
            :name="node.type === 'radio' ? node.id : undefined"
            :checked="checkLiveOn(index)"
            :disabled="formDisabled() || formReadonly()"
            @change="onLiveCheck(index)"
            @pointerdown.stop
            @click.stop
          />
          <span class="studio-node__check-label">{{ label }}</span>
        </label>
      </div>
      <div v-else-if="isLiveSwitch()" class="studio-node__form studio-node__form--live">
        <span v-if="formLabel()" class="studio-node__form-label">
          {{ formLabel() }}
          <i v-if="formRequired()" class="studio-node__form-req">*</i>
        </span>
        <!--
          预览态开关：外壳几何直接复用编辑态那一份（switchBoxStyle / __switch-knob 都吃同一个类），
          避免「编辑态是胶囊、预览态是个方框」这种两态漂移 —— 20261028 反馈的「开关显示不对」
          根因就是这里原先只挂了一个裸 input，浏览器默认勾选方框和设计的胶囊毫无关系。
          套 <label> 把视觉隐藏的 checkbox 包住：点击切换、Space 键、focus-within 焦点环
          全部交给浏览器原生行为，自己不写任何事件逻辑。
        -->
        <label
          class="studio-node__switch studio-node__switch--live"
          :class="{ 'is-on': switchLiveOn() }"
          :style="switchBoxStyle(switchLiveOn())"
        >
          <input
            class="studio-node__switch-input"
            type="checkbox"
            role="switch"
            :checked="switchLiveOn()"
            :disabled="formDisabled() || formReadonly()"
            @change="onLiveSwitch"
            @pointerdown.stop
            @click.stop
          />
          <span v-if="switchTrackText(switchLiveOn())" class="studio-node__switch-text">
            {{ switchTrackText(switchLiveOn()) }}
          </span>
          <i class="studio-node__switch-knob" />
        </label>
      </div>
      <div v-else-if="isLiveValueControl()" class="studio-node__form studio-node__form--live">
        <span v-if="formLabel()" class="studio-node__form-label">
          {{ formLabel() }}
          <i v-if="formRequired()" class="studio-node__form-req">*</i>
        </span>
        <textarea
          v-if="node.type === 'textarea'"
          class="studio-node__live-control is-textarea"
          :style="formControlStyle()"
          :value="liveValue()"
          :placeholder="livePlaceholder()"
          :readonly="formReadonly()"
          :disabled="formDisabled()"
          :maxlength="readMaxLength(node.props?.maxLength) || undefined"
          @input="onLiveInput"
          @pointerdown.stop
          @click.stop
        />
        <select
          v-else-if="node.type === 'select'"
          class="studio-node__live-control is-select"
          :style="formControlStyle()"
          :value="liveValue()"
          :disabled="formDisabled()"
          @change="onLiveSelect"
          @pointerdown.stop
          @click.stop
        >
          <option value="" disabled>{{ livePlaceholder() }}</option>
          <option v-for="(opt, oi) in liveOptions()" :key="oi" :value="opt">{{ opt }}</option>
        </select>
        <input
          v-else-if="node.type === 'slider'"
          class="studio-node__live-control is-slider"
          type="range"
          :style="formControlStyle()"
          :min="liveRange().min"
          :max="liveRange().max"
          :step="liveRange().step"
          :value="liveRangeValue()"
          :disabled="formDisabled()"
          @input="onLiveInput"
          @pointerdown.stop
          @click.stop
        />
        <!--
          日期：类型由外观 tab 的 dateType 决定，直接映射成同名原生 input 的 type
          （date / time / week 三个单值型一字对应，零映射表）。
          区间型渲染起止两个控件，值合成 `开始,结束` 存 override.text。
        -->
        <template v-else-if="node.type === 'date'">
          <div v-if="liveDateIsRange()" class="studio-node__date-range">
            <input
              class="studio-node__live-control"
              :type="liveRangePartType()"
              :style="formControlStyle()"
              :value="liveDateRange()[0]"
              :disabled="formDisabled()"
              @input="onLiveDateRange(0, $event)"
              @change="onLiveDateRange(0, $event)"
              @pointerdown.stop
              @click.stop
            />
            <span class="studio-node__date-range-sep">~</span>
            <input
              class="studio-node__live-control"
              :type="liveRangePartType()"
              :style="formControlStyle()"
              :value="liveDateRange()[1]"
              :disabled="formDisabled()"
              @input="onLiveDateRange(1, $event)"
              @change="onLiveDateRange(1, $event)"
              @pointerdown.stop
              @click.stop
            />
          </div>
          <input
            v-else
            class="studio-node__live-control"
            :type="liveDateType()"
            :style="formControlStyle()"
            :value="liveValue()"
            :disabled="formDisabled()"
            @input="onLiveInput"
            @change="onLiveInput"
            @pointerdown.stop
            @click.stop
          />
        </template>
        <!--
          评分：渲染成星星按钮组。原先这里塞的是 input[type=range]，
          而 .is-rate 那条 CSS 把轨道收成 height:4px + 透明背景，
          视觉上只剩一根几乎看不见的细线 —— 就是「评分在预览页面都不显示」的成因。
          现在复用编辑态的 __rate-star.is-on 配色，点亮的星再点一次归零（allowClear）。
        -->
        <div v-else-if="node.type === 'rate'" class="studio-node__rate studio-node__rate--live">
          <button
            v-for="i in liveRate().count"
            :key="i"
            class="studio-node__rate-star"
            :class="{ 'is-on': i <= liveRate().value }"
            type="button"
            :disabled="formDisabled() || formReadonly()"
            :aria-label="`${i} 分`"
            @click="onLiveRate(i)"
            @pointerdown.stop
          >
            ★
          </button>
        </div>
        <select
          v-else-if="node.type === 'cascader' || node.type === 'treeSelect'"
          class="studio-node__live-control is-select"
          :style="formControlStyle()"
          :value="pathSelectValue()"
          :disabled="formDisabled()"
          @change="onLiveInput"
          @pointerdown.stop
          @click.stop
        >
          <option value="" disabled>{{ readSingleLine(node.props?.placeholder, '请选择') }}</option>
          <option v-for="opt in pathOptions()" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
        <div v-else-if="node.type === 'upload'" class="studio-node__upload-live">
          <div
            class="studio-node__upload studio-node__upload--live"
            :class="{ 'is-disabled': formDisabled() || formReadonly() }"
          >
            <span class="studio-node__upload-icon i-lucide-upload" />
            <strong>{{ uploadView().text }}</strong>
            <span class="studio-node__upload-tip">{{ uploadHint() }}</span>
            <!--
 落区上盖一层铺满的透明原生 file input：文件对话框交给操作系统，
                 JS 只做校验与留名，不自己画按钮再调 showPicker()（缩放画布里多一处兼容坑）。
-->
            <input
              class="studio-node__upload-input"
              type="file"
              multiple
              :accept="uploadAccept()"
              :disabled="formDisabled() || formReadonly()"
              @change="onLiveUpload"
              @pointerdown.stop
              @click.stop
            />
          </div>
          <ul v-if="uploadPicked().length" class="studio-node__upload-files">
            <li v-for="(name, i) in uploadPicked()" :key="i" class="studio-node__upload-file">
              <!-- 附件名做成按钮：点一下把原文件存到本地（预览态不上传，blob 只在内存） -->
              <button
                class="studio-node__upload-name"
                type="button"
                title="下载到本地"
                @click="downloadUploadFile(i, name)"
                @pointerdown.stop
              >
                {{ name }}
              </button>
              <button
                class="studio-node__upload-remove"
                type="button"
                aria-label="移除"
                @click="onLiveUploadRemove(i)"
                @pointerdown.stop
              >
                ×
              </button>
            </li>
          </ul>
          <p v-if="uploadError" class="studio-node__upload-error">{{ uploadError }}</p>
        </div>
        <div v-else-if="node.type === 'transfer'" class="studio-node__transfer studio-node__transfer--live">
          <!-- 单次求值，避免同帧多次分配（与假控件分支同一口径）。20261028-chenweihua -->
          <template v-for="(tv, tvIdx) in [transferView()]" :key="`TL-${tvIdx}`">
            <div class="studio-node__transfer-pane">
              <header>{{ tv.leftTitle }}</header>
              <button
                v-for="row in transferLeft()"
                :key="row.index"
                class="studio-node__transfer-row"
                type="button"
                :disabled="formDisabled() || formReadonly()"
                @click="onLiveTransfer(row.index)"
                @pointerdown.stop
              >
                {{ row.label }}
              </button>
            </div>
            <div class="studio-node__transfer-mid">↔</div>
            <div class="studio-node__transfer-pane">
              <header>{{ tv.rightTitle }}</header>
              <button
                v-for="row in transferRight()"
                :key="row.index"
                class="studio-node__transfer-row"
                type="button"
                :disabled="formDisabled() || formReadonly()"
                @click="onLiveTransfer(row.index)"
                @pointerdown.stop
              >
                {{ row.label }}
              </button>
            </div>
          </template>
        </div>
        <input
          v-else
          class="studio-node__live-control is-input"
          :type="liveInputType()"
          :style="formControlStyle()"
          :value="liveValue()"
          :placeholder="livePlaceholder()"
          :readonly="formReadonly()"
          :disabled="formDisabled()"
          :maxlength="readMaxLength(node.props?.maxLength) || undefined"
          @input="onLiveInput"
          @pointerdown.stop
          @click.stop
        />
        <span v-if="formCounter()" class="studio-node__form-counter">{{ liveCounter() }}</span>
      </div>
      <div
        v-else-if="node.type === 'input' || node.type === 'textarea' || node.type === 'select'"
        class="studio-node__form"
        :class="{ 'is-textarea': node.type === 'textarea', 'is-list-menu-open': selectMenuOpen }"
      >
        <span v-if="formLabel()" class="studio-node__form-label">
          {{ formLabel() }}
          <i v-if="formRequired()" class="studio-node__form-req">*</i>
        </span>
        <div class="studio-node__list-wrap studio-node__form-wrap">
          <div
            class="studio-node__form-control"
            :class="{
              'is-textarea': node.type === 'textarea',
              'is-select': node.type === 'select',
              'is-select-expand': selectExpandEnabled()
            }"
            :style="formControlStyle()"
            @pointerdown.capture="selectExpandEnabled() ? onSelectControlPointer($event) : undefined"
          >
            <span v-if="formPrefix()" class="studio-node__form-affix">{{ formPrefix() }}</span>
            <span
              class="studio-node__form-value"
              :class="{ 'is-placeholder': formFieldText().placeholder }"
              :style="
                node.type === 'select' && !formFieldText().placeholder && formFieldText().color
                  ? { color: formFieldText().color }
                  : undefined
              "
            >
              {{ formFieldText().text }}
            </span>
            <span
              v-if="formCounter()"
              class="studio-node__form-counter"
              :class="{ 'is-over': formCounterOver(), 'is-corner': node.type === 'textarea' }"
            >
              {{ formCounter() }}
            </span>
            <span v-if="formAllowClear()" class="studio-node__form-clear" aria-hidden="true">×</span>
            <span v-if="formSuffix()" class="studio-node__form-affix">{{ formSuffix() }}</span>
            <span v-if="node.type === 'select'" class="studio-node__form-arrow" />
          </div>
          <div v-if="selectMenuOpen && selectLeavesForMenu().length" class="studio-node__list-menu">
            <button
              v-for="(leaf, li) in selectLeavesForMenu()"
              :key="li"
              type="button"
              class="studio-node__list-menu-item"
              @pointerdown.capture.stop.prevent="onListChildPointer($event)"
            >
              <img
                v-if="listItemIcon(leaf.icon).kind === 'img'"
                class="studio-node__list-icon"
                :src="(listItemIcon(leaf.icon) as { kind: 'img'; src: string }).src"
                alt=""
              />
              <i
                v-else-if="listItemIcon(leaf.icon).kind === 'class'"
                class="studio-node__list-icon"
                :class="(listItemIcon(leaf.icon) as { kind: 'class'; className: string }).className"
              />
              <span>{{ leaf.text }}</span>
            </button>
          </div>
        </div>
      </div>
      <!-- 转曲后的矢量路径（M9） -->
      <svg
        v-else-if="vectorPathD()"
        class="studio-node__vector studio-node__shape"
        :viewBox="`0 0 ${node.width} ${node.height}`"
        preserveAspectRatio="none"
        :style="{ fill: shapeFill(), ...shapeStrokeStyle() }"
      >
        <path :d="vectorPathD() ?? undefined" :fill-rule="vectorFillRule()" />
      </svg>
      <!-- 白板参数化形状：椭圆/三角/菱形/星形/云朵等 14 种，path 见 core/shapePath.ts -->
      <svg
        v-else-if="shapeD()"
        class="studio-node__vector studio-node__shape"
        :viewBox="`0 0 ${node.width} ${node.height}`"
        preserveAspectRatio="none"
        :style="{ fill: shapeFill(), ...shapeStrokeStyle() }"
      >
        <path :d="shapeD() ?? undefined" />
      </svg>
      <!--
        禁止在整表上 pointerdown.stop：否则点格选不中节点，
        Delete / 右栏 TablePanel / 加删行列都会像「坏了」。
        仅单元格 input 编辑时 stop，避免拖拽抢走光标。
        20260919-chenweihua
      -->
      <i v-else-if="badgeIsDot()" class="studio-node__badge-dot" :style="badgeDotStyle()" />
      <div
        v-else-if="tagView()"
        class="studio-node__tags"
        :class="[`is-${tagView()!.mode}`, { 'is-bordered': tagView()!.bordered }]"
        :style="tagView()!.style"
      >
        <span
          v-for="(item, index) in tagView()!.items"
          :key="index"
          class="studio-node__tag-chip"
          :class="{ 'is-active': tagView()!.mode !== 'normal' && index === tagView()!.active }"
        >
          <span class="studio-node__tag-label">{{ item.text }}</span>
          <span v-if="item.closable" class="studio-node__tag-x i-lucide-x" aria-hidden="true" />
        </span>
      </div>
      <div v-else-if="modalChrome()" class="studio-node__modal">
        <div class="studio-node__modal-bar">
          <span class="studio-node__modal-title">{{ modalChrome()!.title }}</span>
          <span v-if="modalChrome()!.showClose" class="studio-node__modal-x" aria-hidden="true">×</span>
        </div>
        <div class="studio-node__modal-body" />
        <div v-if="modalChrome()!.showFooter" class="studio-node__modal-footer">
          <span class="studio-node__modal-btn is-cancel">{{ modalChrome()!.cancelText }}</span>
          <span class="studio-node__modal-btn is-ok">{{ modalChrome()!.okText }}</span>
        </div>
      </div>
      <div v-else-if="cardChrome()" class="studio-node__card">
        <div
          v-if="cardChrome()!.cover"
          class="studio-node__card-cover"
          :style="{ height: `${CARD_COVER_HEIGHT}px`, backgroundImage: `url(${cardChrome()!.cover})` }"
        />
        <div v-if="cardChrome()!.showHead" class="studio-node__card-head">
          <span class="studio-node__card-title">{{ cardChrome()!.title }}</span>
          <span v-if="cardChrome()!.extra" class="studio-node__card-extra">{{ cardChrome()!.extra }}</span>
        </div>
        <p v-if="cardChrome()!.desc" class="studio-node__card-desc">{{ cardChrome()!.desc }}</p>
        <div v-if="cardChrome()!.actions.length" class="studio-node__card-actions">
          <span v-for="(action, ai) in cardChrome()!.actions" :key="ai" class="studio-node__card-action">
            {{ action }}
          </span>
        </div>
      </div>
      <div
        v-else-if="tabsChrome()"
        class="studio-node__tabs"
        :class="[
          `is-${tabsChrome()!.variant}`,
          `is-pos-${tabsChrome()!.position}`,
          `is-size-${tabsChrome()!.size}`,
          { 'is-centered': tabsChrome()!.centered && tabsChrome()!.position === 'top' }
        ]"
        :style="tabsShellStyle()"
      >
        <div v-for="(item, index) in tabsChrome()!.items" :key="index" class="studio-node__list-wrap">
          <button
            type="button"
            class="studio-node__tabs-item"
            :class="{ 'is-active': index === tabsChrome()!.active, 'is-open': listMenuOpen === index }"
            :style="{
              fontSize: `${tabsChrome()!.fontSize}px`,
              paddingLeft: `${tabsChrome()!.padH}px`,
              paddingRight: `${tabsChrome()!.padH}px`
            }"
            @pointerdown.capture.stop.prevent="setListActive(index, $event)"
          >
            <img
              v-if="listItemIcon(item.icon).kind === 'img'"
              class="studio-node__list-icon"
              :src="(listItemIcon(item.icon) as { kind: 'img'; src: string }).src"
              alt=""
            />
            <i
              v-else-if="listItemIcon(item.icon).kind === 'class'"
              class="studio-node__list-icon"
              :class="(listItemIcon(item.icon) as { kind: 'class'; className: string }).className"
            />
            <span>{{ item.text }}</span>
            <span v-if="item.hasKids" class="studio-node__list-caret" />
          </button>
          <div v-if="listMenuOpen === index && item.children.length" class="studio-node__list-menu">
            <div
              v-for="(child, ci) in item.children"
              :key="ci"
              class="studio-node__list-menu-row"
              @pointerenter="onListSubEnter(child.children?.length ? ci : -1)"
            >
              <button
                type="button"
                class="studio-node__list-menu-item"
                @pointerdown.capture.stop.prevent="onListChildPointer($event)"
              >
                <img
                  v-if="listItemIcon(child.icon).kind === 'img'"
                  class="studio-node__list-icon"
                  :src="(listItemIcon(child.icon) as { kind: 'img'; src: string }).src"
                  alt=""
                />
                <i
                  v-else-if="listItemIcon(child.icon).kind === 'class'"
                  class="studio-node__list-icon"
                  :class="(listItemIcon(child.icon) as { kind: 'class'; className: string }).className"
                />
                <span>{{ child.text }}</span>
                <span v-if="child.children?.length" class="studio-node__list-caret" />
              </button>
              <div v-if="listSubOpen === ci && child.children?.length" class="studio-node__list-menu is-nested">
                <button
                  v-for="(grand, gi) in child.children"
                  :key="gi"
                  type="button"
                  class="studio-node__list-menu-item"
                  @pointerdown.capture.stop.prevent="onListChildPointer($event)"
                >
                  <img
                    v-if="listItemIcon(grand.icon).kind === 'img'"
                    class="studio-node__list-icon"
                    :src="(listItemIcon(grand.icon) as { kind: 'img'; src: string }).src"
                    alt=""
                  />
                  <i
                    v-else-if="listItemIcon(grand.icon).kind === 'class'"
                    class="studio-node__list-icon"
                    :class="(listItemIcon(grand.icon) as { kind: 'class'; className: string }).className"
                  />
                  <span>{{ grand.text }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div
        v-else-if="navChrome()"
        class="studio-node__nav"
        :class="[`is-${navChrome()!.mode}`, `is-${navChrome()!.theme}`, { 'is-collapsed': navChrome()!.collapsed }]"
        :style="navShellStyle()"
      >
        <div
          v-for="(item, index) in navChrome()!.items"
          :key="index"
          class="studio-node__list-wrap"
          :style="navItemWrapStyle(navChrome()!)"
        >
          <button
            type="button"
            class="studio-node__nav-item"
            :class="{ 'is-active': index === navChrome()!.active, 'is-open': listMenuOpen === index }"
            @pointerdown.capture.stop.prevent="setListActive(index, $event)"
          >
            <img
              v-if="listItemIcon(item.icon).kind === 'img'"
              class="studio-node__list-icon"
              :src="(listItemIcon(item.icon) as { kind: 'img'; src: string }).src"
              alt=""
            />
            <i
              v-else-if="listItemIcon(item.icon).kind === 'class'"
              class="studio-node__list-icon"
              :class="(listItemIcon(item.icon) as { kind: 'class'; className: string }).className"
            />
            <span v-else-if="navChrome()!.collapsed" class="studio-node__nav-glyph">{{ navCollapsedGlyph(item) }}</span>
            <span v-if="!navChrome()!.collapsed">{{ item.text }}</span>
            <span v-if="!navChrome()!.collapsed && item.hasKids" class="studio-node__list-caret" />
          </button>
          <div v-if="listMenuOpen === index && item.children.length" class="studio-node__list-menu">
            <div
              v-for="(child, ci) in item.children"
              :key="ci"
              class="studio-node__list-menu-row"
              @pointerenter="onListSubEnter(child.children?.length ? ci : -1)"
            >
              <button
                type="button"
                class="studio-node__list-menu-item"
                @pointerdown.capture.stop.prevent="onListChildPointer($event)"
              >
                <img
                  v-if="listItemIcon(child.icon).kind === 'img'"
                  class="studio-node__list-icon"
                  :src="(listItemIcon(child.icon) as { kind: 'img'; src: string }).src"
                  alt=""
                />
                <i
                  v-else-if="listItemIcon(child.icon).kind === 'class'"
                  class="studio-node__list-icon"
                  :class="(listItemIcon(child.icon) as { kind: 'class'; className: string }).className"
                />
                <span>{{ child.text }}</span>
                <span v-if="child.children?.length" class="studio-node__list-caret" />
              </button>
              <div v-if="listSubOpen === ci && child.children?.length" class="studio-node__list-menu is-nested">
                <button
                  v-for="(grand, gi) in child.children"
                  :key="gi"
                  type="button"
                  class="studio-node__list-menu-item"
                  @pointerdown.capture.stop.prevent="onListChildPointer($event)"
                >
                  <img
                    v-if="listItemIcon(grand.icon).kind === 'img'"
                    class="studio-node__list-icon"
                    :src="(listItemIcon(grand.icon) as { kind: 'img'; src: string }).src"
                    alt=""
                  />
                  <i
                    v-else-if="listItemIcon(grand.icon).kind === 'class'"
                    class="studio-node__list-icon"
                    :class="(listItemIcon(grand.icon) as { kind: 'class'; className: string }).className"
                  />
                  <span>{{ grand.text }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <StudioChart v-else-if="node.type === 'chart'" :node="node" :revision="revision" :interactive="!!readonly" />
      <StudioBasicUi v-else-if="isBasicUiNode()" :node="node" :revision="revision" :interactive="!!readonly" />
      <StudioB2Ui v-else-if="isB2UiNode()" :node="node" :revision="revision" :interactive="!!readonly" />
      <div v-else-if="node.type === 'table'" class="studio-node__table-wrap">
        <table class="studio-node__table" :style="textEditStyle()">
          <colgroup>
            <col v-for="(w, ci) in tableColWidths()" :key="ci" :style="{ width: `${w * 100}%` }" />
          </colgroup>
          <tbody>
            <tr v-for="(row, ri) in tableGrid()" :key="ri" :class="{ 'is-header': tableHeaderOn() && ri === 0 }">
              <template v-for="(cell, ci) in row" :key="`td-${ci}`">
                <td
                  v-if="tableTdBind(ri, ci)"
                  class="studio-node__td"
                  v-bind="tableTdBind(ri, ci)!"
                  @dblclick.stop="startCellEdit(ri, ci)"
                >
                  <input
                    v-if="editingCell && editingCell.row === ri && editingCell.col === ci"
                    ref="cellInputRef"
                    class="studio-node__cell-input"
                    :value="cellDraft"
                    spellcheck="false"
                    @input="onCellInput"
                    @keydown.esc="cancelCellEdit"
                    @keydown.enter.prevent="commitCellEdit"
                    @blur="commitCellEdit"
                    @pointerdown.stop
                  />
                  <span v-else :key="`txt-${ci}`" class="studio-node__cell-text">{{ cell }}</span>
                </td>
              </template>
            </tr>
          </tbody>
        </table>
        <!-- 选中时列缝可拖；stop 防止 es-drager 抢走。20260921-chenweihua -->
        <i
          v-for="border in tableColBorders()"
          v-show="selected && !node.locked && !dragBlocked"
          :key="border"
          class="studio-node__col-handle"
          :style="{ left: colHandleLeft(border) }"
          @pointerdown.stop="onColResizeDown(border, $event)"
        />
      </div>
      <BusinessContainerViewer
        v-else-if="isBizNode()"
        :config="bizConfig"
        :width="node.width"
        :height="node.height"
        :interactive="!!readonly"
      />
      <!--
        20261013-chenweihua：interactive 的语义是「是否预览态」，不是「是否可编辑」。
        LoginPageViewer.vue:19 的注释与 LoginPageViewer.vue:80
        `pointerEvents: props.interactive ? 'auto' : 'none'` 都以此为准：
        编辑态 false（表单不抢指针、不打验证码/租户接口），预览态 true。
        原先这里传 `!readonly`，预览态拿到 false，整棵业务容器子树被 pointer-events:none 掐死，
        表现为「预览里连真表单组件也点不动」。
      -->
      <span
        v-if="
          (textContent() || buttonIsLoading() || buttonIconClass()) &&
          !editingText &&
          !isCheckControl() &&
          !badgeIsDot() &&
          !badgeHidden() &&
          node.type !== 'tag'
        "
        class="studio-node__text"
        :class="[textSpanClass(), { 'is-row': node.type === 'button' }]"
        :style="{
          textAlign: node.style?.textAlign ?? 'center',
          // 渐变文字：只裁文字 span，不碰节点根的填充背景。20261004-chenweihua
          ...textGradientStyle(node.style?.textPaint),
          ...(node.type === 'badge' ? badgeOffsetStyle() : {})
        }"
      >
        <i v-if="buttonIsLoading()" class="studio-node__btn-spin" aria-hidden="true" />
        <span v-else-if="buttonIconClass()" :class="buttonIconClass()" class="studio-node__btn-icon" />
        <template v-if="textContent() && textOverflowMode() === 'middle'">
          <span class="studio-node__text-start">{{ textHalves().start }}</span>
          <span class="studio-node__text-end">{{ textHalves().end }}</span>
        </template>
        <template v-else-if="textContent() && richSegments().length">
          <span
            v-for="seg in richSegments()"
            :key="seg.key"
            class="studio-node__run"
            :style="seg.style"
            :title="seg.href || undefined"
          >
            {{ seg.text }}
          </span>
        </template>
        <template v-else-if="textContent() && paraBlocks().length > 1">
          <span v-for="(block, index) in paraBlocks()" :key="index" class="studio-node__para" :style="paraStyle(index)">
            {{ block }}
          </span>
        </template>
        <template v-else-if="textContent()">{{ textContent() }}</template>
      </span>
      <span v-if="authorChrome()" class="studio-node__author" :class="`is-${authorChrome()!.kind}`">
        {{ authorChrome()!.text }}
      </span>
      <span v-if="frameLabelChrome()" class="studio-node__frame-label">{{ frameLabelChrome() }}</span>
      <!-- 双击编辑：textarea 覆盖层铺满，透明底继承文本样式；内文按 editorPadTop 垂直居中 -->
      <textarea
        v-if="editingText"
        ref="textAreaRef"
        class="studio-node__editor"
        :style="[textEditStyle(), { paddingTop: `${editorPadTop()}px` }]"
        :value="textDraft"
        rows="1"
        spellcheck="false"
        @input="onEditInput"
        @select="onEditSelect"
        @keyup="onEditSelect"
        @mouseup="onEditSelect"
        @compositionstart="onCompositionStart"
        @compositionend="onCompositionEnd"
        @keydown.esc="cancelEditing"
        @keydown.ctrl.enter.prevent="commitByChord"
        @keydown.meta.enter.prevent="commitByChord"
        @blur="commitEditing"
        @pointerdown.stop
        @dblclick.stop
      />
      <i v-if="scrollShowsBar()" class="studio-node__scroll-bar" aria-hidden="true" />
    </div>
    <!-- 旋转原点手柄（D2.29）。stop 防触发节点拖拽。20260924-chenweihua -->
    <i
      v-if="showOriginHandle()"
      class="studio-node__origin"
      :style="originHandleStyle()"
      title="旋转原点"
      @pointerdown="onOriginPointerDown"
      @pointermove="onOriginPointerMove"
      @pointerup="onOriginPointerUp"
      @pointercancel="onOriginPointerUp"
    />
    <!--
      20261006-chenweihua：业务容器悬停工具条（对齐 design/editor）。
      放在 ESDrager 根内、body 外：避免 body overflow:hidden 裁切。
      20261009-chenweihua：补readonly 判定。只读态（预览页）不渲染该工具条——
        原先只判isBizNode()，于是预览页鼠标移到业务容器上也会浮出「设置/标题/删除」，
        而这三项都是写操作入口（onBizDelete 会真删节点），在只读预览里出现是错的。
        顺带保证 hover 事件也不会在预览里触发（原 onBizToolbarEnter无 readonly 守卫）。
    -->
    <div
      v-if="isBizNode() && !readonly"
      class="studio-node__biz-toolbar"
      :class="{ 'is-visible': showBizToolbar }"
      @mouseenter="onBizToolbarEnter"
      @mouseleave="onBizToolbarLeave"
    >
      <button type="button" class="studio-node__biz-btn" @click.stop="onBizSettings">设置</button>
      <button type="button" class="studio-node__biz-btn" @click.stop="onBizTitle">标题</button>
      <button type="button" class="studio-node__biz-btn is-danger" @click.stop="onBizDelete">删除</button>
    </div>
    <!-- 2026-10-07 chenweihua：设置/标题弹窗（Teleport 到 body，层级最高） -->
    <BizConfigDialog
      v-if="showBizConfigDialog"
      :node-id="props.node.id"
      :initial-tab="bizDialogTab"
      @close="showBizConfigDialog = false"
    />
  </ESDrager>
</template>

<style scoped>
/* 20261006-chenweihua：业务容器悬停工具条
 * 2026-10-10 chenweihua：改走设计令牌（--st-*）——原先是 #fff/#e0e0e0/#333 硬编码，
 *   深色主题下会浮出一块白板，且与工具栏/状态栏的圆角、阴影、字号都对不上。
 *   现与 .studio-cheat-sheet__panel 同一套外观语言（底色 --st-bg + 强边框 + 弹层阴影）。
 *
 * 注意：此处不是 naive-ui 浮层，不走 .v-binder-follower-* 那套，
 *   层级只需压过画布节点自身（节点 z-index 最高 ~1000+），9999 已足够，
 *   且必须低于 BizConfigDialog 所在的 .studio-cheat-sheet（12000）。
 */
.studio-node__biz-toolbar {
  position: absolute;
  /* 悬到节点盒外上方：用 top 负值而非 bottom，配合节点 class `is-biz-toolbar-open`
     解除 paint containment，否则会被节点自身裁掉。 */
  top: -30px;
  right: 0;
  display: none;
  align-items: stretch;
  height: 24px;
  overflow: hidden;
  background: var(--st-bg);
  border: 1px solid var(--st-border-strong);
  border-radius: var(--studio-radius-sm);
  box-shadow: var(--st-shadow-pop);
  z-index: 9999;
  user-select: none;
  pointer-events: auto;
}
.studio-node__biz-toolbar.is-visible {
  display: flex;
}

.studio-node__biz-btn {
  display: inline-flex;
  align-items: center;
  height: 100%;
  padding: 0 10px;
  font-family: var(--st-font);
  font-size: var(--st-font-size-sm);
  line-height: 1;
  color: var(--st-text);
  background: none;
  border: none;
  border-right: 1px solid var(--st-border);
  cursor: pointer;
  white-space: nowrap;
  outline: none;
  transition:
    background-color var(--st-motion-fast),
    color var(--st-motion-fast);
}
.studio-node__biz-btn:last-child {
  border-right: none;
}
.studio-node__biz-btn:hover {
  background: var(--st-bg-hover);
}
.studio-node__biz-btn:focus-visible {
  outline: 2px solid var(--st-accent);
  outline-offset: -2px;
}
/* 删除是唯一的破坏性操作：hover 用警示色弱底，与「设置/标题」拉开语义 */
.studio-node__biz-btn.is-danger:hover {
  background: rgba(242, 72, 34, 0.12);
  color: var(--st-danger);
}
</style>
