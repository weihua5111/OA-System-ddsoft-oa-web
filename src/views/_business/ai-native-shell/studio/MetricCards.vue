<script setup lang="ts">
/**
 * Studio 指标卡片（20261227-chenweihua）：MetricCards 白名单组件。
 * 指标键与绑定由契约声明，数值来自后端 Action 回执，前端不做统计口径推断。
 */
import { computed } from 'vue';
import { safeCell } from '../moduleEntry';

export interface MetricItem {
  key: string;
  label?: string;
  metric?: string;
  value?: unknown;
}

const props = withDefaults(
  defineProps<{
    items?: MetricItem[];
    title?: string;
    source?: string;
  }>(),
  { items: () => [], title: '指标卡', source: '' }
);

const rows = computed(() =>
  props.items.map(item => {
    const raw = item.value;
    const empty = raw === null || raw === undefined || raw === '';
    return {
      key: item.key,
      label: item.label || item.key,
      metric: item.metric || '',
      value: empty ? '—' : safeCell(raw)
    };
  })
);
</script>

<template>
  <NCard size="small" class="sm-metrics" :data-source="source">
    <template #header>
      <span class="sm-metrics-title">{{ title }}</span>
    </template>
    <div v-if="!rows.length" class="sm-metrics-empty" role="status">契约未绑定指标。</div>
    <div v-else class="sm-metrics-grid">
      <div v-for="row in rows" :key="row.key" class="sm-metric" :data-binding="row.key" :data-metric="row.metric">
        <span class="sm-metric-label">{{ row.label }}</span>
        <span class="sm-metric-value">{{ row.value }}</span>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
.sm-metrics-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.sm-metrics-empty {
  color: var(--text-2);
  font-size: 12px;
}
.sm-metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 8px;
}
.sm-metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
  background: var(--fill-2);
}
.sm-metric-label {
  color: var(--text-2);
  font-size: 11.5px;
}
.sm-metric-value {
  color: var(--text-1);
  font-size: 18px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
</style>
