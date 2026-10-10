<!--
  2026-10-06 chenweihua
  TitleConfigBlock — 通用标题栏高级配置块
  对齐 design/editor TitleConfig.vue 全量配置项：
    标题文字（字号/颜色/字体/对齐）/ 高度 / 背景（纯色/渐变/图片）/
    图标 / 边框（统一/四边分别）/ 圆角 / 更多链接（文字/样式/图标/URL/打开方式/弹窗尺寸）/ 阴影
  2026-10-08 chenweihua：全部原生控件替换为 naive-ui 组件（NSelect/NInput/NCheckbox/
    NRadioGroup/NRadio/NColorPicker/NInputNumber/NButton），统一 UI 框架风格；
    border 四边状态收敛为单一 reactive 对象，消除 4 份重复 ref。
  2026-10-08 chenweihua：布局改为 config-row + indent 行式结构，
    与 design/editor TitleConfig.vue 布局 100% 一致（label 左 70px 右对齐、控件同行、层级缩进）。
-->
<script setup lang="ts">
import { onUnmounted, reactive, ref } from 'vue';
import { NRadio, NRadioGroup } from 'naive-ui';
import type { BusinessComponentConfig } from '../../../types/business';

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

/* ---------- 常量 ---------- */
/** 三态模式选项：默认 / 隐藏 / 自定义（标题文字、背景、图标、更多文字/图标共用） */
const MODE_OPTIONS = [
  { value: 'default', label: '默认' },
  { value: 'hidden', label: '隐藏' },
  { value: 'custom', label: '自定义' }
] as const;
const FONT_SIZES = [12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 26, 28, 30, 32, 36] as const;
const fontSizeOptions = FONT_SIZES.map(s => ({ label: `${s}px`, value: s }));
const FONT_FAMILIES = [
  { value: 'system', label: '系统默认' },
  { value: '"Microsoft YaHei", sans-serif', label: '微软雅黑' },
  { value: '"PingFang SC", sans-serif', label: '苹方' },
  { value: '"Helvetica Neue", Arial, sans-serif', label: 'Helvetica' },
  { value: 'Georgia, serif', label: 'Georgia' }
];
const ALIGN_OPTIONS = [
  { value: 'left', label: '左对齐' },
  { value: 'center', label: '居中' },
  { value: 'right', label: '右对齐' }
] as const;
const BORDER_STYLES = [
  { value: 'solid', label: '实线' },
  { value: 'dashed', label: '虚线' },
  { value: 'dotted', label: '点线' }
];
const BG_TYPES = [
  { value: 'color', label: '颜色填充' },
  { value: 'gradient', label: '渐变填充' },
  { value: 'image', label: '图片填充' }
];
const BG_DIRECTIONS = [
  { value: 'to-right', label: '从左到右' },
  { value: 'to-bottom', label: '从上到下' },
  { value: 'to-bottom-right', label: '从左上到右下' },
  { value: 'to-bottom-left', label: '从右上到左下' }
];
const OPEN_MODES = [
  { value: 'modal', label: '模态弹窗' },
  { value: 'newWindow', label: '新浏览器窗口' }
] as const;
const SIZE_MODES = [
  { value: 'default', label: '默认大小' },
  { value: 'custom', label: '自定义大小' }
];
const UNITS = [
  { value: 'px', label: 'px' },
  { value: '%', label: '%' }
];
const BORDER_SIDES = ['top', 'right', 'bottom', 'left'] as const;
const SIDE_LABELS: Record<(typeof BORDER_SIDES)[number], string> = {
  top: '上边框',
  right: '右边框',
  bottom: '下边框',
  left: '左边框'
};

/* ---------- 类型 ---------- */
type DisplayMode = 'default' | 'hidden' | 'custom';

interface BorderSide {
  enabled?: boolean;
  style?: string;
  color?: string;
  width?: number;
}

interface TitleLike {
  titleText?: {
    mode?: DisplayMode;
    fontSize?: number;
    color?: string;
    fontFamily?: string;
    textAlign?: string;
  };
  height?: { mode?: 'default' | 'custom'; value?: number };
  background?: {
    mode?: DisplayMode;
    type?: 'color' | 'gradient' | 'image';
    color?: string;
    gradientStart?: string;
    gradientEnd?: string;
    gradientDirection?: string;
    image?: string;
  };
  icon?: { mode?: DisplayMode; image?: string };
  border?: {
    enabled?: boolean;
    mode?: 'all' | 'custom';
    style?: string;
    color?: string;
    width?: number;
    top?: BorderSide;
    right?: BorderSide;
    bottom?: BorderSide;
    left?: BorderSide;
  };
  borderRadius?: { enabled?: boolean; topLeft?: number; topRight?: number; linked?: boolean };
  boxShadow?: { enabled?: boolean; color?: string; x?: number; y?: number; blur?: number };
  more?: {
    enabled?: boolean;
    text?: { content?: string; mode?: DisplayMode; fontSize?: number; color?: string };
    icon?: { mode?: DisplayMode; image?: string };
    url?: string;
    openMode?: 'modal' | 'newWindow';
    modalSize?: {
      sizeMode?: 'default' | 'custom';
      width?: number;
      widthUnit?: string;
      height?: number;
      heightUnit?: string;
    };
  };
}

