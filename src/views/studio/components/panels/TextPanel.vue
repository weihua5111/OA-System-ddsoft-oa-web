<script setup lang="ts">
/**
 * 文本排版（文档 10 §6.11）。选中带文案的对象才出现。
 *
 * 依赖：stores/document、selection、types/paint、commons/ColorPicker
 * 被依赖：PanelRight.vue
 * 约束：多选回显第一项，写入整批；行高内部只存倍数。
 * 20260920-chenweihua
 */

import { computed, ref } from 'vue';
import ColorPicker from '../commons/ColorPicker.vue';
import { isShapePathType } from '../../core/shapePath';
import {
  TEXT_OVERFLOW_OPTIONS,
  resolveTextOverflow,
  textOverflowForStore,
  type TextOverflowMode
} from '../../core/text/overflow';
import { useDocumentStore, useSelectionStore } from '../../stores';
import type { ComponentStyle } from '../../types/paint';
import type { ComponentType } from '../../types/schema';
import type { TokenBinding } from '../../types/token';
import TokenBindField from './TokenBindField.vue';

defineOptions({ name: 'StudioTextPanel' });

const TEXTUAL = new Set(['text', 'button', 'badge', 'tag', 'sticky', 'comment', 'checkbox', 'radio']);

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
const lineUnit = ref<'x' | 'px'>('x');

function isTextual(type: string, props?: Record<string, unknown>): boolean {
  if (type === 'badge') {
    const variant = props?.variant;
    return variant !== 'count' && variant !== 'dot';
  }
  // 标签文案在专属面板项列表里改
  if (type === 'tag') return false;
  return TEXTUAL.has(type) || isShapePathType(type as ComponentType);
}

const selected = computed(() => document.orderedComponents.filter(node => selection.isSelected(node.id)));
const first = computed(() => selected.value.find(node => isTextual(node.type, node.props)) ?? null);
const visible = computed(() => first.value !== null);
const ids = computed(() => selected.value.filter(node => isTextual(node.type, node.props)).map(node => node.id));
const style = computed(() => first.value?.style ?? {});

const editingContent = ref(false);

const nodeText = computed(() => {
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

const lineShown = computed(() => {
  const ratio = style.value.lineHeight ?? 1.5;
  if (lineUnit.value === 'x') return ratio;
  const size = style.value.fontSize ?? 14;
  return Math.round(ratio * size * 10) / 10;
});

/** 回显归一后的溢出模式（旧 clip → wrap） */
const overflowMode = computed(() => resolveTextOverflow(style.value.textOverflow));

function onOverflow(event: Event) {
  const raw = (event.target as HTMLSelectElement).value as TextOverflowMode;
  patchStyle({ textOverflow: textOverflowForStore(raw) });
}

const weightHint = computed(() => {
  const family = style.value.fontFamily ?? 'PingFang SC';
  const weight = style.value.fontWeight ?? 400;
  if (typeof document === 'undefined' || !globalThis.document?.fonts?.check) return '';
  const ok = globalThis.document.fonts.check(`${weight} 16px "${family}"`);
  return ok ? '' : '当前字体可能没有这个字重，浏览器会就近回退。';
});

function boundToken(field: keyof TokenBinding): string {
  return first.value?.tokenBindings?.[field] ?? '';
}

function patchStyle(patch: Partial<ComponentStyle>) {
  if (ids.value.length === 0) return;
  document.setNodeStyle(ids.value, patch);
}

function onTextFocus() {
  editingContent.value = true;
}

function onText(event: Event) {
  if (ids.value.length === 0) return;
  document.setNodeProps(ids.value, { text: (event.target as HTMLTextAreaElement).value });
}

function onTextBlur(event: Event) {
  editingContent.value = false;
  if (ids.value.length === 0 || first.value?.type !== 'text') return;
  if ((event.target as HTMLTextAreaElement).value !== '') return;
  document.setNodeProps(ids.value, { text: '文字内容' });
}

function onColor(color: string) {
  const fill = style.value.fill;
  const patch: Partial<ComponentStyle> = { color };
  if (fill?.type === 'solid') patch.fill = { ...fill, color };
  patchStyle(patch);
}

function onSize(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value)) return;
  patchStyle({ fontSize: Math.min(500, Math.max(1, value)) });
}

