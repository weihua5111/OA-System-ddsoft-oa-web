<script setup lang="ts">
/**
 * 台账：看板视图（按状态分列）
 *
 * 依赖：ContractVM 列表、状态机分组、点击进详情
 * 被依赖：台账编排页
 * 约束：与列表/日历共享同一份筛选结果，不在本组件内二次筛选；
 *       列头显示该状态命中数；卡片只展示关键字段，避免信息过载。
 */
import { computed } from 'vue';
import { STATUS_META } from '../../model/status-machine';
import { formatAmount } from '../../model/metrics';
import type { ContractStatus, ContractVM } from '../../model/types';

const props = defineProps<{ contracts: ContractVM[] }>();
const emit = defineEmits<{ open: [id: string] }>();

const columns: ContractStatus[] = [
  'PENDING_APPROVAL',
  'APPROVING',
  'APPROVED',
  'SIGNING',
  'EXECUTING',
  'SUSPENDED',
  'COMPLETED',
  'TERMINATED'
];

const grouped = computed(() => {
  const map = new Map<ContractStatus, ContractVM[]>();
  columns.forEach(c => map.set(c, []));
  props.contracts.forEach(c => {
    if (map.has(c.status)) map.get(c.status)!.push(c);
  });
  return map;
});

function fmt(amount: number): string {
  const a = formatAmount(amount);
  return `${a.value}${a.unit}`;
}
</script>

<template>
  <div class="board">
    <div v-for="status in columns" :key="status" class="board-column">
      <div class="board-head">
        <span class="board-title">{{ STATUS_META[status].label }}</span>
        <span class="board-count ch-num">{{ grouped.get(status)?.length ?? 0 }}</span>
      </div>
      <div class="board-body">
        <button
          v-for="c in grouped.get(status) ?? []"
          :key="c.id"
          type="button"
          class="board-card"
          @click="emit('open', c.id)"
        >
          <span class="card-name">{{ c.name }}</span>
          <span class="card-no ch-num">{{ c.contractNo }}</span>
          <span class="card-meta">
            <span>{{ c.partyName }}</span>
            <strong class="ch-num">{{ fmt(c.amount) }}</strong>
          </span>
          <span class="card-foot">
            <span class="ch-num">{{ c.endDate }}</span>
            <span v-if="c.marks.length" class="card-marks">{{ c.marks.length }} 项标记</span>
          </span>
        </button>
        <div v-if="!grouped.get(status)?.length" class="board-empty">无合同</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.board {
  display: grid;
  grid-template-columns: repeat(4, minmax(220px, 1fr));
  gap: 12px;
  align-items: start;
}
.board-column {
  min-width: 0;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius);
  background: var(--ch-surface);
}
.board-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-bottom: 1px solid var(--ch-border-soft);
}
.board-title {
  color: var(--ch-text);
  font-size: 13px;
  font-weight: 600;
}
.board-count {
  padding: 1px 7px;
  border-radius: 4px;
  background: var(--ch-fill);
  color: var(--ch-muted);
  font-size: 11px;
}
.board-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px;
  max-height: 560px;
  overflow-y: auto;
}
.board-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius-sm);
  background: transparent;
  text-align: left;
  cursor: pointer;
}
.board-card:hover {
  border-color: var(--ch-primary);
  background: var(--ch-fill);
}
.card-name {
  color: var(--ch-text);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.4;
}
.card-no {
  color: var(--ch-faint);
  font-size: 11px;
}
.card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: var(--ch-muted);
  font-size: 11px;
}
.card-meta strong {
  color: var(--ch-text-2);
  font-weight: 600;
}
.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--ch-faint);
  font-size: 11px;
}
.card-marks {
  color: var(--ch-warning);
}
.board-empty {
  padding: 20px 8px;
  color: var(--ch-faint);
  font-size: 12px;
  text-align: center;
}
@media (max-width: 1280px) {
  .board {
    grid-template-columns: repeat(2, minmax(220px, 1fr));
  }
}
</style>
