<script setup lang="ts">
/**
 * 素材专属属性。按类型显示字段，定义在 core/specific/read.ts。
 *
 * 多选回显第一项。值不一致显示「混合」，写入整批同类。
 * 20260920-chenweihua
 */

import { computed, ref, watch } from 'vue';
import { request } from '@/service/request';
import { useDocumentStore, useSelectionStore } from '../../stores';
import ColorPicker from '../commons/ColorPicker.vue';
import {
  type MenuTypeOption,
  fetchApiOptionTree,
  fetchMenuOptionTree,
  loadMenuTypeOptions
} from '../../core/specific/optionSource';
import { StudioImageUploadFailure, uploadStudioImage } from '../../core/specific/imageUpload';
// 值导入与类型导入必须分开：混进 import type 会被构建器整段擦除，面板一渲染就报未定义；
// 混进值导入又会触发 consistent-type-imports。20260922-chenweihua
import {
  AVATAR_SIZE,
  CONTROL_SIZE,
  DATE_TYPES,
  IMAGE_SLIDE_MAX,
  LINE_STROKE_PRESETS,
  MODAL_WIDTH,
  OPTION_TREE_IMPORT_MAX,
  SELECT_OPTION_MAX,
  UPLOAD_FORMATS,
  badgeDatasetPatch,
  buttonGhostChrome,
  buttonToneChrome,
  clampCardActionsWrite,
  clampCheckboxFlagsWrite,
  clampImageSourcesWrite,
  clampOptionsWrite,
  clampSelectIndicesWrite,
  clampSelectOptionTreeWrite,
  clampTagItemsWrite,
  coerceBadgeCount,
  coerceBadgeText,
  countSelectOptionNodes,
  flattenSelectLeaves,
  mapSelectOptionAt,
  measureCheckGroupBox,
  optionIconRender,
  pickJsonPath,
  readArrowDirection,
  readAuthor,
  readAvatarShape,
  readAvatarSize,
  readAvatarStatus,
  readAvatarText,
  readBadgeApiMethod,
  readBadgeCount,
  readBadgeDataKind,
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
  readCardExtra,
  readCardHoverable,
  readCarouselActive,
  readCarouselInterval,
  readCheckControlSize,
  readCheckDirection,
  readCheckGap,
  readCheckOptions,
  readCheckboxFlags,
  readControlSize,
  readDash,
  readDateType,
  readDividerDirection,
  readDividerOrientationMargin,
  readDividerPlain,
  readDividerText,
  readEllipseAngle,
  readEllipseArc,
  readEllipseInnerRatio,
  readFieldPath,
  readFormAffix,
  readFormStatus,
  readFrameClip,
  readFrameShowLabel,
  readHttpUrl,
  readIconId,
  readIconLabel,
  readIconStrokeWidth,
  readImageFit,
  readImagePositionAxis,
  readImageSources,
  readImageSrc,
  readInnerRatio,
  readLineCap,
  readListActive,
  readMaxLength,
  readMaxTagCount,
  readMenuTypeId,
  readModalCancelText,
  readModalCentered,
  readModalOkText,
  readModalShowFooter,
  readModalTitle,
  readModalWidthPreset,
  readNavCollapsed,
  readNavItemWidth,
  readNavMode,
  readNavTheme,
  readOptionApiMethod,
  readOptionApiUrl,
  readOptionSource,
  readOptions,
  readPoints,
  readPolygonRotate,
  readProgressColor,
  readProgressStatus,
  readProgressStrokeWidth,
  readProgressType,
  readProgressValue,
  readRadioIndex,
  readRadioOptionType,
  readScrollOverflow,
  readSelectIndex,
  readSelectIndices,
  readSelectOptionAppearance,
  readSelectOptionTree,
  readShapeStar,
  readShowInfo,
  readSides,
  readSingleLine,
  readSqlDatasetId,
  readStatusPreset,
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
  readUploadFormat,
  readUploadMaxCount,
  readUploadMaxSize,
  statusPresetChrome,
  tagPresetChrome
} from '../../core/specific/read';
import type {
  ArrowDirection,
  AvatarShape,
  AvatarSize,
  AvatarStatus,
  BadgeApiMethod,
  BadgeDataKind,
  BadgeVariant,
  ButtonIconPlacement,
  ButtonShape,
  ButtonTone,
  CheckControlSize,
  CheckDirection,
  ControlSize,
  DEFAULT_OPTION_APPEARANCE,
  DividerDirection,
  FormStatus,
  ImageFit,
  LineCap,
  LineDash,
  ModalWidthPreset,
  NavMode,
  NavTheme,
  OptionSourceKind,
  ProgressStatus,
  ProgressType,
  RadioOptionType,
  ScrollOverflow,
  SelectOptionItem,
  StatusPreset,
  SwitchSize,
  TabsPosition,
  TabsSize,
  TabsVariant,
  TagItem,
  TagMode,
  TagSize
} from '../../core/specific/read';
import { IMAGE_CLIP_SHAPE_OPTIONS, type ImageClipShape, readImageClipShape } from '../../core/specific/clipShape';
import { hasActiveImageFilters, readImageFilters } from '../../core/imageFilters';
import type { ImageFilters, ImageGrayscaleMode } from '../../types/imageFilters';
import { findIcon } from '../../core/specific/icons';
import type { IconItem } from '../../core/specific/icons';
import IconPicker from './IconPicker.vue';

defineOptions({ name: 'StudioSpecificPanel' });

const KINDS = new Set([
  'line',
  'divider',
  'polygon',
  'star',
  'shapeStar',
  'ellipse',
  'shapeEllipse',
  'shapeArrow',
  'progress',
  'input',
  'textarea',
  'select',
  'checkbox',
  'radio',
  'switch',
  'slider',
  'rate',
  'date',
  'upload',
  'cascader',
  'treeSelect',
  'transfer',
  'image',
  'avatar',
  'icon',
  'button',
  'badge',
  'tag',
  'frame',
  'scroll',
  'modal',
  'drawer',
  'tabs',
  'nav',
  'card',
  'collapse',
  'steps',
  'timeline',
  'tree',
  'popover',
  'richText',
  'notification',
  'connector',
  'comment'
]);

const TITLES: Record<string, string> = {
  line: '直线',
  divider: '分割线',
  polygon: '多边形',
  star: '星形',
  shapeStar: '星形',
  ellipse: '椭圆',
  shapeEllipse: '圆形',
  shapeArrow: '箭头',
  progress: '进度条',
  steps: '步骤条',
  timeline: '时间轴',
  tree: '树形',
  transfer: '穿梭框',
  popover: '气泡卡片',
  richText: '富文本',
  cascader: '级联选择',
  treeSelect: '树选择',
  slider: '滑块',
  rate: '评分',
  date: '日期',
  upload: '上传',
  drawer: '抽屉',
  collapse: '折叠面板',
  notification: '通知',
  input: '输入框',
  textarea: '文本域',
  select: '下拉框',
  checkbox: '复选框',
  radio: '单选框',
  switch: '开关',
  image: '图片',
  avatar: '头像',
  icon: '图标',
  button: '按钮',
  badge: '徽章',
  tag: '标签',
  frame: '画框',
  scroll: '容器',
  modal: '弹窗',
  tabs: '页签',
  nav: '导航',
  card: '卡片',
  connector: '连线',
  comment: '评论'
};

const document = useDocumentStore();
const selection = useSelectionStore();

const selected = computed(() => document.orderedComponents.filter(node => selection.isSelected(node.id)));
const first = computed(() => selected.value.find(node => KINDS.has(node.type)) ?? null);
const ids = computed(() => {
  const type = first.value?.type;
  if (!type) return [];
  return selected.value.filter(node => node.type === type).map(node => node.id);
});

const title = computed(() => (first.value ? (TITLES[first.value.type] ?? '组件') : ''));
const isForm = computed(() => {
  const type = first.value?.type;
  return type === 'input' || type === 'textarea' || type === 'select';
});

function propOf(node: { props?: Record<string, unknown> } | null, key: string): unknown {
  // shallowRef 下改 props 不换节点引用；读 version 才能让面板芯片刷新。20260922-chenweihua
  void document.version;
  return node?.props?.[key];
}

function same(read: (value: unknown) => unknown, key: string): boolean {
  const nodes = selected.value.filter(node => node.type === first.value?.type);
  if (nodes.length <= 1) return true;
  const head = read(propOf(nodes[0], key));
  return nodes.every(node => read(propOf(node, key)) === head);
}

const dash = computed(() => readDash(propOf(first.value, 'dash')));
const dashMixed = computed(() => !same(value => readDash(value), 'dash'));
const startCap = computed(() => readLineCap(propOf(first.value, 'startCap'), 'none'));
const startMixed = computed(() => !same(value => readLineCap(value, 'none'), 'startCap'));
const endCapDefault = computed(() => (first.value?.type === 'connector' ? 'arrow' : 'none'));
const endCap = computed(() => readLineCap(propOf(first.value, 'endCap'), endCapDefault.value));
const endMixed = computed(() => !same(value => readLineCap(value, endCapDefault.value), 'endCap'));
const direction = computed(() => readDividerDirection(propOf(first.value, 'direction')));
const directionMixed = computed(() => !same(value => readDividerDirection(value), 'direction'));
const dividerText = computed(() => readDividerText(propOf(first.value, 'text')));
const textMixed = computed(() => !same(value => readDividerText(value), 'text'));
const sides = computed(() => readSides(propOf(first.value, 'sides')));
const sidesMixed = computed(() => !same(value => readSides(value), 'sides'));
const polygonRotate = computed(() => readPolygonRotate(propOf(first.value, 'rotate')));
const polygonRotateMixed = computed(() => !same(value => readPolygonRotate(value), 'rotate'));
const dividerPlain = computed(() => readDividerPlain(propOf(first.value, 'plain')));
const dividerPlainMixed = computed(() => !same(value => readDividerPlain(value), 'plain'));
const dividerOrientationMargin = computed(() => readDividerOrientationMargin(propOf(first.value, 'orientationMargin')));
const dividerOrientationMarginMixed = computed(
  () => !same(value => readDividerOrientationMargin(value), 'orientationMargin')
);
const lineStrokeWidth = computed(() => {
  const stroke = first.value?.style?.stroke;
  return typeof stroke?.width === 'number' ? stroke.width : 2;
});
const lineStrokeWidthMixed = computed(() => {
  const nodes = selected.value.filter(node => node.type === first.value?.type);
  if (nodes.length <= 1) return false;
  const head = nodes[0]?.style?.stroke?.width ?? 2;
  return nodes.some(node => (node.style?.stroke?.width ?? 2) !== head);
});
const arrowDirection = computed(() => readArrowDirection(propOf(first.value, 'direction')));
const arrowDirectionMixed = computed(() => !same(value => readArrowDirection(value), 'direction'));
const authorText = computed(() => readAuthor(propOf(first.value, 'author')));
const authorTextMixed = computed(() => !same(value => readAuthor(value), 'author'));
const frameShowLabel = computed(() => readFrameShowLabel(propOf(first.value, 'showLabel')));
const frameShowLabelMixed = computed(() => !same(value => readFrameShowLabel(value), 'showLabel'));
const imagePositionX = computed(() => readImagePositionAxis(propOf(first.value, 'positionX'), 50));
const imagePositionXMixed = computed(() => !same(value => readImagePositionAxis(value, 50), 'positionX'));
const imagePositionY = computed(() => readImagePositionAxis(propOf(first.value, 'positionY'), 50));
const imagePositionYMixed = computed(() => !same(value => readImagePositionAxis(value, 50), 'positionY'));

const starParams = computed(() => {
  if (first.value?.type === 'shapeStar') return readShapeStar(first.value.props);
  return {
    legacy: false,
    points: readPoints(propOf(first.value, 'points')),
    innerRatio: readInnerRatio(propOf(first.value, 'innerRatio'))
  };
});
const pointsMixed = computed(() => {
  if (first.value?.type === 'shapeStar') {
    const nodes = selected.value.filter(node => node.type === 'shapeStar');
    if (nodes.length <= 1) return false;
    const head = readShapeStar(nodes[0].props).points;
    return nodes.some(node => readShapeStar(node.props).points !== head);
  }
  return !same(value => readPoints(value), 'points');
});
const ratioMixed = computed(() => {
  if (first.value?.type === 'shapeStar') {
    const nodes = selected.value.filter(node => node.type === 'shapeStar');
    if (nodes.length <= 1) return false;
    const head = readShapeStar(nodes[0].props).innerRatio;
    return nodes.some(node => readShapeStar(node.props).innerRatio !== head);
  }
  return !same(value => readInnerRatio(value), 'innerRatio');
});

/** 椭圆弧/扇形参数。20260924-chenweihua（D3.15） */
const ellipseArc = computed(() => readEllipseArc(first.value?.props));
const ellipseStartMixed = computed(() => {
  const nodes = selected.value.filter(n => n.type === 'ellipse' || n.type === 'shapeEllipse');
  if (nodes.length <= 1) return false;
  const head = readEllipseArc(nodes[0].props).startAngle;
  return nodes.some(n => readEllipseArc(n.props).startAngle !== head);
});
const ellipseEndMixed = computed(() => {
  const nodes = selected.value.filter(n => n.type === 'ellipse' || n.type === 'shapeEllipse');
  if (nodes.length <= 1) return false;
  const head = readEllipseArc(nodes[0].props).endAngle;
  return nodes.some(n => readEllipseArc(n.props).endAngle !== head);
});
const ellipseInnerMixed = computed(() => {
  const nodes = selected.value.filter(n => n.type === 'ellipse' || n.type === 'shapeEllipse');
  if (nodes.length <= 1) return false;
  const head = readEllipseArc(nodes[0].props).innerRatio;
  return nodes.some(n => readEllipseArc(n.props).innerRatio !== head);
});

const progressValue = computed(() => readProgressValue(propOf(first.value, 'value')));
const progressValueMixed = computed(() => !same(value => readProgressValue(value), 'value'));
const progressStatus = computed(() => readProgressStatus(propOf(first.value, 'status')));
const progressStatusMixed = computed(() => !same(value => readProgressStatus(value), 'status'));
const progressColor = computed(() => readProgressColor(propOf(first.value, 'color')));
const progressColorMixed = computed(() => !same(value => readProgressColor(value), 'color'));
const progressType = computed(() => readProgressType(propOf(first.value, 'type')));
const progressTypeMixed = computed(() => !same(value => readProgressType(value), 'type'));
const progressStrokeWidth = computed(() => readProgressStrokeWidth(propOf(first.value, 'strokeWidth')));
const progressStrokeWidthMixed = computed(() => !same(value => readProgressStrokeWidth(value), 'strokeWidth'));
const showInfo = computed(() => readShowInfo(propOf(first.value, 'showInfo')));
const showInfoMixed = computed(() => !same(value => readShowInfo(value), 'showInfo'));

const formLabel = computed(() => readSingleLine(propOf(first.value, 'label'), ''));
const formLabelMixed = computed(() => !same(value => readSingleLine(value, ''), 'label'));
const formPlaceholder = computed(() =>
  readSingleLine(propOf(first.value, 'placeholder'), first.value?.type === 'select' ? '请选择' : '请输入')
);
const formPlaceholderMixed = computed(() => !same(value => readSingleLine(value, ''), 'placeholder'));
const formValue = computed(() =>
  readSingleLine(propOf(first.value, 'value'), '', first.value?.type === 'textarea' ? 2000 : 200)
);
const formValueMixed = computed(() => !same(value => readSingleLine(value, '', 2000), 'value'));
const controlSize = computed(() => readControlSize(propOf(first.value, 'size')));
const controlSizeMixed = computed(() => !same(value => readControlSize(value), 'size'));
const formStatus = computed(() => readFormStatus(propOf(first.value, 'status')));
const formStatusMixed = computed(() => !same(value => readFormStatus(value), 'status'));
const formDisabled = computed(() => readBool(propOf(first.value, 'disabled'), false));
const formDisabledMixed = computed(() => !same(value => readBool(value, false), 'disabled'));
const maxLength = computed(() => readMaxLength(propOf(first.value, 'maxLength')));
const maxLengthMixed = computed(() => !same(value => readMaxLength(value), 'maxLength'));
const formPrefix = computed(() => readFormAffix(propOf(first.value, 'prefix')));
const formPrefixMixed = computed(() => !same(value => readFormAffix(value), 'prefix'));
const formSuffix = computed(() => readFormAffix(propOf(first.value, 'suffix')));
const formSuffixMixed = computed(() => !same(value => readFormAffix(value), 'suffix'));
const formAllowClear = computed(() => readBool(propOf(first.value, 'allowClear'), false));
const formAllowClearMixed = computed(() => !same(value => readBool(value, false), 'allowClear'));
const formRequired = computed(() => readBool(propOf(first.value, 'required'), false));
const formRequiredMixed = computed(() => !same(value => readBool(value, false), 'required'));
const formReadonly = computed(() => readBool(propOf(first.value, 'readonly'), false));
const formReadonlyMixed = computed(() => !same(value => readBool(value, false), 'readonly'));
const formPassword = computed(() => readBool(propOf(first.value, 'password'), false));
const formPasswordMixed = computed(() => !same(value => readBool(value, false), 'password'));
const selectExpandPreview = computed(() => readBool(propOf(first.value, 'expandPreview'), false));
const selectExpandPreviewMixed = computed(() => !same(value => readBool(value, false), 'expandPreview'));
const selectMaxTagCount = computed(() => readMaxTagCount(propOf(first.value, 'maxTagCount')));
const selectMaxTagCountMixed = computed(() => !same(value => readMaxTagCount(value), 'maxTagCount'));

/**
 * shallowRef 文档下节点对象引用不变，props 换了 first 仍 Object.is 相等，
 * 下游 computed 不重跑。读 version 才能在增删选项后刷新面板。
 * 20260922-chenweihua
 */
const options = computed(() => {
  void document.version;
  const type = first.value?.type;
  if (type === 'checkbox' || type === 'radio') return readCheckOptions(first.value?.props);
  if (type === 'select')
    return flattenSelectLeaves(readSelectOptionTree(propOf(first.value, 'options'))).map(i => i.text);
  return readOptions(propOf(first.value, 'options'));
});
const optionsMixed = computed(() => {
  void document.version;
  const type = first.value?.type;
  if (!type) return false;
  const nodes = selected.value.filter(node => node.type === type);
  if (nodes.length <= 1) return false;
  const head =
    type === 'checkbox' || type === 'radio'
      ? JSON.stringify(readCheckOptions(nodes[0].props))
      : type === 'select'
        ? JSON.stringify(readSelectOptionTree(nodes[0].props?.options))
        : JSON.stringify(readOptions(nodes[0].props?.options));
  return nodes.some(node => {
    const next =
      type === 'checkbox' || type === 'radio'
        ? JSON.stringify(readCheckOptions(node.props))
        : type === 'select'
          ? JSON.stringify(readSelectOptionTree(node.props?.options))
          : JSON.stringify(readOptions(node.props?.options));
    return next !== head;
  });
});
/** 下拉/导航/页签共用选项树。20260922-chenweihua */
const NAV_TREE_FALLBACK: SelectOptionItem[] = [{ text: '首页' }, { text: '产品' }, { text: '关于' }];
const TABS_TREE_FALLBACK: SelectOptionItem[] = [{ text: '页签一' }, { text: '页签二' }, { text: '页签三' }];

const isOptionTreeHost = computed(() => {
  const type = first.value?.type;
  return type === 'select' || type === 'nav' || type === 'tabs';
});

function optionTreeField(): 'options' | 'items' {
  return first.value?.type === 'select' ? 'options' : 'items';
}

function optionTreeFallback(): SelectOptionItem[] {
  const type = first.value?.type;
  if (type === 'nav') return NAV_TREE_FALLBACK;
  if (type === 'tabs') return TABS_TREE_FALLBACK;
  return [{ text: '选项一' }, { text: '选项二' }];
}

const selectTree = computed(() => {
  void document.version;
  return readSelectOptionTree(propOf(first.value, optionTreeField()), optionTreeFallback());
});
const selectLeaves = computed(() => flattenSelectLeaves(selectTree.value));
const selectNodeCount = computed(() => countSelectOptionNodes(selectTree.value));
const optionSource = computed(() => {
  void document.version;
  return readOptionSource(propOf(first.value, 'optionSource'));
});
const optionSourceMixed = computed(() => !same(value => readOptionSource(value), 'optionSource'));
const optionSourceLocked = computed(() => optionSource.value !== 'custom');
const menuTypeId = computed(() => {
  void document.version;
  return readMenuTypeId(propOf(first.value, 'menuTypeId'));
});
const optionApiUrl = computed(() => {
  void document.version;
  return readOptionApiUrl(propOf(first.value, 'apiUrl'));
});
const optionApiMethod = computed(() => {
  void document.version;
  return readOptionApiMethod(propOf(first.value, 'apiMethod'));
});
const menuTypeList = ref<MenuTypeOption[]>([]);
const optionSourceBusy = ref(false);
const optionSourceHint = ref('');

