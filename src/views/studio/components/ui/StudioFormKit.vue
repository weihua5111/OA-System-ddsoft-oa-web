<script setup lang="ts">
/**
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）
 * B1 表单 / 输入类组件渲染器：inputNumber / colorPicker / time / dateRange /
 * autoComplete / dynamicInput / dynamicTags。
 *
 * 直接封装 Naive UI 官方组件；本地状态只用于画布/预览内交互模拟：
 *   - props 或 revision 变化时重新回到节点配置值；
 *   - 编辑态由 StudioBasicUi 统一 pointer-events:none 防止抢拖拽/选中。
 */
import { computed, ref, watch } from 'vue';
import {
  NAutoComplete,
  NColorPicker,
  NDatePicker,
  NDynamicInput,
  NDynamicTags,
  NInputNumber,
  NTimePicker
} from 'naive-ui';
import type { ComponentSchema } from '../../types/schema';
import {
  autoCompleteView,
  colorPickerView,
  dateRangeView,
  dateStringToTimestamp,
  dynamicInputView,
  dynamicTagsView,
  inputNumberView,
  timeStringToTimestamp,
  timeView
} from '../../core/ui/read';

const props = defineProps<{
  node: ComponentSchema;
  revision: number;
}>();

defineOptions({ name: 'StudioFormKit' });

function viewOf<T>(read: (source: Record<string, unknown> | undefined) => T) {
  return computed<T>(() => {
    void props.revision;
    return read(props.node?.props);
  });
}

const inputNumber = viewOf(inputNumberView);
const colorPicker = viewOf(colorPickerView);
const time = viewOf(timeView);
const dateRange = viewOf(dateRangeView);
const autoComplete = viewOf(autoCompleteView);
const dynamicInput = viewOf(dynamicInputView);
const dynamicTags = viewOf(dynamicTagsView);

const numberState = ref<number | null>(inputNumber.value.value);
watch(inputNumber, value => {
  numberState.value = value.value;
});

const colorState = ref<string>(colorPicker.value.value);
watch(colorPicker, value => {
  colorState.value = value.value;
});

const timeState = ref<number | null>(timeStringToTimestamp(time.value.value));
watch(time, value => {
  timeState.value = timeStringToTimestamp(value.value);
});

function rangeTimestamps(): [number, number] | null {
  const start = dateStringToTimestamp(dateRange.value.start);
  const end = dateStringToTimestamp(dateRange.value.end);
  if (start === null || end === null) return null;
  return [start, end];
}

const rangeState = ref<[number, number] | null>(rangeTimestamps());
watch(dateRange, () => {
  rangeState.value = rangeTimestamps();
});

const autoValue = ref(autoComplete.value.value);
watch(autoComplete, value => {
  autoValue.value = value.value;
});
const autoOptions = computed(() => autoComplete.value.options.map(item => ({ label: item, value: item })));

const dynamicInputState = ref<string[]>([...dynamicInput.value.value]);
watch(dynamicInput, value => {
  dynamicInputState.value = [...value.value];
});

const dynamicTagsState = ref<string[]>([...dynamicTags.value.value]);
watch(dynamicTags, value => {
  dynamicTagsState.value = [...value.value];
});

function onNumberUpdate(value: number | null) {
  numberState.value = value;
}

function onColorUpdate(value: string | null) {
  colorState.value = value ?? '';
}

function onTimeUpdate(value: number | null) {
  timeState.value = value;
}

function onRangeUpdate(value: [number, number] | null) {
  rangeState.value = value;
}

function onAutoUpdate(value: string) {
  autoValue.value = value;
}

function onDynamicInputUpdate(value: unknown[]) {
  dynamicInputState.value = (Array.isArray(value) ? value : []).map(item => String(item ?? ''));
}

function onDynamicTagsUpdate(value: unknown[]) {
  const next: string[] = [];
  for (const item of Array.isArray(value) ? value : []) {
    if (typeof item === 'string' && item) next.push(item);
    else if (item && typeof item === 'object' && typeof (item as { value?: unknown }).value === 'string') {
      next.push((item as { value: string }).value);
    }
  }
  dynamicTagsState.value = next;
}
</script>

<template>
  <div class="studio-basic-ui__pane studio-form-kit">
    <NInputNumber
      v-if="node.type === 'inputNumber'"
      :value="numberState"
      :min="inputNumber.min"
      :max="inputNumber.max"
      :step="inputNumber.step"
      :placeholder="inputNumber.placeholder"
      :disabled="inputNumber.disabled"
      :show-button="inputNumber.showButton"
      :size="inputNumber.size"
      @update:value="onNumberUpdate"
    />
    <NColorPicker
      v-else-if="node.type === 'colorPicker'"
      :value="colorState"
      :show-alpha="colorPicker.showAlpha"
      :disabled="colorPicker.disabled"
      :size="colorPicker.size"
      @update:value="onColorUpdate"
    />
    <NTimePicker
      v-else-if="node.type === 'time'"
      :value="timeState"
      :format="time.format"
      :placeholder="time.placeholder"
      :disabled="time.disabled"
      :clearable="time.clearable"
      :size="time.size"
      @update:value="onTimeUpdate"
    />
    <NDatePicker
      v-else-if="node.type === 'dateRange'"
      type="daterange"
      :value="rangeState"
      format="yyyy-MM-dd"
      :separator="dateRange.separator"
      :disabled="dateRange.disabled"
      :clearable="dateRange.clearable"
      :size="dateRange.size"
      @update:value="onRangeUpdate"
    />
    <NAutoComplete
      v-else-if="node.type === 'autoComplete'"
      :value="autoValue"
      :options="autoOptions"
      :placeholder="autoComplete.placeholder"
      :disabled="autoComplete.disabled"
      :clearable="autoComplete.clearable"
      :size="autoComplete.size"
      @update:value="onAutoUpdate"
    />
    <NDynamicInput
      v-else-if="node.type === 'dynamicInput'"
      :value="dynamicInputState"
      :min="dynamicInput.min"
      :max="dynamicInput.max"
      :disabled="dynamicInput.disabled"
      @update:value="onDynamicInputUpdate"
    />
    <NDynamicTags
      v-else-if="node.type === 'dynamicTags'"
      :value="dynamicTagsState"
      :max="dynamicTags.max"
      :disabled="dynamicTags.disabled"
      :size="dynamicTags.size"
      :type="dynamicTags.type"
      @update:value="onDynamicTagsUpdate"
    />
  </div>
</template>

<style scoped>
.studio-basic-ui__pane {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 2px;
  overflow: hidden;
}

.studio-form-kit {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  gap: 6px;
}
</style>
