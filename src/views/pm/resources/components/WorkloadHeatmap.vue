<script setup lang="ts">
// 20261127-chenweihua：资源热力表——行=人、列=日，单元格 load/capacity，底色按 level 用主题色透明度
import { computed } from 'vue';
import dayjs from 'dayjs';
import type { PmWorkloadDay, PmWorkloadUser } from '@/types/api/pm';

const props = defineProps<{ rows: PmWorkloadUser[]; dateFrom: string; dateTo: string }>();
const emit = defineEmits<{ (e: 'level', user: PmWorkloadUser): void }>();

const days = computed(() => {
  const out: { date: string; label: string; weekend: boolean }[] = [];
  let d = dayjs(props.dateFrom);
  const end = dayjs(props.dateTo);
  // 后端区间上限 62 天，这里同口径兜底防异常区间撑爆表格
  for (let i = 0; i < 62 && (d.isBefore(end) || d.isSame(end, 'day')); i += 1) {
    out.push({ date: d.format('YYYY-MM-DD'), label: d.format('MM-DD'), weekend: d.day() === 0 || d.day() === 6 });
    d = d.add(1, 'day');
  }
  return out;
});

const dayMap = computed(() => {
  const map = new Map<string, Map<string, PmWorkloadDay>>();
  for (const u of props.rows) {
    map.set(String(u.userId), new Map((u.days || []).map(x => [x.date, x])));
  }
  return map;
});

function cellOf(userId: string, date: string): PmWorkloadDay | undefined {
  return dayMap.value.get(String(userId))?.get(date);
}

const LEVEL_META: Record<string, { label: string; bg: string; text: string }> = {
  red: { label: '过载 >100%', bg: 'rgb(var(--error-color) / 0.16)', text: 'rgb(var(--error-color))' },
  yellow: { label: '偏高 85–100%', bg: 'rgb(var(--warning-color) / 0.16)', text: 'rgb(var(--warning-color))' },
  green: { label: '正常 60–85%', bg: 'rgb(var(--success-color) / 0.1)', text: 'var(--text-1)' },
  idle: { label: '闲置 <60% 或无容量', bg: 'transparent', text: 'var(--text-3)' }
};

function cellStyle(day?: PmWorkloadDay) {
  if (!day) return {};
  const meta = LEVEL_META[day.level];
  return meta ? { background: meta.bg, color: meta.text } : {};
}

function cellTitle(day: PmWorkloadDay | undefined, date: string): string {
  if (!day) return `${date}：无数据`;
  return `${date}：负载 ${day.load}h / 容量 ${day.capacity}h（${LEVEL_META[day.level]?.label || day.level}）`;
}

function hasRed(u: PmWorkloadUser): boolean {
  return (u.days || []).some(x => x.level === 'red');
}

function utilColor(u?: number | null): string {
  if (u === null || u === undefined) return 'var(--text-4)';
  if (u > 100) return 'rgb(var(--error-color))';
  if (u >= 85) return 'rgb(var(--warning-color))';
  if (u < 60) return 'var(--text-3)';
  return 'rgb(var(--success-color))';
}
</script>

<template>
  <div class="heatmap-wrap">
    <div class="legend">
      <span v-for="(meta, key) in LEVEL_META" :key="key" class="legend-item">
        <span class="legend-swatch" :style="{ background: meta.bg, borderColor: meta.text }" />
        {{ meta.label }}
      </span>
      <span class="legend-note">单元格 = 负载h / 容量h；请假日容量 0，有分配即标红</span>
    </div>
    <div class="heatmap-scroll">
      <table class="heatmap">
        <thead>
          <tr>
            <th class="sticky-col">成员</th>
            <th v-for="d in days" :key="d.date" :class="{ weekend: d.weekend }">{{ d.label }}</th>
            <th class="util-col">利用率</th>
            <th class="op-col">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="u in rows" :key="u.userId">
            <td class="sticky-col user-name">{{ u.userName || u.userId }}</td>
            <td
              v-for="d in days"
              :key="d.date"
              class="heat-cell"
              :style="cellStyle(cellOf(u.userId, d.date))"
              :title="cellTitle(cellOf(u.userId, d.date), d.date)"
            >
              <template v-if="cellOf(u.userId, d.date)">
                {{ cellOf(u.userId, d.date)?.load }}/{{ cellOf(u.userId, d.date)?.capacity }}
              </template>
              <template v-else>—</template>
            </td>
            <td class="util-col">
              <div class="util">
                <span class="util-track">
                  <span
                    class="util-fill"
                    :style="{
                      width: `${Math.min(Number(u.utilization || 0), 100)}%`,
                      background: utilColor(u.utilization)
                    }"
                  />
                </span>
                <span class="util-val">{{ u.utilization == null ? '—' : `${u.utilization}%` }}</span>
              </div>
            </td>
            <td class="op-col">
              <NButton v-if="hasRed(u)" size="tiny" type="primary" secondary @click="emit('level', u)">
                浮动内平衡
              </NButton>
              <span v-else class="op-none">—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.heatmap-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.legend {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 11px;
  color: var(--text-2);
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.legend-swatch {
  width: 12px;
  height: 12px;
  border-radius: 2px;
  border: 1px solid var(--line-color);
}
.legend-note {
  color: var(--text-3);
}
.heatmap-scroll {
  overflow-x: auto;
  border: 1px solid var(--line-color);
  border-radius: var(--app-radius);
}
.heatmap {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.heatmap th {
  padding: 8px 6px;
  font-weight: 600;
  color: var(--text-2);
  background: var(--fill-3);
  border-bottom: 1px solid var(--line-color);
  white-space: nowrap;
}
.heatmap th.weekend {
  color: var(--text-4);
}
.heatmap td {
  padding: 6px;
  height: 44px;
  text-align: center;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
  white-space: nowrap;
}
.heatmap tr:last-child td {
  border-bottom: none;
}
.sticky-col {
  position: sticky;
  left: 0;
  z-index: 1;
  min-width: 88px;
  text-align: left;
  background: rgb(var(--container-bg-color));
  border-right: 1px solid var(--line-color);
}
thead .sticky-col {
  background: var(--fill-3);
}
.user-name {
  padding-left: 10px;
  font-weight: 500;
}
.heat-cell {
  min-width: 64px;
  font-variant-numeric: tabular-nums;
}
.util-col {
  min-width: 120px;
}
.util {
  display: flex;
  align-items: center;
  gap: 6px;
}
.util-track {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: var(--fill-3);
  overflow: hidden;
}
.util-fill {
  display: block;
  height: 100%;
}
.util-val {
  flex: 0 0 44px;
  text-align: right;
  color: var(--text-2);
}
.op-col {
  min-width: 96px;
}
.op-none {
  color: var(--text-4);
}
</style>