function onWeight(event: Event) {
  const value = Number((event.target as HTMLSelectElement).value);
  if (!Number.isFinite(value)) return;
  patchStyle({ fontWeight: value });
}

function toggleBold() {
  const current = style.value.fontWeight ?? 400;
  patchStyle({ fontWeight: current >= 600 ? 400 : 700 });
}

function toggleItalic() {
  patchStyle({ fontStyle: (style.value.fontStyle ?? 'normal') === 'italic' ? 'normal' : 'italic' });
}

function toggleDecoration(kind: 'underline' | 'line-through') {
  const current = style.value.textDecoration ?? 'none';
  patchStyle({ textDecoration: current === kind ? 'none' : kind });
}

function cycleBaseline() {
  const next = baseline.value === 'none' ? 'super' : baseline.value === 'super' ? 'sub' : 'none';
  document.setNodeProps(ids.value, { baseline: next });
}

function onLine(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value)) return;
  let ratio = value;
  if (lineUnit.value === 'px') {
    const size = style.value.fontSize ?? 14;
    ratio = size > 0 ? value / size : value;
  }
  patchStyle({ lineHeight: Math.min(10, Math.max(0.5, ratio)) });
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

function setSizing(mode: 'hug-w' | 'hug-h' | 'fixed') {
  if (ids.value.length === 0) return;
  if (mode === 'hug-w') document.setLayoutFields(ids.value, { sizeH: 'hug', sizeV: 'fixed' });
  else if (mode === 'hug-h') document.setLayoutFields(ids.value, { sizeH: 'fixed', sizeV: 'hug' });
  else document.setLayoutFields(ids.value, { sizeH: 'fixed', sizeV: 'fixed' });
}

