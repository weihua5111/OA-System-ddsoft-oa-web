<script setup lang="ts">
/**
 * 文本排版（文档 10 §6.11）。选中带文案的对象才出现。
 *
 * 依赖：stores/document、selection、types/paint、commons/ColorPicker
 * 被依赖：PanelRight.vue
 * 约束：多选回显第一项，写入整批；行高内部只存倍数（面板 %/px 双模式）。
 * 有就地编辑选区时字级字段写 props.runs，否则写节点 style。
 * 20260920-chenweihua / 20260922 行高双模式 / 20260923 区间样式
 */

import { computed, ref } from 'vue';
import ColorPicker from '../commons/ColorPicker.vue';
import { resolveContrastBackground } from '../../core/contrast';
import { isShapePathType } from '../../core/shapePath';
import {
  TEXT_OVERFLOW_OPTIONS,
  type TextOverflowMode,
  resolveTextOverflow,
  textOverflowForStore
} from '../../core/text/overflow';
import {
  LINE_HEIGHT_UNITS,
  type LineHeightUnit,
  lineHeightFromDisplay,
  lineHeightToDisplay
} from '../../core/text/lineHeight';
import { DEFAULT_TEXT_FONT, missingFontFamilyHint, missingFontWeightHint } from '../../core/text/fontStack';
import {
  TEXT_SIZING_OPTIONS,
  type TextSizingMode,
  resolveTextSizing,
  textSizingForStore
} from '../../core/text/sizing';
import { useDocumentStore, useSelectionStore } from '../../stores';
import type { ComponentStyle, Paint } from '../../types/paint';
import type { ComponentType } from '../../types/schema';
import type { TokenBinding } from '../../types/token';
import { STICKY_FONT_SIZES, snapStickyFontSize } from '../../core/whiteboard/attrs';
import { readTextRuns, spanStyleInRange } from '../../core/text/runs';
import { setTextCaretRange, textCaretRange } from '../../core/text/selection';
import type { TextSpanStyle } from '../../types/textStyle';
import TokenBindField from './TokenBindField.vue';

defineOptions({ name: 'StudioTextPanel' });

const TEXTUAL = new Set(['text', 'textBoard', 'button', 'badge', 'tag', 'sticky', 'comment', 'checkbox', 'radio']);
/** 便签/白板文本：只留字号档+对齐+加粗（文档 10 §9.1 / §9.5）。20260923-chenweihua */
const BOARD_SIMPLE = new Set(['sticky', 'textBoard']);

const FONT_GROUPS: { label: string; fonts: string[] }[] = [
  { label: '系统', fonts: ['PingFang SC', 'Microsoft YaHei', 'Hiragino Sans GB', 'system-ui'] },
  { label: '中文', fonts: ['Source Han Sans SC', 'Source Han Serif SC', 'Alibaba PuHuiTi'] },
  { label: '等宽', fonts: ['JetBrains Mono', 'SF Mono', 'Menlo', 'Consolas'] },
  { label: '项目', fonts: ['Inter', 'Roboto'] }
];

const SIZE_PRESETS = [12, 14, 16, 18, 20, 24, 32, 40, 48];
const WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

const document = useDocumentStore();
const selection = useSelectionStore();
/** 行高面板单位：只影响回显/录入，存盘仍是倍数。P1-T26-09 */
const lineUnit = ref<LineHeightUnit>('%');

function isTextual(type: string, props?: Record<string, unknown>): boolean {
  if (type === 'badge') {
    const variant = props?.variant;
    return variant !== 'count' && variant !== 'dot';
  }
  // 标签文案在专属面板项列表里改
  if (type === 'tag') return false;
  return TEXTUAL.has(type) || isShapePathType(type as ComponentType);
}

/**
 * 选中节点，实例以「展开结果」为准（与 StylePanel 同一口径）。
 * 20261001-chenweihua：原实现只读 componentById，拿到的是壳节点 —— 壳的 props 里是主组件的
 * 文案，实例上改过的值在 overrides 里。而写入（setNodeProps）对实例正是写 overrides.props，
 * 于是 markStruct() 换掉 doc 触发重渲染后，:value 又按壳里的旧文案把输入框内容盖回去，
 * 表现就是「素材/组件实例的内容框打不进字」。displayById 已叠过 overrides，取不到再退回壳。
 */
