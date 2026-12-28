<script setup lang="ts">
/**
 * Studio 任务卡片（20261227-chenweihua）：TaskCard 白名单组件。
 * fields 来自契约，值来自后端 Action 回执；前端只做安全文本展示，不做字段判定或业务规则。
 */
import { computed } from 'vue';
import { safeCell } from '../moduleEntry';

const props = withDefaults(
  defineProps<{
    fields?: string[];
    detail?: Record<string, unknown> | null;
    title?: string;
    source?: string;
  }>(),
  { fields: () => [], detail: null, title: '任务卡', source: '' }
);

const rows = computed(() => {
  const detail = props.detail ?? {};
  return props.fields.map(field => {
    const raw = detail[field];
    const empty = raw === null || raw === undefined || raw === '';
    return { field, value: empty ? '—' : safeCell(raw) };
  });
});

const missing = computed(() => !props.detail || Object.keys(props.detail).length === 0);
</script>

<template>
  <NCard size="small" class="sc-task-card" :data-source="source">
    <template #header>
      <span class="sc-task-title">{{ title }}</span>
    </template>
    <div v-if="!fields.length" class="sc-task-empty" role="status">契约未声明 TaskCard 字段。</div>
    <div v-else-if="missing" class="sc-task-empty" role="status">
      尚未加载任务数据，请通过动作栏查询草稿详情。
    </div>
    <div v-else class="sc-task-rows">
      <div v-for="row in rows" :key="row.field" class="sc-task-row">
        <span class="sc-task-label">{{ row.field }}</span>
        <span class="sc-task-value" :data-field="row.field">{{ row.value }}</span>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
.sc-task-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.sc-task-empty {
  color: var(--text-2);
  font-size: 12px;
}
.sc-task-rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.sc-task-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 5px;
  border-bottom: 1px solid var(--line-color);
  font-size: 12.5px;
}
.sc-task-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}
.sc-task-label {
  color: var(--text-2);
  flex: 0 0 auto;
}
.sc-task-value {
  color: var(--text-1);
  word-break: break-word;
  text-align: right;
}
</style>