function ensureMenuTypes() {
  if (menuTypeList.value.length > 0) return;
  loadMenuTypeOptions()
    .then(list => {
      menuTypeList.value = list;
    })
    .catch(() => {
      menuTypeList.value = [];
    });
}

watch(
  optionSource,
  value => {
    if (value === 'menu') ensureMenuTypes();
  },
  { immediate: true }
);

const selectMultiple = computed(() => {
  void document.version;
  return readBool(propOf(first.value, 'multiple'), false);
});
const selectMultipleMixed = computed(() => !same(value => readBool(value, false), 'multiple'));
const selectAppearance = computed(() => {
  void document.version;
  return readSelectOptionAppearance(first.value?.props);
});
const selectAppearanceMixed = computed(() => {
  void document.version;
  const nodes = selected.value.filter(node => node.type === 'select');
  if (nodes.length <= 1) return false;
  const head = JSON.stringify(readSelectOptionAppearance(nodes[0].props));
  return nodes.some(node => JSON.stringify(readSelectOptionAppearance(node.props)) !== head);
});
/** 面板树展开态（仅 UI，不写文档）。路径用 / 拼接。 */
const selectExpanded = ref<Record<string, boolean>>({});
const selectIndex = computed(() => {
  void document.version;
  if (first.value?.type === 'radio') return readRadioIndex(first.value.props, options.value.length);
  return readSelectIndex(propOf(first.value, 'index'), options.value.length);
});
const selectIndices = computed(() => {
  void document.version;
  return readSelectIndices(propOf(first.value, 'indices'), options.value.length);
});
const selectIndexMixed = computed(() => {
  void document.version;
  const type = first.value?.type;
  if (type !== 'select' && type !== 'radio') return false;
  const nodes = selected.value.filter(node => node.type === type);
  if (nodes.length <= 1) return false;
  if (type === 'radio') {
    const head = readRadioIndex(nodes[0].props, readCheckOptions(nodes[0].props).length);
    return nodes.some(node => readRadioIndex(node.props, readCheckOptions(node.props).length) !== head);
  }
  if (selectMultiple.value) {
    const head = JSON.stringify(
      readSelectIndices(
        nodes[0].props?.indices,
        flattenSelectLeaves(readSelectOptionTree(nodes[0].props?.options)).length
      )
    );
    return nodes.some(
      node =>
        JSON.stringify(
          readSelectIndices(node.props?.indices, flattenSelectLeaves(readSelectOptionTree(node.props?.options)).length)
        ) !== head
    );
  }
  const head = readSelectIndex(
    nodes[0].props?.index,
    flattenSelectLeaves(readSelectOptionTree(nodes[0].props?.options)).length
  );
  return nodes.some(
    node =>
      readSelectIndex(node.props?.index, flattenSelectLeaves(readSelectOptionTree(node.props?.options)).length) !== head
  );
});
const checkboxFlags = computed(() => {
  void document.version;
  return readCheckboxFlags(first.value?.props, options.value.length);
});
const checkboxFlagsMixed = computed(() => {
  void document.version;
  const nodes = selected.value.filter(node => node.type === 'checkbox');
  if (nodes.length <= 1) return false;
  const head = JSON.stringify(readCheckboxFlags(nodes[0].props, readCheckOptions(nodes[0].props).length));
  return nodes.some(
    node => JSON.stringify(readCheckboxFlags(node.props, readCheckOptions(node.props).length)) !== head
  );
});
const checkDirection = computed(() => {
  void document.version;
  return readCheckDirection(propOf(first.value, 'direction'));
});
const checkDirectionMixed = computed(() => !same(value => readCheckDirection(value), 'direction'));
const checkGap = computed(() => {
  void document.version;
  return readCheckGap(propOf(first.value, 'gap'));
});
const checkGapMixed = computed(() => !same(value => readCheckGap(value), 'gap'));
const checkControlSize = computed(() => readCheckControlSize(propOf(first.value, 'size')));
const checkControlSizeMixed = computed(() => !same(value => readCheckControlSize(value), 'size'));
const radioOptionType = computed(() => readRadioOptionType(propOf(first.value, 'optionType')));
const radioOptionTypeMixed = computed(() => !same(value => readRadioOptionType(value), 'optionType'));

const checked = computed(() => {
  if (first.value?.type === 'checkbox') return checkboxFlags.value[0] === true;
  return readBool(propOf(first.value, 'checked'), false);
});
const checkedMixed = computed(() => {
  if (first.value?.type === 'checkbox') {
    const nodes = selected.value.filter(node => node.type === 'checkbox');
    if (nodes.length <= 1) return false;
    const head = readCheckboxFlags(nodes[0].props, readCheckOptions(nodes[0].props).length)[0] === true;
    return nodes.some(node => readCheckboxFlags(node.props, readCheckOptions(node.props).length)[0] !== head);
  }
  return !same(value => readBool(value, false), 'checked');
});
const indeterminate = computed(() => readBool(propOf(first.value, 'indeterminate'), false));
const indeterminateMixed = computed(() => !same(value => readBool(value, false), 'indeterminate'));
const switchSize = computed(() => readSwitchSize(propOf(first.value, 'size')));
const switchSizeMixed = computed(() => !same(value => readSwitchSize(value), 'size'));
const switchCheckedText = computed(() => readSwitchLabel(propOf(first.value, 'checkedText')));
const switchCheckedTextMixed = computed(() => !same(value => readSwitchLabel(value), 'checkedText'));
const switchUncheckedText = computed(() => readSwitchLabel(propOf(first.value, 'uncheckedText')));
const switchUncheckedTextMixed = computed(() => !same(value => readSwitchLabel(value), 'uncheckedText'));
const switchLoading = computed(() => readBool(propOf(first.value, 'loading'), false));
const switchLoadingMixed = computed(() => !same(value => readBool(value, false), 'loading'));
const isCheckGroup = computed(() => first.value?.type === 'checkbox' || first.value?.type === 'radio');
const showHalfCheck = computed(() => first.value?.type === 'checkbox' && options.value.length <= 1);

const mediaSrcRaw = computed(() => {
  const value = propOf(first.value, 'src');
  return typeof value === 'string' ? value : '';
});
const mediaSrcMixed = computed(() => !same(value => (typeof value === 'string' ? value : ''), 'src'));
const imageSources = computed(() => readImageSources(first.value?.props));
const imageSourcesMixed = computed(() => {
  const nodes = selected.value.filter(node => node.type === 'image');
  if (nodes.length <= 1) return false;
  const head = JSON.stringify(readImageSources(nodes[0].props));
  return nodes.some(node => JSON.stringify(readImageSources(node.props)) !== head);
});
const imageFit = computed(() => readImageFit(propOf(first.value, 'fit')));
const imageFitMixed = computed(() => !same(value => readImageFit(value), 'fit'));
const imageClipShape = computed(() => readImageClipShape(propOf(first.value, 'clipShape')));
const imageClipShapeMixed = computed(() => !same(value => readImageClipShape(value), 'clipShape'));
const imageAlt = computed(() => readSingleLine(propOf(first.value, 'alt'), '图片'));
const imageAltMixed = computed(() => !same(value => readSingleLine(value, '图片'), 'alt'));
const imageAutoplay = computed(() => readBool(propOf(first.value, 'autoplay'), true));
const imageAutoplayMixed = computed(() => !same(value => readBool(value, true), 'autoplay'));
const imageInterval = computed(() => readCarouselInterval(propOf(first.value, 'interval')));
const imageIntervalMixed = computed(() => !same(value => readCarouselInterval(value), 'interval'));
const imageShowDots = computed(() => readBool(propOf(first.value, 'showDots'), true));
const imageShowDotsMixed = computed(() => !same(value => readBool(value, true), 'showDots'));
const imageShowArrows = computed(() => readBool(propOf(first.value, 'showArrows'), true));
const imageShowArrowsMixed = computed(() => !same(value => readBool(value, true), 'showArrows'));
const imageLoop = computed(() => readBool(propOf(first.value, 'loop'), true));
const imageLoopMixed = computed(() => !same(value => readBool(value, true), 'loop'));
const imagePauseOnHover = computed(() => readBool(propOf(first.value, 'pauseOnHover'), true));
const imagePauseOnHoverMixed = computed(() => !same(value => readBool(value, true), 'pauseOnHover'));
const imageActive = computed(() => readCarouselActive(propOf(first.value, 'active'), imageSources.value.length));
const imageActiveMixed = computed(() => !same(value => readCarouselActive(value, imageSources.value.length), 'active'));
const imageIsCarousel = computed(() => imageSources.value.length > 1);
const imageUploadHint = ref('');
const imageUrlDraft = ref('');
const imageFileInput = ref<HTMLInputElement | null>(null);
const avatarText = computed(() => readAvatarText(propOf(first.value, 'text')));
const avatarTextMixed = computed(() => !same(value => readAvatarText(value), 'text'));
const avatarStatus = computed(() => readAvatarStatus(propOf(first.value, 'status')));
const avatarStatusMixed = computed(() => !same(value => readAvatarStatus(value), 'status'));
const avatarShape = computed(() => readAvatarShape(propOf(first.value, 'shape')));
const avatarShapeMixed = computed(() => !same(value => readAvatarShape(value), 'shape'));
const avatarSize = computed(() => readAvatarSize(propOf(first.value, 'size')));
const avatarSizeMixed = computed(() => !same(value => readAvatarSize(value), 'size'));
const iconId = computed(() => readIconId(propOf(first.value, 'icon')));
const iconIdMixed = computed(() => !same(value => readIconId(value), 'icon'));
const iconLabel = computed(() => readIconLabel(propOf(first.value, 'label'), iconId.value));
const iconLabelMixed = computed(() => !same(value => readIconLabel(value, iconId.value), 'label'));
const iconStrokeWidth = computed(() => readIconStrokeWidth(propOf(first.value, 'strokeWidth')));
const iconStrokeWidthMixed = computed(() => !same(value => readIconStrokeWidth(value), 'strokeWidth'));

const buttonTone = computed(() => readButtonTone(propOf(first.value, 'tone')));
const buttonToneMixed = computed(() => !same(value => readButtonTone(value), 'tone'));
const buttonSize = computed(() => readControlSize(propOf(first.value, 'size')));
const buttonSizeMixed = computed(() => !same(value => readControlSize(value), 'size'));
const buttonShape = computed(() => readButtonShape(propOf(first.value, 'shape')));
const buttonShapeMixed = computed(() => !same(value => readButtonShape(value), 'shape'));
const buttonBlock = computed(() => readBool(propOf(first.value, 'block'), false));
const buttonBlockMixed = computed(() => !same(value => readBool(value, false), 'block'));
const buttonGhost = computed(() => readBool(propOf(first.value, 'ghost'), false));
const buttonGhostMixed = computed(() => !same(value => readBool(value, false), 'ghost'));
const buttonIconPlacement = computed(() => readButtonIconPlacement(propOf(first.value, 'iconPlacement')));
const buttonIconPlacementMixed = computed(() => !same(value => readButtonIconPlacement(value), 'iconPlacement'));
const buttonIcon = computed(() => readButtonIcon(propOf(first.value, 'icon')));
const buttonIconMixed = computed(() => !same(value => readButtonIcon(value), 'icon'));
const buttonDisabled = computed(() => readBool(propOf(first.value, 'disabled'), false));
const buttonDisabledMixed = computed(() => !same(value => readBool(value, false), 'disabled'));
const buttonLoading = computed(() => readBool(propOf(first.value, 'loading'), false));
const buttonLoadingMixed = computed(() => !same(value => readBool(value, false), 'loading'));
/** 面板保留用户输入；非法 URL 打开时忽略。与图片 src 同口径。20260920-chenweihua */
const buttonHrefRaw = computed(() => {
  const value = propOf(first.value, 'href');
  return typeof value === 'string' ? value : '';
});
const buttonHrefMixed = computed(() => !same(value => (typeof value === 'string' ? value : ''), 'href'));
const buttonHrefNewTab = computed(() => readBool(propOf(first.value, 'openInNewTab'), true));
const buttonHrefNewTabMixed = computed(() => !same(value => readBool(value, true), 'openInNewTab'));

const badgeVariant = computed(() => readBadgeVariant(propOf(first.value, 'variant')));
const badgeVariantMixed = computed(() => !same(value => readBadgeVariant(value), 'variant'));
const badgeColor = computed(() => readStatusPreset(propOf(first.value, 'color')));
const badgeColorMixed = computed(() => !same(value => readStatusPreset(value), 'color'));
const badgeOffsetX = computed(() => readBadgeOffset(propOf(first.value, 'offsetX')));
const badgeOffsetXMixed = computed(() => !same(value => readBadgeOffset(value), 'offsetX'));
const badgeOffsetY = computed(() => readBadgeOffset(propOf(first.value, 'offsetY')));
const badgeOffsetYMixed = computed(() => !same(value => readBadgeOffset(value), 'offsetY'));
const badgeCount = computed(() => readBadgeCount(propOf(first.value, 'count')));
const badgeCountMixed = computed(() => !same(value => readBadgeCount(value), 'count'));
const badgeOverflow = computed(() => readBadgeOverflow(propOf(first.value, 'overflow')));
const badgeOverflowMixed = computed(() => !same(value => readBadgeOverflow(value), 'overflow'));
const badgeDataKind = computed(() => readBadgeDataKind(propOf(first.value, 'dataKind')));
const badgeDataKindMixed = computed(() => !same(value => readBadgeDataKind(value), 'dataKind'));
const badgeApiUrlRaw = computed(() => {
  const value = propOf(first.value, 'apiUrl');
  return typeof value === 'string' ? value : '';
});
const badgeApiUrlMixed = computed(() => !same(value => (typeof value === 'string' ? value : ''), 'apiUrl'));
const badgeApiMethod = computed(() => readBadgeApiMethod(propOf(first.value, 'apiMethod')));
const badgeApiMethodMixed = computed(() => !same(value => readBadgeApiMethod(value), 'apiMethod'));
const badgeApiCountPath = computed(() => {
  const value = propOf(first.value, 'apiCountPath');
  return typeof value === 'string' ? value : '';
});
const badgeApiCountPathMixed = computed(() => !same(value => (typeof value === 'string' ? value : ''), 'apiCountPath'));
const badgeApiTextPath = computed(() => {
  const value = propOf(first.value, 'apiTextPath');
  return typeof value === 'string' ? value : '';
});
const badgeApiTextPathMixed = computed(() => !same(value => (typeof value === 'string' ? value : ''), 'apiTextPath'));
const badgeSqlDatasetId = computed(() => {
  const value = propOf(first.value, 'sqlDatasetId');
  return typeof value === 'string' ? value : '';
});
const badgeSqlDatasetIdMixed = computed(() => !same(value => (typeof value === 'string' ? value : ''), 'sqlDatasetId'));
const badgeSqlCountField = computed(() => {
  const value = propOf(first.value, 'sqlCountField');
  return typeof value === 'string' ? value : '';
});
const badgeSqlCountFieldMixed = computed(
  () => !same(value => (typeof value === 'string' ? value : ''), 'sqlCountField')
);
const badgeSqlTextField = computed(() => {
  const value = propOf(first.value, 'sqlTextField');
  return typeof value === 'string' ? value : '';
});
const badgeSqlTextFieldMixed = computed(() => !same(value => (typeof value === 'string' ? value : ''), 'sqlTextField'));
const badgeFetchHint = ref('');
const badgeFetching = ref(false);

const tagClosable = computed(() => readBool(propOf(first.value, 'closable'), false));
const tagClosableMixed = computed(() => !same(value => readBool(value, false), 'closable'));
const tagMode = computed(() => readTagMode(propOf(first.value, 'mode')));
const tagModeMixed = computed(() => !same(value => readTagMode(value), 'mode'));
const tagSize = computed(() => readTagSize(propOf(first.value, 'size')));
const tagSizeMixed = computed(() => !same(value => readTagSize(value), 'size'));
const tagBordered = computed(() => readTagBordered(propOf(first.value, 'bordered')));
const tagBorderedMixed = computed(() => !same(value => readTagBordered(value), 'bordered'));
const tagPreset = computed(() => readStatusPreset(propOf(first.value, 'preset')));
const tagPresetMixed = computed(() => !same(value => readStatusPreset(value), 'preset'));
const tagItems = computed(() => readTagItems(first.value?.props));
const tagActive = computed(() => readTagActive(propOf(first.value, 'active'), tagItems.value.length));
const tagActiveMixed = computed(() => !same(value => readTagActive(value, tagItems.value.length), 'active'));
const tagIsMulti = computed(() => tagItems.value.length > 1 || Array.isArray(propOf(first.value, 'items')));

const frameClip = computed(() => readFrameClip(propOf(first.value, 'clip')));
const frameClipMixed = computed(() => !same(value => readFrameClip(value), 'clip'));
const scrollOverflow = computed(() => readScrollOverflow(propOf(first.value, 'overflow')));
const scrollOverflowMixed = computed(() => !same(value => readScrollOverflow(value), 'overflow'));
const modalTitle = computed(() => readModalTitle(propOf(first.value, 'title')));
const modalTitleMixed = computed(() => !same(value => readModalTitle(value), 'title'));
const modalShowClose = computed(() => readBool(propOf(first.value, 'showClose'), true));
const modalShowCloseMixed = computed(() => !same(value => readBool(value, true), 'showClose'));
const modalMask = computed(() => readBool(propOf(first.value, 'mask'), false));
const modalMaskMixed = computed(() => !same(value => readBool(value, false), 'mask'));
const modalHasParent = computed(() => Boolean(first.value?.parentId));
const modalShowFooter = computed(() => readModalShowFooter(propOf(first.value, 'showFooter')));
const modalShowFooterMixed = computed(() => !same(value => readModalShowFooter(value), 'showFooter'));
const modalCancelText = computed(() => readModalCancelText(propOf(first.value, 'cancelText')));
const modalCancelTextMixed = computed(() => !same(value => readModalCancelText(value), 'cancelText'));
const modalOkText = computed(() => readModalOkText(propOf(first.value, 'okText')));
const modalOkTextMixed = computed(() => !same(value => readModalOkText(value), 'okText'));
const modalCentered = computed(() => readModalCentered(propOf(first.value, 'centered')));
const modalCenteredMixed = computed(() => !same(value => readModalCentered(value), 'centered'));
const modalWidthPreset = computed(() => readModalWidthPreset(propOf(first.value, 'widthPreset')));
const modalWidthPresetMixed = computed(() => !same(value => readModalWidthPreset(value), 'widthPreset'));
const modalCenterHint = ref('');
const tabsItems = computed(() => {
  void document.version;
  return readSelectOptionTree(propOf(first.value, 'items'), TABS_TREE_FALLBACK).map(item => item.text);
});
const tabsItemsMixed = computed(() => {
  void document.version;
  const nodes = selected.value.filter(node => node.type === first.value?.type);
  if (nodes.length <= 1) return false;
  const head = JSON.stringify(readSelectOptionTree(nodes[0].props?.items, TABS_TREE_FALLBACK));
  return nodes.some(node => JSON.stringify(readSelectOptionTree(node.props?.items, TABS_TREE_FALLBACK)) !== head);
});
const tabsActive = computed(() => readListActive(propOf(first.value, 'active'), tabsItems.value.length));
const tabsActiveMixed = computed(() => !same(value => readListActive(value, tabsItems.value.length), 'active'));
const tabsVariant = computed(() => readTabsVariant(propOf(first.value, 'variant')));
const tabsVariantMixed = computed(() => !same(value => readTabsVariant(value), 'variant'));
const tabsPosition = computed(() => readTabsPosition(propOf(first.value, 'tabPosition')));
const tabsPositionMixed = computed(() => !same(value => readTabsPosition(value), 'tabPosition'));
const tabsSize = computed(() => readTabsSize(propOf(first.value, 'size')));
const tabsSizeMixed = computed(() => !same(value => readTabsSize(value), 'size'));
const tabsCentered = computed(() => readTabsCentered(propOf(first.value, 'centered')));
const tabsCenteredMixed = computed(() => !same(value => readTabsCentered(value), 'centered'));
const navItems = computed(() => {
  void document.version;
  return readSelectOptionTree(propOf(first.value, 'items'), NAV_TREE_FALLBACK).map(item => item.text);
});
const navItemsMixed = computed(() => {
  void document.version;
  const nodes = selected.value.filter(node => node.type === 'nav');
  if (nodes.length <= 1) return false;
  const head = JSON.stringify(readSelectOptionTree(nodes[0].props?.items, NAV_TREE_FALLBACK));
  return nodes.some(node => JSON.stringify(readSelectOptionTree(node.props?.items, NAV_TREE_FALLBACK)) !== head);
});
const navActive = computed(() => readListActive(propOf(first.value, 'active'), navItems.value.length));
const navActiveMixed = computed(() => !same(value => readListActive(value, navItems.value.length), 'active'));
const navItemWidth = computed(() => {
  void document.version;
  return readNavItemWidth(propOf(first.value, 'itemWidth'));
});
const navItemWidthMixed = computed(() => !same(value => readNavItemWidth(value), 'itemWidth'));
const navMode = computed(() => readNavMode(propOf(first.value, 'mode')));
const navModeMixed = computed(() => !same(value => readNavMode(value), 'mode'));
const navTheme = computed(() => readNavTheme(propOf(first.value, 'theme')));
const navThemeMixed = computed(() => !same(value => readNavTheme(value), 'theme'));
const navCollapsed = computed(() => readNavCollapsed(propOf(first.value, 'collapsed')));
const navCollapsedMixed = computed(() => !same(value => readNavCollapsed(value), 'collapsed'));
const optionTreeMixed = computed(() => {
  void document.version;
  const type = first.value?.type;
  if (type === 'nav') return navItemsMixed.value;
  if (type === 'tabs') return tabsItemsMixed.value;
  if (type === 'select') return optionsMixed.value;
  return false;
});
const cardTitle = computed(() => {
  const value = propOf(first.value, 'title');
  return typeof value === 'string' ? value : '卡片标题';
});
const cardTitleMixed = computed(() => !same(value => (typeof value === 'string' ? value : ''), 'title'));
const cardExtra = computed(() => readCardExtra(propOf(first.value, 'extra')));
const cardExtraMixed = computed(() => !same(value => readCardExtra(value), 'extra'));
const cardDesc = computed(() => {
  const value = propOf(first.value, 'desc');
  return typeof value === 'string' ? value : '卡片描述';
});
const cardDescMixed = computed(() => !same(value => (typeof value === 'string' ? value : ''), 'desc'));
const cardCover = computed(() => readCardCover(propOf(first.value, 'cover')));
const cardCoverMixed = computed(() => !same(value => readCardCover(value), 'cover'));
const cardBordered = computed(() => readCardBordered(propOf(first.value, 'bordered')));
const cardBorderedMixed = computed(() => !same(value => readCardBordered(value), 'bordered'));
const cardHoverable = computed(() => readCardHoverable(propOf(first.value, 'hoverable')));
const cardHoverableMixed = computed(() => !same(value => readCardHoverable(value), 'hoverable'));
const cardActions = computed(() => {
  void document.version;
  return readCardActions(propOf(first.value, 'actions'));
});
const cardActionsMixed = computed(() => {
  void document.version;
  const nodes = selected.value.filter(node => node.type === 'card');
  if (nodes.length <= 1) return false;
  const head = JSON.stringify(readCardActions(nodes[0].props?.actions));
  return nodes.some(node => JSON.stringify(readCardActions(node.props?.actions)) !== head);
});
const cardCoverHint = ref('');
const cardCoverFileInput = ref<HTMLInputElement | null>(null);