const selected = computed(() => {
  const displayMap = document.displayById;
  const shellMap = document.componentById;
  const out = [];
  for (const id of selection.selectedIds) {
    const n = displayMap.get(id) ?? shellMap.get(id);
    if (n) out.push(n);
  }
  return out;
});
const first = computed(() => selected.value.find(node => isTextual(node.type, node.props)) ?? null);
const visible = computed(() => first.value !== null);
const ids = computed(() => selected.value.filter(node => isTextual(node.type, node.props)).map(node => node.id));
const style = computed(() => first.value?.style ?? {});
const whiteboardSimple = computed(() => first.value != null && BOARD_SIMPLE.has(first.value.type));
const stickySize = computed(() => snapStickyFontSize(style.value.fontSize));

/** 就地编辑非空选区：字级字段写 runs。20260923-chenweihua（P3-T39-02） */
const spanRange = computed(() => {
  const node = first.value;
  const caret = textCaretRange.value;
  if (!node || !caret || caret.nodeId !== node.id) return null;
  if (caret.end <= caret.start) return null;
  const text = typeof node.props?.text === 'string' ? node.props.text : '';
  if (caret.end > text.length) return null;
  return { start: caret.start, end: caret.end };
});
const spanStyle = computed(() => {
  const node = first.value;
  const range = spanRange.value;
  if (!node || !range) return null;
  const text = typeof node.props?.text === 'string' ? node.props.text : '';
  return spanStyleInRange(readTextRuns(node.props?.runs, text.length), text.length, range);
});
const shownFamily = computed(() => spanStyle.value?.fontFamily ?? style.value.fontFamily ?? DEFAULT_TEXT_FONT);
const shownSize = computed(() => spanStyle.value?.fontSize ?? style.value.fontSize ?? 14);
const shownWeight = computed(() => spanStyle.value?.fontWeight ?? style.value.fontWeight ?? 400);
const shownColor = computed(
  () => spanStyle.value?.color ?? style.value.textPaint?.stops[0]?.color ?? style.value.color ?? '#1e1e1e'
);
/** 渐变文字仅整段生效：runs 层只存 string 色，有选区时不提供渐变 tab。20261004-chenweihua */
const gradientAllowed = computed(() => spanRange.value === null && !whiteboardSimple.value);
const shownItalic = computed(() => (spanStyle.value?.fontStyle ?? style.value.fontStyle ?? 'normal') === 'italic');
const shownDecoration = computed(() => spanStyle.value?.textDecoration ?? style.value.textDecoration ?? 'none');
const shownHref = computed(() => spanStyle.value?.href ?? '');
const namedStyles = computed(() => document.textStyles());
const boundTextStyleId = computed(() => {
  const id = first.value?.props?.textStyleId;
  return typeof id === 'string' ? id : '';
});
/** 便签/白板文本简化态混合回显。20260923-chenweihua */
const boardTextual = computed(() => selected.value.filter(n => BOARD_SIMPLE.has(n.type) && isTextual(n.type, n.props)));
const stickySizeMixed = computed(() => {
  const list = boardTextual.value;
  if (list.length <= 1) return false;
  const a = snapStickyFontSize(list[0]?.style?.fontSize);
  for (let i = 1; i < list.length; i += 1) {
    if (snapStickyFontSize(list[i]?.style?.fontSize) !== a) return true;
  }
  return false;
});
const boardAlign = computed(() => style.value.textAlign ?? 'left');
const boardAlignMixed = computed(() => {
  const list = boardTextual.value;
  if (list.length <= 1) return false;
  const a = list[0]?.style?.textAlign ?? 'left';
  for (let i = 1; i < list.length; i += 1) {
    if ((list[i]?.style?.textAlign ?? 'left') !== a) return true;
  }
  return false;
});
const boardBold = computed(() => (style.value.fontWeight ?? 400) >= 600);
const boardBoldMixed = computed(() => {
  const list = boardTextual.value;
  if (list.length <= 1) return false;
  const a = (list[0]?.style?.fontWeight ?? 400) >= 600;
  for (let i = 1; i < list.length; i += 1) {
    if ((list[i]?.style?.fontWeight ?? 400) >= 600 !== a) return true;
  }
  return false;
});

