<!--
  20261006-chenweihua
  PanelHeader — 统一标题栏组件
  用途：消除 30+ 组件重复复制的「标题 + 更多」结构
  契约：
    - props 进、emit 出，零副作用
    - 支持标题栏高级样式：字号/颜色/字体/对齐/高度/背景/图标/边框/圆角/阴影
    - 更多按钮按 openMode 统一处理 newWindow / modal / router
    - 无标题时不渲染空容器（v-if 控制，零 DOM 开销）
  2026-10-08 chenweihua：补齐 config 全量高级配置消费
    - titleText.mode=hidden → 隐藏标题文字；custom → 字号/颜色/字体/对齐
    - icon.mode=custom → 标题前渲染图标
    - more 高级配置（config.more）：文字样式/图标/URL/打开方式/弹窗尺寸，与内置更多按钮合并
    - border.mode=custom 时未启用的边显式 none，避免残留默认下边框
  所有新增消费均为「有配置才生效」，未传 config 的组件行为与之前完全一致。
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * PanelHeader 统一标题栏
 */

import { type CSSProperties, computed } from 'vue';
import { hasPanelTitleContent } from './panelHeader';

export interface MoreAction {
  enabled?: boolean;
  text?: string;
  url?: string;
  openMode?: 'modal' | 'newWindow' | 'router';
  /** 弹窗尺寸；widthUnit/heightUnit 为 'px' | '%'（2026-10-10 补，之前被丢弃） */
  modalSize?: { width?: number; height?: number; widthUnit?: string; heightUnit?: string };
}

/** 高级更多配置（TitleConfigBlock 的 config.more 结构） */
interface MoreCfg {
  enabled?: boolean;
  text?: { content?: string; mode?: string; fontSize?: number; color?: string };
  icon?: { mode?: string; image?: string };
  url?: string;
  openMode?: 'modal' | 'newWindow' | 'router';
  /** 弹窗尺寸；widthUnit/heightUnit 为 'px' | '%'（2026-10-10 补，之前被丢弃） */
  modalSize?: { width?: number; height?: number; widthUnit?: string; heightUnit?: string };
}

interface Props {
  title?: string;
  showTitle?: boolean;
  more?: MoreAction;
  /** 完整 config 对象，用于读取 titleText/height/background/icon/border/borderRadius/boxShadow/more */
  config?: Record<string, unknown>;
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  showTitle: true,
  more: () => ({ enabled: false }),
  config: () => ({})
});

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

/** 20261009-chenweihua：拆分复杂 computed，提升可读性和可维护性 */

/**
 * 高度样式
 *
 * 2026-10-10 chenweihua：显式声明 box-sizing:border-box。
 * 原先只设 height，而 .panel-header 有 `padding:12px 16px`，在默认 content-box 下
 * 实际渲染高度 = value + 24（+1 边框），而 BusinessContainerViewer 的 bodyHeight
 * 按 value 扣减 ⇒ 标题栏比预留高约 25px，把内容区压扁/顶出可视区
 * （配置「高度」确实写进去了，但表现是错的）。
 */
const headerHeightStyle = computed<CSSProperties>(() => {
  const cfg = props.config;
  if (!cfg) return {};
  const height = cfg.height as { mode?: string; value?: number } | undefined;
  if (height?.mode === 'custom' && height.value) {
    return {
      boxSizing: 'border-box',
      height: `${height.value}px`,
      minHeight: `${height.value}px`
    };
  }
  return {};
});

/** 背景样式 */
const headerBackgroundStyle = computed(() => {
  const cfg = props.config;
  if (!cfg) return {};
  const bg = cfg.background as
    | {
        mode?: string;
        type?: string;
        color?: string;
        gradientStart?: string;
        gradientEnd?: string;
        gradientDirection?: string;
        image?: string;
      }
    | undefined;
  if (bg?.mode !== 'custom') return {};

  const style: CSSProperties = {};
  if (bg.type === 'color' && bg.color) {
    style.background = bg.color;
  } else if (bg.type === 'gradient' && bg.gradientStart && bg.gradientEnd) {
    const dirMap: Record<string, string> = {
      'to-right': 'to right',
      'to-bottom': 'to bottom',
      'to-bottom-right': 'to bottom right',
      'to-bottom-left': 'to bottom left'
    };
    const dir = dirMap[bg.gradientDirection ?? 'to-right'] ?? 'to right';
    style.background = `linear-gradient(${dir}, ${bg.gradientStart}, ${bg.gradientEnd})`;
  } else if (bg.type === 'image' && bg.image) {
    style.background = `url(${bg.image})`;
    style.backgroundSize = 'cover';
  }
  return style;
});

