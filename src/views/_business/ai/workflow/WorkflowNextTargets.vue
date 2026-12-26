<script setup lang="ts">
/**
 * 工作流后续节点多选：支持一个节点同时连接 1–8 个下游，多目标按并行分支执行并在公共汇合点合并。20261228-chenweihua
 */
import { NSelect } from 'naive-ui';

const props = defineProps<{
  modelValue: string[];
  options: { label: string; value: string }[];
  disabled?: boolean;
  label?: string;
  placeholder?: string;
}>();

const emit = defineEmits<{ 'update:modelValue': [value: string[]] }>();

function onChange(value: string[] | null): void {
  const list = Array.isArray(value) ? value.filter(Boolean).slice(0, 8) : [];
  emit('update:modelValue', Array.from(new Set(list)));
}
</script>

<template>
  <div class="wf-field">
    <label class="wf-label">{{ props.label || '后续节点' }}</label>
    <NSelect
      :value="props.modelValue"
      multiple
      filterable
      clearable
      :max-tag-count="3"
      size="small"
      :disabled="props.disabled"
      :options="props.options"
      :placeholder="props.placeholder || '可多选；选多个下游时并行执行'"
      @update:value="onChange"
    />
    <div class="wf-help">可自由连接 1–8 个下游节点；多个下游会并行执行，并在都能到达的汇合节点合并。</div>
  </div>
</template>

<style scoped src="./workflow-form.css"></style>
