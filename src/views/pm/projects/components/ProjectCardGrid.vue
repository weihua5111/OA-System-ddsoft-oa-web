<script setup lang="ts">
// 20261127-chenweihua：项目卡片视图——与表格同源数据，仅投影不同
import dayjs from 'dayjs';
import type { PmProject } from '@/types/api/pm';
import PmHealthBadge from '@/views/pm/components/PmHealthBadge.vue';
import PmPriorityTag from '@/views/pm/components/PmPriorityTag.vue';
import { fmtRange, showsHealth, statusMeta } from './project-meta';

defineProps<{ projects: PmProject[] }>();
const emit = defineEmits<{ (e: 'open', id: string): void; (e: 'health', id: string): void }>();

const today = dayjs().format('YYYY-MM-DD');

function overdue(p: PmProject): boolean {
  return Boolean(p.plannedEnd && p.plannedEnd < today && (p.status === 'active' || p.status === 'approved'));
}
</script>

<template>
  <div class="card-grid">
    <div v-for="p in projects" :key="p.id" class="project-card" @click="emit('open', p.id)">
      <div class="card-head">
        <span class="card-name" :title="p.name">{{ p.name }}</span>
        <NTag size="small" :type="statusMeta(p.status).type" :bordered="false">{{ statusMeta(p.status).label }}</NTag>
      </div>
      <div class="card-code">{{ p.projectCode || '—' }}</div>
      <div class="card-badges">
        <PmHealthBadge
          v-if="showsHealth(p.status)"
          :health="p.health"
          :manual="p.healthManual"
          @detail="emit('health', p.id)"
        />
        <PmPriorityTag :priority="p.priority" />
      </div>
      <div class="card-progress">
        <NProgress type="line" :percentage="Number(p.progress ?? 0)" :height="6" :show-indicator="false" />
        <span class="progress-num">{{ Number(p.progress ?? 0) }}%</span>
      </div>
      <div class="card-foot">
        <span class="foot-manager">{{ p.managerName || '未指派' }}</span>
        <span class="foot-due" :class="{ 'is-overdue': overdue(p) }">
          {{ overdue(p) ? '已逾期' : '到期' }} {{ p.plannedEnd || '—' }}
        </span>
      </div>
      <div class="card-range">{{ fmtRange(p.plannedStart, p.plannedEnd) }}</div>
    </div>
  </div>
</template>

<style scoped>
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
}
.project-card {
  padding: 14px 16px;
  border: 1px solid var(--line-color);
  border-radius: 10px;
  background: var(--surface-bg-color);
  cursor: pointer;
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    transform 0.15s;
}
.project-card:hover {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 6px 18px rgb(var(--base-text-color) / 0.08);
  transform: translateY(-1px);
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.card-name {
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card-code {
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-3);
}
.card-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}
.card-progress {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}
.card-progress :deep(.n-progress) {
  flex: 1;
}
.progress-num {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--text-2);
}
.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 10px;
  font-size: 12px;
}
.foot-manager {
  color: var(--text-2);
}
.foot-due {
  color: var(--text-3);
}
.foot-due.is-overdue {
  color: rgb(var(--error-color));
}
.card-range {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
}
</style>
