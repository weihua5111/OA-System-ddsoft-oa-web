<script setup lang="ts">
/**
 * 合同中心指标卡
 *
 * 依赖：model/types（WorkbenchStats）
 * 被依赖：工作台
 * 约束：副指标只写口径说明，不写来源不明的环比；点击卡片把口径带给台账，避免"看到数字但点不进去"。
 */
import { computed } from 'vue';
import type { WorkbenchStats } from '../model/types';

type KpiKey = 'all' | 'executing' | 'approval' | 'expiring' | 'overdue' | 'risky';

const props = defineProps<{ stats: WorkbenchStats }>();
const emit = defineEmits<{ filter: [key: KpiKey] }>();

interface Kpi {
  key: KpiKey;
  label: string;
  value: number;
  unit: string;
  note: string;
  tone: 'normal' | 'warning' | 'danger';
}

const cards = computed<Kpi[]>(() => [
  { key: 'all', label: '纳入统计合同', value: props.stats.total, unit: '份', note: '排除草稿与作废', tone: 'normal' },
  {
    key: 'executing',
    label: '履行中',
    value: props.stats.executing,
    unit: '份',
    note: '主状态为履行中',
    tone: 'normal'
  },
  {
    key: 'approval',
    label: '待审批',
    value: props.stats.pendingApproval,
    unit: '份',
    note: '待提交 + 审批中',
    tone: 'warning'
  },
  {
    key: 'expiring',
    label: '30 天内到期',
    value: props.stats.expiring30,
    unit: '份',
    note: '未来 30 天且未终态',
    tone: 'warning'
  },
  {
    key: 'overdue',
    label: '履约逾期',
    value: props.stats.overdue,
    unit: '份',
    note: '截止日已过且未终态',
    tone: 'danger'
  },
  { key: 'risky', label: '高风险合同', value: props.stats.riskCount, unit: '份', note: '标记高风险', tone: 'danger' }
]);
</script>

<template>
  <div class="kpi-grid">
    <button
      v-for="card in cards"
      :key="card.key"
      class="kpi-card"
      :class="card.tone"
      type="button"
      :aria-label="`${card.label} ${card.value}${card.unit}，去台账查看`"
      @click="emit('filter', card.key)"
    >
      <span class="kpi-label">{{ card.label }}</span>
      <span class="kpi-value ch-num">
        {{ card.value }}
        <em>{{ card.unit }}</em>
      </span>
      <span class="kpi-note">{{ card.note }}</span>
    </button>
  </div>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 12px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 14px 16px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius);
  background: var(--ch-surface);
  color: var(--ch-text);
  text-align: left;
  cursor: pointer;
}
.kpi-card:hover {
  border-color: var(--ch-border);
}
.kpi-label {
  color: var(--ch-muted);
  font-size: 12px;
  white-space: nowrap;
}
.kpi-value {
  color: var(--ch-text);
  font-size: 26px;
  font-weight: 600;
  line-height: 1.1;
}
.kpi-value em {
  margin-left: 4px;
  color: var(--ch-muted);
  font-size: 12px;
  font-style: normal;
  font-weight: 500;
}
.kpi-note {
  overflow: hidden;
  color: var(--ch-faint);
  font-size: 11px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.kpi-card.warning .kpi-value {
  color: var(--ch-warning);
}
.kpi-card.danger .kpi-value {
  color: var(--ch-error);
}
@media (max-width: 1500px) {
  .kpi-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 820px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