/* ---------- 工具 ---------- */
const cfg = () => props.config as unknown as TitleLike;

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

/* ---------- 基础标题配置（2026-10-07 chenweihua） ---------- */
// 初始化快照，由 watch 接管同步
// eslint-disable-next-line vue/no-setup-props-reactivity-loss
const showBuiltinTitle = ref(props.config.showBuiltinTitle ?? true);
// eslint-disable-next-line vue/no-setup-props-reactivity-loss
const builtinTitleText = ref(props.config.title ?? '');
// eslint-disable-next-line vue/no-setup-props-reactivity-loss
const builtinMoreEnabled = ref(props.config.builtinMore?.enabled ?? false);
// eslint-disable-next-line vue/no-setup-props-reactivity-loss
const builtinMoreText = ref(props.config.builtinMore?.text ?? '更多');
// eslint-disable-next-line vue/no-setup-props-reactivity-loss
const builtinMoreUrl = ref(props.config.builtinMore?.url ?? '');
// eslint-disable-next-line vue/no-setup-props-reactivity-loss
const builtinMoreOpenMode = ref<'modal' | 'newWindow'>(props.config.builtinMore?.openMode ?? 'newWindow');
// eslint-disable-next-line vue/no-setup-props-reactivity-loss
const builtinModalSizeMode = ref<'default' | 'custom'>(props.config.builtinMore?.modalSize?.sizeMode ?? 'default');
// eslint-disable-next-line vue/no-setup-props-reactivity-loss
const builtinModalWidth = ref(props.config.builtinMore?.modalSize?.width ?? 800);
// eslint-disable-next-line vue/no-setup-props-reactivity-loss
const builtinModalHeight = ref(props.config.builtinMore?.modalSize?.height ?? 600);

function commitBuiltinTitle() {
  commit({ showBuiltinTitle: showBuiltinTitle.value, title: builtinTitleText.value });
}

/**
 * 2026-10-07 chenweihua
 * 标题文本实时提交：输入停顿 250ms 后落库，避免每次击键触发 setNodeProps 刷撤销栈；
 * 组件卸载时若仍有未落库的输入，立即 flush 兜底，保证改动的标题不丢失。
 */
let titleCommitTimer: ReturnType<typeof setTimeout> | null = null;
function onBuiltinTitleInput() {
  if (titleCommitTimer) clearTimeout(titleCommitTimer);
  titleCommitTimer = setTimeout(() => {
    titleCommitTimer = null;
    commitBuiltinTitle();
  }, 250);
}
/**
 * 2026-10-08 chenweihua
 * 提交更多按钮配置。必须防御 props.config.builtinMore 为 undefined 的情况，
 * 且避免从 props 快照读取（store 更新后 props 可能已过期）。
 * 2026-10-08 chenweihua：对齐旧设计器 TitleConfig.vue，补充 openMode/modalSize 提交。
 */
function commitBuiltinMore() {
  commit({
    builtinMore: {
      ...(props.config.builtinMore || {}),
      enabled: builtinMoreEnabled.value,
      text: builtinMoreText.value,
      url: builtinMoreUrl.value,
      openMode: builtinMoreOpenMode.value,
      modalSize: {
        sizeMode: builtinModalSizeMode.value,
        width: builtinModalWidth.value,
        height: builtinModalHeight.value
      }
    }
  });
}

/**
 * 2026-10-07 chenweihua
 * 更多按钮文本/链接实时提交：与标题文本同策略（停顿 250ms 落库），
 * 卸载时 flush 兜底，保证输入不丢失。
 */
let moreCommitTimer: ReturnType<typeof setTimeout> | null = null;
function onBuiltinMoreInput() {
  if (moreCommitTimer) clearTimeout(moreCommitTimer);
  moreCommitTimer = setTimeout(() => {
    moreCommitTimer = null;
    commitBuiltinMore();
  }, 250);
}
onUnmounted(() => {
  if (titleCommitTimer) {
    clearTimeout(titleCommitTimer);
    titleCommitTimer = null;
    commitBuiltinTitle();
  }
  if (moreCommitTimer) {
    clearTimeout(moreCommitTimer);
    moreCommitTimer = null;
    commitBuiltinMore();
  }
});

/* ---------- 状态 ---------- */

// 标题文字
type TextMode = DisplayMode;
const textMode = ref<TextMode>(cfg().titleText?.mode ?? 'default');
const textFontSize = ref(cfg().titleText?.fontSize ?? 14);
const textColor = ref(cfg().titleText?.color ?? '#333333');
const textFontFamily = ref(cfg().titleText?.fontFamily ?? 'system');
const textAlign = ref(cfg().titleText?.textAlign ?? 'left');
// 2026-10-08 chenweihua：颜色二级开关（默认/自定义），对齐旧设计器 titleColorMode
const textColorMode = ref<'default' | 'custom'>('default');

// 高度
const heightMode = ref(cfg().height?.mode ?? 'default');
const heightValue = ref(cfg().height?.value ?? 41);

// 背景
const bgMode = ref<DisplayMode>(cfg().background?.mode ?? 'default');
const bgType = ref(cfg().background?.type ?? 'color');
const bgColor = ref(cfg().background?.color ?? '#ffffff');
const gradStart = ref(cfg().background?.gradientStart ?? '#ffffff');
const gradEnd = ref(cfg().background?.gradientEnd ?? '#000000');
const gradDir = ref(cfg().background?.gradientDirection ?? 'to-right');
const bgImage = ref(cfg().background?.image ?? '');

