<!--
  2026-10-06 chenweihua
  TitleConfigBlock — 通用标题栏高级配置块
  对齐 design/editor TitleConfig.vue 全量配置项：
    标题文字（字号/颜色/字体/对齐）/ 高度 / 背景（纯色/渐变/图片）/
    图标 / 边框（统一/四边分别）/ 圆角 / 更多链接（文字/样式/图标/URL/打开方式/弹窗尺寸）/ 阴影
  用 studio 原生控件极简实现；图片上传复用统一附件 uploadDesignAsset
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

/* ---------- 常量 ---------- */
const FONT_SIZES = [12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 26, 28, 30, 32, 36] as const;
const FONT_FAMILIES = [
  { value: 'system', label: '系统默认' },
  { value: '"Microsoft YaHei", sans-serif', label: '微软雅黑' },
  { value: '"PingFang SC", sans-serif', label: '苹方' },
  { value: '"Helvetica Neue", Arial, sans-serif', label: 'Helvetica' },
  { value: 'Georgia, serif', label: 'Georgia' }
] as const;
const ALIGN_OPTIONS = [
  { value: 'left', label: '左对齐' },
  { value: 'center', label: '居中' },
  { value: 'right', label: '右对齐' }
] as const;
const BORDER_STYLES = [
  { value: 'solid', label: '实线' },
  { value: 'dashed', label: '虚线' },
  { value: 'dotted', label: '点线' }
] as const;
const BG_DIRECTIONS = [
  { value: 'to-right', label: '从左到右' },
  { value: 'to-bottom', label: '从上到下' },
  { value: 'to-bottom-right', label: '从左上到右下' },
  { value: 'to-bottom-left', label: '从右上到左下' }
] as const;
const OPEN_MODES = [
  { value: 'newWindow', label: '新窗口' },
  { value: 'modal', label: '弹窗' }
] as const;
const SIZE_MODES = [
  { value: 'default', label: '默认' },
  { value: 'custom', label: '自定义' }
] as const;
const UNITS = [
  { value: 'px', label: 'px' },
  { value: '%', label: '%' }
] as const;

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

function commitBuiltinTitle() {
  commit({ showBuiltinTitle: showBuiltinTitle.value, title: builtinTitleText.value });
}
function commitBuiltinMore() {
  commit({
    builtinMore: {
      ...props.config.builtinMore,
      enabled: builtinMoreEnabled.value,
      text: builtinMoreText.value,
      url: builtinMoreUrl.value
    }
  });
}

/* ---------- 状态 ---------- */

// 标题文字
type TextMode = DisplayMode;
const textMode = ref<TextMode>(cfg().titleText?.mode ?? 'default');
const textFontSize = ref(cfg().titleText?.fontSize ?? 14);
const textColor = ref(cfg().titleText?.color ?? '#333333');
const textFontFamily = ref(cfg().titleText?.fontFamily ?? 'system');
const textAlign = ref(cfg().titleText?.textAlign ?? 'left');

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