/**
 * 文字色对比底：节点填充 → 父级填充 → 页面背景（P1-T27-05）。
 * 填充与文字同色时（部分形状 onColor 会同步）跳过填充，避免永远 1:1。
 * 20260922-chenweihua
 */
const contrastAgainst = computed(() => {
  const text = (style.value.color ?? '#1e1e1e').toLowerCase();
  const fill = style.value.fill;
  const fillColor = fill?.type === 'solid' && fill.color && fill.color.toLowerCase() !== text ? fill.color : null;
  const parentId = first.value?.parentId;
  const parentFill = parentId ? document.componentById.get(parentId)?.style?.fill : undefined;
  const parentFillColor = parentFill?.type === 'solid' ? parentFill.color : null;
  return resolveContrastBackground({
    fillColor,
    parentFillColor,
    pageBackground: document.effectiveBackground
  });
});

const editingContent = ref(false);

const nodeText = computed(() => {
  // 20261001-chenweihua：普通节点是就地改写（markStruct 后拿到的还是同一个对象引用），
  // 不读 version 这个 computed 不会失效，输入框会被缓存的旧文案盖回去 —— 读一下保证失效重算。
  void document.version;
  const node = first.value;
  const text = node?.props?.text ?? node?.props?.placeholder ?? node?.props?.title;
  const value = typeof text === 'string' ? text : '';
  const placeholder = node?.type === 'text' && (value === '' || value === '文本内容' || value === '文字内容');
  // 未输入时面板也显示占位；焦点在内容框里时不带出这几个字。20260920-chenweihua
  if (placeholder) return editingContent.value ? '' : '文字内容';
  return value;
});

const baseline = computed(() => {
  const value = first.value?.props?.baseline;
  return value === 'super' || value === 'sub' ? value : 'none';
});

const lineShown = computed(() =>
  lineHeightToDisplay(style.value.lineHeight, lineUnit.value, style.value.fontSize ?? 14)
);

/** 回显归一后的溢出模式（旧 clip → wrap） */
const overflowMode = computed(() => resolveTextOverflow(style.value.textOverflow));

function onOverflow(event: Event) {
  const raw = (event.target as HTMLSelectElement).value as TextOverflowMode;
  patchStyle({ textOverflow: textOverflowForStore(raw) });
}

const familyHint = computed(() => missingFontFamilyHint(style.value.fontFamily ?? DEFAULT_TEXT_FONT));

const weightHint = computed(() =>
  missingFontWeightHint(style.value.fontFamily ?? DEFAULT_TEXT_FONT, style.value.fontWeight ?? 400)
);

function boundToken(field: keyof TokenBinding): string {
  return first.value?.tokenBindings?.[field] ?? '';
}

function patchStyle(patch: Partial<ComponentStyle>) {
  if (ids.value.length === 0) return;
  document.setNodeStyle(ids.value, patch);
}

/** 有选区则叠 runs；否则写节点 style。20260923-chenweihua */
function patchSpanOrStyle(patch: TextSpanStyle) {
  const range = spanRange.value;
  const node = first.value;
  if (range && node) {
    document.setNodeTextRunStyle([node.id], range, patch);
    return;
  }
  const stylePatch: Partial<ComponentStyle> = {};
  if (patch.fontFamily !== undefined) stylePatch.fontFamily = patch.fontFamily;
  if (patch.fontSize !== undefined) stylePatch.fontSize = patch.fontSize;
  if (patch.fontWeight !== undefined) stylePatch.fontWeight = patch.fontWeight;
  if (patch.fontStyle !== undefined) stylePatch.fontStyle = patch.fontStyle;
  if (patch.color !== undefined) stylePatch.color = patch.color;
  if (patch.textDecoration !== undefined) stylePatch.textDecoration = patch.textDecoration;
  if (patch.letterSpacing !== undefined) stylePatch.letterSpacing = patch.letterSpacing;
  if (Object.keys(stylePatch).length) patchStyle(stylePatch);
}

function onTextFocus() {
  editingContent.value = true;
}

