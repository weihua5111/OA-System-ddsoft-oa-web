<script setup lang="ts">
/**
 * 素材专属属性。按类型显示字段，定义在 core/specific/read.ts。
 *
 * 多选回显第一项。值不一致显示「混合」，写入整批同类。
 * 20260920-chenweihua
 */

import { computed, ref } from 'vue';
import { request } from '@/service/request';
import { useDocumentStore, useSelectionStore } from '../../stores';
import ColorPicker from '../commons/ColorPicker.vue';
import {
  type AvatarStatus,
  type BadgeApiMethod,
  type BadgeDataKind,
  type BadgeVariant,
  type ButtonTone,
  CONTROL_SIZE,
  type ControlSize,
  type DividerDirection,
  type FormStatus,
  IMAGE_SLIDE_MAX,
  type ImageFit,
  type LineCap,
  type LineDash,
  type ProgressStatus,
  type ScrollOverflow,
  type SwitchSize,
  type TabsVariant,
  type TagItem,
  type TagMode,
  badgeDatasetPatch,
  buttonToneChrome,
  clampImageSourcesWrite,
  clampOptionsWrite,
  clampStringListWrite,
  clampTagItemsWrite,
  coerceBadgeCount,
  coerceBadgeText,
  pickJsonPath,
  readAvatarStatus,
  readAvatarText,
  readBadgeApiMethod,
  readBadgeCount,
  readBadgeDataKind,
  readBadgeOverflow,
  readBadgeVariant,
  readBool,
  readButtonIcon,
  readButtonTone,
  readCardDesc,
  readCardExtra,
  readCardTitle,
  readCarouselActive,
  readCarouselInterval,
  readControlSize,
  readDash,
  readDividerDirection,
  readDividerText,
  readFieldPath,
  readFormStatus,
  readFrameClip,
  readHttpUrl,
  readIconId,
  readIconLabel,
  readImageFit,
  readImageSources,
  readImageSrc,
  readInnerRatio,
  readLineCap,
  readListActive,
  readMaxLength,
  readModalTitle,
  readOptions,
  readPoints,
  readProgressColor,
  readProgressStatus,
  readProgressValue,
  readScrollOverflow,
  readSelectIndex,
  readShapeStar,
  readShowInfo,
  readSides,
  readSingleLine,
  readSqlDatasetId,
  readStringList,
  readSwitchSize,
  readTabsVariant,
  readTagActive,
  readTagItems,
  readTagMode
} from '../../core/specific/read';
import { ICON_CATALOG, findIcon } from '../../core/specific/icons';
import { type ConnectorRouteKind, readRouteKind } from '../../core/connector/route';

defineOptions({ name: 'StudioSpecificPanel' });

const KINDS = new Set([
  'line',
  'divider',
  'polygon',
  'star',
  'shapeStar',
  'progress',
  'input',
  'textarea',
  'select',
  'checkbox',
  'radio',
  'switch',
  'image',
  'avatar',
  'icon',
  'button',
  'badge',
  'tag',
  'frame',
  'scroll',
  'modal',
  'tabs',
  'nav',
  'card',
  'connector'
]);