// 边框
const borderEnabled = ref(cfg().border?.enabled ?? false);
const borderMode = ref(cfg().border?.mode ?? 'all');
const borderStyle = ref(cfg().border?.style ?? 'solid');
const borderColor = ref(cfg().border?.color ?? '#BBBBBB');
const borderWidth = ref(cfg().border?.width ?? 1);
const borderTop = ref<BorderSide>({ enabled: true, style: 'solid', color: '#BBBBBB', width: 1, ...cfg().border?.top });
const borderRight = ref<BorderSide>({
  enabled: true,
  style: 'solid',
  color: '#BBBBBB',
  width: 1,
  ...cfg().border?.right
});
const borderBottom = ref<BorderSide>({
  enabled: true,
  style: 'solid',
  color: '#BBBBBB',
  width: 1,
  ...cfg().border?.bottom
});
const borderLeft = ref<BorderSide>({
  enabled: true,
  style: 'solid',
  color: '#BBBBBB',
  width: 1,
  ...cfg().border?.left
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
  borderTop.value = { enabled: true, style: 'solid', color: '#BBBBBB', width: 1, ...c.border?.top };
  borderRight.value = { enabled: true, style: 'solid', color: '#BBBBBB', width: 1, ...c.border?.right };
  borderBottom.value = { enabled: true, style: 'solid', color: '#BBBBBB', width: 1, ...c.border?.bottom };
  borderLeft.value = { enabled: true, style: 'solid', color: '#BBBBBB', width: 1, ...c.border?.left };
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
watch(() => props.config, syncFromProps, { deep: true });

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
      top: borderTop.value,
      right: borderRight.value,
      bottom: borderBottom.value,
      left: borderLeft.value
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

/* ---------- 上传 ---------- */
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
  <div class="bcfg-block">
    <h4 class="bcfg-block__title">标题栏高级设置</h4>

    <!-- 2026-10-07 chenweihua：基础标题配置（从 BizSpecificPanel 迁移至此） -->
    <div class="bcfg-field bcfg-field--full">
      <label class="bcfg-check">
        <input v-model="showBuiltinTitle" type="checkbox" @change="commitBuiltinTitle" />
        <span>显示标题</span>
      </label>
    </div>
    <div v-if="showBuiltinTitle" class="bcfg-field">
      <span class="bcfg-label">标题文本</span>
      <input
        v-model="builtinTitleText"
        type="text"
        class="bcfg-input"
        placeholder="标题文本"
        @change="commitBuiltinTitle"
      />
    </div>

    <div class="bcfg-field bcfg-field--full">
      <label class="bcfg-check">
        <input v-model="builtinMoreEnabled" type="checkbox" @change="commitBuiltinMore" />
        <span>更多按钮</span>
      </label>
    </div>
    <template v-if="builtinMoreEnabled">
      <div class="bcfg-field">
        <span class="bcfg-label">按钮文本</span>
        <input
          v-model="builtinMoreText"
          type="text"
          class="bcfg-input"
          placeholder="按钮文本"
          @change="commitBuiltinMore"
        />
      </div>
      <div class="bcfg-field">
        <span class="bcfg-label">跳转链接</span>
        <input
          v-model="builtinMoreUrl"
          type="text"
          class="bcfg-input"
          placeholder="跳转链接"
          @change="commitBuiltinMore"
        />
      </div>
    </template>

    <!-- 标题文字 -->
    <div class="bcfg-field">
      <span class="bcfg-label">标题文字</span>
      <div class="bcfg-radio-group">
        <label
          v-for="opt in ['default', 'hidden', 'custom']"
          :key="opt"
          class="bcfg-radio"
          :class="{ 'is-active': textMode === opt }"
        >
          <input v-model="textMode" type="radio" :value="opt" @change="commitTitleText" />
          <span>{{ opt === 'default' ? '默认' : opt === 'hidden' ? '隐藏' : '自定义' }}</span>
        </label>
      </div>
    </div>
    <template v-if="textMode === 'custom'">
      <div class="bcfg-field">
        <span class="bcfg-label">字号</span>
        <select v-model="textFontSize" class="bcfg-select" @change="commitTitleText">
          <option v-for="s in FONT_SIZES" :key="s" :value="s">{{ s }}px</option>
        </select>
      </div>
      <div class="bcfg-field">
        <span class="bcfg-label">颜色</span>
        <input v-model="textColor" type="color" class="bcfg-color" @change="commitTitleText" />
        <span class="bcfg-color-value">{{ textColor }}</span>
      </div>
      <div class="bcfg-field">
        <span class="bcfg-label">字体</span>
        <select v-model="textFontFamily" class="bcfg-select" @change="commitTitleText">
          <option v-for="f in FONT_FAMILIES" :key="f.value" :value="f.value">{{ f.label }}</option>
        </select>
      </div>
      <div class="bcfg-field">
        <span class="bcfg-label">对齐</span>
        <div class="bcfg-radio-group">
          <label
            v-for="opt in ALIGN_OPTIONS"
            :key="opt.value"
            class="bcfg-radio"
            :class="{ 'is-active': textAlign === opt.value }"
          >
            <input v-model="textAlign" type="radio" :value="opt.value" @change="commitTitleText" />
            <span>{{ opt.label }}</span>
          </label>
        </div>
      </div>
    </template>

    <!-- 高度 -->
    <div class="bcfg-field">
      <span class="bcfg-label">高度</span>
      <div class="bcfg-radio-group">
        <label class="bcfg-radio" :class="{ 'is-active': heightMode === 'default' }">
          <input v-model="heightMode" type="radio" value="default" @change="commitHeight" />
          <span>默认</span>
        </label>
        <label class="bcfg-radio" :class="{ 'is-active': heightMode === 'custom' }">
          <input v-model="heightMode" type="radio" value="custom" @change="commitHeight" />
          <span>自定义</span>
        </label>
      </div>
      <input
        v-if="heightMode === 'custom'"
        v-model.number="heightValue"
        type="number"
        min="20"
        max="200"
        class="bcfg-input bcfg-input--xs"
        @change="commitHeight"
      />
      <span v-if="heightMode === 'custom'" class="bcfg-hint">px</span>
    </div>

    <!-- 背景 -->
    <div class="bcfg-field">
      <span class="bcfg-label">背景</span>
      <div class="bcfg-radio-group">
        <label
          v-for="opt in ['default', 'hidden', 'custom']"
          :key="opt"
          class="bcfg-radio"
          :class="{ 'is-active': bgMode === opt }"
        >
          <input v-model="bgMode" type="radio" :value="opt" @change="commitBg" />
          <span>{{ opt === 'default' ? '默认' : opt === 'hidden' ? '隐藏' : '自定义' }}</span>
        </label>
      </div>
    </div>
    <template v-if="bgMode === 'custom'">
      <div class="bcfg-field">
        <span class="bcfg-label">类型</span>
        <select v-model="bgType" class="bcfg-select" @change="commitBg">
          <option value="color">纯色</option>
          <option value="gradient">渐变</option>
          <option value="image">图片</option>
        </select>
      </div>
      <div v-if="bgType === 'color'" class="bcfg-field">
        <span class="bcfg-label">颜色</span>
        <input v-model="bgColor" type="color" class="bcfg-color" @change="commitBg" />
        <span class="bcfg-color-value">{{ bgColor }}</span>
      </div>
      <template v-if="bgType === 'gradient'">
        <div class="bcfg-field">
          <span class="bcfg-label">起始色</span>
          <input v-model="gradStart" type="color" class="bcfg-color" @change="commitBg" />
          <span class="bcfg-color-value">{{ gradStart }}</span>
        </div>
        <div class="bcfg-field">
          <span class="bcfg-label">结束色</span>
          <input v-model="gradEnd" type="color" class="bcfg-color" @change="commitBg" />
          <span class="bcfg-color-value">{{ gradEnd }}</span>
        </div>
        <div class="bcfg-field">
          <span class="bcfg-label">方向</span>
          <select v-model="gradDir" class="bcfg-select" @change="commitBg">
            <option v-for="d in BG_DIRECTIONS" :key="d.value" :value="d.value">{{ d.label }}</option>
          </select>
        </div>
      </template>
      <div v-if="bgType === 'image'" class="bcfg-field">
        <span class="bcfg-label">图片</span>
        <label class="bcfg-upload-btn">
          <input type="file" accept="image/*" class="is-hidden" @change="onBgUpload" />
          上传图片
        </label>
        <img v-if="bgImage" :src="bgImage" alt="" class="bcfg-thumb" />
      </div>
    </template>

    <!-- 图标 -->
    <div class="bcfg-field">
      <span class="bcfg-label">图标</span>
      <div class="bcfg-radio-group">
        <label
          v-for="opt in ['default', 'hidden', 'custom']"
          :key="opt"
          class="bcfg-radio"
          :class="{ 'is-active': iconMode === opt }"
        >
          <input v-model="iconMode" type="radio" :value="opt" @change="commitIcon" />
          <span>{{ opt === 'default' ? '默认' : opt === 'hidden' ? '隐藏' : '自定义' }}</span>
        </label>
      </div>
    </div>
    <div v-if="iconMode === 'custom'" class="bcfg-field">
      <span class="bcfg-label">图片</span>
      <label class="bcfg-upload-btn">
        <input type="file" accept="image/*" class="is-hidden" @change="onIconUpload" />
        上传图片
      </label>
      <img v-if="iconImage" :src="iconImage" alt="" class="bcfg-thumb" />
    </div>

    <!-- 边框 -->
    <div class="bcfg-field">
      <label class="bcfg-check">
        <input v-model="borderEnabled" type="checkbox" @change="commitBorder" />
        <span>启用边框</span>
      </label>
    </div>
    <template v-if="borderEnabled">
      <div class="bcfg-field">
        <span class="bcfg-label">设置方式</span>
        <div class="bcfg-radio-group">
          <label class="bcfg-radio" :class="{ 'is-active': borderMode === 'all' }">
            <input v-model="borderMode" type="radio" value="all" @change="commitBorder" />
            <span>统一</span>
          </label>
          <label class="bcfg-radio" :class="{ 'is-active': borderMode === 'custom' }">
            <input v-model="borderMode" type="radio" value="custom" @change="commitBorder" />
            <span>分别</span>
          </label>
        </div>
      </div>
      <!-- 统一设置 -->
      <template v-if="borderMode === 'all'">
        <div class="bcfg-field">
          <span class="bcfg-label">样式</span>
          <select v-model="borderStyle" class="bcfg-select bcfg-select--sm" @change="commitBorder">
            <option v-for="s in BORDER_STYLES" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
          <input v-model="borderColor" type="color" class="bcfg-color" @change="commitBorder" />
          <input
            v-model.number="borderWidth"
            type="number"
            min="1"
            max="10"
            class="bcfg-input bcfg-input--xs"
            @change="commitBorder"
          />
          <span class="bcfg-hint">px</span>
        </div>
      </template>
      <!-- 分别设置 -->
      <template v-if="borderMode === 'custom'">
        <div v-for="side in ['top', 'right', 'bottom', 'left'] as const" :key="side" class="bcfg-field">
          <label class="bcfg-check">
            <input
              v-model="
                (side === 'top'
                  ? borderTop
                  : side === 'right'
                    ? borderRight
                    : side === 'bottom'
                      ? borderBottom
                      : borderLeft
                ).enabled
              "
              type="checkbox"
              @change="commitBorder"
            />
            <span>{{ { top: '上', right: '右', bottom: '下', left: '左' }[side] }}边框</span>
          </label>
          <template
            v-if="
              (side === 'top'
                ? borderTop
                : side === 'right'
                  ? borderRight
                  : side === 'bottom'
                    ? borderBottom
                    : borderLeft
              ).enabled
            "
          >
            <select
              v-model="
                (side === 'top'
                  ? borderTop
                  : side === 'right'
                    ? borderRight
                    : side === 'bottom'
                      ? borderBottom
                      : borderLeft
                ).style
              "
              class="bcfg-select bcfg-select--sm"
              @change="commitBorder"
            >
              <option v-for="s in BORDER_STYLES" :key="s.value" :value="s.value">{{ s.label }}</option>
            </select>
            <input
              v-model="
                (side === 'top'
                  ? borderTop
                  : side === 'right'
                    ? borderRight
                    : side === 'bottom'
                      ? borderBottom
                      : borderLeft
                ).color
              "
              type="color"
              class="bcfg-color"
              @change="commitBorder"
            />
            <input
              v-model.number="
                (side === 'top'
                  ? borderTop
                  : side === 'right'
                    ? borderRight
                    : side === 'bottom'
                      ? borderBottom
                      : borderLeft
                ).width
              "
              type="number"
              min="1"
              max="10"
              class="bcfg-input bcfg-input--xs"
              @change="commitBorder"
            />
          </template>
        </div>
      </template>
    </template>

    <!-- 圆角 -->
    <div class="bcfg-field">
      <label class="bcfg-check">
        <input v-model="radiusEnabled" type="checkbox" @change="commitRadius" />
        <span>启用圆角</span>
      </label>
    </div>
    <template v-if="radiusEnabled">
      <div class="bcfg-field">
        <span class="bcfg-label">左上</span>
        <input
          :value="radiusTL"
          type="number"
          min="0"
          max="999"
          class="bcfg-input bcfg-input--xs"
          @input="onRadiusTL(Number(($event.target as HTMLInputElement).value))"
        />
        <span class="bcfg-label u-ml12">右上</span>
        <input
          :value="radiusTR"
          type="number"
          min="0"
          max="999"
          class="bcfg-input bcfg-input--xs"
          @input="onRadiusTR(Number(($event.target as HTMLInputElement).value))"
        />
        <button
          type="button"
          class="bcfg-link-btn"
          :class="{ active: radiusLinked }"
          title="联动"
          @click="toggleRadiusLink"
        >
          🔗
        </button>
      </div>
    </template>

    <!-- 阴影 -->
    <div class="bcfg-field">
      <label class="bcfg-check">
        <input v-model="shadowEnabled" type="checkbox" @change="commitShadow" />
        <span>启用阴影</span>
      </label>
    </div>
    <template v-if="shadowEnabled">
      <div class="bcfg-field">
        <span class="bcfg-label">颜色</span>
        <input v-model="shadowColor" type="color" class="bcfg-color" @change="commitShadow" />
      </div>
      <div class="bcfg-field">
        <span class="bcfg-label">X偏移</span>
        <input v-model.number="shadowX" type="number" class="bcfg-input bcfg-input--xs" @change="commitShadow" />
        <span class="bcfg-label u-ml12">Y偏移</span>
        <input v-model.number="shadowY" type="number" class="bcfg-input bcfg-input--xs" @change="commitShadow" />
        <span class="bcfg-label u-ml12">模糊</span>
        <input
          v-model.number="shadowBlur"
          type="number"
          min="0"
          class="bcfg-input bcfg-input--xs"
          @change="commitShadow"
        />
      </div>
    </template>

    <!-- 更多 -->
    <div class="bcfg-field">
      <label class="bcfg-check">
        <input v-model="moreEnabled" type="checkbox" @change="commitMore" />
        <span>更多按钮</span>
      </label>
    </div>
    <template v-if="moreEnabled">
      <div class="bcfg-field">
        <span class="bcfg-label">文字</span>
        <input v-model="moreTextContent" type="text" class="bcfg-input" placeholder="更多" @change="commitMore" />
      </div>
      <div class="bcfg-field">
        <span class="bcfg-label">文字样式</span>
        <div class="bcfg-radio-group">
          <label
            v-for="opt in ['default', 'hidden', 'custom']"
            :key="opt"
            class="bcfg-radio"
            :class="{ 'is-active': moreTextMode === opt }"
          >
            <input v-model="moreTextMode" type="radio" :value="opt" @change="commitMore" />
            <span>{{ opt === 'default' ? '默认' : opt === 'hidden' ? '隐藏' : '自定义' }}</span>
          </label>
        </div>
      </div>
      <template v-if="moreTextMode === 'custom'">
        <div class="bcfg-field">
          <span class="bcfg-label">字号</span>
          <select v-model="moreTextFontSize" class="bcfg-select" @change="commitMore">
            <option v-for="s in FONT_SIZES" :key="s" :value="s">{{ s }}px</option>
          </select>
        </div>
        <div class="bcfg-field">
          <span class="bcfg-label">颜色</span>
          <input v-model="moreTextColor" type="color" class="bcfg-color" @change="commitMore" />
          <span class="bcfg-color-value">{{ moreTextColor }}</span>
        </div>
      </template>
      <div class="bcfg-field">
        <span class="bcfg-label">图标</span>
        <div class="bcfg-radio-group">
          <label
            v-for="opt in ['default', 'hidden', 'custom']"
            :key="opt"
            class="bcfg-radio"
            :class="{ 'is-active': moreIconMode === opt }"
          >
            <input v-model="moreIconMode" type="radio" :value="opt" @change="commitMore" />
            <span>{{ opt === 'default' ? '默认' : opt === 'hidden' ? '隐藏' : '自定义' }}</span>
          </label>
        </div>
      </div>
      <div v-if="moreIconMode === 'custom'" class="bcfg-field">
        <span class="bcfg-label">图片</span>
        <label class="bcfg-upload-btn">
          <input type="file" accept="image/*" class="is-hidden" @change="onMoreIconUpload" />
          上传图片
        </label>
        <img v-if="moreIconImage" :src="moreIconImage" alt="" class="bcfg-thumb" />
      </div>
      <div class="bcfg-field">
        <span class="bcfg-label">链接</span>
        <input v-model="moreUrl" type="text" class="bcfg-input" placeholder="URL" @change="commitMore" />
      </div>
      <div class="bcfg-field">
        <span class="bcfg-label">打开方式</span>
        <div class="bcfg-radio-group">
          <label
            v-for="opt in OPEN_MODES"
            :key="opt.value"
            class="bcfg-radio"
            :class="{ 'is-active': moreOpenMode === opt.value }"
          >
            <input v-model="moreOpenMode" type="radio" :value="opt.value" @change="commitMore" />
            <span>{{ opt.label }}</span>
          </label>
        </div>
      </div>
      <template v-if="moreOpenMode === 'modal'">
        <div class="bcfg-field">
          <span class="bcfg-label">窗口大小</span>
          <select v-model="moreSizeMode" class="bcfg-select" @change="commitMore">
            <option v-for="s in SIZE_MODES" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
        </div>
        <template v-if="moreSizeMode === 'custom'">
          <div class="bcfg-field">
            <span class="bcfg-label">宽</span>
            <input
              v-model.number="moreWidth"
              type="number"
              min="200"
              max="2000"
              class="bcfg-input bcfg-input--sm"
              @change="commitMore"
            />
            <select v-model="moreWidthUnit" class="bcfg-select bcfg-select--sm" @change="commitMore">
              <option v-for="u in UNITS" :key="u.value" :value="u.value">{{ u.label }}</option>
            </select>
          </div>
          <div class="bcfg-field">
            <span class="bcfg-label">高</span>
            <input
              v-model.number="moreHeight"
              type="number"
              min="200"
              max="2000"
              class="bcfg-input bcfg-input--sm"
              @change="commitMore"
            />
            <select v-model="moreHeightUnit" class="bcfg-select bcfg-select--sm" @change="commitMore">
              <option v-for="u in UNITS" :key="u.value" :value="u.value">{{ u.label }}</option>
            </select>
          </div>
        </template>
      </template>
    </template>
  </div>
</template>