/** 边框样式 */
const headerBorderStyle = computed(() => {
  const cfg = props.config;
  if (!cfg) return {};
  const border = cfg.border as
    | {
        enabled?: boolean;
        mode?: string;
        style?: string;
        color?: string;
        width?: number;
        top?: { enabled?: boolean; style?: string; color?: string; width?: number };
        right?: { enabled?: boolean; style?: string; color?: string; width?: number };
        bottom?: { enabled?: boolean; style?: string; color?: string; width?: number };
        left?: { enabled?: boolean; style?: string; color?: string; width?: number };
      }
    | undefined;
  if (!border?.enabled) return {};

  const style: CSSProperties = {};
  if (border.mode === 'all') {
    style.border = `${border.width ?? 1}px ${border.style ?? 'solid'} ${border.color ?? '#BBBBBB'}`;
  } else {
    const sides = ['top', 'right', 'bottom', 'left'] as const;
    const borderProp = {
      top: 'borderTop',
      right: 'borderRight',
      bottom: 'borderBottom',
      left: 'borderLeft'
    } as const satisfies Record<(typeof sides)[number], keyof CSSProperties>;
    for (const side of sides) {
      const sideCfg = border[side];
      style[borderProp[side]] = sideCfg?.enabled
        ? `${sideCfg.width ?? 1}px ${sideCfg.style ?? 'solid'} ${sideCfg.color ?? '#BBBBBB'}`
        : 'none';
    }
  }
  return style;
});

/** 圆角样式 */
const headerRadiusStyle = computed(() => {
  const cfg = props.config;
  if (!cfg) return {};
  const radius = cfg.borderRadius as
    | {
        enabled?: boolean;
        topLeft?: number;
        topRight?: number;
        linked?: boolean;
      }
    | undefined;
  if (!radius?.enabled) return {};

  const style: CSSProperties = {};
  if (radius.topLeft !== undefined) {
    style.borderTopLeftRadius = `${radius.topLeft}px`;
  }
  if (radius.topRight !== undefined) {
    style.borderTopRightRadius = `${radius.topRight}px`;
  }
  return style;
});

/** 阴影样式 */
const headerShadowStyle = computed(() => {
  const cfg = props.config;
  if (!cfg) return {};
  const shadow = cfg.boxShadow as
    | {
        enabled?: boolean;
        color?: string;
        x?: number;
        y?: number;
        blur?: number;
      }
    | undefined;
  if (!shadow?.enabled) return {};
  return {
    boxShadow: `${shadow.x ?? 0}px ${shadow.y ?? 2}px ${shadow.blur ?? 4}px ${shadow.color ?? 'rgba(0,0,0,0.1)'}`
  };
});

/** 合并标题栏样式 */
const headerStyle = computed<CSSProperties>(() => ({
  ...headerHeightStyle.value,
  ...headerBackgroundStyle.value,
  ...headerBorderStyle.value,
  ...headerRadiusStyle.value,
  ...headerShadowStyle.value
}));

/** 计算标题文字动态样式 */
const titleStyle = computed(() => {
  const t = props.config?.titleText as
    | {
        mode?: string;
        fontSize?: number;
        color?: string;
        fontFamily?: string;
        textAlign?: string;
      }
    | undefined;
  if (!t || t.mode !== 'custom') return {};

  const style: Record<string, string> = {};
  if (t.fontSize) style.fontSize = `${t.fontSize}px`;
  if (t.color) style.color = t.color;
  if (t.fontFamily && t.fontFamily !== 'system') style.fontFamily = t.fontFamily;
  if (t.textAlign) style.textAlign = t.textAlign;

  return style;
});

/**
 * 2026-10-10 chenweihua：标题栏总开关
 *
 * 用户反馈：「开启标题」开关关掉后，画布上的标题栏仍然显示（截图里只剩
 * 「更多 >」按钮 + 一条灰色横条），开关形同虚设。
 *
 * 根因：原先的渲染条件是 `isTitleShown || headerMore` —— 这是或关系，
 * 于是只要「更多」按钮启用（builtinMore.enabled 或 more.enabled），
 * 哪怕 showTitle=false，横条依然渲染、只是少了标题文字。
 * 设置面板里「开启标题」与「更多」是两个独立开关，用户预期前者是总开关：
 * 关掉它，整条横条（含更多按钮）都不该出现。
 *
 * 修法：显式引入 `headerVisible` —— showTitle 显式为 false 时整条不渲染；
 *未传showTitle（undefined）时保持旧行为（向后兼容，避免影响
 * 没传该prop 的历史调用方）。
 */
const headerEnabled = computed(() => props.showTitle !== false);

/** 标题图标：icon.mode=custom 时渲染图片 */
const titleIcon = computed(() => {
  const icon = props.config?.icon as { mode?: string; image?: string } | undefined;
  return icon?.mode === 'custom' ? (icon.image ?? '') : '';
});

/**
 * 标题栏里有没有可渲染的内容：标题文字非空，或配了自定义标题图标。
 *
 * 20261216-chenweihua：不加这一层就会出现「一条又高又空的灰色横条」——
 * title 为空串（Viewer 的 config.title 没填 / 高级配置把文字清空）时，
 * 旧逻辑仍认定标题该显示，于是渲染出 padding 12px 16px + 下边框的 .panel-header，
 * 里面的 h4 只有一个空 span，白占 40 多像素。
 * 只判空串还不够：全角空格之类的空白 trim 后也应视为无内容。
 */
