<script setup lang="ts">
/**
 * 数值框（文档 10 §6.0.2 N1/N2/N4–N7；文档 11 §7.1 2.19）。
 *
 * 意图：标签水平拖 = scrub；框内键入精确值；混合占位。
 * 约束：不用原生 type=number 微调箭头；scrub 发 delta，键入发绝对值。
 * 20260924-chenweihua
 */

import { computed, ref, watch } from 'vue';
import {
  clampPanelNumber,
  formatPanelNumber,
  parsePanelNumber,
  scrubUnitDelta,
  stepUnitDelta
} from '../../core/panelNumber';

defineOptions({ name: 'StudioNumberField' });

const props = withDefaults(
  defineProps<{
    /** 当前值；mixed 时可为任意，显示由 mixed 决定 */
    modelValue: number;
    label: string;
    mixed?: boolean;
    min?: number;
    max?: number;
    disabled?: boolean;
  }>(),
  {
    mixed: false,
    disabled: false
  }
);

const emit = defineEmits<{
  /** 键入提交后的绝对值（已钳制） */
  commit: [value: number];
  /** scrub / ↑↓ 相对增量 */
  adjust: [delta: number];
}>();

const draft = ref('');
const editing = ref(false);
const clampFlash = ref(false);
let flashTimer = 0;
const inputRef = ref<HTMLInputElement | null>(null);

const display = computed(() => {
  if (editing.value) return draft.value;
  if (props.mixed) return '';
  return formatPanelNumber(props.modelValue);
});

watch(
  () => [props.modelValue, props.mixed] as const,
  () => {
    if (!editing.value) draft.value = props.mixed ? '' : formatPanelNumber(props.modelValue);
  },
  { immediate: true }
);

function flashClamp() {
  clampFlash.value = true;
  window.clearTimeout(flashTimer);
  flashTimer = window.setTimeout(() => {
    clampFlash.value = false;
  }, 200);
}

function commitRaw(raw: string) {
  const parsed = parsePanelNumber(raw);
  if (parsed == null) {
    editing.value = false;
    draft.value = props.mixed ? '' : formatPanelNumber(props.modelValue);
    return;
  }
  const clamped = clampPanelNumber(parsed, props.min, props.max);
  if (clamped !== parsed) flashClamp();
  emit('commit', clamped);
  editing.value = false;
  draft.value = formatPanelNumber(clamped);
}

function onFocus() {
  if (props.disabled) return;
  editing.value = true;
  draft.value = props.mixed ? '' : formatPanelNumber(props.modelValue);
}

function onBlur() {
  if (!editing.value) return;
  commitRaw(draft.value);
}

function onKeydown(event: KeyboardEvent) {
  if (props.disabled) return;
  if (event.key === 'Enter') {
    event.preventDefault();
    commitRaw(draft.value);
    inputRef.value?.blur();
    return;
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    editing.value = false;
    draft.value = props.mixed ? '' : formatPanelNumber(props.modelValue);
    inputRef.value?.blur();
    return;
  }
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault();
    const dir: 1 | -1 = event.key === 'ArrowUp' ? 1 : -1;
    const delta = stepUnitDelta(dir, event.shiftKey, event.altKey);
    emit('adjust', delta);
  }
}

/** 标签 scrub：水平拖改值；双击进框精确编辑。20260924-chenweihua */
let scrubbing = false;
let scrubOriginX = 0;
let scrubAcc = 0;
let scrubMoved = false;

function onLabelPointerDown(event: PointerEvent) {
  if (props.disabled || event.button !== 0) return;
  event.preventDefault();
  scrubbing = true;
  scrubMoved = false;
  scrubOriginX = event.clientX;
  scrubAcc = 0;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}

function onLabelPointerMove(event: PointerEvent) {
  if (!scrubbing) return;
  const dx = event.clientX - scrubOriginX;
  if (!scrubMoved && Math.abs(dx) < 2) return;
  scrubMoved = true;
  const total = scrubUnitDelta(dx, event.shiftKey, event.altKey);
  const step = total - scrubAcc;
  if (step === 0) return;
  scrubAcc = total;
  emit('adjust', step);
}

function onLabelPointerUp(event: PointerEvent) {
  if (!scrubbing) return;
  scrubbing = false;
  try {
    (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
  } catch {
    /* ignore */
  }
  if (!scrubMoved) {
    // 单击标签：进框全选，便于精确键入（2.19）
    editing.value = true;
    draft.value = props.mixed ? '' : formatPanelNumber(props.modelValue);
    requestAnimationFrame(() => {
      inputRef.value?.focus();
      inputRef.value?.select();
    });
  }
}

function onLabelDblClick(event: MouseEvent) {
  if (props.disabled) return;
  event.preventDefault();
  editing.value = true;
  draft.value = props.mixed ? '' : formatPanelNumber(props.modelValue);
  requestAnimationFrame(() => {
    inputRef.value?.focus();
    inputRef.value?.select();
  });
}
</script>

<template>
  <div class="studio-field studio-number-field" :class="{ 'is-disabled': disabled, 'is-clamp': clampFlash }">
    <span
      class="studio-prop__label studio-number-field__label"
      @pointerdown="onLabelPointerDown"
      @pointermove="onLabelPointerMove"
      @pointerup="onLabelPointerUp"
      @pointercancel="onLabelPointerUp"
      @dblclick="onLabelDblClick"
    >
      {{ label }}
    </span>
    <input
      ref="inputRef"
      class="studio-input studio-input--num"
      type="text"
      inputmode="decimal"
      :value="display"
      :placeholder="mixed && !editing ? '混合' : undefined"
      :disabled="disabled"
      @focus="onFocus"
      @blur="onBlur"
      @keydown="onKeydown"
      @input="draft = ($event.target as HTMLInputElement).value"
    />
  </div>
</template>

<style scoped>
.studio-number-field__label {
  cursor: ew-resize;
  user-select: none;
  touch-action: none;
}

.studio-number-field.is-disabled .studio-number-field__label {
  cursor: not-allowed;
}

.studio-number-field.is-clamp .studio-input--num {
  border-color: var(--st-danger, #e5484d);
}
</style>
