<script setup lang="ts">
/**
 * 任务中心统计卡：只展示服务端返回的 4 个口径，不在前端重算全量。
 */
import { computed } from 'vue';
import type { CtStats } from '@/types/api/ct';

const props = defineProps<{ stats: CtStats | null; loading: boolean }>();

const completionRate = computed(() => {
  if (!props.stats?.total) return null;
  return Math.round((props.stats.done / props.stats.total) * 100);
});

const items = computed(() => [
  {
    key: 'total',
    label: '任务总数',
    value: props.stats?.total ?? 0,
    hint: '当前筛选范围',
    color: '#165DFF'
  },
  {
    key: 'doing',
    label: '进行中',
    value: props.stats?.inProgress ?? 0,
    hint: '服务端统计口径',
    color: '#722ED1'
  },
  {
    key: 'done',
    label: '已完成',
    value: props.stats?.done ?? 0,
    hint: completionRate.value === null ? '暂无完成率' : `完成率 ${completionRate.value}%`,
    color: '#00B42A'
  },
  {
    key: 'overdue',
    label: '已逾期',
    value: props.stats?.overdue ?? 0,
    hint: '需优先处理',
    color: '#F53F3F'
  }
]);
</script>

<template>
  <div class="task-stats">
    <div v-for="item in items" :key="item.key" class="stat">
      <span class="stat__bar" :style="{ background: item.color }" />
      <div class="stat__body">
        <span class="stat__label">{{ item.label }}</span>
        <strong class="stat__value" :class="{ 'stat__value--loading': loading }">
          {{ loading && !stats ? '—' : item.value }}
        </strong>
        <span class="stat__hint">{{ item.hint }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.task-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.stat {
  display: flex;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--line-color);
  border-radius: 10px;
  background: var(--fill-2);
  min-width: 0;
}

.stat__bar {
  width: 3px;
  border-radius: 2px;
  flex: 0 0 auto;
}

.stat__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.stat__label {
  font-size: 12px;
  color: var(--text-2);
}

.stat__value {
  font-size: 24px;
  line-height: 1.2;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}

.stat__value--loading {
  opacity: 0.5;
}

.stat__hint {
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (max-width: 1100px) {
  .task-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