function onText(event: Event) {
  if (ids.value.length === 0) return;
  const el = event.target as HTMLTextAreaElement;
  document.setNodeProps(ids.value, { text: el.value });
  const node = first.value;
  if (node) setTextCaretRange(node.id, el.selectionStart ?? 0, el.selectionEnd ?? 0);
}

function onTextSelect(event: Event) {
  const node = first.value;
  if (!node) return;
  const el = event.target as HTMLTextAreaElement;
  setTextCaretRange(node.id, el.selectionStart ?? 0, el.selectionEnd ?? 0);
}

function onTextBlur(event: Event) {
  editingContent.value = false;
  if (ids.value.length === 0 || first.value?.type !== 'text') return;
  if ((event.target as HTMLTextAreaElement).value !== '') return;
  document.setNodeProps(ids.value, { text: '文字内容' });
}

function onColor(color: string) {
  const fill = style.value.fill;
  if (spanRange.value) {
    patchSpanOrStyle({ color });
    return;
  }
  const patch: Partial<ComponentStyle> = { color };
  if (fill?.type === 'solid') patch.fill = { ...fill, color };
  // 手改纯色色号 = 放弃渐变。setNodeStyle 的 withoutUndefined 会过滤 undefined，
  // 清除用 null；渲染层 `if (style.textPaint)` 对 null 同样 falsy。20261004-chenweihua
  if (style.value.textPaint) patch.textPaint = null;
  patchStyle(patch);
}

/**
 * 渐变文字（方案 B，20261004-chenweihua）。双写降级：textPaint 存渐变，
 * color 同步首色标色供 canvas2d / 导出等不支持文字渐变的链路读取。
 */
function onTextPaint(paint: Extract<Paint, { type: 'linear' | 'radial' }> | null) {
  if (spanRange.value) return;
  if (!paint) {
    patchStyle({ textPaint: null, color: style.value.textPaint?.stops[0]?.color ?? style.value.color ?? '#1e1e1e' });
    return;
  }
  const patch: Partial<ComponentStyle> = { textPaint: paint, color: paint.stops[0]?.color ?? '#1e1e1e' };
  const fill = style.value.fill;
  if (fill?.type === 'solid') patch.fill = { ...fill, color: patch.color as string };
  patchStyle(patch);
}

function onSize(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value)) return;
  patchSpanOrStyle({ fontSize: Math.min(500, Math.max(1, value)) });
}

function onWeight(event: Event) {
  const value = Number((event.target as HTMLSelectElement).value);
  if (!Number.isFinite(value)) return;
  patchSpanOrStyle({ fontWeight: value });
}

function toggleBold() {
  const current = shownWeight.value;
  patchSpanOrStyle({ fontWeight: current >= 600 ? 400 : 700 });
}

function toggleItalic() {
  patchSpanOrStyle({ fontStyle: shownItalic.value ? 'normal' : 'italic' });
}

function toggleDecoration(kind: 'underline' | 'line-through') {
  const current = shownDecoration.value;
  patchSpanOrStyle({ textDecoration: current === kind ? 'none' : kind });
}

function onHref(event: Event) {
  const range = spanRange.value;
  const node = first.value;
  if (!range || !node) return;
  const href = (event.target as HTMLInputElement).value.trim();
  if (href) document.setNodeTextRunStyle([node.id], range, { href });
  else document.setNodeTextRunStyle([node.id], range, {}, { clearKeys: ['href'] });
}

function onNamedStyle(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  if (!ids.value.length) return;
  if (!value) {
    document.detachTextStyle(ids.value);
    return;
  }
  document.applyTextStyle(ids.value, value);
}

function onCreateNamedStyle() {
  if (!ids.value.length) return;
  document.createTextStyleFromNodes(ids.value);
}

function cycleBaseline() {
  const next = baseline.value === 'none' ? 'super' : baseline.value === 'super' ? 'sub' : 'none';
  document.setNodeProps(ids.value, { baseline: next });
}

function onLine(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value)) return;
  patchStyle({
    lineHeight: lineHeightFromDisplay(value, lineUnit.value, style.value.fontSize ?? 14)
  });
}

function onTrack(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value)) return;
  patchStyle({ letterSpacing: Math.min(50, Math.max(-10, value)) });
}