// 图标
const iconMode = ref<DisplayMode>(cfg().icon?.mode ?? 'default');
const iconImage = ref(cfg().icon?.image ?? '');

// 边框：2026-10-08 chenweihua 收敛为单一 reactive 对象，模板 v-for 遍历，消除 4 份重复 ref
const borderEnabled = ref(cfg().border?.enabled ?? false);
const borderMode = ref(cfg().border?.mode ?? 'all');
const borderStyle = ref(cfg().border?.style ?? 'solid');
const borderColor = ref(cfg().border?.color ?? '#BBBBBB');
const borderWidth = ref(cfg().border?.width ?? 1);
const borderSides = reactive<Record<'top' | 'right' | 'bottom' | 'left', BorderSide>>({
  top: { enabled: true, style: 'solid', color: '#BBBBBB', width: 1, ...cfg().border?.top },
  right: { enabled: true, style: 'solid', color: '#BBBBBB', width: 1, ...cfg().border?.right },
  bottom: { enabled: true, style: 'solid', color: '#BBBBBB', width: 1, ...cfg().border?.bottom },
  left: { enabled: true, style: 'solid', color: '#BBBBBB', width: 1, ...cfg().border?.left }
});

// 圆角
const radiusEnabled = ref(cfg().borderRadius?.enabled ?? false);
const radiusTL = ref(cfg().borderRadius?.topLeft ?? 0);
const radiusTR = ref(cfg().borderRadius?.topRight ?? 0);
const radiusLinked = ref(cfg().borderRadius?.linked ?? true);

// 阴影
const shadowEnabled = ref(cfg().boxShadow?.enabled ?? false);
const shadowColor = ref(cfg().boxShadow?.color ?? 'rgba(0,0,0,0.1)');
const shadowX = ref(cfg().boxShadow?.x ?? 0);
const shadowY = ref(cfg().boxShadow?.y ?? 2);
const shadowBlur = ref(cfg().boxShadow?.blur ?? 4);

// 更多
const moreEnabled = ref(cfg().more?.enabled ?? false);
const moreTextContent = ref(cfg().more?.text?.content ?? '更多');
const moreTextMode = ref<DisplayMode>(cfg().more?.text?.mode ?? 'default');
const moreTextFontSize = ref(cfg().more?.text?.fontSize ?? 12);
const moreTextColor = ref(cfg().more?.text?.color ?? '#333333');
// 2026-10-08 chenweihua：更多文字颜色二级开关（默认/自定义），对齐旧设计器 moreTextColorMode
const moreTextColorMode = ref<'default' | 'custom'>('default');
const moreIconMode = ref<DisplayMode>(cfg().more?.icon?.mode ?? 'default');
const moreIconImage = ref(cfg().more?.icon?.image ?? '');
const moreUrl = ref(cfg().more?.url ?? '');
const moreOpenMode = ref(cfg().more?.openMode ?? 'newWindow');
const moreSizeMode = ref(cfg().more?.modalSize?.sizeMode ?? 'default');
const moreWidth = ref(cfg().more?.modalSize?.width ?? 800);
const moreWidthUnit = ref(cfg().more?.modalSize?.widthUnit ?? 'px');
const moreHeight = ref(cfg().more?.modalSize?.height ?? 600);
const moreHeightUnit = ref(cfg().more?.modalSize?.heightUnit ?? 'px');

