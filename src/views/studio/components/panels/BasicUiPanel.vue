<script setup lang="ts">
/**
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）
 * B1 Naive UI 常用组件属性面板（attributeRegistry id='basicUi'）。
 *
 * 字段定义来自 core/ui/panelSchema.ts；写入统一走 document.setNodeProps（多选同类一起更新）。
 * 校验失败时只在面板内显示错误，不写入文档。
 */
import { computed, ref, watch } from 'vue';
import { useDocumentStore, useSelectionStore } from '../../stores';
import { BASIC_UI_LABELS, type BasicUiType, isBasicUiType } from '../../core/ui/types';
import { type UiFieldDef, formatFieldValue, parseFieldInput, uiPanelFields } from '../../core/ui/panelSchema';

defineOptions({ name: 'StudioBasicUiPanel' });

const document = useDocumentStore();
const selection = useSelectionStore();

const selected = computed(() => {
  // 节点是普通对象，读 version 建立响应依赖
  void document.version;
  return document.orderedComponents.filter(node => selection.isSelected(node.id));
});

const first = computed(() => selected.value.find(node => isBasicUiType(node.type)) ?? null);
const visible = computed(() => first.value !== null);

const uiType = computed<BasicUiType | null>(() => {
  void document.version;
  const type = first.value?.type;
  return isBasicUiType(type) ? type : null;
});

const ids = computed(() => {
  const type = first.value?.type;
  if (!type) return [];
  return selected.value.filter(node => node.type === type).map(node => node.id);
});

const fields = computed<readonly UiFieldDef[]>(() => (uiType.value ? uiPanelFields(uiType.value) : []));

const nodeProps = computed<Record<string, unknown>>(() => {
  void document.version;
  return first.value?.props ?? {};
});

const title = computed(() => (uiType.value ? BASIC_UI_LABELS[uiType.value] : ''));

const errorKey = ref('');
const errorText = ref('');

function clearError() {
  errorKey.value = '';
  errorText.value = '';
}

function setPatch(patch: Record<string, unknown>) {
  if (ids.value.length === 0) return;
  document.setNodeProps(ids.value, patch);
}

function fieldValue(field: UiFieldDef): string | number | boolean {
  return formatFieldValue(field, nodeProps.value[field.key]);
}

// 20261227-chenweihua：textarea 的 value 绑定只接受 string|number，布尔值转文本避免类型错误
function fieldTextValue(field: UiFieldDef): string | number {
  const value = fieldValue(field);
  return typeof value === 'boolean' ? String(value) : value;
}

function isMultiline(field: UiFieldDef): boolean {
  return field.kind === 'textarea' || field.kind === 'lines' || field.kind === 'kvLines' || field.kind === 'rows2';
}

function onFieldInput(field: UiFieldDef, event: Event) {
  const target = event.target as HTMLInputElement | HTMLTextAreaElement;
  const parsed = parseFieldInput(field, target.value);
  if (!parsed.ok) {
    errorKey.value = field.key;
    errorText.value = parsed.error ?? '输入无效';
    return;
  }
  clearError();
  setPatch({ [field.key]: parsed.value });
}

function onFieldSelect(field: UiFieldDef, event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  const parsed = parseFieldInput(field, value);
  if (!parsed.ok) {
    errorKey.value = field.key;
    errorText.value = parsed.error ?? '选项无效';
    return;
  }
  clearError();
  setPatch({ [field.key]: parsed.value });
}

function toggleBool(field: UiFieldDef) {
  const current = fieldValue(field);
  clearError();
  setPatch({ [field.key]: current !== true });
}

watch(
  () => first.value?.id,
  () => clearError()
);
</script>

<template>
  <div v-if="visible" class="studio-basic-ui-panel" data-panel="basicUi">
    <h4 class="studio-group__title">{{ title }}</h4>

    <template v-for="field in fields" :key="field.key">
      <div class="studio-prop" :class="{ 'studio-prop--block': isMultiline(field) }">
        <span class="studio-prop__label">{{ field.label }}</span>
        <div class="studio-prop__body">
          <button
            v-if="field.kind === 'bool'"
            type="button"
            class="studio-chip"
            :data-field="field.key"
            :class="{ 'is-active': fieldValue(field) === true }"
            @click="toggleBool(field)"
          >
            {{ fieldValue(field) === true ? '已开启' : '已关闭' }}
          </button>
          <select
            v-else-if="field.kind === 'select'"
            class="studio-select"
            :data-field="field.key"
            :value="fieldValue(field)"
            @change="onFieldSelect(field, $event)"
          >
            <option v-for="option in field.options ?? []" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
          <input
            v-else-if="field.kind === 'number'"
            type="number"
            class="studio-input"
            :data-field="field.key"
            :min="field.min"
            :max="field.max"
            :step="field.step ?? 1"
            :value="fieldValue(field)"
            @change="onFieldInput(field, $event)"
          />
          <textarea
            v-else-if="isMultiline(field)"
            class="studio-input studio-basic-ui-panel__textarea"
            :data-field="field.key"
            :placeholder="field.placeholder"
            rows="3"
            spellcheck="false"
            :value="fieldTextValue(field)"
            @change="onFieldInput(field, $event)"
          ></textarea>
          <input
            v-else
            type="text"
            class="studio-input"
            :data-field="field.key"
            :placeholder="field.placeholder"
            :value="fieldValue(field)"
            @change="onFieldInput(field, $event)"
          />
        </div>
      </div>
      <p v-if="errorKey === field.key" class="studio-panel__hint studio-basic-ui-panel__error">
        {{ errorText }}
      </p>
    </template>
  </div>
</template>

<style scoped>
.studio-basic-ui-panel__textarea {
  width: 100%;
  min-height: 64px;
  font-family: inherit;
  resize: vertical;
}

.studio-basic-ui-panel__error {
  margin: 2px 0 0;
  color: #dc2626;
}
</style>
