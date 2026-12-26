<script setup lang="ts">
/**
 * 台账：日历视图（按到期日归档）
 *
 * 依赖：ContractVM 列表、到期口径
 * 被依赖：台账编排页
 * 约束：与列表/看板共享同一份筛选结果；按当前月的到期日排布；
 *       逾期合同用语义色标注，点击进详情。
 */
import { computed, ref } from 'vue';
import type { ContractVM } from '../../model/types';

const props = defineProps<{ contracts: ContractVM[] }>();
const emit = defineEmits<{ open: [id: string] }>();

const cursor = ref(new Date());
const year = computed(() => cursor.value.getFullYear());
const month = computed(() => cursor.value.getMonth());

const weekDays = ['一', '二', '三', '四', '五', '六', '日'];

const cells = computed(() => {
  const first = new Date(year.value, month.value, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year.value, month.value + 1, 0).getDate();
  const rows: { date: string; day: number; inMonth: boolean; contracts: ContractVM[] }[] = [];
  for (let i = 0; i < startOffset; i += 1) {
    rows.push({ date: '', day: 0, inMonth: false, contracts: [] });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    const date = `${year.value}-${String(month.value + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    rows.push({ date, day: d, inMonth: true, contracts: props.contracts.filter(c => c.endDate === date) });
  }
  return rows;
});

function shift(delta: number): void {
  cursor.value = new Date(year.value, month.value + delta, 1);
}
</script>

<template>
  <div class="calendar">
    <div class="cal-head">
      <div class="cal-controls">
        <button type="button" class="cal-nav" @click="shift(-1)">‹</button>
        <strong class="ch-num">{{ year }} 年 {{ month + 1 }} 月</strong>
        <button type="button" class="cal-nav" @click="shift(1)">›</button>
      </div>
      <span class="ch-muted">按合同到期日排布 · 共 {{ contracts.length }} 份在查看范围</span>
    </div>
    <div class="cal-grid">
      <div v-for="w in weekDays" :key="w" class="cal-weekday">{{ w }}</div>
      <div v-for="(cell, i) in cells" :key="i" class="cal-cell" :class="{ outside: !cell.inMonth }">
        <template v-if="cell.inMonth">
          <span class="cal-day ch-num">{{ cell.day }}</span>
          <button
            v-for="c in cell.contracts.slice(0, 3)"
            :key="c.id"
            type="button"
            class="cal-event"
            @click="emit('open', c.id)"
          >
            <span class="event-dot" :class="{ overdue: c.marks.includes('overdue') }" />
            <span class="event-name">{{ c.name }}</span>
          </button>
          <span v-if="cell.contracts.length > 3" class="cal-more">还有 {{ cell.contracts.length - 3 }} 份</span>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.calendar {
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius);
  background: var(--ch-surface);
  overflow: hidden;
}
.cal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--ch-border-soft);
  font-size: 12px;
}
.cal-controls {
  display: flex;
  align-items: center;
  gap: 10px;
}
.cal-controls strong {
  color: var(--ch-text);
  font-size: 14px;
}
.cal-nav {
  width: 26px;
  height: 26px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius-sm);
  background: transparent;
  color: var(--ch-text-2);
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}
.cal-nav:hover {
  background: var(--ch-fill);
}
.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}
.cal-weekday {
  padding: 8px 10px;
  border-bottom: 1px solid var(--ch-border-soft);
  color: var(--ch-muted);
  font-size: 11px;
  text-align: center;
}
.cal-cell {
  min-height: 96px;
  padding: 6px;
  border-right: 1px solid var(--ch-border-soft);
  border-bottom: 1px solid var(--ch-border-soft);
}
.cal-cell:nth-child(7n) {
  border-right: 0;
}
.cal-cell.outside {
  background: var(--ch-fill);
}
.cal-day {
  display: block;
  margin-bottom: 4px;
  color: var(--ch-text-2);
  font-size: 11px;
}
.cal-event {
  display: flex;
  align-items: center;
  gap: 5px;
  width: 100%;
  padding: 3px 4px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: var(--ch-text-2);
  font-size: 11px;
  text-align: left;
  cursor: pointer;
}
.cal-event:hover {
  background: var(--ch-fill);
}
.event-dot {
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--ch-primary);
}
.event-dot.overdue {
  background: var(--ch-error);
}
.event-name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.cal-more {
  display: block;
  padding: 2px 4px;
  color: var(--ch-muted);
  font-size: 10px;
}
</style>