/* ---------- 监听 props 变化回显 ---------- */
function syncText(c: TitleLike) {
  textMode.value = c.titleText?.mode ?? 'default';
  textFontSize.value = c.titleText?.fontSize ?? 14;
  textColor.value = c.titleText?.color ?? '#333333';
  textFontFamily.value = c.titleText?.fontFamily ?? 'system';
  textAlign.value = c.titleText?.textAlign ?? 'left';
}
function syncHeight(c: TitleLike) {
  heightMode.value = c.height?.mode ?? 'default';
  heightValue.value = c.height?.value ?? 41;
}
function syncBg(c: TitleLike) {
  bgMode.value = c.background?.mode ?? 'default';
  bgType.value = c.background?.type ?? 'color';
  bgColor.value = c.background?.color ?? '#ffffff';
  gradStart.value = c.background?.gradientStart ?? '#ffffff';
  gradEnd.value = c.background?.gradientEnd ?? '#000000';
  gradDir.value = c.background?.gradientDirection ?? 'to-right';
  bgImage.value = c.background?.image ?? '';
}
function syncIcon(c: TitleLike) {
  iconMode.value = c.icon?.mode ?? 'default';
  iconImage.value = c.icon?.image ?? '';
}
function syncBorder(c: TitleLike) {
  borderEnabled.value = c.border?.enabled ?? false;
  borderMode.value = c.border?.mode ?? 'all';
  borderStyle.value = c.border?.style ?? 'solid';
  borderColor.value = c.border?.color ?? '#BBBBBB';
  borderWidth.value = c.border?.width ?? 1;
  for (const side of BORDER_SIDES) {
    const src = c.border?.[side];
    const t = borderSides[side];
    t.enabled = src?.enabled ?? true;
    t.style = src?.style ?? 'solid';
    t.color = src?.color ?? '#BBBBBB';
    t.width = src?.width ?? 1;
  }
}
function syncRadius(c: TitleLike) {
  radiusEnabled.value = c.borderRadius?.enabled ?? false;
  radiusTL.value = c.borderRadius?.topLeft ?? 0;
  radiusTR.value = c.borderRadius?.topRight ?? 0;
  radiusLinked.value = c.borderRadius?.linked ?? true;
}
function syncShadow(c: TitleLike) {
  shadowEnabled.value = c.boxShadow?.enabled ?? false;
  shadowColor.value = c.boxShadow?.color ?? 'rgba(0,0,0,0.1)';
  shadowX.value = c.boxShadow?.x ?? 0;
  shadowY.value = c.boxShadow?.y ?? 2;
  shadowBlur.value = c.boxShadow?.blur ?? 4;
}
function syncMoreText(c: TitleLike) {
  moreTextContent.value = c.more?.text?.content ?? '更多';
  moreTextMode.value = c.more?.text?.mode ?? 'default';
  moreTextFontSize.value = c.more?.text?.fontSize ?? 12;
  moreTextColor.value = c.more?.text?.color ?? '#333333';
}
function syncMoreIcon(c: TitleLike) {
  moreIconMode.value = c.more?.icon?.mode ?? 'default';
  moreIconImage.value = c.more?.icon?.image ?? '';
}
function syncMoreMeta(c: TitleLike) {
  moreEnabled.value = c.more?.enabled ?? false;
  moreUrl.value = c.more?.url ?? '';
  moreOpenMode.value = c.more?.openMode ?? 'newWindow';
}
function syncMoreSize(c: TitleLike) {
  moreSizeMode.value = c.more?.modalSize?.sizeMode ?? 'default';
  moreWidth.value = c.more?.modalSize?.width ?? 800;
  moreWidthUnit.value = c.more?.modalSize?.widthUnit ?? 'px';
  moreHeight.value = c.more?.modalSize?.height ?? 600;
  moreHeightUnit.value = c.more?.modalSize?.heightUnit ?? 'px';
}
function syncMore(c: TitleLike) {
  syncMoreText(c);
  syncMoreIcon(c);
  syncMoreMeta(c);
  syncMoreSize(c);
}
function syncFromProps() {
  // 2026-10-07 chenweihua：同步基础标题配置
  showBuiltinTitle.value = props.config.showBuiltinTitle ?? true;
  builtinTitleText.value = props.config.title ?? '';
  builtinMoreEnabled.value = props.config.builtinMore?.enabled ?? false;
  builtinMoreText.value = props.config.builtinMore?.text ?? '更多';
  builtinMoreUrl.value = props.config.builtinMore?.url ?? '';
  builtinMoreOpenMode.value = props.config.builtinMore?.openMode ?? 'newWindow';
  builtinModalSizeMode.value = props.config.builtinMore?.modalSize?.sizeMode ?? 'default';
  builtinModalWidth.value = props.config.builtinMore?.modalSize?.width ?? 800;
  builtinModalHeight.value = props.config.builtinMore?.modalSize?.height ?? 600;
  const c = cfg();
  syncText(c);
  syncHeight(c);
  syncBg(c);
  syncIcon(c);
  syncBorder(c);
  syncRadius(c);
  syncShadow(c);
  syncMore(c);
}
/**
 * 2026-10-08 chenweihua
 * 刻意**不**用 watch 反向同步 props.config → 本地 ref。
 * 原因：弹窗内编辑走「本地 ref → debounce → setNodeProps」单向流；
 * 若 store 更新后反向 syncFromProps，会把用户正在输入但 debounce 未提交的字段覆盖为旧值，
 * 表现为「改了 A 配置后 B 配置回滚/消失」。
 * 初始化已由 setup 期的 ref(props.config.xxx) 完成，无需 watch 兜底。
 */

/* ---------- 提交辅助 ---------- */
function commitTitleText() {
  commit({
    titleText: {
      mode: textMode.value,
      fontSize: textFontSize.value,
      color: textColor.value,
      fontFamily: textFontFamily.value,
      textAlign: textAlign.value
    }
  });
}
function commitHeight() {
  commit({ height: { mode: heightMode.value, value: heightValue.value } });
}
function commitBg() {
  commit({
    background: {
      mode: bgMode.value,
      type: bgType.value,
      color: bgColor.value,
      gradientStart: gradStart.value,
      gradientEnd: gradEnd.value,
      gradientDirection: gradDir.value,
      image: bgImage.value
    }
  });
}
function commitIcon() {
  commit({ icon: { mode: iconMode.value, image: iconImage.value } });
}
function commitBorder() {
  commit({
    border: {
      enabled: borderEnabled.value,
      mode: borderMode.value,
      style: borderStyle.value,
      color: borderColor.value,
      width: borderWidth.value,
      top: { ...borderSides.top },
      right: { ...borderSides.right },
      bottom: { ...borderSides.bottom },
      left: { ...borderSides.left }
    }
  });
}
function commitRadius() {
  commit({
    borderRadius: {
      enabled: radiusEnabled.value,
      topLeft: radiusTL.value,
      topRight: radiusTR.value,
      linked: radiusLinked.value
    }
  });
}
function commitShadow() {
  commit({
    boxShadow: {
      enabled: shadowEnabled.value,
      color: shadowColor.value,
      x: shadowX.value,
      y: shadowY.value,
      blur: shadowBlur.value
    }
  });
}
function commitMore() {
  commit({
    more: {
      enabled: moreEnabled.value,
      text: {
        content: moreTextContent.value,
        mode: moreTextMode.value,
        fontSize: moreTextFontSize.value,
        color: moreTextColor.value
      },
      icon: { mode: moreIconMode.value, image: moreIconImage.value },
      url: moreUrl.value,
      openMode: moreOpenMode.value,
      modalSize: {
        sizeMode: moreSizeMode.value,
        width: moreWidth.value,
        widthUnit: moreWidthUnit.value,
        height: moreHeight.value,
        heightUnit: moreHeightUnit.value
      }
    }
  });
}

