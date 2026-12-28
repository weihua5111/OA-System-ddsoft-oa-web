<script setup lang="ts">
/**
 * Studio 计划卡片（20261228 STUDIO-FE-07）：PlanCard v2 白名单组件。
 * 只按契约 fields 白名单读取 archetype/sections/components/dataNeeds/assumptions/questions，
 * 纯文本展示，不计算计划、不写死业务规则、不直调 REST。
 */
import { computed } from 'vue';
import { safeCell } from '../moduleEntry';

const props = withDefaults(
  defineProps<{
    fields?: string[];
    data?: Record<string, unknown> | null;
    source?: string;
    title?: string;
  }>(),
  { fields: () => [], data: null, source: '', title: '计划卡' }
);

function formatValue(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '—';
  if (Array.isArray(raw)) {
    if (!raw.length) return '—';
    return raw.map(item => safeCell(item)).join('、');
  }
  return safeCell(raw);
}

const rows = computed(() => {
  const data = props.data ?? {};
  return props.fields.map(field => ({ field, value: formatValue(data[field]) }));
});

const empty = computed(() => !props.data || Object.keys(props.data).length === 0);
</script>

<template>
  <NCard size="small" class="sp-plan" :data-source="source">
    <template #header>
      <span class="sp-plan-title">{{ title }}</span>
    </template>
    <div v-if="!fields.length" class="sp-plan-empty" role="status">契约未声明 PlanCard 字段。</div>
    <div v-else-if="empty" class="sp-plan-empty" role="status">暂无计划数据，查询草稿详情后展示。</div>
    <div v-else class="sp-plan-rows">
      <div v-for="row in rows" :key="row.field" class="sp-plan-row">
        <span class="sp-plan-label">{{ row.field }}</span>
        <span class="sp-plan-value" :data-field="row.field">{{ row.value }}</span>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
.sp-plan-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.sp-plan-empty {
  color: var(--text-2);
  font-size: 12px;
}
.sp-plan-rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.sp-plan-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 5px;
  border-bottom: 1px solid var(--line-color);
  font-size: 12.5px;
}
.sp-plan-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}
.sp-plan-label {
  color: var(--text-2);
  flex: 0 0 auto;
}
.sp-plan-value {
  color: var(--text-1);
  word-break: break-word;
  text-align: right;
}
</style>