const TITLES: Record<string, string> = {
  line: '直线',
  divider: '分割线',
  polygon: '多边形',
  star: '星形',
  shapeStar: '星形',
  progress: '进度条',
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
  connector: '连线'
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
const connectorRoute = computed(() => readRouteKind(propOf(first.value, 'route')));
const connectorRouteMixed = computed(() => !same(value => readRouteKind(value), 'route'));
const direction = computed(() => readDividerDirection(propOf(first.value, 'direction')));
const directionMixed = computed(() => !same(value => readDividerDirection(value), 'direction'));
const dividerText = computed(() => readDividerText(propOf(first.value, 'text')));
const textMixed = computed(() => !same(value => readDividerText(value), 'text'));
const sides = computed(() => readSides(propOf(first.value, 'sides')));
const sidesMixed = computed(() => !same(value => readSides(value), 'sides'));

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

const progressValue = computed(() => readProgressValue(propOf(first.value, 'value')));
const progressValueMixed = computed(() => !same(value => readProgressValue(value), 'value'));
const progressStatus = computed(() => readProgressStatus(propOf(first.value, 'status')));
const progressStatusMixed = computed(() => !same(value => readProgressStatus(value), 'status'));
const progressColor = computed(() => readProgressColor(propOf(first.value, 'color')));
const progressColorMixed = computed(() => !same(value => readProgressColor(value), 'color'));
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

const options = computed(() => readOptions(propOf(first.value, 'options')));
const optionsMixed = computed(() => {
  const nodes = selected.value.filter(node => node.type === 'select');
  if (nodes.length <= 1) return false;
  const head = JSON.stringify(readOptions(nodes[0].props?.options));
  return nodes.some(node => JSON.stringify(readOptions(node.props?.options)) !== head);
});
const selectIndex = computed(() => readSelectIndex(propOf(first.value, 'index'), options.value.length));
const selectIndexMixed = computed(() => {
  const nodes = selected.value.filter(node => node.type === 'select');
  if (nodes.length <= 1) return false;
  const head = readSelectIndex(nodes[0].props?.index, readOptions(nodes[0].props?.options).length);
  return nodes.some(node => readSelectIndex(node.props?.index, readOptions(node.props?.options).length) !== head);
});

const checked = computed(() => readBool(propOf(first.value, 'checked'), false));
const checkedMixed = computed(() => !same(value => readBool(value, false), 'checked'));
const indeterminate = computed(() => readBool(propOf(first.value, 'indeterminate'), false));
const indeterminateMixed = computed(() => !same(value => readBool(value, false), 'indeterminate'));
const switchSize = computed(() => readSwitchSize(propOf(first.value, 'size')));
const switchSizeMixed = computed(() => !same(value => readSwitchSize(value), 'size'));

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
const iconId = computed(() => readIconId(propOf(first.value, 'icon')));
const iconIdMixed = computed(() => !same(value => readIconId(value), 'icon'));
const iconLabel = computed(() => readIconLabel(propOf(first.value, 'label'), iconId.value));
const iconLabelMixed = computed(() => !same(value => readIconLabel(value, iconId.value), 'label'));

const buttonTone = computed(() => readButtonTone(propOf(first.value, 'tone')));
const buttonToneMixed = computed(() => !same(value => readButtonTone(value), 'tone'));
const buttonSize = computed(() => readControlSize(propOf(first.value, 'size')));
const buttonSizeMixed = computed(() => !same(value => readControlSize(value), 'size'));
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
const TABS_FALLBACK = ['页签一', '页签二', '页签三'];
const NAV_FALLBACK = ['首页', '产品', '关于'];
const tabsItems = computed(() => readStringList(propOf(first.value, 'items'), TABS_FALLBACK));
const tabsItemsMixed = computed(() => {
  const nodes = selected.value.filter(node => node.type === first.value?.type);
  if (nodes.length <= 1) return false;
  const head = JSON.stringify(readStringList(propOf(nodes[0], 'items'), TABS_FALLBACK));
  return nodes.some(node => JSON.stringify(readStringList(propOf(node, 'items'), TABS_FALLBACK)) !== head);
});
const tabsActive = computed(() => readListActive(propOf(first.value, 'active'), tabsItems.value.length));
const tabsActiveMixed = computed(() => !same(value => readListActive(value, tabsItems.value.length), 'active'));
const tabsVariant = computed(() => readTabsVariant(propOf(first.value, 'variant')));
const tabsVariantMixed = computed(() => !same(value => readTabsVariant(value), 'variant'));
const navItems = computed(() => readStringList(propOf(first.value, 'items'), NAV_FALLBACK));
const navItemsMixed = computed(() => {
  const nodes = selected.value.filter(node => node.type === 'nav');
  if (nodes.length <= 1) return false;
  const head = JSON.stringify(readStringList(propOf(nodes[0], 'items'), NAV_FALLBACK));
  return nodes.some(node => JSON.stringify(readStringList(propOf(node, 'items'), NAV_FALLBACK)) !== head);
});
const navActive = computed(() => readListActive(propOf(first.value, 'active'), navItems.value.length));
const navActiveMixed = computed(() => !same(value => readListActive(value, navItems.value.length), 'active'));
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

function write(patch: Record<string, unknown>) {
  if (ids.value.length === 0) return;
  document.setNodeProps(ids.value, patch);
}

function onSides(event: Event) {
  write({ sides: readSides((event.target as HTMLInputElement).value) });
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

function onDividerText(event: Event) {
  write({ text: readDividerText((event.target as HTMLInputElement).value) });
}

function setDash(value: LineDash) {
  write({ dash: value });
}

function setCap(key: 'startCap' | 'endCap', value: LineCap) {
  write({ [key]: value });
}

function setConnectorRoute(value: ConnectorRouteKind) {
  write({ route: value });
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

function setShowInfo(value: boolean) {
  write({ showInfo: value });
}

function onFormText(key: 'label' | 'placeholder' | 'value', event: Event) {
  const max = key === 'value' && first.value?.type === 'textarea' ? 2000 : 200;
  write({ [key]: readSingleLine((event.target as HTMLInputElement | HTMLTextAreaElement).value, '', max) });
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

function onOptionsChange(event: Event) {
  const lines = (event.target as HTMLTextAreaElement).value
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean);
  const next = clampOptionsWrite(lines);
  if (next === null) return;
  const index = readSelectIndex(propOf(first.value, 'index'), next.length);
  write({ options: next, index });
}

function onSelectIndex(event: Event) {
  write({ index: readSelectIndex((event.target as HTMLInputElement).value, options.value.length) });
}

function setChecked(value: boolean) {
  write({ checked: value });
}

function setIndeterminate(value: boolean) {
  write({ indeterminate: value });
}

function setSwitchSize(value: SwitchSize) {
  write({ size: value });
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

function onImageAlt(event: Event) {
  write({ alt: readSingleLine((event.target as HTMLInputElement).value, '图片') });
}

function pickImageFiles() {
  imageFileInput.value?.click();
}

function readLocalImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpe?g|gif|webp)$/i.test(file.type)) {
      reject(new Error('type'));
      return;
    }
    // 文件体约 900KB，base64 后仍落在 IMAGE_DATA_URL_MAX 内。20260920-chenweihua
    if (file.size > 900_000) {
      reject(new Error('size'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      const src = readImageSrc(raw);
      if (!src) reject(new Error('invalid'));
      else resolve(src);
    };
    reader.onerror = () => reject(new Error('read'));
    reader.readAsDataURL(file);
  });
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
  for (const file of take) {
    try {
      added.push(await readLocalImageFile(file));
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'size') errors.push(`${file.name} 过大`);
      else if (code === 'type') errors.push(`${file.name} 格式不支持`);
      else errors.push(`${file.name} 读取失败`);
    }
  }
  if (added.length > 0) writeImageSources([...imageSources.value, ...added]);
  if (files.length > room) errors.push(`已截到 ${IMAGE_SLIDE_MAX} 张`);
  imageUploadHint.value =
    errors.length > 0 ? errors.slice(0, 2).join('；') : added.length > 1 ? `已加入 ${added.length} 张，画布为轮播` : '';
}