function write(patch: Record<string, unknown>) {
  if (ids.value.length === 0) return;
  document.setNodeProps(ids.value, patch);
}

function onSides(event: Event) {
  write({ sides: readSides((event.target as HTMLInputElement).value) });
}

/**
 * number 输入框清空时 value 是空串，直接 Number('') 得到 0 —— 那会让「清空」变成「设成下限」。
 * 转成 undefined 交给各自读取器，落回文档口径的默认值（单文件 50MB / 总数 0=不限）。
 */
function numInput(event: Event): number | undefined {
  const raw = (event.target as HTMLInputElement).value.trim();
  return raw ? Number(raw) : undefined;
}

/** 日期类型：面板只存 dateType，预览态据此决定原生控件形态（单值型同名、区间型拆起止）。 */
function onDateType(event: Event) {
  write({ dateType: readDateType((event.target as HTMLSelectElement).value) });
}

/** 上传格式预设。'' = 不限格式（仍排除可执行文件，判定见 core/specific/uploadRules.ts）。 */
function onUploadFormat(event: Event) {
  write({
    format: readUploadFormat((event.target as HTMLSelectElement).value)
  });
}

/** 上传的两个数量限制，钳界口径与预览态共用读取器，避免面板与控件各算一套。 */
function onUploadLimit(key: 'maxSize' | 'maxCount', event: Event) {
  const value = numInput(event);
  write({
    [key]: key === 'maxSize' ? readUploadMaxSize(value) : readUploadMaxCount(value)
  });
}

function onPoints(event: Event) {
  const points = readPoints((event.target as HTMLInputElement).value);
  if (first.value?.type === 'shapeStar') write({ points, innerRatio: starParams.value.innerRatio });
  else write({ points });
}

function onRatio(event: Event) {
  const innerRatio = readInnerRatio((event.target as HTMLInputElement).value);
  if (first.value?.type === 'shapeStar') write({ points: starParams.value.points, innerRatio });
  else write({ innerRatio });
}

/** 写椭圆弧三参，任一改动即脱离 legacy 整圆。20260924-chenweihua（D3.15） */
function writeEllipseArc(patch: Partial<{ startAngle: number; endAngle: number; innerRatio: number }>) {
  const cur = ellipseArc.value;
  write({
    startAngle: patch.startAngle ?? cur.startAngle,
    endAngle: patch.endAngle ?? cur.endAngle,
    innerRatio: patch.innerRatio ?? cur.innerRatio
  });
}

function onEllipseStart(event: Event) {
  writeEllipseArc({
    startAngle: readEllipseAngle((event.target as HTMLInputElement).value, 0)
  });
}

function onEllipseEnd(event: Event) {
  writeEllipseArc({
    endAngle: readEllipseAngle((event.target as HTMLInputElement).value, 360)
  });
}

function onEllipseInner(event: Event) {
  writeEllipseArc({
    innerRatio: readEllipseInnerRatio((event.target as HTMLInputElement).value)
  });
}

function onDividerText(event: Event) {
  write({ text: readDividerText((event.target as HTMLInputElement).value) });
}

function setDividerPlain(value: boolean) {
  write({ plain: value });
}

function onDividerOrientationMargin(event: Event) {
  write({
    orientationMargin: readDividerOrientationMargin((event.target as HTMLInputElement).value)
  });
}

function onPolygonRotate(event: Event) {
  write({
    rotate: readPolygonRotate((event.target as HTMLInputElement).value)
  });
}

/** 直线描边宽快捷档，写 style.stroke.width，保留色与虚线。20260922-chenweihua */
function setLineStrokeWidth(width: number) {
  if (ids.value.length === 0) return;
  const current = first.value?.style?.stroke;
  document.setNodeStyle(ids.value, {
    stroke: {
      color: current?.color ?? '#1e1e1e',
      width,
      ...(current?.dash ? { dash: current.dash } : {}),
      ...(current?.align ? { align: current.align } : {})
    }
  } as never);
}

function setArrowDirection(value: ArrowDirection) {
  write({ direction: value });
}

function onAuthorText(event: Event) {
  write({ author: readAuthor((event.target as HTMLInputElement).value) });
}

function setFrameShowLabel(value: boolean) {
  write({ showLabel: value });
}

function setImagePosition(x: number, y: number) {
  write({
    positionX: readImagePositionAxis(x, 50),
    positionY: readImagePositionAxis(y, 50)
  });
}

function setDash(value: LineDash) {
  write({ dash: value });
}

function setCap(key: 'startCap' | 'endCap', value: LineCap) {
  write({ [key]: value });
}

function setDirection(value: DividerDirection) {
  write({ direction: value });
}

function onProgressValue(event: Event) {
  write({ value: readProgressValue((event.target as HTMLInputElement).value) });
}

function setProgressStatus(value: ProgressStatus) {
  write({ status: value });
}

function onProgressColor(color: string) {
  write({ color: readProgressColor(color) });
}

function setProgressType(value: ProgressType) {
  write({ type: value });
}

function onProgressStrokeWidth(event: Event) {
  write({
    strokeWidth: readProgressStrokeWidth((event.target as HTMLInputElement).value)
  });
}

function setShowInfo(value: boolean) {
  write({ showInfo: value });
}

function onFormText(key: 'label' | 'placeholder' | 'value', event: Event) {
  const max = key === 'value' && first.value?.type === 'textarea' ? 2000 : 200;
  write({
    [key]: readSingleLine((event.target as HTMLInputElement | HTMLTextAreaElement).value, '', max)
  });
}

function setControlSize(next: ControlSize) {
  const prev = controlSize.value;
  write({ size: next });
  // 高度仍是上一档默认高时才跟着变，用户拖过的高度不动
  const prevH = CONTROL_SIZE[prev].height;
  const nextH = CONTROL_SIZE[next].height;
  const targets = selected.value.filter(node => node.type === first.value?.type && node.height === prevH);
  if (targets.length > 0)
    document.setNodeField(
      targets.map(node => node.id),
      { height: nextH }
    );
}

function setFormStatus(value: FormStatus) {
  write({ status: value });
}

function setDisabled(value: boolean) {
  write({ disabled: value });
}

function onMaxLength(event: Event) {
  write({ maxLength: readMaxLength((event.target as HTMLInputElement).value) });
}

function onFormAffix(key: 'prefix' | 'suffix', event: Event) {
  write({ [key]: readFormAffix((event.target as HTMLInputElement).value) });
}

function setFormAllowClear(value: boolean) {
  write({ allowClear: value });
}

function setFormRequired(value: boolean) {
  write({ required: value });
}

function setFormReadonly(value: boolean) {
  write({ readonly: value });
}

function setFormPassword(value: boolean) {
  write({ password: value });
}

function setSelectExpandPreview(value: boolean) {
  write({ expandPreview: value });
}

function onSelectMaxTagCount(event: Event) {
  write({
    maxTagCount: readMaxTagCount((event.target as HTMLInputElement).value)
  });
}

function setCheckControlSize(value: CheckControlSize) {
  write({ size: value });
}

function setRadioOptionType(value: RadioOptionType) {
  write({ optionType: value });
}

/** 选项列表写入。下拉走树；单选钳 index；复选对齐 checked。20260922-chenweihua */
function writeOptionsList(lines: string[]) {
  const next = clampOptionsWrite(lines);
  if (next === null) return;
  const type = first.value?.type;
  if (type === 'checkbox') {
    const prev = readCheckboxFlags(first.value?.props, options.value.length);
    const flags = next.map((_, i) => prev[i] === true);
    write({ options: next, checked: flags, text: next[0] ?? '选项' });
    syncCheckGroupSize(checkGap.value, next.length);
    return;
  }
  if (type === 'radio') {
    const index = readSelectIndex(propOf(first.value, 'index'), next.length);
    write({ options: next, index, text: next[0] ?? '选项' });
    syncCheckGroupSize(checkGap.value, next.length);
    return;
  }
  writeSelectTree(next.map(text => ({ text })));
}

function writeSelectTree(tree: SelectOptionItem[], maxNodes = SELECT_OPTION_MAX) {
  const next = clampSelectOptionTreeWrite(tree, maxNodes);
  if (next === null) return;
  const type = first.value?.type;
  if (type === 'nav' || type === 'tabs') {
    write({
      items: next,
      active: readListActive(propOf(first.value, 'active'), next.length)
    });
    return;
  }
  const leaves = flattenSelectLeaves(next);
  const patch: Record<string, unknown> = { options: next };
  if (selectMultiple.value) {
    const indices = clampSelectIndicesWrite(selectIndices.value, leaves.length) ?? [];
    patch.indices = indices;
    patch.index = indices[0] ?? (leaves.length > 0 ? 0 : -1);
  } else {
    const index = readSelectIndex(propOf(first.value, 'index'), leaves.length);
    patch.index = index;
    patch.indices = index >= 0 ? [index] : [];
  }
  write(patch);
}

function addOptionItem() {
  if (isOptionTreeHost.value) {
    if (optionSourceLocked.value) return;
    if (selectNodeCount.value >= SELECT_OPTION_MAX) return;
    const label =
      first.value?.type === 'nav'
        ? `项${selectNodeCount.value + 1}`
        : first.value?.type === 'tabs'
          ? `页签${selectNodeCount.value + 1}`
          : `选项${selectNodeCount.value + 1}`;
    writeSelectTree([...selectTree.value, { text: label }]);
    return;
  }
  if (options.value.length >= 20) return;
  writeOptionsList([...options.value, `选项${options.value.length + 1}`]);
}

function removeOptionItem(index: number) {
  if (first.value?.type === 'select') {
    const leaf = selectLeaves.value[index];
    if (!leaf || selectNodeCount.value <= 1) return;
    writeSelectTree(mapSelectOptionAt(selectTree.value, leaf.path, () => null));
    return;
  }
  if (options.value.length <= 1) return;
  writeOptionsList(options.value.filter((_, i) => i !== index));
}

function onOptionText(index: number, event: Event) {
  const text = (event.target as HTMLInputElement).value.trim().slice(0, 200) || `选项${index + 1}`;
  if (first.value?.type === 'select') {
    const leaf = selectLeaves.value[index];
    if (!leaf) return;
    writeSelectTree(
      mapSelectOptionAt(selectTree.value, leaf.path, node => ({
        ...node,
        text
      }))
    );
    return;
  }
  const next = options.value.map((item, i) => (i === index ? text : item));
  writeOptionsList(next);
}

function pathKey(path: number[]): string {
  return path.join('/');
}

function isSelectPathExpanded(path: number[]): boolean {
  return selectExpanded.value[pathKey(path)] !== false;
}

function toggleSelectPath(path: number[]) {
  const key = pathKey(path);
  selectExpanded.value = {
    ...selectExpanded.value,
    [key]: !isSelectPathExpanded(path)
  };
}

function onSelectTreeText(path: number[], event: Event) {
  if (optionSourceLocked.value) return;
  const text = (event.target as HTMLInputElement).value.trim().slice(0, 200) || '选项';
  writeSelectTree(mapSelectOptionAt(selectTree.value, path, node => ({ ...node, text })));
}

function addSelectChild(path: number[]) {
  if (optionSourceLocked.value) return;
  if (selectNodeCount.value >= SELECT_OPTION_MAX) return;
  if (path.length >= 3) return;
  writeSelectTree(
    mapSelectOptionAt(selectTree.value, path, node => {
      const children = [...(node.children ?? [])];
      children.push({ text: `子选项${children.length + 1}` });
      return { ...node, children };
    })
  );
  selectExpanded.value = { ...selectExpanded.value, [pathKey(path)]: true };
}

function removeSelectPath(path: number[]) {
  if (optionSourceLocked.value) return;
  if (selectNodeCount.value <= 1) return;
  writeSelectTree(mapSelectOptionAt(selectTree.value, path, () => null));
}

function setSelectIndex(index: number) {
  if (first.value?.type === 'nav' || first.value?.type === 'tabs') {
    write({ active: readListActive(index, selectTree.value.length) });
    return;
  }
  if (first.value?.type === 'select' && selectMultiple.value) {
    const set = new Set(selectIndices.value);
    if (set.has(index)) set.delete(index);
    else set.add(index);
    const next = [...set].sort((a, b) => a - b);
    write({ indices: next, index: next[0] ?? -1 });
    return;
  }
  write({
    index: readSelectIndex(index, options.value.length),
    indices: [readSelectIndex(index, options.value.length)]
  });
}

function setOptionSource(value: OptionSourceKind) {
  write({ optionSource: value });
  optionSourceHint.value = '';
  if (value === 'menu') {
    ensureMenuTypes();
    if (menuTypeId.value) void syncOptionSource();
  }
}

function onMenuTypePick(event: Event) {
  const id = (event.target as HTMLSelectElement).value;
  write({ menuTypeId: id, optionSource: 'menu' });
  ensureMenuTypes();
  if (id) void syncOptionSource();
}

function onOptionApiUrl(event: Event) {
  write({
    apiUrl: readOptionApiUrl((event.target as HTMLInputElement).value),
    optionSource: 'api'
  });
}

function setOptionApiMethod(value: 'GET' | 'POST') {
  write({ apiMethod: value, optionSource: 'api' });
}

async function syncOptionSource() {
  if (optionSourceBusy.value) return;
  const kind = optionSource.value;
  optionSourceBusy.value = true;
  optionSourceHint.value = '';
  try {
    let tree: SelectOptionItem[] = [];
    if (kind === 'menu') {
      if (!menuTypeId.value) {
        optionSourceHint.value = '请先选择菜单套件';
        return;
      }
      tree = await fetchMenuOptionTree(menuTypeId.value);
    } else if (kind === 'api') {
      if (!optionApiUrl.value) {
        optionSourceHint.value = '请填写接口地址';
        return;
      }
      tree = await fetchApiOptionTree(optionApiUrl.value, optionApiMethod.value);
    } else {
      return;
    }
    if (tree.length === 0) {
      optionSourceHint.value = '未拉到选项';
      return;
    }
    writeSelectTree(tree, OPTION_TREE_IMPORT_MAX);
    optionSourceHint.value = `已同步 ${countSelectOptionNodes(tree)} 项`;
  } catch {
    optionSourceHint.value = '同步失败';
  } finally {
    optionSourceBusy.value = false;
  }
}

function setSelectMultiple(value: boolean) {
  if (value) {
    const index = selectIndex.value >= 0 ? selectIndex.value : 0;
    write({
      multiple: true,
      indices: options.value.length ? [index] : [],
      index
    });
    return;
  }
  const index = selectIndices.value[0] ?? (options.value.length ? 0 : -1);
  write({ multiple: false, index, indices: index >= 0 ? [index] : [] });
}

function setSelectAppearance(key: keyof typeof DEFAULT_OPTION_APPEARANCE, color: string) {
  const map = {
    listBg: 'optionListBg',
    hoverBg: 'optionHoverBg',
    color: 'optionColor',
    activeColor: 'optionActiveColor'
  } as const;
  write({ [map[key]]: color });
}

/** 面板树行：按展开态拍平，带缩进深度与叶子下标。20260922-chenweihua */
const selectTreeRows = computed(() => {
  void document.version;
  const rows: {
    path: number[];
    depth: number;
    text: string;
    hasChildren: boolean;
    leafIndex: number;
  }[] = [];
  let leafCursor = 0;
  const walk = (nodes: SelectOptionItem[], path: number[], depth: number) => {
    nodes.forEach((node, index) => {
      const next = [...path, index];
      const hasChildren = Boolean(node.children?.length);
      rows.push({
        path: next,
        depth,
        text: node.text,
        hasChildren,
        leafIndex: hasChildren ? -1 : leafCursor
      });
      if (!hasChildren) leafCursor += 1;
      if (hasChildren && isSelectPathExpanded(next)) walk(node.children ?? [], next, depth + 1);
    });
  };
  walk(selectTree.value, [], 0);
  return rows;
});

function isSelectLeafOn(leafIndex: number): boolean {
  if (leafIndex < 0) return false;
  if (selectMultiple.value) return selectIndices.value.includes(leafIndex);
  return selectIndex.value === leafIndex;
}

function isListRootActive(path: number[]): boolean {
  if (path.length !== 1) return false;
  if (first.value?.type === 'nav') return !navActiveMixed.value && navActive.value === path[0];
  if (first.value?.type === 'tabs') return !tabsActiveMixed.value && tabsActive.value === path[0];
  return false;
}

function optionAtPath(path: number[]): SelectOptionItem | null {
  let nodes = selectTree.value;
  let cur: SelectOptionItem | null = null;
  for (const index of path) {
    cur = nodes[index] ?? null;
    if (!cur) return null;
    nodes = cur.children ?? [];
  }
  return cur;
}

function rowIcon(path: number[]): string {
  return optionAtPath(path)?.icon ?? '';
}

function rowHasIcon(path: number[]): boolean {
  return Boolean(rowIcon(path));
}

function rowIconKind(path: number[]): 'none' | 'img' | 'class' {
  return optionIconRender(rowIcon(path)).kind;
}

function setCheckboxFlag(index: number, value: boolean) {
  const next = checkboxFlags.value.map((item, i) => (i === index ? value : item));
  const clamped = clampCheckboxFlagsWrite(next, options.value.length);
  if (clamped === null) return;
  write({ checked: clamped });
}

function setCheckDirection(value: CheckDirection) {
  write({ direction: value });
  syncCheckGroupSize(checkGap.value, options.value.length);
}

