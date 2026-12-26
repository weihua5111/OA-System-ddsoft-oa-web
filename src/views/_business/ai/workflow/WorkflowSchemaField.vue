<script setup lang="ts">
/**
 * 单个 schema 字段渲染：文本/文本域/数字/下拉/开关/JSON/字符串列表。20261229-chenweihua
 */
import { computed, ref, watch } from 'vue';
import { NInput, NInputNumber, NSelect, NSwitch } from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import type { EditorNodeConfig } from './types';
import type { SchemaField, SchemaOption } from './schema';
import { hasStructuredEditor } from './structured';
import WorkflowStructuredEditor from './WorkflowStructuredEditor.vue';

const props = defineProps<{
  field: SchemaField;
  value: unknown;
  disabled: boolean;
  options: SchemaOption[];
}>();
const emit = defineEmits<{ 'update:value': [value: unknown] }>();
defineOptions({ name: 'AiWorkflowSchemaField' });

const localText = ref('');
const parseError = ref('');

const textValue = computed(() => (props.value === null || props.value === undefined ? '' : String(props.value)));
const listValue = computed(() => (Array.isArray(props.value) ? props.value.map(item => String(item ?? '')) : []));

function stringifyJson(value: unknown): string {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return '';
  }
}

watch(
  () => [props.field.key, JSON.stringify(props.value ?? '')],
  () => {
    localText.value = props.field.kind === 'json' ? stringifyJson(props.value) : listValue.value.join('\n');
    parseError.value = '';
  },
  { immediate: true }
);

type SelectValue = string | number | Array<string | number> | null;

const selectValue = computed<SelectValue>(() => {
  if (props.field.multiple) {
    return Array.isArray(props.value)
      ? (props.value as Array<string | number>).filter(v => v !== null && v !== undefined)
      : [];
  }
  if (props.value === '' || props.value === undefined || props.value === null) return null;
  return typeof props.value === 'boolean' ? String(props.value) : (props.value as string | number);
});

const selectOptions = computed<SelectOption[]>(() =>
  props.options.map(option => ({
    label: option.label,
    value: typeof option.value === 'boolean' ? String(option.value) : option.value
  }))
);

function onTextInput(value: string): void {
  emit('update:value', value);
}

function onNumberInput(value: number | null): void {
  emit('update:value', value ?? props.field.min ?? 0);
}

function onSelectInput(value: unknown): void {
  emit('update:value', value ?? (props.field.multiple ? [] : ''));
}

function onJsonInput(value: string): void {
  localText.value = value;
  if (!value.trim()) {
    parseError.value = '';
    emit('update:value', props.field.kind === 'json' && isArrayField() ? [] : {});
    return;
  }
  try {
    const parsed: unknown = JSON.parse(value);
    parseError.value = '';
    emit('update:value', parsed);
  } catch {
    parseError.value = 'JSON 格式不正确，尚未生效';
  }
}

function isArrayField(): boolean {
  const arrayKeys: Array<keyof EditorNodeConfig> = [
    'messages',
    'outputSchema',
    'metadataFilters',
    'conditionGroups',
    'assignOperations',
    'fieldSchema',
    'interactionFields',
    'interactionOptions',
    'interactionActions',
    'intentClasses',
    'breakConditions',
    'loopVariables',
    'aggregateItems',
    'listOperations',
    'extractFields'
  ];
  return arrayKeys.includes(props.field.key as keyof EditorNodeConfig);
}

function onListInput(value: string): void {
  localText.value = value;
  emit(
    'update:value',
    value
      .split(/\r?\n/)
      .map(item => item.trim())
      .filter(Boolean)
  );
}

function formatJson(): void {
  if (props.field.kind !== 'json') return;
  const parsed = localText.value.trim();
  if (!parsed) return;
  try {
    localText.value = JSON.stringify(JSON.parse(parsed), null, 2);
    parseError.value = '';
  } catch {
    parseError.value = 'JSON 格式不正确，尚未生效';
  }
}
</script>

<template>
  <div class="wf-field">
    <label class="wf-label">
      {{ field.label }}
      <em v-if="field.required">必填</em>
      <em v-else>可选</em>
    </label>

    <NInput
      v-if="field.kind === 'text'"
      :value="textValue"
      size="small"
      :disabled="disabled"
      :placeholder="field.placeholder"
      @update:value="onTextInput"
    />

    <NInput
      v-else-if="field.kind === 'textarea'"
      :value="textValue"
      type="textarea"
      size="small"
      :disabled="disabled"
      :placeholder="field.placeholder"
      :autosize="{ minRows: field.rows || 2, maxRows: Math.max((field.rows || 2) + 4, 6) }"
      @update:value="onTextInput"
    />

    <NInputNumber
      v-else-if="field.kind === 'number'"
      :value="Number(value ?? 0)"
      size="small"
      :disabled="disabled"
      :min="field.min"
      :max="field.max"
      :step="field.step"
      :placeholder="field.placeholder"
      @update:value="onNumberInput"
    />

    <NSelect
      v-else-if="field.kind === 'select'"
      :value="selectValue"
      size="small"
      :disabled="disabled"
      :multiple="Boolean(field.multiple)"
      :filterable="Boolean(field.multiple) || options.length > 8"
      clearable
      :options="selectOptions"
      :placeholder="field.placeholder || '请选择'"
      @update:value="onSelectInput"
    />

    <div v-else-if="field.kind === 'switch'" class="wf-switch-row">
      <NSwitch :value="Boolean(value)" size="small" :disabled="disabled" @update:value="onSelectInput" />
      <span>{{ value ? '已开启' : '未开启' }}</span>
    </div>

    <WorkflowStructuredEditor
      v-else-if="field.kind === 'json' && hasStructuredEditor(String(field.key))"
      :field-key="String(field.key)"
      :value="value"
      :disabled="disabled"
      @update:value="emit('update:value', $event)"
    />

    <template v-else-if="field.kind === 'json'">
      <NInput
        :value="localText"
        type="textarea"
        size="small"
        :disabled="disabled"
        :placeholder="field.placeholder"
        :autosize="{ minRows: field.rows || 3, maxRows: Math.max((field.rows || 3) + 5, 8) }"
        class="wf-mono-input"
        @update:value="onJsonInput"
        @blur="formatJson"
      />
      <div v-if="parseError" class="wf-help is-error">{{ parseError }}</div>
    </template>

    <NInput
      v-else-if="field.kind === 'stringList'"
      :value="localText"
      type="textarea"
      size="small"
      :disabled="disabled"
      :placeholder="field.placeholder"
      :autosize="{ minRows: field.rows || 2, maxRows: Math.max((field.rows || 2) + 4, 6) }"
      @update:value="onListInput"
    />

    <div v-if="field.help" class="wf-help">{{ field.help }}</div>
  </div>
</template>

<style scoped src="./workflow-form.css"></style>

<style scoped>
.wf-switch-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 26px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 58%);
}
.wf-mono-input :deep(textarea) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  line-height: 17px;
}
</style>
