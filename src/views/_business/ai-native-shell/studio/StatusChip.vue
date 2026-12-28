<script setup lang="ts">
/**
 * Studio 状态标签（20261227-chenweihua）：StatusChip 白名单组件。
 * 状态取值集合由契约 values 决定，纯展示映射，不做状态机或业务判断。
 */
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    status?: unknown;
    values?: string[];
    field?: string;
    label?: string;
  }>(),
  { status: undefined, values: () => [], field: '', label: '' }
);

const text = computed(() => {
  if (props.status === null || props.status === undefined || props.status === '') return '—';
  return String(props.status);
});

const tagType = computed<'default' | 'success' | 'warning' | 'info'>(() => {
  if (props.status === null || props.status === undefined || props.status === '') return 'default';
  const value = String(props.status).toUpperCase();
  if (value === 'DRAFT') return 'warning';
  if (value === 'APPLIED' || value === 'ACTIVE') return 'success';
  if (value === 'REVERTED' || value === 'SUPERSEDED') return 'default';
  return 'info';
});
</script>

<template>
  <span class="sc-status" :data-field="field">
    <span v-if="label || field" class="sc-status-label">{{ label || field }}</span>
    <NTag size="small" :type="tagType" :bordered="false" :data-status="text">{{ text }}</NTag>
  </span>
</template>

<style scoped>
.sc-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-2);
}
.sc-status-label {
  color: var(--text-2);
  font-size: 12px;
}
</style>