function onCheckGap(event: Event) {
  const gap = readCheckGap((event.target as HTMLInputElement).value);
  write({ gap });
  syncCheckGroupSize(gap, options.value.length);
}

/**
 * 单选/复选改排列、间距、选项数后撑开节点，避免 overflow 裁掉纵排项。
 * 20260922-chenweihua
 */
function syncCheckGroupSize(gap: number, count: number) {
  if (!isCheckGroup.value) return;
  const type = first.value?.type;
  const targets = selected.value.filter(node => node.type === type);
  for (const node of targets) {
    // 预存契约错配：本面板 direction 复用分割线的 DividerDirection（horizontal/vertical），
    // 而 measureCheckGroupBox 收 CheckDirection（h/v）；此处仅做边界断言保持现有运行时传参不变，
    // 词汇表统一（含纵排尺寸修正）需与 read.ts 契约一并处理。
    const box = measureCheckGroupBox(
      count,
      direction.value as unknown as Parameters<typeof measureCheckGroupBox>[1],
      gap,
      node.width
    );
    if (box.height === node.height && box.width === node.width) continue;
    document.setNodeField([node.id], { width: box.width, height: box.height });
  }
}

function setChecked(value: boolean) {
  if (first.value?.type === 'checkbox') {
    setCheckboxFlag(0, value);
    return;
  }
  write({ checked: value });
}

function setIndeterminate(value: boolean) {
  write({ indeterminate: value });
}

function setSwitchSize(value: SwitchSize) {
  write({ size: value });
}

function onSwitchCheckedText(event: Event) {
  write({
    checkedText: readSwitchLabel((event.target as HTMLInputElement).value)
  });
}

function onSwitchUncheckedText(event: Event) {
  write({
    uncheckedText: readSwitchLabel((event.target as HTMLInputElement).value)
  });
}

function setSwitchLoading(value: boolean) {
  write({ loading: value });
}

function onMediaSrc(event: Event) {
  const raw = (event.target as HTMLInputElement).value.trim().slice(0, 2000);
  // 面板保留用户输入；非法 URL 画布按空处理，不在写入时静默清掉
  write({ src: raw });
}

/** 图片写入源列表，并同步 src=首张，兼容旧单字段。20260920-chenweihua */
function writeImageSources(next: string[]) {
  const clamped = clampImageSourcesWrite(next);
  if (clamped === null) {
    imageUploadHint.value = `最多 ${IMAGE_SLIDE_MAX} 张`;
    return;
  }
  const active = readCarouselActive(propOf(first.value, 'active'), clamped.length);
  write({
    sources: clamped,
    src: clamped[0] ?? '',
    active
  });
  imageUploadHint.value = '';
}

function setImageFit(value: ImageFit) {
  write({ fit: value });
}

/** 设置图片形状裁剪：无依赖的纯写入，非法值由 read 侧回退 'none'。20260930-chenweihua */
function setImageClipShape(shape: ImageClipShape) {
  write({ clipShape: shape });
}

// —— 图片滤镜（A3，20261005-chenweihua）——

type FilterNumberKey = 'blur' | 'brightness' | 'contrast' | 'saturation' | 'vibrance' | 'hue' | 'noise' | 'pixelate';
type FilterFlagKey =
  | 'invert'
  | 'sharpen'
  | 'emboss'
  | 'sepia'
  | 'blackWhite'
  | 'brownie'
  | 'vintage'
  | 'technicolor'
  | 'kodachrome'
  | 'polaroid';

/** 灰度模式，与 design 的三个选项一一对应 */
const IMAGE_GRAYSCALE_MODES: { mode: ImageGrayscaleMode; label: string }[] = [
  { mode: 'average', label: '平均' },
  { mode: 'luminosity', label: '亮度' },
  { mode: 'lightness', label: '明度' }
];

/** 基础模式：反色 / 锐化 / 浮雕 */
const IMAGE_FILTER_FLAGS: { key: FilterFlagKey; label: string }[] = [
  { key: 'invert', label: '反色' },
  { key: 'sharpen', label: '锐化' },
  { key: 'emboss', label: '浮雕' }
];

/** 胶片色调：颜色矩阵类滤镜 */
const IMAGE_TONE_FLAGS: { key: FilterFlagKey; label: string }[] = [
  { key: 'sepia', label: '褐色' },
  { key: 'blackWhite', label: '黑白' },
  { key: 'brownie', label: '布朗尼' },
  { key: 'vintage', label: '复古' },
  { key: 'technicolor', label: '彩色' },
  { key: 'kodachrome', label: '柯达' },
  { key: 'polaroid', label: '宝丽来' }
];

/**
 * 数值类滤镜。范围与步进沿用 design 的滑杆，两处例外并写明理由：
 *   · 模糊取 0~1：fabric 的 Blur 是「按图宽取比例」的量，契约范围就是 0~1；
 *     design 滑杆的 -1~0 段会算出负的采样距离、得到镜像伪影，属于缺陷不复刻。
 *   · 像素化取 0~20：design 的 2~20 里没有关闭位，它靠总开关清空；studio 不做总开关，
 *     这里让 0~1（块大小 1 = 原像素，本来就无效果）等同关闭，2~20 与 design 一致。
 * inert 是「仍然等于没效果」的最大绝对值，拖回这一段就从数据里去掉。
 */
const IMAGE_FILTER_SLIDERS: {
  key: FilterNumberKey;
  label: string;
  min: number;
  max: number;
  step: number;
  inert: number;
  digits: number;
}[] = [
  {
    key: 'brightness',
    label: '亮度',
    min: -1,
    max: 1,
    step: 0.01,
    inert: 0,
    digits: 2
  },
  {
    key: 'contrast',
    label: '对比度',
    min: -1,
    max: 1,
    step: 0.01,
    inert: 0,
    digits: 2
  },
  {
    key: 'saturation',
    label: '饱和度',
    min: -1,
    max: 1,
    step: 0.01,
    inert: 0,
    digits: 2
  },
  {
    key: 'vibrance',
    label: '鲜艳',
    min: -1,
    max: 1,
    step: 0.01,
    inert: 0,
    digits: 2
  },
  {
    key: 'hue',
    label: '色相',
    min: -2,
    max: 2,
    step: 0.002,
    inert: 0,
    digits: 3
  },
  {
    key: 'blur',
    label: '模糊',
    min: 0,
    max: 1,
    step: 0.01,
    inert: 0,
    digits: 2
  },
  {
    key: 'noise',
    label: '噪点',
    min: 0,
    max: 1000,
    step: 100,
    inert: 0,
    digits: 0
  },
  {
    key: 'pixelate',
    label: '像素化',
    min: 0,
    max: 20,
    step: 1,
    inert: 1,
    digits: 0
  }
];

const imageFilters = computed<ImageFilters>(() => readImageFilters(first.value?.props));

/**
 * 拖拽中的回显值。滤镜是逐像素运算（模糊还要每像素采样 30 次），跟手写库等于
 * 每帧重算一张大图，所以和 design 一样「松手才结算」——design 的滑杆也只在
 * change 时应用滤镜。拖动期间只用这里更新数字，松手提交后由 props 接管。
 */
const filterDraft = ref<Partial<Record<FilterNumberKey, number>>>({});
watch(first, () => (filterDraft.value = {}));

/** 当前节点该数值项的显示值：拖动中优先读回显，否则读数据 */
function imageFilterNumber(key: FilterNumberKey): number {
  const draft = filterDraft.value[key];
  if (typeof draft === 'number') return draft;
  const value = imageFilters.value[key];
  return typeof value === 'number' ? value : 0;
}

function onImageFilterInput(key: FilterNumberKey, event: Event) {
  const raw = Number((event.target as HTMLInputElement).value);
  if (Number.isFinite(raw)) filterDraft.value[key] = raw;
}

/**
 * 写入滤镜参数。
 * 中性值与 false 一律不落库（「缺省即无」，与填充/描边的约定一致）；
 * 全中性时整键清掉，让数据结构回到未启用滤镜的状态。
 */
function patchImageFilters(patch: ImageFilters) {
  const next: Record<string, unknown> = { ...imageFilters.value };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined || value === false) Reflect.deleteProperty(next, key);
    else next[key] = value;
  }
  // 写 null 而不是 undefined：store 会剥掉值为 undefined 的键，清空会退化成空补丁被丢弃；
  // 判定前再过一遍 readImageFilters，既能夹紧数值，也不用手写类型断言。
  const active = hasActiveImageFilters(readImageFilters({ filters: next }));
  write({ filters: active ? next : null });
}

function toggleImageFilterFlag(key: FilterFlagKey) {
  patchImageFilters({
    [key]: imageFilters.value[key] === true ? undefined : true
  } as ImageFilters);
}

/** 灰度模式单选；再点当前模式即取消 */
function toggleImageGrayscale(mode: ImageGrayscaleMode) {
  patchImageFilters({
    grayscaleMode: imageFilters.value.grayscaleMode === mode ? undefined : mode
  });
}

function onImageFilterSlider(key: FilterNumberKey, inert: number, event: Event) {
  Reflect.deleteProperty(filterDraft.value, key);
  const raw = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(raw)) return;
  patchImageFilters({
    [key]: Math.abs(raw) > inert ? raw : undefined
  } as ImageFilters);
}

function onImageAlt(event: Event) {
  write({
    alt: readSingleLine((event.target as HTMLInputElement).value, '图片')
  });
}

function pickImageFiles() {
  imageFileInput.value?.click();
}

/**
 * 图片文件 → 统一附件上传（filemanager）。
 * 不再写 dataURL，避免文档膨胀与跨端不可用。20260922-chenweihua
 */
async function uploadImageFile(file: File): Promise<string> {
  return uploadStudioImage(file);
}

function mapUploadError(err: unknown, fileName: string): string {
  const code = err instanceof StudioImageUploadFailure ? err.code : err instanceof Error ? err.message : '';
  if (code === 'size') return `${fileName} 过大（≤8MB）`;
  if (code === 'type') return `${fileName} 格式不支持`;
  if (code === 'upload') return `${fileName} 上传失败`;
  return `${fileName} 上传失败`;
}

async function onImageFiles(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = input.files ? Array.from(input.files) : [];
  input.value = '';
  if (files.length === 0) return;
  const room = IMAGE_SLIDE_MAX - imageSources.value.length;
  if (room <= 0) {
    imageUploadHint.value = `最多 ${IMAGE_SLIDE_MAX} 张`;
    return;
  }
  const take = files.slice(0, room);
  const added: string[] = [];
  const errors: string[] = [];
  imageUploadHint.value = '上传中…';
  for (const file of take) {
    try {
      // eslint-disable-next-line no-await-in-loop -- 图片按顺序上传：需逐张拿到服务端地址并即时回显
      added.push(await uploadImageFile(file));
    } catch (err) {
      errors.push(mapUploadError(err, file.name));
    }
  }
  if (added.length > 0) writeImageSources([...imageSources.value, ...added]);
  if (files.length > room) errors.push(`已截到 ${IMAGE_SLIDE_MAX} 张`);
  imageUploadHint.value =
    errors.length > 0
      ? errors.slice(0, 2).join('；')
      : added.length > 1
        ? `已上传 ${added.length} 张，画布为轮播`
        : added.length === 1
          ? ''
          : imageUploadHint.value === '上传中…'
            ? ''
            : imageUploadHint.value;
}

function addImageUrl() {
  const raw = imageUrlDraft.value.trim().slice(0, 2000);
  const src = readImageSrc(raw);
  if (!src) {
    imageUploadHint.value = '只接受 http(s) 或已上传的附件路径';
    return;
  }
  if (imageSources.value.length >= IMAGE_SLIDE_MAX) {
    imageUploadHint.value = `最多 ${IMAGE_SLIDE_MAX} 张`;
    return;
  }
  writeImageSources([...imageSources.value, src]);
  imageUrlDraft.value = '';
}

function removeImageSlide(index: number) {
  const next = imageSources.value.filter((_, i) => i !== index);
  writeImageSources(next);
}

function moveImageSlide(index: number, delta: number) {
  const next = [...imageSources.value];
  const target = index + delta;
  if (target < 0 || target >= next.length) return;
  const tmp = next[index]!;
  next[index] = next[target]!;
  next[target] = tmp;
  writeImageSources(next);
}

function setImageAutoplay(value: boolean) {
  write({ autoplay: value });
}

function onImageInterval(event: Event) {
  write({
    interval: readCarouselInterval((event.target as HTMLInputElement).value)
  });
}

function setImageShowDots(value: boolean) {
  write({ showDots: value });
}

function setImageShowArrows(value: boolean) {
  write({ showArrows: value });
}

function setImageLoop(value: boolean) {
  write({ loop: value });
}

function setImagePauseOnHover(value: boolean) {
  write({ pauseOnHover: value });
}

function onImageActive(event: Event) {
  write({
    active: readCarouselActive((event.target as HTMLInputElement).value, imageSources.value.length)
  });
}

function onAvatarText(event: Event) {
  write({ text: readAvatarText((event.target as HTMLInputElement).value) });
}

function setAvatarStatus(value: AvatarStatus) {
  write({ status: value });
}

function setAvatarShape(value: AvatarShape) {
  write({ shape: value });
}

/** 头像尺寸档：仅宽高仍等于上一档默认边长时改节点尺寸。20260922-chenweihua */
function setAvatarSize(next: AvatarSize) {
  const prev = avatarSize.value;
  write({ size: next });
  const prevEdge = AVATAR_SIZE[prev];
  const nextEdge = AVATAR_SIZE[next];
  const targets = selected.value.filter(
    node => node.type === 'avatar' && node.width === prevEdge && node.height === prevEdge
  );
  if (targets.length > 0) {
    document.setNodeField(
      targets.map(node => node.id),
      { width: nextEdge, height: nextEdge }
    );
  }
}

function setIconId(value: string) {
  const item = findIcon(value);
  write({
    icon: value,
    label: item?.label ?? readIconLabel(propOf(first.value, 'label'), value)
  });
}

function onIconPick(item: IconItem | null) {
  if (!item) return;
  setIconId(item.id);
}

function onIconLabel(event: Event) {
  write({
    label: readIconLabel((event.target as HTMLInputElement).value, iconId.value)
  });
}

function setIconStrokeWidth(value: number) {
  write({ strokeWidth: readIconStrokeWidth(value) });
}

/** 套 tone 出厂色；若开了幽灵则套幽灵色。20260922-chenweihua */
function applyButtonToneStyle(tone: ButtonTone, ghost: boolean) {
  if (ids.value.length === 0) return;
  const chrome = ghost ? buttonGhostChrome(tone) : buttonToneChrome(tone);
  const stylePatch: Record<string, unknown> = { color: chrome.color };
  if (chrome.fill) stylePatch.fill = chrome.fill;
  else stylePatch.fill = { type: 'none' };
  if (chrome.stroke) stylePatch.stroke = chrome.stroke;
  else stylePatch.stroke = { color: '#9ca3af', width: 0 };
  document.setNodeStyle(ids.value, stylePatch as never);
}

/** 切类型：用户点了就套出厂配色。要保留手改色请直接改填充，不要再点类型。20260920-chenweihua */
function setButtonTone(next: ButtonTone) {
  write({ tone: next });
  applyButtonToneStyle(next, buttonGhost.value);
}

function setButtonSize(next: ControlSize) {
  const prev = buttonSize.value;
  write({ size: next });
  const prevH = CONTROL_SIZE[prev].height;
  const nextH = CONTROL_SIZE[next].height;
  document.setNodeStyle(ids.value, { fontSize: CONTROL_SIZE[next].fontSize });
  const targets = selected.value.filter(node => node.type === 'button' && node.height === prevH);
  if (targets.length > 0)
    document.setNodeField(
      targets.map(node => node.id),
      { height: nextH }
    );
}

function setButtonShape(value: ButtonShape) {
  write({ shape: value });
}

function setButtonBlock(value: boolean) {
  write({ block: value });
}

function setButtonGhost(value: boolean) {
  write({ ghost: value });
  applyButtonToneStyle(buttonTone.value, value);
}

function setButtonIconPlacement(value: ButtonIconPlacement) {
  write({ iconPlacement: value });
}

function setButtonIcon(value: string) {
  write({ icon: value === 'none' || !value ? '' : value });
}

function onButtonIconPick(item: IconItem | null) {
  setButtonIcon(item ? item.id : 'none');
}

function setButtonDisabled(value: boolean) {
  write({ disabled: value });
}

function setButtonLoading(value: boolean) {
  write({ loading: value });
}

function onButtonHref(event: Event) {
  const raw = (event.target as HTMLInputElement).value.trim().slice(0, 2000);
  write({ href: raw });
}

function setButtonHrefNewTab(value: boolean) {
  write({ openInNewTab: value });
}

function setBadgeVariant(value: BadgeVariant) {
  write({ variant: value });
}

/** 点色档套填充/字色；手改外观后以手改为准，再点可重置。20260922-chenweihua */
function setBadgeColor(value: StatusPreset) {
  write({ color: value });
  if (ids.value.length === 0) return;
  const chrome = statusPresetChrome(value);
  document.setNodeStyle(ids.value, {
    fill: chrome.fill,
    color: chrome.color
  } as never);
}

function onBadgeOffsetX(event: Event) {
  write({ offsetX: readBadgeOffset((event.target as HTMLInputElement).value) });
}

function onBadgeOffsetY(event: Event) {
  write({ offsetY: readBadgeOffset((event.target as HTMLInputElement).value) });
}

function onBadgeCount(event: Event) {
  write({ count: readBadgeCount((event.target as HTMLInputElement).value) });
}

function onBadgeOverflow(event: Event) {
  write({
    overflow: readBadgeOverflow((event.target as HTMLInputElement).value)
  });
}

function setBadgeDataKind(value: BadgeDataKind) {
  badgeFetchHint.value = '';
  write({ dataKind: value });
}

function onBadgeApiUrl(event: Event) {
  write({
    apiUrl: (event.target as HTMLInputElement).value.trim().slice(0, 2000)
  });
}

function setBadgeApiMethod(value: BadgeApiMethod) {
  write({ apiMethod: value });
}

function onBadgeApiCountPath(event: Event) {
  const raw = (event.target as HTMLInputElement).value.trim().slice(0, 200);
  write({ apiCountPath: raw });
}

function onBadgeApiTextPath(event: Event) {
  const raw = (event.target as HTMLInputElement).value.trim().slice(0, 200);
  write({ apiTextPath: raw });
}

function onBadgeSqlDatasetId(event: Event) {
  write({
    sqlDatasetId: (event.target as HTMLInputElement).value.trim().slice(0, 64)
  });
}

function onBadgeSqlCountField(event: Event) {
  write({
    sqlCountField: (event.target as HTMLInputElement).value.trim().slice(0, 200)
  });
}

function onBadgeSqlTextField(event: Event) {
  write({
    sqlTextField: (event.target as HTMLInputElement).value.trim().slice(0, 200)
  });
}

/**
 * 设计态按配置拉一次接口，把结果写进 count/text 作画布缓存。
 * SQL 不在浏览器执行，只保存命名数据集绑定。
 * 20260920-chenweihua
 */
async function refreshBadgeFromApi() {
  if (badgeFetching.value) return;
  const url = readHttpUrl(propOf(first.value, 'apiUrl'));
  if (!url) {
    badgeFetchHint.value = '请先填合法 http(s) 接口地址';
    return;
  }
  const countPath = readFieldPath(propOf(first.value, 'apiCountPath')) || 'count';
  const textPath = readFieldPath(propOf(first.value, 'apiTextPath'));
  const method = readBadgeApiMethod(propOf(first.value, 'apiMethod'));
  badgeFetching.value = true;
  badgeFetchHint.value = '拉取中…';
  try {
    const res = await fetch(url, {
      method,
      credentials: 'omit',
      headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
      body: method === 'POST' ? '{}' : undefined
    });
    if (!res.ok) {
      badgeFetchHint.value = `接口失败 ${res.status}`;
      return;
    }
    const payload = (await res.json()) as unknown;
    const patch: Record<string, unknown> = {};
    const count = coerceBadgeCount(pickJsonPath(payload, countPath));
    if (count !== null) patch.count = count;
    if (textPath) {
      const text = coerceBadgeText(pickJsonPath(payload, textPath));
      if (text !== null) patch.text = text || 'New';
    }
    if (Object.keys(patch).length === 0) {
      badgeFetchHint.value = `响应里找不到 ${countPath}${textPath ? ` / ${textPath}` : ''}`;
      return;
    }
    write(patch);
    badgeFetchHint.value = '已写入画布缓存';
  } catch {
    badgeFetchHint.value = '拉取失败（跨域或网络）';
  } finally {
    badgeFetching.value = false;
  }
}