/* ---------- 联动 ---------- */
function onRadiusTL(v: number) {
  radiusTL.value = v;
  if (radiusLinked.value) radiusTR.value = v;
  commitRadius();
}
function onRadiusTR(v: number) {
  radiusTR.value = v;
  if (radiusLinked.value) radiusTL.value = v;
  commitRadius();
}
function toggleRadiusLink() {
  radiusLinked.value = !radiusLinked.value;
  if (radiusLinked.value) {
    const m = Math.max(radiusTL.value, radiusTR.value);
    radiusTL.value = m;
    radiusTR.value = m;
  }
  commitRadius();
}

/* ---------- 打开链接（对齐旧设计器 openMoreUrl / openBuiltinMoreUrl） ---------- */
const openMoreUrl = () => {
  const url = moreUrl.value.trim();
  if (!url) return;
  if (!/^https?:\/\//i.test(url)) {
    window.open(`http://${url}`, '_blank');
  } else {
    window.open(url, '_blank');
  }
};

const openBuiltinMoreUrl = () => {
  const url = builtinMoreUrl.value.trim();
  if (!url) return;
  if (!/^https?:\/\//i.test(url)) {
    window.open(`http://${url}`, '_blank');
  } else {
    window.open(url, '_blank');
  }
};

/* ---------- 上传 ---------- */
const bgInputRef = ref<HTMLInputElement | null>(null);
const iconInputRef = ref<HTMLInputElement | null>(null);
const moreIconInputRef = ref<HTMLInputElement | null>(null);

async function onBgUpload(e: Event) {
  const files = (e.target as HTMLInputElement).files;
  if (!files?.length) return;
  try {
    const { uploadDesignAsset } = await import('@/views/design/api/file');
    bgImage.value = await uploadDesignAsset(files[0]);
    commitBg();
  } catch {
    /* 静默失败 */
  } finally {
    (e.target as HTMLInputElement).value = '';
  }
}
async function onIconUpload(e: Event) {
  const files = (e.target as HTMLInputElement).files;
  if (!files?.length) return;
  try {
    const { uploadDesignAsset } = await import('@/views/design/api/file');
    iconImage.value = await uploadDesignAsset(files[0]);
    commitIcon();
  } catch {
    /* 静默失败 */
  } finally {
    (e.target as HTMLInputElement).value = '';
  }
}
async function onMoreIconUpload(e: Event) {
  const files = (e.target as HTMLInputElement).files;
  if (!files?.length) return;
  try {
    const { uploadDesignAsset } = await import('@/views/design/api/file');
    moreIconImage.value = await uploadDesignAsset(files[0]);
    commitMore();
  } catch {
    /* 静默失败 */
  } finally {
    (e.target as HTMLInputElement).value = '';
  }
}
</script>