function addImageUrl() {
  const raw = imageUrlDraft.value.trim().slice(0, 2000);
  const src = readImageSrc(raw);
  if (!src) {
    imageUploadHint.value = '只接受 http(s) 或已上传的本地图';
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
  write({ interval: readCarouselInterval((event.target as HTMLInputElement).value) });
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
  write({ active: readCarouselActive((event.target as HTMLInputElement).value, imageSources.value.length) });
}

function onAvatarText(event: Event) {
  write({ text: readAvatarText((event.target as HTMLInputElement).value) });
}

function setAvatarStatus(value: AvatarStatus) {
  write({ status: value });
}

function setIconId(value: string) {
  const item = findIcon(value);
  write({ icon: value, label: item?.label ?? readIconLabel(propOf(first.value, 'label'), value) });
}

function onIconLabel(event: Event) {
  write({ label: readIconLabel((event.target as HTMLInputElement).value, iconId.value) });
}

/** 切类型：用户点了就套出厂配色。要保留手改色请直接改填充，不要再点类型。20260920-chenweihua */
function setButtonTone(next: ButtonTone) {
  write({ tone: next });
  const chrome = buttonToneChrome(next);
  if (ids.value.length === 0) return;
  const stylePatch: Record<string, unknown> = { color: chrome.color };
  if (chrome.fill) stylePatch.fill = chrome.fill;
  else stylePatch.fill = { type: 'none' };
  if (chrome.stroke) stylePatch.stroke = chrome.stroke;
  else stylePatch.stroke = { color: '#9ca3af', width: 0 };
  document.setNodeStyle(ids.value, stylePatch as never);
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

function setButtonIcon(value: string) {
  write({ icon: value === 'none' || !value ? '' : value });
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

function onBadgeCount(event: Event) {
  write({ count: readBadgeCount((event.target as HTMLInputElement).value) });
}

function onBadgeOverflow(event: Event) {
  write({ overflow: readBadgeOverflow((event.target as HTMLInputElement).value) });
}

function setBadgeDataKind(value: BadgeDataKind) {
  badgeFetchHint.value = '';
  write({ dataKind: value });
}

function onBadgeApiUrl(event: Event) {
  write({ apiUrl: (event.target as HTMLInputElement).value.trim().slice(0, 2000) });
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
  write({ sqlDatasetId: (event.target as HTMLInputElement).value.trim().slice(0, 64) });
}

function onBadgeSqlCountField(event: Event) {
  write({ sqlCountField: (event.target as HTMLInputElement).value.trim().slice(0, 200) });
}

function onBadgeSqlTextField(event: Event) {
  write({ sqlTextField: (event.target as HTMLInputElement).value.trim().slice(0, 200) });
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

function setTagActive(value: number) {
  write({ active: readTagActive(value, tagItems.value.length) });
}

function writeTagItems(items: TagItem[]) {
  const next = clampTagItemsWrite(items);
  if (next === null) return;
  const active = readTagActive(propOf(first.value, 'active'), next.length);
  write({ items: next, active, text: next[0]?.text ?? '标签', closable: next[0]?.closable ?? false });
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

function writeListItems(next: string[]) {
  const clamped = clampStringListWrite(next);
  if (clamped === null) return;
  write({ items: clamped, active: readListActive(propOf(first.value, 'active'), clamped.length) });
}

function addListItem() {
  const current = first.value?.type === 'nav' ? navItems.value : tabsItems.value;
  if (current.length >= 20) return;
  const label = first.value?.type === 'nav' ? `项${current.length + 1}` : `页签${current.length + 1}`;
  writeListItems([...current, label]);
}

function removeListItem(index: number) {
  const current = first.value?.type === 'nav' ? navItems.value : tabsItems.value;
  if (current.length <= 1) return;
  writeListItems(current.filter((_, i) => i !== index));
}

function onListItemText(index: number, event: Event) {
  const text = readSingleLine((event.target as HTMLInputElement).value, '', 200);
  if (!text) return;
  const current = first.value?.type === 'nav' ? navItems.value : tabsItems.value;
  writeListItems(current.map((item, i) => (i === index ? text : item)));
}

function onListActive(event: Event) {
  const current = first.value?.type === 'nav' ? navItems.value : tabsItems.value;
  write({ active: readListActive((event.target as HTMLInputElement).value, current.length) });
}

function setTabsVariant(value: TabsVariant) {
  write({ variant: value });
}

function onCardTitle(event: Event) {
  write({ title: (event.target as HTMLInputElement).value.trim().slice(0, 200) });
}

function onCardExtra(event: Event) {
  write({ extra: readCardExtra((event.target as HTMLInputElement).value) });
}

function onCardDesc(event: Event) {
  write({ desc: (event.target as HTMLTextAreaElement).value.trim().slice(0, 2000) });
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
    </template>

    <template v-if="first.type === 'connector'">
      <div class="studio-prop">
        <span class="studio-prop__label">路径</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !connectorRouteMixed && connectorRoute === 'straight' }"
            @click="setConnectorRoute('straight')"
          >
            直线
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !connectorRouteMixed && connectorRoute === 'curve' }"
            @click="setConnectorRoute('curve')"
          >
            曲线
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !connectorRouteMixed && connectorRoute === 'elbow' }"
            @click="setConnectorRoute('elbow')"
          >
            折线
          </button>
          <span v-if="connectorRouteMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
    </template>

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
            :class="{ 'is-active': !directionMixed && direction === 'horizontal' }"
            @click="setDirection('horizontal')"
          >
            横向
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !directionMixed && direction === 'vertical' }"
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

    <template v-if="first.type === 'progress'">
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
            :class="{ 'is-active': !progressStatusMixed && progressStatus === 'normal' }"
            @click="setProgressStatus('normal')"
          >
            正常
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !progressStatusMixed && progressStatus === 'success' }"
            @click="setProgressStatus('success')"
          >
            成功
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !progressStatusMixed && progressStatus === 'exception' }"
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
          <ColorPicker
            v-if="!progressColorMixed"
            label=""
            :model-value="progressColor"
            :opacity="1"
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
            :class="{ 'is-active': !formStatusMixed && formStatus === 'default' }"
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
    </template>

    <template v-if="first.type === 'select'">
      <div class="studio-prop">
        <span class="studio-prop__label">选项</span>
        <div class="studio-prop__body">
          <textarea
            class="studio-input studio-text-content"
            rows="4"
            :value="optionsMixed ? '' : options.join('\n')"
            :placeholder="optionsMixed ? '混合' : '每行一项，最多 20'"
            @change="onOptionsChange"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">当前项</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="-1"
            :max="Math.max(0, options.length - 1)"
            :value="selectIndexMixed ? '' : selectIndex"
            :placeholder="selectIndexMixed ? '混合' : ''"
            @change="onSelectIndex"
          />
        </div>
      </div>
    </template>

    <template v-if="first.type === 'checkbox' || first.type === 'radio' || first.type === 'switch'">
      <div class="studio-prop">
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
      <div v-if="first.type === 'checkbox'" class="studio-prop">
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
          <button type="button" class="studio-chip" @click="pickImageFiles">本地图片</button>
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
      <p v-if="imageUploadHint" class="studio-panel__hint">{{ imageUploadHint }}</p>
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
              :class="{ 'is-active': !imageShowArrowsMixed && !imageShowArrows }"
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
              :class="{ 'is-active': !imagePauseOnHoverMixed && !imagePauseOnHover }"
              @click="setImagePauseOnHover(false)"
            >
              关
            </button>
            <button
              type="button"
              class="studio-chip"
              :class="{ 'is-active': !imagePauseOnHoverMixed && imagePauseOnHover }"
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
            :class="{ 'is-active': !avatarStatusMixed && avatarStatus === 'none' }"
            @click="setAvatarStatus('none')"
          >
            无
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !avatarStatusMixed && avatarStatus === 'online' }"
            @click="setAvatarStatus('online')"
          >
            在线
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !avatarStatusMixed && avatarStatus === 'busy' }"
            @click="setAvatarStatus('busy')"
          >
            忙碌
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !avatarStatusMixed && avatarStatus === 'offline' }"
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
          <select
            class="studio-input"
            :value="iconIdMixed ? '' : iconId"
            @change="setIconId(($event.target as HTMLSelectElement).value)"
          >
            <option v-if="iconIdMixed" value="" disabled>混合</option>
            <option v-for="item in ICON_CATALOG" :key="item.id" :value="item.id">{{ item.label }}</option>
          </select>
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
    </template>

    <template v-if="first.type === 'button'">
      <div class="studio-prop">
        <span class="studio-prop__label">类型</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !buttonToneMixed && buttonTone === 'primary' }"
            @click="setButtonTone('primary')"
          >
            主要
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !buttonToneMixed && buttonTone === 'secondary' }"
            @click="setButtonTone('secondary')"
          >
            次要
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
            :class="{ 'is-active': !buttonToneMixed && buttonTone === 'danger' }"
            @click="setButtonTone('danger')"
          >
            危险
          </button>
          <span v-if="buttonToneMixed" class="studio-panel__hint">混合</span>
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
        <span class="studio-prop__label">图标</span>
        <div class="studio-prop__body">
          <select
            class="studio-input"
            :value="buttonIconMixed ? '' : buttonIcon || 'none'"
            @change="setButtonIcon(($event.target as HTMLSelectElement).value)"
          >
            <option v-if="buttonIconMixed" value="" disabled>混合</option>
            <option value="none">无</option>
            <option v-for="item in ICON_CATALOG" :key="item.id" :value="item.id">{{ item.label }}</option>
          </select>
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
            :class="{ 'is-active': !buttonHrefNewTabMixed && !buttonHrefNewTab }"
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
            :class="{ 'is-active': !badgeVariantMixed && badgeVariant === 'text' }"
            @click="setBadgeVariant('text')"
          >
            文字
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !badgeVariantMixed && badgeVariant === 'count' }"
            @click="setBadgeVariant('count')"
          >
            数字
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !badgeVariantMixed && badgeVariant === 'dot' }"
            @click="setBadgeVariant('dot')"
          >
            圆点
          </button>
          <span v-if="badgeVariantMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">数据源</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !badgeDataKindMixed && badgeDataKind === 'manual' }"
            @click="setBadgeDataKind('manual')"
          >
            手动
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !badgeDataKindMixed && badgeDataKind === 'api' }"
            @click="setBadgeDataKind('api')"
          >
            接口
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !badgeDataKindMixed && badgeDataKind === 'sql' }"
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
              :class="{ 'is-active': !badgeApiMethodMixed && badgeApiMethod === 'GET' }"
              @click="setBadgeApiMethod('GET')"
            >
              GET
            </button>
            <button
              type="button"
              class="studio-chip"
              :class="{ 'is-active': !badgeApiMethodMixed && badgeApiMethod === 'POST' }"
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
        <p v-if="badgeFetchHint" class="studio-panel__hint">{{ badgeFetchHint }}</p>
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
        <p v-if="badgeFetchHint" class="studio-panel__hint">{{ badgeFetchHint }}</p>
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
    </template>

    <template v-if="first.type === 'scroll'">
      <div class="studio-prop">
        <span class="studio-prop__label">溢出</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !scrollOverflowMixed && scrollOverflow === 'visible' }"
            @click="setScrollOverflow('visible')"
          >
            可见
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !scrollOverflowMixed && scrollOverflow === 'hidden' }"
            @click="setScrollOverflow('hidden')"
          >
            隐藏
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !scrollOverflowMixed && scrollOverflow === 'scroll' }"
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
    </template>

    <template v-if="first.type === 'tabs' || first.type === 'nav'">
      <div v-if="first.type === 'tabs'" class="studio-prop">
        <span class="studio-prop__label">样式</span>
        <div class="studio-prop__body">
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tabsVariantMixed && tabsVariant === 'line' }"
            @click="setTabsVariant('line')"
          >
            下划线
          </button>
          <button
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !tabsVariantMixed && tabsVariant === 'card' }"
            @click="setTabsVariant('card')"
          >
            卡片
          </button>
          <span v-if="tabsVariantMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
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
      <p v-if="first.type === 'nav' ? navItemsMixed : tabsItemsMixed" class="studio-panel__hint">
        多选列表不一致，写入会整批覆盖。
      </p>
      <div class="studio-prop studio-prop--stack">
        <span class="studio-prop__label">{{ first.type === 'nav' ? '导航项' : '页签项' }}</span>
        <div class="studio-tag-list">
          <div
            v-for="(item, index) in first.type === 'nav' ? navItems : tabsItems"
            :key="index"
            class="studio-tag-list__row"
          >
            <input
              class="studio-input"
              type="text"
              maxlength="200"
              :value="item"
              @change="onListItemText(index, $event)"
            />
            <button
              type="button"
              class="studio-icon-btn"
              title="删除"
              :disabled="(first.type === 'nav' ? navItems : tabsItems).length <= 1"
              @click="removeListItem(index)"
            >
              <span class="i-lucide-trash-2" />
            </button>
          </div>
          <button
            type="button"
            class="studio-chip"
            :disabled="(first.type === 'nav' ? navItems : tabsItems).length >= 20"
            @click="addListItem"
          >
            新建
          </button>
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
    </template>
  </section>
</template>