/**
 * 按命名数据集 id 向后端要一行，写入 count/text。不传 SQL。
 * 20260921-chenweihua
 */
async function refreshBadgeFromSql() {
  if (badgeFetching.value) return;
  const datasetId = readSqlDatasetId(propOf(first.value, 'sqlDatasetId'));
  if (!datasetId) {
    badgeFetchHint.value = '请先填已注册的数据集 id';
    return;
  }
  const projectId = document.doc?.id ?? '';
  if (!projectId) {
    badgeFetchHint.value = '当前没有项目';
    return;
  }
  const countField = readFieldPath(propOf(first.value, 'sqlCountField')) || 'cnt';
  const textField = readFieldPath(propOf(first.value, 'sqlTextField'));
  badgeFetching.value = true;
  badgeFetchHint.value = '拉取中…';
  try {
    const { data, error } = await request<Record<string, unknown>>({
      url: '/studio/badge/dataset',
      method: 'get',
      params: { datasetId, projectId }
    });
    if (error || !data) {
      badgeFetchHint.value = '数据集不可用';
      return;
    }
    const patch = badgeDatasetPatch(data, countField, textField);
    if (!patch) {
      badgeFetchHint.value = `结果里找不到 ${countField}${textField ? ` / ${textField}` : ''}`;
      return;
    }
    write(patch);
    badgeFetchHint.value = '已写入画布缓存';
  } catch {
    badgeFetchHint.value = '拉取失败';
  } finally {
    badgeFetching.value = false;
  }
}

function setTagClosable(value: boolean) {
  if (Array.isArray(propOf(first.value, 'items'))) {
    const next = tagItems.value.map((item, i) => (i === 0 ? { ...item, closable: value } : item));
    writeTagItems(next);
    return;
  }
  write({ closable: value });
}

function setTagMode(value: TagMode) {
  write({ mode: value });
}

function setTagSize(value: TagSize) {
  write({ size: value });
}

function setTagBordered(value: boolean) {
  write({ bordered: value });
}

/** 点预设套色；其后手改外观组以手改为准。20260922-chenweihua */
function setTagPreset(value: StatusPreset) {
  write({ preset: value });
  if (ids.value.length === 0) return;
  const chrome = tagPresetChrome(value);
  document.setNodeStyle(ids.value, {
    fill: chrome.fill,
    color: chrome.color
  } as never);
}

function setTagActive(value: number) {
  write({ active: readTagActive(value, tagItems.value.length) });
}

function writeTagItems(items: TagItem[]) {
  const next = clampTagItemsWrite(items);
  if (next === null) return;
  const active = readTagActive(propOf(first.value, 'active'), next.length);
  write({
    items: next,
    active,
    text: next[0]?.text ?? '标签',
    closable: next[0]?.closable ?? false
  });
}

function addTagItem() {
  if (tagItems.value.length >= 20) return;
  writeTagItems([...tagItems.value, { text: `标签${tagItems.value.length + 1}`, closable: false }]);
}

function removeTagItem(index: number) {
  if (tagItems.value.length <= 1) return;
  writeTagItems(tagItems.value.filter((_, i) => i !== index));
}

function onTagItemText(index: number, event: Event) {
  const text = readSingleLine((event.target as HTMLInputElement).value, '', 200);
  if (!text) return;
  const next = tagItems.value.map((item, i) => (i === index ? { ...item, text } : item));
  writeTagItems(next);
}

function setTagItemClosable(index: number, closable: boolean) {
  const next = tagItems.value.map((item, i) => (i === index ? { ...item, closable } : item));
  writeTagItems(next);
}

function setFrameClip(value: boolean) {
  write({ clip: value });
}

function setScrollOverflow(value: ScrollOverflow) {
  write({ overflow: value });
}

function onModalTitle(event: Event) {
  write({ title: readModalTitle((event.target as HTMLInputElement).value) });
}

function setModalShowClose(value: boolean) {
  write({ showClose: value });
}

function setModalMask(value: boolean) {
  write({ mask: value });
}

function setModalShowFooter(value: boolean) {
  write({ showFooter: value });
}

function onModalCancelText(event: Event) {
  write({
    cancelText: readModalCancelText((event.target as HTMLInputElement).value)
  });
}

function onModalOkText(event: Event) {
  write({ okText: readModalOkText((event.target as HTMLInputElement).value) });
}

/** 开：在父画框内垂直居中一次写入 top；无父则提示。20260922-chenweihua */
function setModalCentered(value: boolean) {
  write({ centered: value });
  if (!value) {
    modalCenterHint.value = '';
    return;
  }
  const targets = selected.value.filter(node => node.type === 'modal' && node.parentId);
  if (targets.length === 0) {
    modalCenterHint.value = '无父节点时无法居中，请先放进画框或容器。';
    return;
  }
  modalCenterHint.value = '';
  const entries = targets.flatMap(node => {
    const parent = node.parentId ? document.componentById.get(node.parentId) : undefined;
    if (!parent) return [];
    const top = parent.top + Math.round((parent.height - node.height) / 2);
    return [
      {
        id: node.id,
        geometry: {
          left: node.left,
          top,
          width: node.width,
          height: node.height,
          rotate: node.rotate ?? 0
        }
      }
    ];
  });
  if (entries.length > 0) document.commitGeometries(entries);
}

/** 点预设写入节点宽；自定义只记档不改宽。20260922-chenweihua */
function setModalWidthPreset(value: ModalWidthPreset) {
  write({ widthPreset: value });
  if (value === 'custom') return;
  const width = MODAL_WIDTH[value];
  const targets = selected.value.filter(node => node.type === 'modal');
  if (targets.length > 0) {
    document.setNodeField(
      targets.map(node => node.id),
      { width }
    );
  }
}

function onListActive(event: Event) {
  const current = first.value?.type === 'nav' ? navItems.value : tabsItems.value;
  write({
    active: readListActive((event.target as HTMLInputElement).value, current.length)
  });
}

function setTabsVariant(value: TabsVariant) {
  write({ variant: value });
}

function setTabsPosition(value: TabsPosition) {
  write({ tabPosition: value });
}

function setTabsSize(value: TabsSize) {
  write({ size: value });
}

function setTabsCentered(value: boolean) {
  write({ centered: value });
}

function onNavItemWidth(event: Event) {
  write({
    itemWidth: readNavItemWidth((event.target as HTMLInputElement).value)
  });
}

function setNavMode(value: NavMode) {
  write({ mode: value });
}

function setNavTheme(value: NavTheme) {
  write({ theme: value });
}

/** 折叠开：节点宽收为 48。关只改 props。20260922-chenweihua */
function setNavCollapsed(value: boolean) {
  write({ collapsed: value });
  if (!value) return;
  const targets = selected.value.filter(node => node.type === 'nav');
  if (targets.length > 0) {
    document.setNodeField(
      targets.map(node => node.id),
      { width: 48 }
    );
  }
}

function onCardTitle(event: Event) {
  write({
    title: (event.target as HTMLInputElement).value.trim().slice(0, 200)
  });
}

function onCardExtra(event: Event) {
  write({ extra: readCardExtra((event.target as HTMLInputElement).value) });
}

function onCardDesc(event: Event) {
  write({
    desc: (event.target as HTMLTextAreaElement).value.trim().slice(0, 2000)
  });
}

function onCardCover(event: Event) {
  const raw = (event.target as HTMLInputElement).value.trim();
  if (!raw) {
    write({ cover: '' });
    cardCoverHint.value = '';
    return;
  }
  const src = readImageSrc(raw);
  if (!src) {
    cardCoverHint.value = '只接受 http(s) 或已上传的附件路径';
    return;
  }
  write({ cover: src });
  cardCoverHint.value = '';
}

function pickCardCoverFile() {
  cardCoverFileInput.value?.click();
}

async function onCardCoverFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  cardCoverHint.value = '上传中…';
  try {
    const src = await uploadImageFile(file);
    write({ cover: src });
    cardCoverHint.value = '';
  } catch (err) {
    cardCoverHint.value = mapUploadError(err, file.name).replace(`${file.name} `, '');
  }
}

function clearCardCover() {
  write({ cover: '' });
  cardCoverHint.value = '';
}

function setCardBordered(value: boolean) {
  write({ bordered: value });
}

function setCardHoverable(value: boolean) {
  write({ hoverable: value });
}

function writeCardActions(next: string[]) {
  const clamped = clampCardActionsWrite(next);
  if (clamped === null) return;
  write({ actions: clamped });
}

function addCardAction() {
  if (cardActions.value.length >= 4) return;
  writeCardActions([...cardActions.value, `操作${cardActions.value.length + 1}`]);
}

function removeCardAction(index: number) {
  writeCardActions(cardActions.value.filter((_, i) => i !== index));
}

function onCardActionText(index: number, event: Event) {
  const text = readSingleLine((event.target as HTMLInputElement).value, '', 200);
  if (!text) return;
  writeCardActions(cardActions.value.map((item, i) => (i === index ? text : item)));
}
</script>

<template>
  <section v-if="first" class="studio-group">
    <h4 class="studio-group__title">{{ title }}</h4>

    <template v-if="first.type === 'line' || first.type === 'divider' || first.type === 'connector'">
      <div class="studio-prop">
        <span class="studio-prop__label">线型</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !dashMixed && dash === 'solid' }"
            @click="setDash('solid')"
          >
            实线
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !dashMixed && dash === 'dashed' }"
            @click="setDash('dashed')"
          >
            虚线
          </button>
          <span v-if="dashMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type === 'line'" class="studio-prop">
        <span class="studio-prop__label">线宽</span>
        <div class="studio-prop__body">
          <button
            v-for="w in LINE_STROKE_PRESETS"
            :key="w"
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !lineStrokeWidthMixed && lineStrokeWidth === w
            }"
            @click="setLineStrokeWidth(w)"
          >
            {{ w === 1 ? '细' : w === 2 ? '中' : '粗' }} {{ w }}
          </button>
          <span v-if="lineStrokeWidthMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
    </template>

    <!-- 路径/标签迁至 ConnectorPanel（T28-07 优化）。20260923-chenweihua -->

    <template v-if="first.type === 'line' || first.type === 'connector'">
      <div class="studio-prop">
        <span class="studio-prop__label">起点</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !startMixed && startCap === 'none' }"
            @click="setCap('startCap', 'none')"
          >
            无
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !startMixed && startCap === 'arrow' }"
            @click="setCap('startCap', 'arrow')"
          >
            箭头
          </button>
          <span v-if="startMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">终点</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !endMixed && endCap === 'none' }"
            @click="setCap('endCap', 'none')"
          >
            无
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !endMixed && endCap === 'arrow' }"
            @click="setCap('endCap', 'arrow')"
          >
            箭头
          </button>
          <span v-if="endMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
    </template>

    <template v-if="first.type === 'divider'">
      <div class="studio-prop">
        <span class="studio-prop__label">方向</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !directionMixed && direction === 'horizontal'
            }"
            @click="setDirection('horizontal')"
          >
            横向
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !directionMixed && direction === 'vertical'
            }"
            @click="setDirection('vertical')"
          >
            纵向
          </button>
          <span v-if="directionMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">文字</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="200"
            :value="textMixed ? '' : dividerText"
            :placeholder="textMixed ? '混合' : ''"
            @change="onDividerText"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">朴素</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !dividerPlainMixed && !dividerPlain }"
            @click="setDividerPlain(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !dividerPlainMixed && dividerPlain }"
            @click="setDividerPlain(true)"
          >
            开
          </button>
          <span v-if="dividerPlainMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">文字边距</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0"
            max="0.5"
            step="0.05"
            :value="dividerOrientationMarginMixed ? '' : dividerOrientationMargin"
            :placeholder="dividerOrientationMarginMixed ? '混合' : '0'"
            @change="onDividerOrientationMargin"
          />
        </div>
      </div>
    </template>

    <div v-if="first.type === 'polygon'" class="studio-prop">
      <span class="studio-prop__label">边数</span>
      <div class="studio-prop__body">
        <input
          class="studio-input studio-input--num"
          type="number"
          min="3"
          max="12"
          :value="sidesMixed ? '' : sides"
          :placeholder="sidesMixed ? '混合' : ''"
          @change="onSides"
        />
      </div>
    </div>
    <div v-if="first.type === 'polygon'" class="studio-prop">
      <span class="studio-prop__label">旋转角</span>
      <div class="studio-prop__body">
        <input
          class="studio-input studio-input--num"
          type="number"
          min="0"
          max="360"
          :value="polygonRotateMixed ? '' : polygonRotate"
          :placeholder="polygonRotateMixed ? '混合' : ''"
          @change="onPolygonRotate"
        />
      </div>
    </div>

    <template v-if="first.type === 'shapeArrow'">
      <div class="studio-prop">
        <span class="studio-prop__label">方向</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !arrowDirectionMixed && arrowDirection === 'right'
            }"
            @click="setArrowDirection('right')"
          >
            右
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !arrowDirectionMixed && arrowDirection === 'left'
            }"
            @click="setArrowDirection('left')"
          >
            左
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !arrowDirectionMixed && arrowDirection === 'up'
            }"
            @click="setArrowDirection('up')"
          >
            上
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !arrowDirectionMixed && arrowDirection === 'down'
            }"
            @click="setArrowDirection('down')"
          >
            下
          </button>
          <span v-if="arrowDirectionMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
    </template>

    <template v-if="first.type === 'comment'">
      <div class="studio-prop">
        <span class="studio-prop__label">作者</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="64"
            :value="authorTextMixed ? '' : authorText"
            :placeholder="authorTextMixed ? '混合' : '可选'"
            @change="onAuthorText"
          />
        </div>
      </div>
    </template>

    <template v-if="first.type === 'star' || first.type === 'shapeStar'">
      <div class="studio-prop">
        <span class="studio-prop__label">角数</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="3"
            max="12"
            :value="pointsMixed ? '' : starParams.points"
            :placeholder="pointsMixed ? '混合' : ''"
            @change="onPoints"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">内径比</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0.1"
            max="0.9"
            step="0.05"
            :value="ratioMixed ? '' : starParams.innerRatio"
            :placeholder="ratioMixed ? '混合' : ''"
            @change="onRatio"
          />
        </div>
      </div>
    </template>

    <template v-if="first.type === 'ellipse' || first.type === 'shapeEllipse'">
      <div class="studio-prop">
        <span class="studio-prop__label">起始角</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0"
            max="360"
            :value="ellipseStartMixed ? '' : ellipseArc.startAngle"
            :placeholder="ellipseStartMixed ? '混合' : ''"
            @change="onEllipseStart"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">结束角</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0"
            max="360"
            :value="ellipseEndMixed ? '' : ellipseArc.endAngle"
            :placeholder="ellipseEndMixed ? '混合' : ''"
            @change="onEllipseEnd"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">内径比</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0"
            max="0.95"
            step="0.05"
            :value="ellipseInnerMixed ? '' : ellipseArc.innerRatio"
            :placeholder="ellipseInnerMixed ? '混合' : ''"
            @change="onEllipseInner"
          />
        </div>
      </div>
    </template>

    <template v-if="first.type === 'progress'">
      <div class="studio-prop">
        <span class="studio-prop__label">形态</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !progressTypeMixed && progressType === 'line'
            }"
            @click="setProgressType('line')"
          >
            线
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !progressTypeMixed && progressType === 'circle'
            }"
            @click="setProgressType('circle')"
          >
            环
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !progressTypeMixed && progressType === 'dashboard'
            }"
            @click="setProgressType('dashboard')"
          >
            仪表
          </button>
          <span v-if="progressTypeMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">粗细</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="2"
            max="24"
            :value="progressStrokeWidthMixed ? '' : progressStrokeWidth"
            :placeholder="progressStrokeWidthMixed ? '混合' : ''"
            @change="onProgressStrokeWidth"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">数值</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0"
            max="100"
            :value="progressValueMixed ? '' : progressValue"
            :placeholder="progressValueMixed ? '混合' : ''"
            @change="onProgressValue"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">状态</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !progressStatusMixed && progressStatus === 'normal'
            }"
            @click="setProgressStatus('normal')"
          >
            正常
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !progressStatusMixed && progressStatus === 'success'
            }"
            @click="setProgressStatus('success')"
          >
            成功
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !progressStatusMixed && progressStatus === 'exception'
            }"
            @click="setProgressStatus('exception')"
          >
            异常
          </button>
          <span v-if="progressStatusMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="progressStatus === 'normal'" class="studio-prop">
        <span class="studio-prop__label">进度色</span>
        <div class="studio-prop__body">
          <!--
            进度色存的是 CSS 色串，没有独立的透明度字段：
            一旦传 :opacity="1" 又没人接 update:opacity，滑块就会弹回 100、等于不可用。
            不传 opacity，组件会把 alpha 写进色串（#rrggbbaa / rgba），与其他面板口径一致。
            20261002-chenweihua
          -->
          <ColorPicker
            v-if="!progressColorMixed"
            label=""
            :model-value="progressColor"
            @update:model-value="onProgressColor"
          />
          <span v-else class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">百分比</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !showInfoMixed && showInfo }"
            @click="setShowInfo(true)"
          >
            显示
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !showInfoMixed && !showInfo }"
            @click="setShowInfo(false)"
          >
            隐藏
          </button>
          <span v-if="showInfoMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
    </template>

    <template v-if="first.type === 'slider'">
      <div class="studio-prop">
        <span class="studio-prop__label">当前值</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="number"
            :value="Number(propOf(first, 'value') ?? 40)"
            @change="
              write({
                value: Number(($event.target as HTMLInputElement).value)
              })
            "
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">最小 / 最大</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="number"
            :value="Number(propOf(first, 'min') ?? 0)"
            @change="write({ min: Number(($event.target as HTMLInputElement).value) })"
          />
          <input
            class="studio-input"
            type="number"
            :value="Number(propOf(first, 'max') ?? 100)"
            @change="write({ max: Number(($event.target as HTMLInputElement).value) })"
          />
        </div>
      </div>
    </template>

    <template v-if="first.type === 'rate'">
      <div class="studio-prop">
        <span class="studio-prop__label">星级</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="number"
            min="0"
            max="10"
            step="0.5"
            :value="Number(propOf(first, 'value') ?? 3)"
            @change="
              write({
                value: Number(($event.target as HTMLInputElement).value)
              })
            "
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">总数</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="number"
            min="1"
            max="10"
            :value="Number(propOf(first, 'count') ?? 5)"
            @change="
              write({
                count: Number(($event.target as HTMLInputElement).value)
              })
            "
          />
        </div>
      </div>
    </template>

    <template v-if="first.type === 'steps'">
      <div class="studio-prop">
        <span class="studio-prop__label">当前步</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="number"
            min="0"
            :value="Number(propOf(first, 'current') ?? 0)"
            @change="
              write({
                current: Number(($event.target as HTMLInputElement).value)
              })
            "
          />
        </div>
      </div>
    </template>

    <template v-if="first.type === 'drawer' || first.type === 'notification'">
      <div class="studio-prop">
        <span class="studio-prop__label">标题</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            :value="String(propOf(first, 'title') ?? '')"
            @change="write({ title: ($event.target as HTMLInputElement).value })"
          />
        </div>
      </div>
    </template>

    <template v-if="first.type === 'date'">
      <div class="studio-prop">
        <span class="studio-prop__label">类型</span>
        <div class="studio-prop__body">
          <select class="studio-input" :value="readDateType(propOf(first, 'dateType'))" @change="onDateType">
            <option v-for="item in DATE_TYPES" :key="item.value" :value="item.value">
              {{ item.label }}
            </option>
          </select>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">日期</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            :value="String(propOf(first, 'value') ?? '')"
            placeholder="区间型填「开始,结束」"
            @change="write({ value: ($event.target as HTMLInputElement).value })"
          />
        </div>
      </div>
    </template>

    <!--
 上传限制：单文件大小 / 附件总数 / 格式预设。20261028-chenweihua
         三项都只存文档 props，判定与钳界全在 core/specific/{read,uploadRules}.ts，
         面板不复制任何规则，预览态与导出走同一份口径。