function onParagraph(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value)) return;
  patchStyle({ paragraphSpacing: Math.min(200, Math.max(0, value)) });
}

function setSizing(mode: TextSizingMode) {
  if (ids.value.length === 0) return;
  document.setLayoutFields(ids.value, textSizingForStore(mode));
}

const sizingMode = computed(() => resolveTextSizing(first.value?.sizeH, first.value?.sizeV));
/** 单选/复选文案在选项列表里改，这里不重复「内容」。20260922-chenweihua */
const showContent = computed(() => {
  const type = first.value?.type;
  return type !== 'checkbox' && type !== 'radio' && type !== 'tag';
});
</script>

<template>
  <div v-if="visible" class="studio-text-panel">
    <h4 class="studio-group__title">文本</h4>
    <div v-if="showContent" class="studio-prop">
      <span class="studio-prop__label">内容</span>
      <div class="studio-prop__body">
        <textarea
          class="studio-input studio-text-content"
          rows="3"
          :value="nodeText"
          @focus="onTextFocus"
          @input="onText"
          @select="onTextSelect"
          @keyup="onTextSelect"
          @mouseup="onTextSelect"
          @blur="onTextBlur"
        />
      </div>
    </div>
    <div v-if="!whiteboardSimple" class="studio-prop">
      <span class="studio-prop__label">字体</span>
      <div class="studio-prop__body">
        <select
          class="studio-select"
          :value="shownFamily"
          @change="patchSpanOrStyle({ fontFamily: ($event.target as HTMLSelectElement).value })"
        >
          <optgroup v-for="group in FONT_GROUPS" :key="group.label" :label="group.label">
            <option v-for="font in group.fonts" :key="font" :value="font" :style="{ fontFamily: font }">
              {{ font }}
            </option>
          </optgroup>
        </select>
        <select class="studio-select" :value="shownSize" @change="onSize">
          <option v-for="size in SIZE_PRESETS" :key="size" :value="size">{{ size }}</option>
        </select>
      </div>
    </div>
    <p v-if="familyHint && !whiteboardSimple" class="studio-panel__hint">{{ familyHint }}</p>
    <p v-if="spanRange" class="studio-panel__hint">已选 {{ spanRange.end - spanRange.start }} 字，改动只作用于选区。</p>
    <div v-if="!whiteboardSimple" class="studio-prop">
      <span class="studio-prop__label">样式</span>
      <div class="studio-prop__body">
        <select class="studio-select" :value="boundTextStyleId" @change="onNamedStyle">
          <option value="">无</option>
          <option v-for="item in namedStyles" :key="item.id" :value="item.id">{{ item.name }}</option>
        </select>
        <button type="button" class="studio-chip" title="用当前外观新建文本样式" @click="onCreateNamedStyle">+</button>
      </div>
    </div>
    <template v-if="whiteboardSimple">
      <!--
        便签/白板文本：字号档 + 对齐 + 加粗同处一行，且不显示左侧标签 —— 三组都是短词/图标按钮，
        单行更省纵向空间也更像一组；空 label 仅作占位，保证控制列与下方「变量 / 颜色」对齐。
      -->
      <div class="studio-prop">
        <span class="studio-prop__label" aria-hidden="true"></span>
        <div class="studio-prop__body studio-btn-row">
          <button
            v-for="size in STICKY_FONT_SIZES"
            :key="size"
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !stickySizeMixed && stickySize === size }"
            :aria-pressed="!stickySizeMixed && stickySize === size"
            @click="patchStyle({ fontSize: size })"
          >
            {{ size === 12 ? '小' : size === 14 ? '中' : '大' }}
          </button>
          <span v-if="stickySizeMixed" class="studio-panel__hint">混合</span>
          <button
            type="button"
            class="studio-icon-btn"
            :class="{ 'is-active': !boardAlignMixed && boardAlign === 'left' }"
            :aria-pressed="!boardAlignMixed && boardAlign === 'left'"
            title="左对齐"
            @click="patchStyle({ textAlign: 'left' })"
          >
            <span class="i-lucide-align-left" />
          </button>
          <button
            type="button"
            class="studio-icon-btn"
            :class="{ 'is-active': !boardAlignMixed && boardAlign === 'center' }"
            :aria-pressed="!boardAlignMixed && boardAlign === 'center'"
            title="居中"
            @click="patchStyle({ textAlign: 'center' })"
          >
            <span class="i-lucide-align-center" />
          </button>
          <span v-if="boardAlignMixed" class="studio-panel__hint">混合</span>
          <button
            type="button"
            class="studio-icon-btn"
            :class="{ 'is-active': !boardBoldMixed && boardBold }"
            :aria-pressed="!boardBoldMixed && boardBold"
            title="加粗"
            @click="toggleBold"
          >
            <span class="i-lucide-bold" />
          </button>
        </div>
      </div>
    </template>
    <div v-else class="studio-prop">
      <span class="studio-prop__label">字号</span>
      <div class="studio-prop__body">
        <input
          class="studio-input studio-input--num"
          type="number"
          min="1"
          max="500"
          :value="shownSize"
          @input="onSize"
        />
      </div>
    </div>
    <TokenBindField field="textTokenId" />
    <ColorPicker
      v-if="!boundToken('textTokenId')"
      label="颜色"
      :allow-gradient="gradientAllowed"
      :model-value="shownColor"
      :paint="style.textPaint"
      :contrast-against="contrastAgainst"
      @update:model-value="onColor"
      @update:paint="onTextPaint"
    />
    <div v-if="!whiteboardSimple" class="studio-prop">
      <span class="studio-prop__label">字重</span>
      <div class="studio-prop__body">
        <select class="studio-select" :value="shownWeight" @change="onWeight">
          <option v-for="weight in WEIGHTS" :key="weight" :value="weight">{{ weight }}</option>
        </select>
      </div>
    </div>
    <p v-if="weightHint" class="studio-panel__hint">{{ weightHint }}</p>
    <div v-if="!whiteboardSimple" class="studio-btn-row">
      <button
        type="button"
        class="studio-icon-btn"
        :class="{ 'is-active': shownWeight >= 600 }"
        title="加粗"
        @click="toggleBold"
      >
        <span class="i-lucide-bold" />
      </button>
      <button
        type="button"
        class="studio-icon-btn"
        :class="{ 'is-active': shownItalic }"
        :aria-pressed="shownItalic"
        title="斜体"
        @click="toggleItalic"
      >
        <span class="i-lucide-italic" />
      </button>
      <button
        type="button"
        class="studio-icon-btn"
        :class="{ 'is-active': shownDecoration === 'underline' }"
        :aria-pressed="shownDecoration === 'underline'"
        title="下划线"
        @click="toggleDecoration('underline')"
      >
        <span class="i-lucide-underline" />
      </button>
      <button
        type="button"
        class="studio-icon-btn"
        :class="{ 'is-active': shownDecoration === 'line-through' }"
        :aria-pressed="shownDecoration === 'line-through'"
        title="删除线"
        @click="toggleDecoration('line-through')"
      >
        <span class="i-lucide-strikethrough" />
      </button>
      <button
        type="button"
        class="studio-icon-btn"
        :class="{ 'is-active': baseline !== 'none' }"
        :aria-pressed="baseline !== 'none'"
        :title="baseline === 'sub' ? '下标' : '上标'"
        @click="cycleBaseline"
      >
        {{ baseline === 'sub' ? 'A₂' : 'A²' }}
      </button>
    </div>
    <div v-if="spanRange && !whiteboardSimple" class="studio-prop">
      <span class="studio-prop__label">链接</span>
      <div class="studio-prop__body">
        <input class="studio-input" type="url" placeholder="https://" :value="shownHref" @change="onHref" />
      </div>
    </div>
    <div v-if="!whiteboardSimple" class="studio-prop">
      <span class="studio-prop__label">大小写</span>
      <div class="studio-prop__body">
        <select
          class="studio-select"
          :value="style.textCase ?? 'none'"
          @change="patchStyle({ textCase: ($event.target as HTMLSelectElement).value as ComponentStyle['textCase'] })"
        >
          <option value="none">无</option>
          <option value="upper">大写</option>
          <option value="lower">小写</option>
          <option value="title">首字母大写</option>
        </select>
      </div>
    </div>
    <div v-if="!whiteboardSimple" class="studio-prop">
      <span class="studio-prop__label">溢出</span>
      <div class="studio-prop__body">
        <select class="studio-select" :value="overflowMode" @change="onOverflow">
          <option v-for="opt in TEXT_OVERFLOW_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
      </div>
    </div>
    <div v-if="!whiteboardSimple" class="studio-prop">
      <span class="studio-prop__label">对齐</span>
      <div class="studio-prop__body studio-btn-row">
        <button
          v-for="item in ['left', 'center', 'right', 'justify'] as const"
          :key="item"
          type="button"
          class="studio-icon-btn"
          :class="{ 'is-active': (style.textAlign ?? 'center') === item }"
          :aria-pressed="(style.textAlign ?? 'center') === item"
          @click="patchStyle({ textAlign: item })"
        >
          <span
            :class="
              item === 'left'
                ? 'i-lucide-align-left'
                : item === 'center'
                  ? 'i-lucide-align-center'
                  : item === 'right'
                    ? 'i-lucide-align-right'
                    : 'i-lucide-align-justify'
            "
          />
        </button>
      </div>
    </div>
    <div v-if="!whiteboardSimple" class="studio-prop">
      <span class="studio-prop__label">垂直</span>
      <div class="studio-prop__body studio-btn-row">
        <button
          type="button"
          class="studio-icon-btn"
          :class="{ 'is-active': (style.vAlign ?? 'middle') === 'top' }"
          :aria-pressed="(style.vAlign ?? 'middle') === 'top'"
          @click="patchStyle({ vAlign: 'top' })"
        >
          上
        </button>
        <button
          type="button"
          class="studio-icon-btn"
          :class="{ 'is-active': (style.vAlign ?? 'middle') === 'middle' }"
          :aria-pressed="(style.vAlign ?? 'middle') === 'middle'"
          @click="patchStyle({ vAlign: 'middle' })"
        >
          中
        </button>
        <button
          type="button"
          class="studio-icon-btn"
          :class="{ 'is-active': style.vAlign === 'bottom' }"
          :aria-pressed="style.vAlign === 'bottom'"
          @click="patchStyle({ vAlign: 'bottom' })"
        >
          下
        </button>
      </div>
    </div>
    <div v-if="!whiteboardSimple" class="studio-prop">
      <span class="studio-prop__label">行高</span>
      <div class="studio-prop__body">
        <input
          class="studio-input studio-input--num"
          type="number"
          :step="lineUnit === '%' ? 1 : 0.1"
          :value="lineShown"
          @input="onLine"
        />
        <select
          class="studio-select"
          :value="lineUnit"
          @change="lineUnit = ($event.target as HTMLSelectElement).value as LineHeightUnit"
        >
          <option v-for="u in LINE_HEIGHT_UNITS" :key="u.value" :value="u.value">{{ u.label }}</option>
        </select>
      </div>
    </div>
    <p v-if="(style.lineHeight ?? 1.5) < 1" class="studio-panel__hint">行高小于 1 时行间会重叠。</p>
    <div v-if="!whiteboardSimple" class="studio-prop">
      <span class="studio-prop__label">字距</span>
      <div class="studio-prop__body">
        <input
          class="studio-input studio-input--num"
          type="number"
          min="-10"
          max="50"
          :value="style.letterSpacing ?? 0"
          @input="onTrack"
        />
      </div>
    </div>
    <div v-if="!whiteboardSimple" class="studio-prop">
      <span class="studio-prop__label">段落</span>
      <div class="studio-prop__body">
        <input
          class="studio-input studio-input--num"
          type="number"
          min="0"
          max="200"
          :value="style.paragraphSpacing ?? 0"
          @input="onParagraph"
        />
      </div>
    </div>
    <div v-if="!whiteboardSimple" class="studio-btn-row">
      <button
        v-for="opt in TEXT_SIZING_OPTIONS"
        :key="opt.value"
        type="button"
        class="studio-chip"
        :class="{ 'is-active': sizingMode === opt.value }"
        :aria-pressed="sizingMode === opt.value"
        @click="setSizing(opt.value)"
      >
        {{ opt.label }}
      </button>
    </div>
  </div>
</template>