const hasTitleContent = computed(() =>
  hasPanelTitleContent(props.title, props.config?.icon as { mode?: string; image?: string } | undefined)
);

/** 标题是否显示：总开关 + 基础开关 + 高级隐藏（titleText.mode=hidden）+ 真有内容 */
const isTitleShown = computed(() => {
  const t = props.config?.titleText as { mode?: string } | undefined;
  return headerEnabled.value && t?.mode !== 'hidden' && hasTitleContent.value;
});

/**
 * 「更多」按钮判定 —— config.more 存在时独占决定权。
 *
 * 2026-10-10 chenweihua（用户截图反馈的根因）：
 * 原逻辑是 `if (!props.more?.enabled && !adv?.enabled) return null`，
 * 即「内置 more prop（builtinMore）」与「高级 more」任一启用即显示。
 * 而面板只有一个「更多」开关，它只写 config.more；
 * 于是只要 builtinMore（或各 Viewer 的 showMore 默认 true）为真，
 * 面板取消勾选后按钮依然显示 —— 开关与画面脱钩。
 *
 * 现规则（优先级严格递减，不再是「或」）：
 *   1. config.more 存在（用户在标题 Tab 写过）→ 只看它，完全忽略 builtinMore；
 *   2. 否则回退 props.more（存量 builtinMore 契约，供未接入新面板的 Viewer 使用）。
 * 这样「唯一的开关」真的能关掉唯一的按钮。
 */
const headerMore = computed(() => {
  const adv = props.config?.more as MoreCfg | undefined;
  const source = adv ?? (props.more as MoreCfg | undefined);
  if (!source?.enabled) return null;
  return {
    text: adv?.text?.content ?? props.more?.text ?? '更多',
    url: adv?.url ?? props.more?.url ?? '',
    openMode: adv?.openMode ?? props.more?.openMode,
    modalSize: adv?.modalSize ?? props.more?.modalSize,
    textMode: adv?.text?.mode,
    textFontSize: adv?.text?.fontSize,
    textColor: adv?.text?.color,
    iconMode: adv?.icon?.mode,
    iconImage: adv?.icon?.image
  };
});

/** 整条标题栏是否渲染：总开关关闭时，连「更多」按钮一起隐藏 */
const headerVisible = computed(() => headerEnabled.value && (isTitleShown.value || Boolean(headerMore.value)));
/** 更多按钮文字：text.mode=hidden 时不渲染文字（仅图标） */
const moreText = computed(() => {
  const m = headerMore.value;
  if (!m) return '';
  return m.textMode === 'hidden' ? '' : m.text;
});

/** 更多按钮文字样式：text.mode=custom 时应用字号/颜色 */
const moreStyle = computed(() => {
  const m = headerMore.value;
  if (!m || m.textMode !== 'custom') return {};
  const style: Record<string, string> = {};
  if (m.textFontSize) style.fontSize = `${m.textFontSize}px`;
  if (m.textColor) style.color = m.textColor;
  return style;
});

/** 更多按钮图标：icon.mode=custom 时渲染图片 */
const moreIcon = computed(() => {
  const m = headerMore.value;
  return m?.iconMode === 'custom' && m.iconImage ? m.iconImage : '';
});

function handleMore() {
  const m = headerMore.value;
  if (!m) return;
  emit('more', {
    enabled: true,
    text: moreText.value,
    url: m.url,
    ...(m.openMode ? { openMode: m.openMode } : {}),
    ...(m.modalSize ? { modalSize: m.modalSize } : {})
  });
}
</script>

<template>
  <div v-if="headerVisible" class="panel-header" :style="headerStyle">
    <h4 v-if="isTitleShown" class="panel-header__title" :style="titleStyle">
      <img v-if="titleIcon" :src="titleIcon" alt="" class="panel-header__icon" />
      <span>{{ title }}</span>
    </h4>
    <button
      v-if="headerMore && headerEnabled"
      class="panel-header__more"
      type="button"
      :style="moreStyle"
      @click="handleMore"
    >
      <img v-if="moreIcon" :src="moreIcon" alt="" class="panel-header__more-icon" />
      <template v-if="moreText">{{ moreText }}</template>
      <i class="i-lucide-chevron-right" />
    </button>
  </div>
</template>

<style scoped>
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
}
.panel-header__title {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #111827;
  line-height: 1.4;
}
.panel-header__title span {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.panel-header__icon {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  object-fit: contain;
}
.panel-header__more {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  font-size: 13px;
  color: #6b7280;
  background: none;
  border: none;
  cursor: pointer;
  transition: color 0.15s;
}
.panel-header__more:hover {
  color: #2563eb;
}
.panel-header__more i {
  width: 14px;
  height: 14px;
}
.panel-header__more-icon {
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  object-fit: contain;
}
</style>