-->
    <template v-if="first.type === 'upload'">
      <div class="studio-prop">
        <span class="studio-prop__label">单文件(MB)</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="number"
            min="1"
            max="1024"
            step="1"
            :value="readUploadMaxSize(propOf(first, 'maxSize'))"
            @change="onUploadLimit('maxSize', $event)"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">附件总数</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="number"
            min="0"
            max="100"
            step="1"
            :value="readUploadMaxCount(propOf(first, 'maxCount'))"
            placeholder="0 为不限"
            @change="onUploadLimit('maxCount', $event)"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">格式预设</span>
        <div class="studio-prop__body">
          <select class="studio-input" :value="readUploadFormat(propOf(first, 'format'))" @change="onUploadFormat">
            <option v-for="item in UPLOAD_FORMATS" :key="item.value" :value="item.value">
              {{ item.label }}
            </option>
          </select>
        </div>
      </div>
    </template>

    <template v-if="first.type === 'cascader' || first.type === 'treeSelect'">
      <div class="studio-prop">
        <span class="studio-prop__label">显示值</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            :value="
              Array.isArray(propOf(first, 'value'))
                ? (propOf(first, 'value') as unknown[]).join(' / ')
                : String(propOf(first, 'value') ?? '')
            "
            @change="
              write({
                value:
                  first.type === 'cascader'
                    ? ($event.target as HTMLInputElement).value
                        .split('/')
                        .map(s => s.trim())
                        .filter(Boolean)
                    : ($event.target as HTMLInputElement).value
              })
            "
          />
        </div>
      </div>
    </template>

    <!-- 穿梭框：两侧标题 + 待选/已选清单（逗号分隔）。20260923-chenweihua -->
    <template v-if="first.type === 'transfer'">
      <div class="studio-prop">
        <span class="studio-prop__label">左标题</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="40"
            :value="readStringList(propOf(first, 'titles'), ['待选', '已选'])[0]"
            @change="
              write({
                titles: [
                  ($event.target as HTMLInputElement).value.trim() || '待选',
                  readStringList(propOf(first, 'titles'), ['待选', '已选'])[1] ?? '已选'
                ]
              })
            "
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">右标题</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="40"
            :value="readStringList(propOf(first, 'titles'), ['待选', '已选'])[1]"
            @change="
              write({
                titles: [
                  readStringList(propOf(first, 'titles'), ['待选', '已选'])[0] ?? '待选',
                  ($event.target as HTMLInputElement).value.trim() || '已选'
                ]
              })
            "
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">待选</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            :value="readStringList(propOf(first, 'source'), []).join(', ')"
            @change="
              write({
                source: ($event.target as HTMLInputElement).value
                  .split(/[,，]/)
                  .map(s => s.trim())
                  .filter(Boolean)
                  .slice(0, 20)
              })
            "
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">已选</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            :value="readStringList(propOf(first, 'target'), []).join(', ')"
            @change="
              write({
                target: ($event.target as HTMLInputElement).value
                  .split(/[,，]/)
                  .map(s => s.trim())
                  .filter(Boolean)
                  .slice(0, 20)
              })
            "
          />
        </div>
      </div>
    </template>

    <!-- 时间轴：每行「标题|时间」。20260923-chenweihua -->
    <template v-if="first.type === 'timeline'">
      <div class="studio-prop studio-prop--stack">
        <span class="studio-prop__label">条目</span>
        <div class="studio-prop__body">
          <textarea
            class="studio-input studio-text-content"
            rows="4"
            :value="
              (Array.isArray(propOf(first, 'items')) ? (propOf(first, 'items') as unknown[]) : [])
                .map(row => {
                  if (row && typeof row === 'object') {
                    const o = row as { title?: unknown; time?: unknown };
                    const t = typeof o.title === 'string' ? o.title : '';
                    const tm = typeof o.time === 'string' ? o.time : '';
                    return tm ? `${t}|${tm}` : t;
                  }
                  return String(row ?? '');
                })
                .join('\n')
            "
            @change="
              write({
                items: ($event.target as HTMLTextAreaElement).value
                  .split('\n')
                  .map(line => line.trim())
                  .filter(Boolean)
                  .slice(0, 30)
                  .map(line => {
                    const i = line.indexOf('|');
                    if (i < 0) return { title: line, time: '' };
                    return {
                      title: line.slice(0, i).trim() || '事件',
                      time: line.slice(i + 1).trim()
                    };
                  })
              })
            "
          />
        </div>
      </div>
    </template>

    <template v-if="first.type === 'popover'">
      <div class="studio-prop">
        <span class="studio-prop__label">标题</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="80"
            :value="String(propOf(first, 'title') ?? '')"
            @change="write({ title: ($event.target as HTMLInputElement).value })"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">内容</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="200"
            :value="String(propOf(first, 'content') ?? '')"
            @change="write({ content: ($event.target as HTMLInputElement).value })"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">方位</span>
        <div class="studio-prop__body">
          <button
            v-for="place in ['top', 'bottom', 'left', 'right'] as const"
            :key="place"
            type="button"
            class="studio-chip"
            :class="{
              'is-active': String(propOf(first, 'placement') ?? 'top') === place
            }"
            @click="write({ placement: place })"
          >
            {{ place === 'top' ? '上' : place === 'bottom' ? '下' : place === 'left' ? '左' : '右' }}
          </button>
        </div>
      </div>
    </template>

    <template v-if="first.type === 'richText'">
      <div class="studio-prop">
        <span class="studio-prop__label">HTML</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            :value="String(propOf(first, 'html') ?? '')"
            @change="write({ html: ($event.target as HTMLInputElement).value })"
          />
        </div>
      </div>
    </template>

    <template v-if="isForm">
      <div class="studio-prop">
        <span class="studio-prop__label">标签</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="200"
            :value="formLabelMixed ? '' : formLabel"
            :placeholder="formLabelMixed ? '混合' : ''"
            @change="onFormText('label', $event)"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">占位</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="200"
            :value="formPlaceholderMixed ? '' : formPlaceholder"
            :placeholder="formPlaceholderMixed ? '混合' : ''"
            @change="onFormText('placeholder', $event)"
          />
        </div>
      </div>
      <div v-if="first.type !== 'select'" class="studio-prop">
        <span class="studio-prop__label">当前值</span>
        <div class="studio-prop__body">
          <textarea
            v-if="first.type === 'textarea'"
            class="studio-input studio-text-content"
            rows="3"
            maxlength="2000"
            :value="formValueMixed ? '' : formValue"
            :placeholder="formValueMixed ? '混合' : ''"
            @change="onFormText('value', $event)"
          />
          <input
            v-else
            class="studio-input"
            type="text"
            maxlength="200"
            :value="formValueMixed ? '' : formValue"
            :placeholder="formValueMixed ? '混合' : ''"
            @change="onFormText('value', $event)"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">尺寸</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !controlSizeMixed && controlSize === 'sm' }"
            @click="setControlSize('sm')"
          >
            小
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !controlSizeMixed && controlSize === 'md' }"
            @click="setControlSize('md')"
          >
            中
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !controlSizeMixed && controlSize === 'lg' }"
            @click="setControlSize('lg')"
          >
            大
          </button>
          <span v-if="controlSizeMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">状态</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !formStatusMixed && formStatus === 'default'
            }"
            @click="setFormStatus('default')"
          >
            默认
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !formStatusMixed && formStatus === 'error' }"
            @click="setFormStatus('error')"
          >
            错误
          </button>
          <span v-if="formStatusMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">禁用</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !formDisabledMixed && !formDisabled }"
            @click="setDisabled(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !formDisabledMixed && formDisabled }"
            @click="setDisabled(true)"
          >
            开
          </button>
          <span v-if="formDisabledMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type !== 'select'" class="studio-prop">
        <span class="studio-prop__label">字数上限</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0"
            max="2000"
            :value="maxLengthMixed ? '' : maxLength"
            :placeholder="maxLengthMixed ? '混合' : ''"
            @change="onMaxLength"
          />
        </div>
      </div>
      <div v-if="first.type === 'input' || first.type === 'textarea'" class="studio-prop">
        <span class="studio-prop__label">前缀</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="200"
            :value="formPrefixMixed ? '' : formPrefix"
            :placeholder="formPrefixMixed ? '混合' : ''"
            @change="onFormAffix('prefix', $event)"
          />
        </div>
      </div>
      <div v-if="first.type === 'input' || first.type === 'textarea'" class="studio-prop">
        <span class="studio-prop__label">后缀</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="200"
            :value="formSuffixMixed ? '' : formSuffix"
            :placeholder="formSuffixMixed ? '混合' : ''"
            @change="onFormAffix('suffix', $event)"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">清除叉</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !formAllowClearMixed && !formAllowClear }"
            @click="setFormAllowClear(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !formAllowClearMixed && formAllowClear }"
            @click="setFormAllowClear(true)"
          >
            开
          </button>
          <span v-if="formAllowClearMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">必填</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !formRequiredMixed && !formRequired }"
            @click="setFormRequired(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !formRequiredMixed && formRequired }"
            @click="setFormRequired(true)"
          >
            开
          </button>
          <span v-if="formRequiredMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type === 'input' || first.type === 'textarea'" class="studio-prop">
        <span class="studio-prop__label">只读</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !formReadonlyMixed && !formReadonly }"
            @click="setFormReadonly(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !formReadonlyMixed && formReadonly }"
            @click="setFormReadonly(true)"
          >
            开
          </button>
          <span v-if="formReadonlyMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type === 'input'" class="studio-prop">
        <span class="studio-prop__label">密码</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !formPasswordMixed && !formPassword }"
            @click="setFormPassword(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !formPasswordMixed && formPassword }"
            @click="setFormPassword(true)"
          >
            开
          </button>
          <span v-if="formPasswordMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type === 'select'" class="studio-prop">
        <span class="studio-prop__label">展开预览</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !selectExpandPreviewMixed && !selectExpandPreview
            }"
            @click="setSelectExpandPreview(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !selectExpandPreviewMixed && selectExpandPreview
            }"
            @click="setSelectExpandPreview(true)"
          >
            开
          </button>
          <span v-if="selectExpandPreviewMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type === 'select' && selectMultiple" class="studio-prop">
        <span class="studio-prop__label">最多显示</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0"
            max="20"
            :value="selectMaxTagCountMixed ? '' : selectMaxTagCount"
            :placeholder="selectMaxTagCountMixed ? '混合' : '0不限'"
            @change="onSelectMaxTagCount"
          />
        </div>
      </div>
    </template>

    <template v-if="first.type === 'select' || isCheckGroup || first.type === 'nav' || first.type === 'tabs'">
      <div v-if="first.type === 'tabs'" class="studio-prop studio-prop--stack">
        <span class="studio-prop__label">样式</span>
        <div class="studio-prop__body studio-prop__body--wrap">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !tabsVariantMixed && tabsVariant === 'line'
            }"
            @click="setTabsVariant('line')"
          >
            下划线
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !tabsVariantMixed && tabsVariant === 'card'
            }"
            @click="setTabsVariant('card')"
          >
            卡片
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !tabsVariantMixed && tabsVariant === 'pill'
            }"
            @click="setTabsVariant('pill')"
          >
            胶囊
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !tabsVariantMixed && tabsVariant === 'segment'
            }"
            @click="setTabsVariant('segment')"
          >
            分段
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !tabsVariantMixed && tabsVariant === 'text'
            }"
            @click="setTabsVariant('text')"
          >
            文字
          </button>
          <span v-if="tabsVariantMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type === 'tabs'" class="studio-prop">
        <span class="studio-prop__label">位置</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !tabsPositionMixed && tabsPosition === 'top'
            }"
            @click="setTabsPosition('top')"
          >
            上
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !tabsPositionMixed && tabsPosition === 'left'
            }"
            @click="setTabsPosition('left')"
          >
            左
          </button>
          <span v-if="tabsPositionMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type === 'tabs'" class="studio-prop">
        <span class="studio-prop__label">尺寸</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tabsSizeMixed && tabsSize === 'sm' }"
            @click="setTabsSize('sm')"
          >
            小
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tabsSizeMixed && tabsSize === 'md' }"
            @click="setTabsSize('md')"
          >
            中
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tabsSizeMixed && tabsSize === 'lg' }"
            @click="setTabsSize('lg')"
          >
            大
          </button>
          <span v-if="tabsSizeMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type === 'tabs' && tabsPosition === 'top'" class="studio-prop">
        <span class="studio-prop__label">居中</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tabsCenteredMixed && !tabsCentered }"
            @click="setTabsCentered(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tabsCenteredMixed && tabsCentered }"
            @click="setTabsCentered(true)"
          >
            开
          </button>
          <span v-if="tabsCenteredMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type === 'nav'" class="studio-prop">
        <span class="studio-prop__label">方向</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !navModeMixed && navMode === 'horizontal' }"
            @click="setNavMode('horizontal')"
          >
            横向
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !navModeMixed && navMode === 'vertical' }"
            @click="setNavMode('vertical')"
          >
            纵向
          </button>
          <span v-if="navModeMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type === 'nav'" class="studio-prop">
        <span class="studio-prop__label">主题</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !navThemeMixed && navTheme === 'light' }"
            @click="setNavTheme('light')"
          >
            浅
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !navThemeMixed && navTheme === 'dark' }"
            @click="setNavTheme('dark')"
          >
            深
          </button>
          <span v-if="navThemeMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type === 'nav'" class="studio-prop">
        <span class="studio-prop__label">折叠</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !navCollapsedMixed && !navCollapsed }"
            @click="setNavCollapsed(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !navCollapsedMixed && navCollapsed }"
            @click="setNavCollapsed(true)"
          >
            开
          </button>
          <span v-if="navCollapsedMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type === 'nav'" class="studio-prop">
        <span class="studio-prop__label">{{ navMode === 'vertical' ? '项高' : '项宽' }}</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="40"
            max="400"
            :value="navItemWidthMixed ? '' : navItemWidth"
            :placeholder="navItemWidthMixed ? '混合' : ''"
            @change="onNavItemWidth"
          />
        </div>
      </div>
      <div v-if="first.type === 'select'" class="studio-prop">
        <span class="studio-prop__label">多选</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !selectMultipleMixed && !selectMultiple }"
            @click="setSelectMultiple(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !selectMultipleMixed && selectMultiple }"
            @click="setSelectMultiple(true)"
          >
            开
          </button>
          <span v-if="selectMultipleMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="isCheckGroup" class="studio-prop">
        <span class="studio-prop__label">排列</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !checkDirectionMixed && checkDirection === 'h'
            }"
            title="横向"
            @click="setCheckDirection('h')"
          >
            横
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !checkDirectionMixed && checkDirection === 'v'
            }"
            title="纵向"
            @click="setCheckDirection('v')"
          >
            纵
          </button>
          <span v-if="checkDirectionMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="isCheckGroup" class="studio-prop">
        <span class="studio-prop__label">间距</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0"
            max="200"
            :value="checkGapMixed ? '' : checkGap"
            :placeholder="checkGapMixed ? '混合' : ''"
            @change="onCheckGap"
          />
        </div>
      </div>
      <div v-if="isCheckGroup" class="studio-prop">
        <span class="studio-prop__label">尺寸</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !checkControlSizeMixed && checkControlSize === 'sm'
            }"
            @click="setCheckControlSize('sm')"
          >
            小
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !checkControlSizeMixed && checkControlSize === 'md'
            }"
            @click="setCheckControlSize('md')"
          >
            中
          </button>
          <span v-if="checkControlSizeMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type === 'radio'" class="studio-prop">
        <span class="studio-prop__label">样式</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !radioOptionTypeMixed && radioOptionType === 'default'
            }"
            @click="setRadioOptionType('default')"
          >
            默认
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !radioOptionTypeMixed && radioOptionType === 'button'
            }"
            @click="setRadioOptionType('button')"
          >
            按钮组
          </button>
          <span v-if="radioOptionTypeMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <template v-if="isOptionTreeHost">
        <div class="studio-prop">
          <span class="studio-prop__label">数据来源</span>
          <div class="studio-prop__body studio-prop__body--wrap">
            <button
              type="button"
              class="studio-chip"
              :class="{
                'is-active': !optionSourceMixed && optionSource === 'custom'
              }"
              @click="setOptionSource('custom')"
            >
              自定义
            </button>
            <button
              type="button"
              class="studio-chip"
              :class="{
                'is-active': !optionSourceMixed && optionSource === 'menu'
              }"
              @click="setOptionSource('menu')"
            >
              菜单
            </button>
            <button
              type="button"
              class="studio-chip"
              :class="{
                'is-active': !optionSourceMixed && optionSource === 'api'
              }"
              @click="setOptionSource('api')"
            >
              接口
            </button>
            <span v-if="optionSourceMixed" class="studio-panel__hint">混合</span>
          </div>
        </div>
        <div v-if="optionSource === 'menu'" class="studio-prop">
          <span class="studio-prop__label">菜单套件</span>
          <div class="studio-prop__body">
            <select class="studio-input" :value="menuTypeId" @change="onMenuTypePick">
              <option value="">请选择</option>
              <option v-for="item in menuTypeList" :key="item.id" :value="item.id">
                {{ item.name }}
              </option>
            </select>
            <button
              type="button"
              class="studio-chip"
              :disabled="optionSourceBusy || !menuTypeId"
              @click="syncOptionSource"
            >
              同步
            </button>
          </div>
        </div>
        <template v-if="optionSource === 'api'">
          <div class="studio-prop">
            <span class="studio-prop__label">接口</span>
            <div class="studio-prop__body">
              <input
                class="studio-input"
                type="text"
                maxlength="2000"
                :value="optionApiUrl"
                placeholder="/api/options 或 https://"
                @change="onOptionApiUrl"
              />
            </div>
          </div>
          <div class="studio-prop">
            <span class="studio-prop__label">方法</span>
            <div class="studio-prop__body studio-prop__body--wrap">
              <button
                type="button"
                class="studio-chip"
                :class="{ 'is-active': optionApiMethod === 'GET' }"
                @click="setOptionApiMethod('GET')"
              >
                GET
              </button>
              <button
                type="button"
                class="studio-chip"
                :class="{ 'is-active': optionApiMethod === 'POST' }"
                @click="setOptionApiMethod('POST')"
              >
                POST
              </button>
              <button
                type="button"
                class="studio-chip"
                :disabled="optionSourceBusy || !optionApiUrl"
                @click="syncOptionSource"
              >
                拉取
              </button>
            </div>
          </div>
        </template>
        <p v-if="optionSourceHint" class="studio-panel__hint">
          {{ optionSourceHint }}
        </p>
      </template>
      <div class="studio-prop studio-prop--stack">
        <div class="studio-option-head">
          <span class="studio-prop__label">
            {{ first.type === 'nav' ? '导航项' : first.type === 'tabs' ? '页签项' : '选项' }}
          </span>
          <button
            type="button"
            class="studio-icon-btn"
            title="添加"
            :disabled="
              isOptionTreeHost ? optionSourceLocked || selectNodeCount >= SELECT_OPTION_MAX : options.length >= 20
            "
            @click="addOptionItem"
          >
            <span class="i-lucide-plus" />
          </button>
        </div>
        <p v-if="isCheckGroup && optionsMixed" class="studio-panel__hint">混合</p>
        <p v-else-if="isOptionTreeHost && optionTreeMixed" class="studio-panel__hint">混合</p>
        <div v-else-if="isOptionTreeHost" class="studio-tag-list">
          <div
            v-for="row in selectTreeRows"
            :key="row.path.join('-')"
            class="studio-tag-list__row"
            :style="{ paddingLeft: `${row.depth * 12}px` }"
          >
            <button
              v-if="row.hasChildren"
              type="button"
              class="studio-option-twist"
              :class="{ 'is-open': isSelectPathExpanded(row.path) }"
              title="展开"
              @click="toggleSelectPath(row.path)"
            />
            <button
              v-else-if="first.type === 'select'"
              type="button"
              class="studio-option-pick"
              :class="{
                'is-active': !selectIndexMixed && isSelectLeafOn(row.leafIndex),
                'is-check': selectMultiple
              }"
              :title="selectMultiple ? '切换勾选' : '设为当前项'"
              @click="setSelectIndex(row.leafIndex)"
            />
            <button
              v-else-if="row.depth === 0"
              type="button"
              class="studio-option-pick"
              :class="{ 'is-active': isListRootActive(row.path) }"
              title="设为选中"
              @click="setSelectIndex(row.path[0])"
            />
            <span v-else class="studio-option-pick is-spacer" />
            <span v-if="rowHasIcon(row.path)" class="studio-option-icon" :title="rowIcon(row.path)">
              <img v-if="rowIconKind(row.path) === 'img'" :src="rowIcon(row.path)" alt="" />
              <i v-else :class="rowIcon(row.path)" />
            </span>
            <input
              class="studio-input"
              type="text"
              maxlength="200"
              :value="row.text"
              :readonly="optionSourceLocked"
              @change="onSelectTreeText(row.path, $event)"
            />
            <button
              type="button"
              class="studio-icon-btn"
              title="添加子项"
              :disabled="optionSourceLocked || selectNodeCount >= SELECT_OPTION_MAX || row.path.length >= 3"
              @click="addSelectChild(row.path)"
            >
              <span class="i-lucide-plus" />
            </button>
            <button
              type="button"
              class="studio-icon-btn"
              title="删除"
              :disabled="optionSourceLocked || selectNodeCount <= 1"
              @click="removeSelectPath(row.path)"
            >
              <span class="i-lucide-minus" />
            </button>
          </div>
          <button
            type="button"
            class="studio-chip"
            :disabled="optionSourceLocked || selectNodeCount >= SELECT_OPTION_MAX"
            @click="addOptionItem"
          >
            新建
          </button>
        </div>
        <div v-else class="studio-tag-list">
          <div v-for="(item, index) in options" :key="index" class="studio-tag-list__row">
            <button
              v-if="first.type === 'radio'"
              type="button"
              class="studio-option-pick"
              :class="{
                'is-active': !selectIndexMixed && selectIndex === index
              }"
              title="设为选中"
              @click="setSelectIndex(index)"
            />
            <button
              v-else
              type="button"
              class="studio-option-pick is-check"
              :class="{
                'is-active': !checkboxFlagsMixed && checkboxFlags[index]
              }"
              title="勾选"
              @click="setCheckboxFlag(index, !checkboxFlags[index])"
            />
            <input
              class="studio-input"
              type="text"
              maxlength="200"
              :value="item"
              @change="onOptionText(index, $event)"
            />
            <button
              type="button"
              class="studio-icon-btn"
              title="删除"
              :disabled="options.length <= 1"
              @click="removeOptionItem(index)"
            >
              <span class="i-lucide-minus" />
            </button>
          </div>
          <button type="button" class="studio-chip" :disabled="options.length >= 20" @click="addOptionItem">
            新建
          </button>
        </div>
      </div>
      <template v-if="first.type === 'select'">
        <div class="studio-prop studio-prop--stack">
          <span class="studio-prop__label">选项外观</span>
          <p v-if="selectAppearanceMixed" class="studio-panel__hint">混合</p>
          <template v-else>
            <div class="studio-prop">
              <span class="studio-prop__label">列表背景</span>
              <div class="studio-prop__body">
                <!--
                  选项外观四色同为 CSS 色串，不传 opacity：alpha 交由色串承载，
                  透明滑块才真正可调（原先写死 :opacity="1" 且无人监听，滑块拖了无效）。20261002-chenweihua
                -->
                <ColorPicker
                  label=""
                  :model-value="selectAppearance.listBg"
                  @update:model-value="setSelectAppearance('listBg', $event)"
                />
              </div>
            </div>
            <div class="studio-prop">
              <span class="studio-prop__label">悬停背景</span>
              <div class="studio-prop__body">
                <ColorPicker
                  label=""
                  :model-value="selectAppearance.hoverBg"
                  @update:model-value="setSelectAppearance('hoverBg', $event)"
                />
              </div>
            </div>
            <div class="studio-prop">
              <span class="studio-prop__label">选项字色</span>
              <div class="studio-prop__body">
                <ColorPicker
                  label=""
                  :model-value="selectAppearance.color"
                  @update:model-value="setSelectAppearance('color', $event)"
                />
              </div>
            </div>
            <div class="studio-prop">
              <span class="studio-prop__label">选中字色</span>
              <div class="studio-prop__body">
                <ColorPicker
                  label=""
                  :model-value="selectAppearance.activeColor"
                  @update:model-value="setSelectAppearance('activeColor', $event)"
                />
              </div>
            </div>
          </template>
        </div>
      </template>
      <div v-if="first.type === 'nav' || first.type === 'tabs'" class="studio-prop">
        <span class="studio-prop__label">选中</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0"
            :max="Math.max(0, (first.type === 'nav' ? navItems : tabsItems).length - 1)"
            :value="
              (first.type === 'nav' ? navActiveMixed : tabsActiveMixed)
                ? ''
                : first.type === 'nav'
                  ? navActive
                  : tabsActive
            "
            :placeholder="(first.type === 'nav' ? navActiveMixed : tabsActiveMixed) ? '混合' : ''"
            @change="onListActive"
          />
        </div>
      </div>
    </template>

    <template v-if="first.type === 'checkbox' || first.type === 'radio' || first.type === 'switch'">
      <div v-if="first.type === 'switch' || (first.type === 'checkbox' && options.length <= 1)" class="studio-prop">
        <span class="studio-prop__label">选中</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !checkedMixed && !checked }"
            @click="setChecked(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !checkedMixed && checked }"
            @click="setChecked(true)"
          >
            开
          </button>
          <span v-if="checkedMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="showHalfCheck" class="studio-prop">
        <span class="studio-prop__label">半选</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !indeterminateMixed && !indeterminate }"
            @click="setIndeterminate(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !indeterminateMixed && indeterminate }"
            @click="setIndeterminate(true)"
          >
            开
          </button>
          <span v-if="indeterminateMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">禁用</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !formDisabledMixed && !formDisabled }"
            @click="setDisabled(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !formDisabledMixed && formDisabled }"
            @click="setDisabled(true)"
          >
            开
          </button>
          <span v-if="formDisabledMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type === 'switch'" class="studio-prop">
        <span class="studio-prop__label">尺寸</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !switchSizeMixed && switchSize === 'sm' }"
            @click="setSwitchSize('sm')"
          >
            小
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !switchSizeMixed && switchSize === 'md' }"
            @click="setSwitchSize('md')"
          >
            中
          </button>
          <span v-if="switchSizeMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="first.type === 'switch'" class="studio-prop">
        <span class="studio-prop__label">开文案</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="4"
            :value="switchCheckedTextMixed ? '' : switchCheckedText"
            :placeholder="switchCheckedTextMixed ? '混合' : ''"
            @change="onSwitchCheckedText"
          />
        </div>
      </div>
      <div v-if="first.type === 'switch'" class="studio-prop">
        <span class="studio-prop__label">关文案</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="4"
            :value="switchUncheckedTextMixed ? '' : switchUncheckedText"
            :placeholder="switchUncheckedTextMixed ? '混合' : ''"
            @change="onSwitchUncheckedText"
          />
        </div>
      </div>
      <div v-if="first.type === 'switch'" class="studio-prop">
        <span class="studio-prop__label">加载</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !switchLoadingMixed && !switchLoading }"
            @click="setSwitchLoading(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !switchLoadingMixed && switchLoading }"
            @click="setSwitchLoading(true)"
          >
            开
          </button>
          <span v-if="switchLoadingMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
    </template>

    <template v-if="first.type === 'image'">
      <input
        ref="imageFileInput"
        class="studio-sr-only"
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        multiple
        @change="onImageFiles"
      />
      <div class="studio-prop">
        <span class="studio-prop__label">上传</span>
        <div class="studio-prop__body">
          <button type="button" class="studio-chip" @click="pickImageFiles">上传图片</button>
          <span class="studio-panel__hint">{{ imageSources.length }}/{{ IMAGE_SLIDE_MAX }}</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">链接</span>
        <div class="studio-prop__body studio-prop__body--stack">
          <input
            v-model="imageUrlDraft"
            class="studio-input"
            type="text"
            maxlength="2000"
            placeholder="https://"
            @keydown.enter.prevent="addImageUrl"
          />
          <button type="button" class="studio-chip" @click="addImageUrl">添加</button>
        </div>
      </div>
      <p v-if="imageUploadHint" class="studio-panel__hint">
        {{ imageUploadHint }}
      </p>
      <p v-if="imageSourcesMixed" class="studio-panel__hint">多选图片列表不一致，写入会整批覆盖。</p>
      <div v-if="imageSources.length > 0" class="studio-prop studio-prop--block">
        <span class="studio-prop__label">图片列表</span>
        <div class="studio-prop__body studio-image-slides">
          <div
            v-for="(slide, index) in imageSources"
            :key="`${index}-${slide.slice(0, 24)}`"
            class="studio-image-slide"
          >
            <img class="studio-image-slide__thumb" :src="slide" alt="" draggable="false" />
            <span class="studio-image-slide__idx">{{ index + 1 }}</span>
            <div class="studio-image-slide__actions">
              <button type="button" class="studio-chip" :disabled="index === 0" @click="moveImageSlide(index, -1)">
                上
              </button>
              <button
                type="button"
                class="studio-chip"
                :disabled="index >= imageSources.length - 1"
                @click="moveImageSlide(index, 1)"
              >
                下
              </button>
              <button type="button" class="studio-chip" @click="removeImageSlide(index)">删</button>
            </div>
          </div>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">适应</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !imageFitMixed && imageFit === 'cover' }"
            @click="setImageFit('cover')"
          >
            填充
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !imageFitMixed && imageFit === 'contain' }"
            @click="setImageFit('contain')"
          >
            适应
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !imageFitMixed && imageFit === 'fill' }"
            @click="setImageFit('fill')"
          >
            拉伸
          </button>
          <span v-if="imageFitMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">形状</span>
        <div class="studio-prop__body studio-prop__body--wrap">
          <button
            v-for="cell in IMAGE_CLIP_SHAPE_OPTIONS"
            :key="cell.type"
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !imageClipShapeMixed && imageClipShape === cell.type
            }"
            @click="setImageClipShape(cell.type)"
          >
            {{ cell.label }}
          </button>
          <span v-if="imageClipShapeMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="imageFit === 'cover'" class="studio-prop studio-prop--stack">
        <span class="studio-prop__label">焦点</span>
        <div class="studio-prop__body studio-prop__body--wrap">
          <button
            v-for="cell in [
              { x: 0, y: 0, label: '左上' },
              { x: 50, y: 0, label: '上' },
              { x: 100, y: 0, label: '右上' },
              { x: 0, y: 50, label: '左' },
              { x: 50, y: 50, label: '中' },
              { x: 100, y: 50, label: '右' },
              { x: 0, y: 100, label: '左下' },
              { x: 50, y: 100, label: '下' },
              { x: 100, y: 100, label: '右下' }
            ]"
            :key="cell.label"
            type="button"
            class="studio-chip"
            :class="{
              'is-active':
                !imagePositionXMixed && !imagePositionYMixed && imagePositionX === cell.x && imagePositionY === cell.y
            }"
            @click="setImagePosition(cell.x, cell.y)"
          >
            {{ cell.label }}
          </button>
          <span v-if="imagePositionXMixed || imagePositionYMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">替代文本</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="200"
            :value="imageAltMixed ? '' : imageAlt"
            :placeholder="imageAltMixed ? '混合' : ''"
            @change="onImageAlt"
          />
        </div>
      </div>
      <div class="studio-prop studio-prop--block">
        <span class="studio-prop__label">灰度</span>
        <div class="studio-prop__body studio-prop__body--wrap">
          <button
            v-for="cell in IMAGE_GRAYSCALE_MODES"
            :key="cell.mode"
            type="button"
            class="studio-chip"
            :class="{ 'is-active': imageFilters.grayscaleMode === cell.mode }"
            @click="toggleImageGrayscale(cell.mode)"
          >
            {{ cell.label }}
          </button>
        </div>
      </div>
      <div class="studio-prop studio-prop--block">
        <span class="studio-prop__label">模式</span>
        <div class="studio-prop__body studio-prop__body--wrap">
          <button
            v-for="cell in IMAGE_FILTER_FLAGS"
            :key="cell.key"
            type="button"
            class="studio-chip"
            :class="{ 'is-active': imageFilters[cell.key] === true }"
            @click="toggleImageFilterFlag(cell.key)"
          >
            {{ cell.label }}
          </button>
        </div>
      </div>
      <div class="studio-prop studio-prop--block">
        <span class="studio-prop__label">色调</span>
        <div class="studio-prop__body studio-prop__body--wrap">
          <button
            v-for="cell in IMAGE_TONE_FLAGS"
            :key="cell.key"
            type="button"
            class="studio-chip"
            :class="{ 'is-active': imageFilters[cell.key] === true }"
            @click="toggleImageFilterFlag(cell.key)"
          >
            {{ cell.label }}
          </button>
        </div>
      </div>
      <div v-for="cell in IMAGE_FILTER_SLIDERS" :key="cell.key" class="studio-prop">
        <span class="studio-prop__label">{{ cell.label }}</span>
        <div class="studio-prop__body">
          <input
            class="studio-range"
            type="range"
            :min="cell.min"
            :max="cell.max"
            :step="cell.step"
            :value="imageFilterNumber(cell.key)"
            @input="onImageFilterInput(cell.key, $event)"
            @change="onImageFilterSlider(cell.key, cell.inert, $event)"
          />
          <span class="studio-panel__hint">{{ imageFilterNumber(cell.key).toFixed(cell.digits) }}</span>
        </div>
      </div>
      <template v-if="imageIsCarousel">
        <div class="studio-prop">
          <span class="studio-prop__label">自动播放</span>
          <div class="studio-prop__body">
            <button
              type="button"
              class="studio-chip"
              :class="{ 'is-active': !imageAutoplayMixed && !imageAutoplay }"
              @click="setImageAutoplay(false)"
            >
              关
            </button>
            <button
              type="button"
              class="studio-chip"
              :class="{ 'is-active': !imageAutoplayMixed && imageAutoplay }"
              @click="setImageAutoplay(true)"
            >
              开
            </button>
            <span v-if="imageAutoplayMixed" class="studio-panel__hint">混合</span>
          </div>
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">间隔ms</span>
          <div class="studio-prop__body">
            <input
              class="studio-input studio-input--num"
              type="number"
              min="1000"
              max="10000"
              step="500"
              :value="imageIntervalMixed ? '' : imageInterval"
              :placeholder="imageIntervalMixed ? '混合' : ''"
              @change="onImageInterval"
            />
          </div>
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">指示点</span>
          <div class="studio-prop__body">
            <button
              type="button"
              class="studio-chip"
              :class="{ 'is-active': !imageShowDotsMixed && !imageShowDots }"
              @click="setImageShowDots(false)"
            >
              关
            </button>
            <button
              type="button"
              class="studio-chip"
              :class="{ 'is-active': !imageShowDotsMixed && imageShowDots }"
              @click="setImageShowDots(true)"
            >
              开
            </button>
            <span v-if="imageShowDotsMixed" class="studio-panel__hint">混合</span>
          </div>
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">箭头</span>
          <div class="studio-prop__body">
            <button
              type="button"
              class="studio-chip"
              :class="{
                'is-active': !imageShowArrowsMixed && !imageShowArrows
              }"
              @click="setImageShowArrows(false)"
            >
              关
            </button>
            <button
              type="button"
              class="studio-chip"
              :class="{ 'is-active': !imageShowArrowsMixed && imageShowArrows }"
              @click="setImageShowArrows(true)"
            >
              开
            </button>
            <span v-if="imageShowArrowsMixed" class="studio-panel__hint">混合</span>
          </div>
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">循环</span>
          <div class="studio-prop__body">
            <button
              type="button"
              class="studio-chip"
              :class="{ 'is-active': !imageLoopMixed && !imageLoop }"
              @click="setImageLoop(false)"
            >
              关
            </button>
            <button
              type="button"
              class="studio-chip"
              :class="{ 'is-active': !imageLoopMixed && imageLoop }"
              @click="setImageLoop(true)"
            >
              开
            </button>
            <span v-if="imageLoopMixed" class="studio-panel__hint">混合</span>
          </div>
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">悬停暂停</span>
          <div class="studio-prop__body">
            <button
              type="button"
              class="studio-chip"
              :class="{
                'is-active': !imagePauseOnHoverMixed && !imagePauseOnHover
              }"
              @click="setImagePauseOnHover(false)"
            >
              关
            </button>
            <button
              type="button"
              class="studio-chip"
              :class="{
                'is-active': !imagePauseOnHoverMixed && imagePauseOnHover
              }"
              @click="setImagePauseOnHover(true)"
            >
              开
            </button>
            <span v-if="imagePauseOnHoverMixed" class="studio-panel__hint">混合</span>
          </div>
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">当前张</span>
          <div class="studio-prop__body">
            <input
              class="studio-input studio-input--num"
              type="number"
              min="0"
              :max="Math.max(0, imageSources.length - 1)"
              :value="imageActiveMixed ? '' : imageActive"
              :placeholder="imageActiveMixed ? '混合' : ''"
              @change="onImageActive"
            />
          </div>
        </div>
      </template>
    </template>

    <template v-if="first.type === 'avatar'">
      <div class="studio-prop">
        <span class="studio-prop__label">外形</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !avatarShapeMixed && avatarShape === 'circle'
            }"
            @click="setAvatarShape('circle')"
          >
            圆
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !avatarShapeMixed && avatarShape === 'square'
            }"
            @click="setAvatarShape('square')"
          >
            方
          </button>
          <span v-if="avatarShapeMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">尺寸</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !avatarSizeMixed && avatarSize === 'sm' }"
            @click="setAvatarSize('sm')"
          >
            小
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !avatarSizeMixed && avatarSize === 'md' }"
            @click="setAvatarSize('md')"
          >
            中
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !avatarSizeMixed && avatarSize === 'lg' }"
            @click="setAvatarSize('lg')"
          >
            大
          </button>
          <span v-if="avatarSizeMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">地址</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="2000"
            :value="mediaSrcMixed ? '' : mediaSrcRaw"
            :placeholder="mediaSrcMixed ? '混合' : 'https://'"
            @change="onMediaSrc"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">文字</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="4"
            :value="avatarTextMixed ? '' : avatarText"
            :placeholder="avatarTextMixed ? '混合' : ''"
            @change="onAvatarText"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">状态</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !avatarStatusMixed && avatarStatus === 'none'
            }"
            @click="setAvatarStatus('none')"
          >
            无
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !avatarStatusMixed && avatarStatus === 'online'
            }"
            @click="setAvatarStatus('online')"
          >
            在线
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !avatarStatusMixed && avatarStatus === 'busy'
            }"
            @click="setAvatarStatus('busy')"
          >
            忙碌
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !avatarStatusMixed && avatarStatus === 'offline'
            }"
            @click="setAvatarStatus('offline')"
          >
            离线
          </button>
          <span v-if="avatarStatusMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
    </template>

    <template v-if="first.type === 'icon'">
      <div class="studio-prop">
        <span class="studio-prop__label">图标</span>
        <div class="studio-prop__body">
          <IconPicker :model-value="iconIdMixed ? '' : iconId" :mixed="iconIdMixed" @pick="onIconPick" />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">名称</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="200"
            :value="iconLabelMixed ? '' : iconLabel"
            :placeholder="iconLabelMixed ? '混合' : ''"
            @change="onIconLabel"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">描边</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !iconStrokeWidthMixed && iconStrokeWidth === 1
            }"
            @click="setIconStrokeWidth(1)"
          >
            1
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !iconStrokeWidthMixed && iconStrokeWidth === 2
            }"
            @click="setIconStrokeWidth(2)"
          >
            2
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !iconStrokeWidthMixed && iconStrokeWidth === 3
            }"
            @click="setIconStrokeWidth(3)"
          >
            3
          </button>
          <span v-if="iconStrokeWidthMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
    </template>

    <template v-if="first.type === 'button'">
      <div class="studio-prop">
        <span class="studio-prop__label">类型</span>
        <div class="studio-prop__body studio-prop__body--wrap">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !buttonToneMixed && buttonTone === 'primary'
            }"
            @click="setButtonTone('primary')"
          >
            主要
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !buttonToneMixed && buttonTone === 'secondary'
            }"
            @click="setButtonTone('secondary')"
          >
            次要
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !buttonToneMixed && buttonTone === 'dashed'
            }"
            @click="setButtonTone('dashed')"
          >
            虚线
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !buttonToneMixed && buttonTone === 'text' }"
            @click="setButtonTone('text')"
          >
            文字
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !buttonToneMixed && buttonTone === 'danger'
            }"
            @click="setButtonTone('danger')"
          >
            危险
          </button>
          <span v-if="buttonToneMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">形状</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !buttonShapeMixed && buttonShape === 'default'
            }"
            @click="setButtonShape('default')"
          >
            默认
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !buttonShapeMixed && buttonShape === 'round'
            }"
            @click="setButtonShape('round')"
          >
            圆角
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !buttonShapeMixed && buttonShape === 'circle'
            }"
            @click="setButtonShape('circle')"
          >
            圆形
          </button>
          <span v-if="buttonShapeMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">尺寸</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !buttonSizeMixed && buttonSize === 'sm' }"
            @click="setButtonSize('sm')"
          >
            小
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !buttonSizeMixed && buttonSize === 'md' }"
            @click="setButtonSize('md')"
          >
            中
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !buttonSizeMixed && buttonSize === 'lg' }"
            @click="setButtonSize('lg')"
          >
            大
          </button>
          <span v-if="buttonSizeMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">块级</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !buttonBlockMixed && !buttonBlock }"
            @click="setButtonBlock(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !buttonBlockMixed && buttonBlock }"
            @click="setButtonBlock(true)"
          >
            开
          </button>
          <span v-if="buttonBlockMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">幽灵</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !buttonGhostMixed && !buttonGhost }"
            @click="setButtonGhost(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !buttonGhostMixed && buttonGhost }"
            @click="setButtonGhost(true)"
          >
            开
          </button>
          <span v-if="buttonGhostMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">图标</span>
        <div class="studio-prop__body">
          <IconPicker
            :model-value="buttonIconMixed ? '' : buttonIcon || 'none'"
            :mixed="buttonIconMixed"
            allow-none
            @pick="onButtonIconPick"
          />
        </div>
      </div>
      <div v-if="buttonIcon" class="studio-prop">
        <span class="studio-prop__label">图标位置</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !buttonIconPlacementMixed && buttonIconPlacement === 'left'
            }"
            @click="setButtonIconPlacement('left')"
          >
            左
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !buttonIconPlacementMixed && buttonIconPlacement === 'right'
            }"
            @click="setButtonIconPlacement('right')"
          >
            右
          </button>
          <span v-if="buttonIconPlacementMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">禁用</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !buttonDisabledMixed && !buttonDisabled }"
            @click="setButtonDisabled(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !buttonDisabledMixed && buttonDisabled }"
            @click="setButtonDisabled(true)"
          >
            开
          </button>
          <span v-if="buttonDisabledMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">加载</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !buttonLoadingMixed && !buttonLoading }"
            @click="setButtonLoading(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !buttonLoadingMixed && buttonLoading }"
            @click="setButtonLoading(true)"
          >
            开
          </button>
          <span v-if="buttonLoadingMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">链接</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="2000"
            :value="buttonHrefMixed ? '' : buttonHrefRaw"
            :placeholder="buttonHrefMixed ? '混合' : 'https://'"
            @change="onButtonHref"
          />
        </div>
      </div>
      <p v-if="buttonHrefRaw && !readHttpUrl(buttonHrefRaw)" class="studio-panel__hint">
        只接受 http(s)。编辑态 Alt+单击打开。
      </p>
      <p v-else-if="buttonHrefRaw" class="studio-panel__hint">编辑态 Alt+单击打开链接。</p>
      <div class="studio-prop">
        <span class="studio-prop__label">新窗口</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !buttonHrefNewTabMixed && !buttonHrefNewTab
            }"
            @click="setButtonHrefNewTab(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !buttonHrefNewTabMixed && buttonHrefNewTab }"
            @click="setButtonHrefNewTab(true)"
          >
            开
          </button>
          <span v-if="buttonHrefNewTabMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
    </template>

    <template v-if="first.type === 'badge'">
      <div class="studio-prop">
        <span class="studio-prop__label">形态</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !badgeVariantMixed && badgeVariant === 'text'
            }"
            @click="setBadgeVariant('text')"
          >
            文字
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !badgeVariantMixed && badgeVariant === 'count'
            }"
            @click="setBadgeVariant('count')"
          >
            数字
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !badgeVariantMixed && badgeVariant === 'dot'
            }"
            @click="setBadgeVariant('dot')"
          >
            圆点
          </button>
          <span v-if="badgeVariantMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop studio-prop--stack">
        <span class="studio-prop__label">色档</span>
        <div class="studio-prop__body studio-prop__body--wrap">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !badgeColorMixed && badgeColor === 'default'
            }"
            @click="setBadgeColor('default')"
          >
            默认
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !badgeColorMixed && badgeColor === 'success'
            }"
            @click="setBadgeColor('success')"
          >
            成功
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !badgeColorMixed && badgeColor === 'warning'
            }"
            @click="setBadgeColor('warning')"
          >
            警告
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !badgeColorMixed && badgeColor === 'error' }"
            @click="setBadgeColor('error')"
          >
            错误
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !badgeColorMixed && badgeColor === 'processing'
            }"
            @click="setBadgeColor('processing')"
          >
            处理中
          </button>
          <span v-if="badgeColorMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">偏移 X</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="-40"
            max="40"
            :value="badgeOffsetXMixed ? '' : badgeOffsetX"
            :placeholder="badgeOffsetXMixed ? '混合' : ''"
            @change="onBadgeOffsetX"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">偏移 Y</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="-40"
            max="40"
            :value="badgeOffsetYMixed ? '' : badgeOffsetY"
            :placeholder="badgeOffsetYMixed ? '混合' : ''"
            @change="onBadgeOffsetY"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">数据源</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !badgeDataKindMixed && badgeDataKind === 'manual'
            }"
            @click="setBadgeDataKind('manual')"
          >
            手动
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !badgeDataKindMixed && badgeDataKind === 'api'
            }"
            @click="setBadgeDataKind('api')"
          >
            接口
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !badgeDataKindMixed && badgeDataKind === 'sql'
            }"
            @click="setBadgeDataKind('sql')"
          >
            SQL
          </button>
          <span v-if="badgeDataKindMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <template v-if="badgeDataKind === 'api'">
        <div class="studio-prop">
          <span class="studio-prop__label">接口</span>
          <div class="studio-prop__body">
            <input
              class="studio-input"
              type="text"
              maxlength="2000"
              :value="badgeApiUrlMixed ? '' : badgeApiUrlRaw"
              :placeholder="badgeApiUrlMixed ? '混合' : 'https://api.example.com/badge'"
              @change="onBadgeApiUrl"
            />
          </div>
        </div>
        <p v-if="badgeApiUrlRaw && !readHttpUrl(badgeApiUrlRaw)" class="studio-panel__hint">只接受 http(s) 地址。</p>
        <div class="studio-prop">
          <span class="studio-prop__label">方法</span>
          <div class="studio-prop__body">
            <button
              type="button"
              class="studio-chip"
              :class="{
                'is-active': !badgeApiMethodMixed && badgeApiMethod === 'GET'
              }"
              @click="setBadgeApiMethod('GET')"
            >
              GET
            </button>
            <button
              type="button"
              class="studio-chip"
              :class="{
                'is-active': !badgeApiMethodMixed && badgeApiMethod === 'POST'
              }"
              @click="setBadgeApiMethod('POST')"
            >
              POST
            </button>
            <span v-if="badgeApiMethodMixed" class="studio-panel__hint">混合</span>
          </div>
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">数字路径</span>
          <div class="studio-prop__body">
            <input
              class="studio-input"
              type="text"
              maxlength="200"
              :value="badgeApiCountPathMixed ? '' : badgeApiCountPath"
              :placeholder="badgeApiCountPathMixed ? '混合' : 'data.count'"
              @change="onBadgeApiCountPath"
            />
          </div>
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">文案路径</span>
          <div class="studio-prop__body">
            <input
              class="studio-input"
              type="text"
              maxlength="200"
              :value="badgeApiTextPathMixed ? '' : badgeApiTextPath"
              :placeholder="badgeApiTextPathMixed ? '混合' : 'data.label'"
              @change="onBadgeApiTextPath"
            />
          </div>
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">拉取</span>
          <div class="studio-prop__body">
            <button type="button" class="studio-chip" :disabled="badgeFetching" @click="refreshBadgeFromApi">
              刷新数据
            </button>
          </div>
        </div>
        <p v-if="badgeFetchHint" class="studio-panel__hint">
          {{ badgeFetchHint }}
        </p>
      </template>
      <template v-else-if="badgeDataKind === 'sql'">
        <div class="studio-prop">
          <span class="studio-prop__label">数据集</span>
          <div class="studio-prop__body">
            <input
              class="studio-input"
              type="text"
              maxlength="64"
              :value="badgeSqlDatasetIdMixed ? '' : badgeSqlDatasetId"
              :placeholder="badgeSqlDatasetIdMixed ? '混合' : 'badge_unread'"
              @change="onBadgeSqlDatasetId"
            />
          </div>
        </div>
        <p v-if="badgeSqlDatasetId && !readSqlDatasetId(badgeSqlDatasetId)" class="studio-panel__hint">
          数据集 id 须以字母开头，仅字母数字下划线短横。
        </p>
        <div class="studio-prop">
          <span class="studio-prop__label">数字字段</span>
          <div class="studio-prop__body">
            <input
              class="studio-input"
              type="text"
              maxlength="200"
              :value="badgeSqlCountFieldMixed ? '' : badgeSqlCountField"
              :placeholder="badgeSqlCountFieldMixed ? '混合' : 'cnt'"
              @change="onBadgeSqlCountField"
            />
          </div>
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">文案字段</span>
          <div class="studio-prop__body">
            <input
              class="studio-input"
              type="text"
              maxlength="200"
              :value="badgeSqlTextFieldMixed ? '' : badgeSqlTextField"
              :placeholder="badgeSqlTextFieldMixed ? '混合' : 'label'"
              @change="onBadgeSqlTextField"
            />
          </div>
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">拉取</span>
          <div class="studio-prop__body">
            <button type="button" class="studio-chip" :disabled="badgeFetching" @click="refreshBadgeFromSql">
              刷新数据
            </button>
          </div>
        </div>
        <p v-if="badgeFetchHint" class="studio-panel__hint">
          {{ badgeFetchHint }}
        </p>
        <p class="studio-panel__hint">
          已注册：badge_unread（未解决评论）、badge_pages（页面数）。SQL 只在服务端，刷新后写入画布缓存。
        </p>
      </template>
      <div v-if="badgeVariant === 'count'" class="studio-prop">
        <span class="studio-prop__label">{{ badgeDataKind === 'manual' ? '数字' : '数字缓存' }}</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0"
            max="9999"
            :value="badgeCountMixed ? '' : badgeCount"
            :placeholder="badgeCountMixed ? '混合' : ''"
            @change="onBadgeCount"
          />
        </div>
      </div>
      <div v-if="badgeVariant === 'count'" class="studio-prop">
        <span class="studio-prop__label">溢出</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="1"
            max="999"
            :value="badgeOverflowMixed ? '' : badgeOverflow"
            :placeholder="badgeOverflowMixed ? '混合' : ''"
            @change="onBadgeOverflow"
          />
        </div>
      </div>
    </template>

    <template v-if="first.type === 'tag'">
      <div class="studio-prop">
        <span class="studio-prop__label">样式</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tagModeMixed && tagMode === 'normal' }"
            @click="setTagMode('normal')"
          >
            常规
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tagModeMixed && tagMode === 'segmented' }"
            @click="setTagMode('segmented')"
          >
            分断器
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tagModeMixed && tagMode === 'tabs' }"
            @click="setTagMode('tabs')"
          >
            Tab
          </button>
          <span v-if="tagModeMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">尺寸</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tagSizeMixed && tagSize === 'sm' }"
            @click="setTagSize('sm')"
          >
            小
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tagSizeMixed && tagSize === 'md' }"
            @click="setTagSize('md')"
          >
            中
          </button>
          <span v-if="tagSizeMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">描边</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tagBorderedMixed && !tagBordered }"
            @click="setTagBordered(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tagBorderedMixed && tagBordered }"
            @click="setTagBordered(true)"
          >
            开
          </button>
          <span v-if="tagBorderedMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop studio-prop--stack">
        <span class="studio-prop__label">色档</span>
        <div class="studio-prop__body studio-prop__body--wrap">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tagPresetMixed && tagPreset === 'default' }"
            @click="setTagPreset('default')"
          >
            默认
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tagPresetMixed && tagPreset === 'success' }"
            @click="setTagPreset('success')"
          >
            成功
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !tagPresetMixed && tagPreset === 'processing'
            }"
            @click="setTagPreset('processing')"
          >
            处理中
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tagPresetMixed && tagPreset === 'error' }"
            @click="setTagPreset('error')"
          >
            错误
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tagPresetMixed && tagPreset === 'warning' }"
            @click="setTagPreset('warning')"
          >
            警告
          </button>
          <span v-if="tagPresetMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="tagMode !== 'normal'" class="studio-prop">
        <span class="studio-prop__label">选中</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="0"
            :max="Math.max(0, tagItems.length - 1)"
            :value="tagActiveMixed ? '' : tagActive"
            :placeholder="tagActiveMixed ? '混合' : ''"
            @change="setTagActive(Number(($event.target as HTMLInputElement).value))"
          />
        </div>
      </div>
      <div class="studio-prop studio-prop--stack">
        <span class="studio-prop__label">标签项</span>
        <div class="studio-tag-list">
          <div v-for="(item, index) in tagItems" :key="index" class="studio-tag-list__row">
            <input
              class="studio-input"
              type="text"
              maxlength="200"
              :value="item.text"
              @change="onTagItemText(index, $event)"
            />
            <button
              type="button"
              class="studio-chip"
              :class="{ 'is-active': item.closable }"
              title="可关闭"
              @click="setTagItemClosable(index, !item.closable)"
            >
              叉
            </button>
            <button
              type="button"
              class="studio-icon-btn"
              title="删除"
              :disabled="tagItems.length <= 1"
              @click="removeTagItem(index)"
            >
              <span class="i-lucide-trash-2" />
            </button>
          </div>
          <button type="button" class="studio-chip" :disabled="tagItems.length >= 20" @click="addTagItem">
            新建标签
          </button>
        </div>
      </div>
      <div v-if="!tagIsMulti" class="studio-prop">
        <span class="studio-prop__label">可关闭</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tagClosableMixed && !tagClosable }"
            @click="setTagClosable(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tagClosableMixed && tagClosable }"
            @click="setTagClosable(true)"
          >
            开
          </button>
          <span v-if="tagClosableMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
    </template>

    <template v-if="first.type === 'frame'">
      <div class="studio-prop">
        <span class="studio-prop__label">裁切</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !frameClipMixed && !frameClip }"
            @click="setFrameClip(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !frameClipMixed && frameClip }"
            @click="setFrameClip(true)"
          >
            开
          </button>
          <span v-if="frameClipMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <p class="studio-panel__hint">开时子节点超出画框的部分不显示。间距走自动布局组。</p>
      <div class="studio-prop">
        <span class="studio-prop__label">名条</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !frameShowLabelMixed && !frameShowLabel }"
            @click="setFrameShowLabel(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !frameShowLabelMixed && frameShowLabel }"
            @click="setFrameShowLabel(true)"
          >
            开
          </button>
          <span v-if="frameShowLabelMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <p v-if="frameShowLabel" class="studio-panel__hint">开时在框外上方显示组件名，仅编辑态可见。</p>
    </template>

    <template v-if="first.type === 'scroll'">
      <div class="studio-prop">
        <span class="studio-prop__label">溢出</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !scrollOverflowMixed && scrollOverflow === 'visible'
            }"
            @click="setScrollOverflow('visible')"
          >
            可见
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !scrollOverflowMixed && scrollOverflow === 'hidden'
            }"
            @click="setScrollOverflow('hidden')"
          >
            隐藏
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !scrollOverflowMixed && scrollOverflow === 'scroll'
            }"
            @click="setScrollOverflow('scroll')"
          >
            滚动
          </button>
          <span v-if="scrollOverflowMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <p class="studio-panel__hint">「滚动」只画右侧示意条，不抢画布滚轮。</p>
    </template>

    <template v-if="first.type === 'modal'">
      <div class="studio-prop">
        <span class="studio-prop__label">标题</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="200"
            :value="modalTitleMixed ? '' : modalTitle"
            :placeholder="modalTitleMixed ? '混合' : ''"
            @change="onModalTitle"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">关闭叉</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !modalShowCloseMixed && !modalShowClose }"
            @click="setModalShowClose(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !modalShowCloseMixed && modalShowClose }"
            @click="setModalShowClose(true)"
          >
            开
          </button>
          <span v-if="modalShowCloseMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">遮罩</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !modalMaskMixed && !modalMask }"
            @click="setModalMask(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !modalMaskMixed && modalMask }"
            @click="setModalMask(true)"
          >
            开
          </button>
          <span v-if="modalMaskMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <p v-if="modalMask && !modalHasParent" class="studio-panel__hint">无父节点时不画遮罩，请先放进画框或容器。</p>
      <div class="studio-prop">
        <span class="studio-prop__label">底栏</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !modalShowFooterMixed && !modalShowFooter }"
            @click="setModalShowFooter(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !modalShowFooterMixed && modalShowFooter }"
            @click="setModalShowFooter(true)"
          >
            开
          </button>
          <span v-if="modalShowFooterMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div v-if="modalShowFooter" class="studio-prop">
        <span class="studio-prop__label">取消文案</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="200"
            :value="modalCancelTextMixed ? '' : modalCancelText"
            :placeholder="modalCancelTextMixed ? '混合' : '取消'"
            @change="onModalCancelText"
          />
        </div>
      </div>
      <div v-if="modalShowFooter" class="studio-prop">
        <span class="studio-prop__label">确定文案</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="200"
            :value="modalOkTextMixed ? '' : modalOkText"
            :placeholder="modalOkTextMixed ? '混合' : '确定'"
            @change="onModalOkText"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">垂直居中</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !modalCenteredMixed && !modalCentered }"
            @click="setModalCentered(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !modalCenteredMixed && modalCentered }"
            @click="setModalCentered(true)"
          >
            开
          </button>
          <span v-if="modalCenteredMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <p v-if="modalCenterHint" class="studio-panel__hint">
        {{ modalCenterHint }}
      </p>
      <div class="studio-prop studio-prop--stack">
        <span class="studio-prop__label">宽度</span>
        <div class="studio-prop__body studio-prop__body--wrap">
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !modalWidthPresetMixed && modalWidthPreset === 'sm'
            }"
            @click="setModalWidthPreset('sm')"
          >
            小 360
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !modalWidthPresetMixed && modalWidthPreset === 'md'
            }"
            @click="setModalWidthPreset('md')"
          >
            中 520
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !modalWidthPresetMixed && modalWidthPreset === 'lg'
            }"
            @click="setModalWidthPreset('lg')"
          >
            大 720
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{
              'is-active': !modalWidthPresetMixed && modalWidthPreset === 'custom'
            }"
            @click="setModalWidthPreset('custom')"
          >
            自定义
          </button>
          <span v-if="modalWidthPresetMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
    </template>

    <template v-if="first.type === 'card'">
      <div class="studio-prop">
        <span class="studio-prop__label">标题</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="200"
            :value="cardTitleMixed ? '' : cardTitle"
            :placeholder="cardTitleMixed ? '混合' : ''"
            @change="onCardTitle"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">附加</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="200"
            :value="cardExtraMixed ? '' : cardExtra"
            :placeholder="cardExtraMixed ? '混合' : ''"
            @change="onCardExtra"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">描述</span>
        <div class="studio-prop__body">
          <textarea
            class="studio-input studio-input--area"
            maxlength="2000"
            rows="3"
            :value="cardDescMixed ? '' : cardDesc"
            :placeholder="cardDescMixed ? '混合' : ''"
            @change="onCardDesc"
          />
        </div>
      </div>
      <div class="studio-prop studio-prop--stack">
        <span class="studio-prop__label">封面</span>
        <div class="studio-prop__body studio-prop__body--wrap">
          <input
            class="studio-input"
            type="text"
            maxlength="2000"
            :value="cardCoverMixed ? '' : cardCover"
            :placeholder="cardCoverMixed ? '混合' : '图片 URL'"
            @change="onCardCover"
          />
          <button type="button" class="studio-chip" @click="pickCardCoverFile">上传</button>
          <button v-if="cardCover && !cardCoverMixed" type="button" class="studio-chip" @click="clearCardCover">
            清除
          </button>
          <input
            ref="cardCoverFileInput"
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            hidden
            @change="onCardCoverFile"
          />
        </div>
        <p v-if="cardCoverHint" class="studio-panel__hint">
          {{ cardCoverHint }}
        </p>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">边框</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !cardBorderedMixed && !cardBordered }"
            @click="setCardBordered(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !cardBorderedMixed && cardBordered }"
            @click="setCardBordered(true)"
          >
            开
          </button>
          <span v-if="cardBorderedMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">悬停阴影</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !cardHoverableMixed && !cardHoverable }"
            @click="setCardHoverable(false)"
          >
            关
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !cardHoverableMixed && cardHoverable }"
            @click="setCardHoverable(true)"
          >
            开
          </button>
          <span v-if="cardHoverableMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop studio-prop--stack">
        <span class="studio-prop__label">操作栏</span>
        <div class="studio-prop__body studio-prop__body--stack">
          <div v-for="(action, index) in cardActions" :key="index" class="studio-prop__body">
            <input
              class="studio-input"
              type="text"
              maxlength="200"
              :value="cardActionsMixed ? '' : action"
              :placeholder="cardActionsMixed ? '混合' : ''"
              @change="onCardActionText(index, $event)"
            />
            <button type="button" class="studio-chip" @click="removeCardAction(index)">删</button>
          </div>
          <button type="button" class="studio-chip" :disabled="cardActions.length >= 4" @click="addCardAction">
            添加
          </button>
          <span v-if="cardActionsMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
    </template>
  </section>
</template>