const sizeH = computed(() => first.value?.sizeH ?? 'fixed');
const sizeV = computed(() => first.value?.sizeV ?? 'fixed');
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
          @blur="onTextBlur"
        />
      </div>
    </div>
    <div class="studio-prop">
      <span class="studio-prop__label">字体</span>
      <div class="studio-prop__body">
        <select
          class="studio-select"
          :value="style.fontFamily ?? 'PingFang SC'"
          @change="patchStyle({ fontFamily: ($event.target as HTMLSelectElement).value })"
        >
          <optgroup v-for="group in FONT_GROUPS" :key="group.label" :label="group.label">
            <option v-for="font in group.fonts" :key="font" :value="font" :style="{ fontFamily: font }">
              {{ font }}
            </option>
          </optgroup>
        </select>
        <select class="studio-select" :value="style.fontSize ?? 14" @change="onSize">
          <option v-for="size in SIZE_PRESETS" :key="size" :value="size">{{ size }}</option>
        </select>
      </div>
    </div>
    <div class="studio-prop">
      <span class="studio-prop__label">字号</span>
      <div class="studio-prop__body">
        <input
          class="studio-input studio-input--num"
          type="number"
          min="1"
          max="500"
          :value="style.fontSize ?? 14"
          @input="onSize"
        />
      </div>
    </div>
    <TokenBindField field="textTokenId" />
    <div v-if="!boundToken('textTokenId')" class="studio-prop">
      <span class="studio-prop__label">颜色</span>
      <div class="studio-prop__body">
        <ColorPicker label="" :model-value="style.color ?? '#1e1e1e'" @update:model-value="onColor" />
      </div>
    </div>
    <div class="studio-prop">
      <span class="studio-prop__label">字重</span>
      <div class="studio-prop__body">
        <select class="studio-select" :value="style.fontWeight ?? 400" @change="onWeight">
          <option v-for="weight in WEIGHTS" :key="weight" :value="weight">{{ weight }}</option>
        </select>
      </div>
    </div>
    <p v-if="weightHint" class="studio-panel__hint">{{ weightHint }}</p>
    <div class="studio-btn-row">
      <button
        type="button"
        class="studio-icon-btn"
        :class="{ 'is-active': (style.fontWeight ?? 400) >= 600 }"
        title="加粗"
        @click="toggleBold"
      >
        <span class="i-lucide-bold" />
      </button>
      <button
        type="button"
        class="studio-icon-btn"
        :class="{ 'is-active': style.fontStyle === 'italic' }"
        title="斜体"
        @click="toggleItalic"
      >
        <span class="i-lucide-italic" />
      </button>
      <button
        type="button"
        class="studio-icon-btn"
        :class="{ 'is-active': style.textDecoration === 'underline' }"
        title="下划线"
        @click="toggleDecoration('underline')"
      >
        <span class="i-lucide-underline" />
      </button>
      <button
        type="button"
        class="studio-icon-btn"
        :class="{ 'is-active': style.textDecoration === 'line-through' }"
        title="删除线"
        @click="toggleDecoration('line-through')"
      >
        <span class="i-lucide-strikethrough" />
      </button>
      <button
        type="button"
        class="studio-icon-btn"
        :class="{ 'is-active': baseline !== 'none' }"
        :title="baseline === 'sub' ? '下标' : '上标'"
        @click="cycleBaseline"
      >
        {{ baseline === 'sub' ? 'A₂' : 'A²' }}
      </button>
    </div>
    <div class="studio-prop">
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
    <div class="studio-prop">
      <span class="studio-prop__label">溢出</span>
      <div class="studio-prop__body">
        <select class="studio-select" :value="overflowMode" @change="onOverflow">
          <option v-for="opt in TEXT_OVERFLOW_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
      </div>
    </div>
    <div class="studio-prop">
      <span class="studio-prop__label">对齐</span>
      <div class="studio-prop__body studio-btn-row">
        <button
          v-for="item in ['left', 'center', 'right', 'justify'] as const"
          :key="item"
          type="button"
          class="studio-icon-btn"
          :class="{ 'is-active': (style.textAlign ?? 'center') === item }"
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
    <div class="studio-prop">
      <span class="studio-prop__label">垂直</span>
      <div class="studio-prop__body studio-btn-row">
        <button
          type="button"
          class="studio-icon-btn"
          :class="{ 'is-active': (style.vAlign ?? 'middle') === 'top' }"
          @click="patchStyle({ vAlign: 'top' })"
        >
          上
        </button>
        <button
          type="button"
          class="studio-icon-btn"
          :class="{ 'is-active': (style.vAlign ?? 'middle') === 'middle' }"
          @click="patchStyle({ vAlign: 'middle' })"
        >
          中
        </button>
        <button
          type="button"
          class="studio-icon-btn"
          :class="{ 'is-active': style.vAlign === 'bottom' }"
          @click="patchStyle({ vAlign: 'bottom' })"
        >
          下
        </button>
      </div>
    </div>
    <div class="studio-prop">
      <span class="studio-prop__label">行高</span>
      <div class="studio-prop__body">
        <input class="studio-input studio-input--num" type="number" step="0.1" :value="lineShown" @input="onLine" />
        <select
          class="studio-select"
          :value="lineUnit"
          @change="lineUnit = ($event.target as HTMLSelectElement).value as 'x' | 'px'"
        >
          <option value="x">倍数</option>
          <option value="px">px</option>
        </select>
      </div>
    </div>
    <p v-if="(style.lineHeight ?? 1.5) < 1" class="studio-panel__hint">行高小于 1 时行间会重叠。</p>
    <div class="studio-prop">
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
    <div class="studio-prop">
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
    <div class="studio-btn-row">
      <button
        type="button"
        class="studio-chip"
        :class="{ 'is-active': sizeH === 'hug' && sizeV !== 'hug' }"
        @click="setSizing('hug-w')"
      >
        自动宽度
      </button>
      <button
        type="button"
        class="studio-chip"
        :class="{ 'is-active': sizeV === 'hug' && sizeH !== 'hug' }"
        @click="setSizing('hug-h')"
      >
        自动高度
      </button>
      <button
        type="button"
        class="studio-chip"
        :class="{ 'is-active': sizeH !== 'hug' && sizeV !== 'hug' }"
        @click="setSizing('fixed')"
      >
        固定
      </button>
    </div>
  </div>
</template>