<template>
  <div class="title-config title-config--single">
    <!-- 布局：100% 对齐 design/editor TitleConfig.vue —— config-row 行式（label 右对齐 70px）+ indent 层级缩进 -->
    <!-- 开启标题：总开关，控制标题栏是否渲染（新模型 showBuiltinTitle） -->
    <div class="config-row">
      <span class="config-label">开启标题：</span>
      <NSwitch v-model:value="showBuiltinTitle" @update:value="commitBuiltinTitle" />
    </div>

    <template v-if="showBuiltinTitle">
      <!-- 标题名称 -->
      <div class="config-row">
        <span class="config-label">标题：</span>
        <NInput v-model:value="builtinTitleText" placeholder="请输入标题" class="flex-1" @input="onBuiltinTitleInput" />
      </div>

      <!-- 标题文字 -->
      <div class="config-row">
        <span class="config-label">标题文字：</span>
        <NRadioGroup v-model:value="textMode" @update:value="commitTitleText">
          <NRadio v-for="opt in MODE_OPTIONS" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </NRadio>
        </NRadioGroup>
      </div>
      <template v-if="textMode === 'custom'">
        <div class="config-row indent">
          <span class="config-label">字号：</span>
          <NSelect
            v-model:value="textFontSize"
            :options="fontSizeOptions"
            class="small-select"
            @update:value="commitTitleText"
          />
        </div>
        <div class="config-row indent">
          <span class="config-label">颜色：</span>
          <NRadioGroup v-model:value="textColorMode" @update:value="commitTitleText">
            <NRadio value="default">默认</NRadio>
            <NRadio value="custom">自定义</NRadio>
          </NRadioGroup>
        </div>
        <div v-if="textColorMode === 'custom'" class="config-row indent">
          <span class="config-label"></span>
          <NColorPicker v-model:value="textColor" size="small" @update:value="commitTitleText" />
        </div>
        <!-- 新模型增强：字体 / 对齐（旧版无，保留不删） -->
        <div class="config-row indent">
          <span class="config-label">字体：</span>
          <NSelect
            v-model:value="textFontFamily"
            :options="FONT_FAMILIES"
            class="small-select"
            @update:value="commitTitleText"
          />
        </div>
        <div class="config-row indent">
          <span class="config-label">对齐：</span>
          <NRadioGroup v-model:value="textAlign" @update:value="commitTitleText">
            <NRadio v-for="opt in ALIGN_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </NRadio>
          </NRadioGroup>
        </div>
      </template>

      <!-- 高度 -->
      <div class="config-row">
        <span class="config-label">高度：</span>
        <NRadioGroup v-model:value="heightMode" @update:value="commitHeight">
          <NRadio value="default">默认</NRadio>
          <NRadio value="custom">自定义</NRadio>
        </NRadioGroup>
        <NInputNumber
          v-if="heightMode === 'custom'"
          v-model:value="heightValue"
          :min="20"
          :max="200"
          size="small"
          style="width: 100px"
          @update:value="(v: number | null) => v != null && commitHeight()"
        />
        <span v-if="heightMode === 'custom'" class="unit">px</span>
      </div>

      <!-- 背景 -->
      <div class="config-row">
        <span class="config-label">背景：</span>
        <NRadioGroup v-model:value="bgMode" @update:value="commitBg">
          <NRadio v-for="opt in MODE_OPTIONS" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </NRadio>
        </NRadioGroup>
      </div>
      <template v-if="bgMode === 'custom'">
        <div class="config-row indent">
          <span class="config-label">类型：</span>
          <NSelect v-model:value="bgType" :options="BG_TYPES" class="small-select" @update:value="commitBg" />
        </div>
        <div v-if="bgType === 'color'" class="config-row indent">
          <span class="config-label">背景颜色：</span>
          <NColorPicker v-model:value="bgColor" size="small" @update:value="commitBg" />
        </div>
        <template v-if="bgType === 'gradient'">
          <div class="config-row indent">
            <span class="config-label">起始颜色：</span>
            <NColorPicker v-model:value="gradStart" size="small" @update:value="commitBg" />
          </div>
          <div class="config-row indent">
            <span class="config-label">结束颜色：</span>
            <NColorPicker v-model:value="gradEnd" size="small" @update:value="commitBg" />
          </div>
          <div class="config-row indent">
            <span class="config-label">方向：</span>
            <NSelect v-model:value="gradDir" :options="BG_DIRECTIONS" class="small-select" @update:value="commitBg" />
          </div>
        </template>
        <div v-if="bgType === 'image'" class="config-row indent">
          <span class="config-label">图片：</span>
          <input ref="bgInputRef" type="file" accept="image/*" style="display: none" @change="onBgUpload" />
          <NButton size="small" @click="bgInputRef?.click()">上传图片</NButton>
          <img
            v-if="bgImage"
            :src="bgImage"
            alt=""
            style="width: 40px; height: 40px; margin-left: 8px; object-fit: cover"
          />
        </div>
      </template>

      <!-- 图标 -->
      <div class="config-row">
        <span class="config-label">图标：</span>
        <NRadioGroup v-model:value="iconMode" @update:value="commitIcon">
          <NRadio v-for="opt in MODE_OPTIONS" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </NRadio>
        </NRadioGroup>
      </div>
      <div v-if="iconMode === 'custom'" class="config-row indent">
        <span class="config-label">图片：</span>
        <input ref="iconInputRef" type="file" accept="image/*" style="display: none" @change="onIconUpload" />
        <NButton size="small" @click="iconInputRef?.click()">上传图片</NButton>
        <img
          v-if="iconImage"
          :src="iconImage"
          alt=""
          style="width: 40px; height: 40px; margin-left: 8px; object-fit: cover"
        />
      </div>

      <!-- 边框 -->
      <div class="config-row">
        <span class="config-label">边框：</span>
        <NCheckbox v-model:checked="borderEnabled" @update:checked="commitBorder" />
      </div>
      <template v-if="borderEnabled">
        <div class="config-row indent">
          <span class="config-label">设置方式：</span>
          <NRadioGroup v-model:value="borderMode" @update:value="commitBorder">
            <NRadio value="all">统一设置</NRadio>
            <NRadio value="custom">分别设置</NRadio>
          </NRadioGroup>
        </div>
        <!-- 统一设置 -->
        <template v-if="borderMode === 'all'">
          <div class="config-row indent">
            <span class="config-label">样式：</span>
            <NSelect
              v-model:value="borderStyle"
              :options="BORDER_STYLES"
              class="small-select"
              @update:value="commitBorder"
            />
            <NColorPicker v-model:value="borderColor" size="small" @update:value="commitBorder" />
            <NInputNumber
              v-model:value="borderWidth"
              :min="1"
              :max="10"
              size="small"
              style="width: 80px"
              @update:value="(v: number | null) => v != null && commitBorder()"
            />
            <span class="unit">px</span>
          </div>
        </template>
        <!-- 分别设置 -->
        <template v-if="borderMode === 'custom'">
          <div class="config-row indent">
            <span class="config-label">选择边：</span>
            <div class="border-selector">
              <NCheckbox v-model:checked="borderSides.top.enabled" @update:checked="commitBorder">上</NCheckbox>
              <NCheckbox v-model:checked="borderSides.right.enabled" @update:checked="commitBorder">右</NCheckbox>
              <NCheckbox v-model:checked="borderSides.bottom.enabled" @update:checked="commitBorder">下</NCheckbox>
              <NCheckbox v-model:checked="borderSides.left.enabled" @update:checked="commitBorder">左</NCheckbox>
            </div>
          </div>
          <div v-for="side in BORDER_SIDES" :key="side">
            <div v-if="borderSides[side].enabled" class="config-row indent-2">
              <span class="config-label">{{ SIDE_LABELS[side] }}：</span>
              <NSelect
                v-model:value="borderSides[side].style"
                :options="BORDER_STYLES"
                class="mini-select"
                @update:value="commitBorder"
              />
              <NColorPicker v-model:value="borderSides[side].color" size="small" @update:value="commitBorder" />
              <NInputNumber
                v-model:value="borderSides[side].width"
                :min="1"
                :max="10"
                size="small"
                style="width: 60px"
                @update:value="(v: number | null) => v != null && commitBorder()"
              />
            </div>
          </div>
        </template>
      </template>

      <!-- 圆角 -->
      <div class="config-row">
        <span class="config-label">圆角：</span>
        <NCheckbox v-model:checked="radiusEnabled" @update:checked="commitRadius" />
      </div>
      <template v-if="radiusEnabled">
        <div class="config-row title-radius-row indent">
          <span class="corner-icon">⬤</span>
          <NInputNumber
            :value="radiusTL"
            :min="0"
            :max="999"
            size="small"
            class="radius-input"
            @update:value="(v: number | null) => v != null && onRadiusTL(v)"
          />
          <span class="corner-icon">⬤</span>
          <NInputNumber
            :value="radiusTR"
            :min="0"
            :max="999"
            size="small"
            class="radius-input"
            @update:value="(v: number | null) => v != null && onRadiusTR(v)"
          />
          <NButton
            :type="radiusLinked ? 'primary' : 'default'"
            size="small"
            class="link-btn-small"
            @click="toggleRadiusLink"
          >
            <template #icon><i class="i-lucide-link-2" /></template>
          </NButton>
        </div>
      </template>

      <!-- 阴影：新模型增强（旧版无，保留） -->
      <div class="config-row">
        <span class="config-label">阴影：</span>
        <NCheckbox v-model:checked="shadowEnabled" @update:checked="commitShadow" />
      </div>
      <template v-if="shadowEnabled">
        <div class="config-row indent">
          <span class="config-label">颜色：</span>
          <NColorPicker v-model:value="shadowColor" size="small" @update:value="commitShadow" />
        </div>
        <div class="config-row indent">
          <span class="config-label">偏移：</span>
          <NInputNumber
            v-model:value="shadowX"
            size="small"
            style="width: 80px"
            @update:value="(v: number | null) => v != null && commitShadow()"
          />
          <span class="unit">X</span>
          <NInputNumber
            v-model:value="shadowY"
            size="small"
            style="width: 80px"
            @update:value="(v: number | null) => v != null && commitShadow()"
          />
          <span class="unit">Y</span>
        </div>
        <div class="config-row indent">
          <span class="config-label">模糊：</span>
          <NInputNumber
            v-model:value="shadowBlur"
            :min="0"
            size="small"
            style="width: 80px"
            @update:value="(v: number | null) => v != null && commitShadow()"
          />
          <span class="unit">px</span>
        </div>
      </template>

      <!-- 更多 -->
      <div class="config-row">
        <span class="config-label">更多：</span>
        <NCheckbox v-model:checked="moreEnabled" @update:checked="commitMore" />
      </div>
      <template v-if="moreEnabled">
        <div class="config-row indent">
          <span class="config-label">文字：</span>
          <NInput v-model:value="moreTextContent" placeholder="更多" class="flex-1" @change="commitMore" />
        </div>
        <div class="config-row indent">
          <span class="config-label">文字样式：</span>
          <NRadioGroup v-model:value="moreTextMode" @update:value="commitMore">
            <NRadio v-for="opt in MODE_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </NRadio>
          </NRadioGroup>
        </div>
        <template v-if="moreTextMode === 'custom'">
          <div class="config-row indent-2">
            <span class="config-label">字号：</span>
            <NSelect
              v-model:value="moreTextFontSize"
              :options="fontSizeOptions"
              class="small-select"
              @update:value="commitMore"
            />
          </div>
          <div class="config-row indent-2">
            <span class="config-label">颜色：</span>
            <NRadioGroup v-model:value="moreTextColorMode" @update:value="commitMore">
              <NRadio value="default">默认</NRadio>
              <NRadio value="custom">自定义</NRadio>
            </NRadioGroup>
          </div>
          <div v-if="moreTextColorMode === 'custom'" class="config-row indent-2">
            <span class="config-label"></span>
            <NColorPicker v-model:value="moreTextColor" size="small" @update:value="commitMore" />
          </div>
        </template>
        <div class="config-row indent">
          <span class="config-label">图标：</span>
          <NRadioGroup v-model:value="moreIconMode" @update:value="commitMore">
            <NRadio v-for="opt in MODE_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </NRadio>
          </NRadioGroup>
        </div>
        <div v-if="moreIconMode === 'custom'" class="config-row indent-2">
          <span class="config-label">图片：</span>
          <input ref="moreIconInputRef" type="file" accept="image/*" style="display: none" @change="onMoreIconUpload" />
          <NButton size="small" @click="moreIconInputRef?.click()">上传图片</NButton>
          <img
            v-if="moreIconImage"
            :src="moreIconImage"
            alt=""
            style="width: 40px; height: 40px; margin-left: 8px; object-fit: cover"
          />
        </div>
        <div class="config-row indent">
          <span class="config-label">链接URL：</span>
          <NInput v-model:value="moreUrl" placeholder="请输入URL" class="flex-1" @change="commitMore" />
          <NButton v-if="moreUrl" text type="primary" size="small" style="margin-left: 8px" @click="openMoreUrl">
            打开
          </NButton>
        </div>
        <div class="config-row indent">
          <span class="config-label">打开方式：</span>
          <NRadioGroup v-model:value="moreOpenMode" @update:value="commitMore">
            <NRadio value="modal">模态弹窗</NRadio>
            <NRadio value="newWindow">新浏览器窗口</NRadio>
          </NRadioGroup>
        </div>
        <template v-if="moreOpenMode === 'modal'">
          <div class="config-row indent">
            <span class="config-label">窗口大小：</span>
            <NSelect
              v-model:value="moreSizeMode"
              :options="SIZE_MODES"
              class="small-select"
              @update:value="commitMore"
            />
          </div>
          <template v-if="moreSizeMode === 'custom'">
            <div class="config-row indent-2">
              <span class="config-label">宽：</span>
              <NInputNumber
                v-model:value="moreWidth"
                :min="200"
                :max="2000"
                size="small"
                style="width: 100px"
                @update:value="(v: number | null) => v != null && commitMore()"
              />
              <NSelect v-model:value="moreWidthUnit" :options="UNITS" class="unit-select" @update:value="commitMore" />
            </div>
            <div class="config-row indent-2">
              <span class="config-label">高：</span>
              <NInputNumber
                v-model:value="moreHeight"
                :min="200"
                :max="2000"
                size="small"
                style="width: 100px"
                @update:value="(v: number | null) => v != null && commitMore()"
              />
              <NSelect v-model:value="moreHeightUnit" :options="UNITS" class="unit-select" @update:value="commitMore" />
            </div>
          </template>
        </template>
      </template>

      <!-- 内置更多按钮（旧设计器"显示内置标题→更多"区块，新模型直接平铺） -->
      <div class="config-row">
        <span class="config-label">更多按钮：</span>
        <NSwitch v-model:value="builtinMoreEnabled" @update:value="commitBuiltinMore" />
      </div>
      <template v-if="builtinMoreEnabled">
        <div class="config-row indent">
          <span class="config-label">文字：</span>
          <NInput v-model:value="builtinMoreText" placeholder="更多" class="flex-1" @input="onBuiltinMoreInput" />
        </div>
        <div class="config-row indent">
          <span class="config-label">链接URL：</span>
          <NInput v-model:value="builtinMoreUrl" placeholder="请输入URL" class="flex-1" @input="onBuiltinMoreInput" />
          <NButton
            v-if="builtinMoreUrl"
            text
            type="primary"
            size="small"
            style="margin-left: 8px"
            @click="openBuiltinMoreUrl"
          >
            打开
          </NButton>
        </div>
        <div class="config-row indent">
          <span class="config-label">打开方式：</span>
          <NRadioGroup v-model:value="builtinMoreOpenMode" @update:value="commitBuiltinMore">
            <NRadio value="modal">模态弹窗</NRadio>
            <NRadio value="newWindow">新浏览器窗口</NRadio>
          </NRadioGroup>
        </div>
        <template v-if="builtinMoreOpenMode === 'modal'">
          <div class="config-row indent">
            <span class="config-label">窗口大小：</span>
            <NSelect
              v-model:value="builtinModalSizeMode"
              :options="SIZE_MODES"
              class="small-select"
              @update:value="commitBuiltinMore"
            />
          </div>
          <template v-if="builtinModalSizeMode === 'custom'">
            <div class="config-row indent-2">
              <span class="config-label">宽：</span>
              <NInputNumber
                v-model:value="builtinModalWidth"
                :min="200"
                :max="2000"
                size="small"
                style="width: 100px"
                @update:value="(v: number | null) => v != null && commitBuiltinMore()"
              />
              <span class="unit">px</span>
            </div>
            <div class="config-row indent-2">
              <span class="config-label">高：</span>
              <NInputNumber
                v-model:value="builtinModalHeight"
                :min="200"
                :max="2000"
                size="small"
                style="width: 100px"
                @update:value="(v: number | null) => v != null && commitBuiltinMore()"
              />
              <span class="unit">px</span>
            </div>
          </template>
        </template>
      </template>
    </template>
  </div>
</template>
