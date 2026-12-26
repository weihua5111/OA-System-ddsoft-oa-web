<script setup lang="ts">
/**
 * 按节点类型读取 schema 渲染完整属性面板，公共能力放入高级折叠区。20261229-chenweihua
 */
import { computed } from 'vue';
import { fieldsForType, isCommonField, isFieldVisible, optionListForField } from './schema';
import type { DynamicOptions, SchemaField, SchemaOption } from './schema';
import type { EditorNode, EditorNodeConfig } from './types';
import WorkflowSchemaField from './WorkflowSchemaField.vue';

const props = defineProps<{
  node: EditorNode;
  canEdit: boolean;
  options: Record<DynamicOptions, SchemaOption[]>;
}>();
const emit = defineEmits<{ 'update:node': [value: EditorNode] }>();
defineOptions({ name: 'AiWorkflowSchemaFields' });

const allFields = computed(() =>
  fieldsForType(props.node.type).filter(field => isFieldVisible(field, props.node.config))
);
const mainFields = computed(() => allFields.value.filter(field => !isCommonField(field)));
const commonFields = computed(() => allFields.value.filter(isCommonField));

function updateConfig(key: SchemaField['key'], value: unknown): void {
  const configKey = key as keyof EditorNodeConfig;
  if (!props.canEdit) return;
  const nextConfig = { ...props.node.config, [configKey]: value } as EditorNodeConfig;
  emit('update:node', { ...props.node, config: nextConfig });
}

function fieldOptions(field: SchemaField): SchemaOption[] {
  return optionListForField(field, props.options);
}
</script>

<template>
  <div class="wf-form">
    <WorkflowSchemaField
      v-for="field in mainFields"
      :key="field.key"
      :field="field"
      :value="node.config[field.key as keyof EditorNodeConfig]"
      :disabled="!canEdit"
      :options="fieldOptions(field)"
      @update:value="updateConfig(field.key, $event)"
    />

    <details
      v-if="commonFields.length"
      class="wf-advanced"
      :open="commonFields.some(f => f.key === 'timeoutMs' && Number(node.config.timeoutMs) > 0)"
    >
      <summary>高级设置 · 输出变量 / 失败重试 / 超时</summary>
      <div class="wf-advanced-body">
        <WorkflowSchemaField
          v-for="field in commonFields"
          :key="field.key"
          :field="field"
          :value="node.config[field.key as keyof EditorNodeConfig]"
          :disabled="!canEdit"
          :options="fieldOptions(field)"
          @update:value="updateConfig(field.key, $event)"
        />
      </div>
    </details>
  </div>
</template>

<style scoped src="./workflow-form.css"></style>

<style scoped>
.wf-advanced {
  border: 1px solid rgb(var(--base-text-color) / 10%);
  border-radius: 9px;
  background: rgb(var(--base-text-color) / 2%);
}
.wf-advanced summary {
  padding: 8px 10px;
  cursor: pointer;
  font-size: 11px;
  font-weight: 500;
  color: rgb(var(--base-text-color) / 62%);
  user-select: none;
}
.wf-advanced-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 0 10px 10px;
  border-top: 1px solid rgb(var(--base-text-color) / 8%);
  padding-top: 10px;
}
</style>
