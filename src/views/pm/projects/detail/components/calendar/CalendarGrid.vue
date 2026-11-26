<script setup lang="ts">
// 20261127-chenweihua：日历网格——7 列逐周铺排，跨天任务连续条；
// 改期用原生 HTML5 拖拽（周级 dragover/drop 按落点列换算日期），点击条开详情。
import { ref } from 'vue';
import dayjs from 'dayjs';
import type { PmTask } from '@/types/api/pm';
import { shiftRange } from './layout';
import type { CalendarDay, CalendarSegment, CalendarWeek } from './layout';

defineProps<{ weeks: CalendarWeek[]; tall?: boolean }>();
const emit = defineEmits<{
  open: [taskId: string];
  reschedule: [payload: { task: PmTask; newStart: string; newEnd: string }];
}>();

const dragState = ref<{ task: PmTask; anchor: string } | null>(null);
const hoverDate = ref<string | null>(null);

function segClass(seg: CalendarSegment) {
  const cat = seg.task.statusCategory;
  const overdue =
    seg.task.plannedEnd && cat !== 'done' && cat !== 'closed' && dayjs(seg.task.plannedEnd).isBefore(dayjs(), 'day');
  return {
    'is-done': cat === 'done' || cat === 'closed',
    'is-overdue': Boolean(overdue),
    'cont-before': seg.continuesBefore,
    'cont-after': seg.continuesAfter
  };
}

function segTitle(seg: CalendarSegment): string {
  const t = seg.task;
  const range = `${t.plannedStart ?? '?'} ~ ${t.plannedEnd ?? '?'}`;
  return `${t.taskCode ? `${t.taskCode} ` : ''}${t.title}（${range}）\n点击查看，拖动改期`;
}

function weekMinHeight(week: CalendarWeek, tall?: boolean): string {
  if (tall) return '360px';
  return `${34 + Math.max(week.laneCount, 1) * 24 + 6}px`;
}

function colFromEvent(e: DragEvent): number {
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const ratio = (e.clientX - rect.left) / rect.width;
  return Math.min(6, Math.max(0, Math.floor(ratio * 7)));
}

function onDragStart(e: DragEvent, week: CalendarWeek, seg: CalendarSegment) {
  dragState.value = { task: seg.task, anchor: week.days[seg.startCol].date };
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(seg.task.id));
  }
}

function onDragEnd() {
  dragState.value = null;
  hoverDate.value = null;
}

function onWeekDragOver(e: DragEvent, week: CalendarWeek) {
  if (!dragState.value) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  hoverDate.value = week.days[colFromEvent(e)]?.date ?? null;
}

function onWeekDrop(e: DragEvent, week: CalendarWeek) {
  if (!dragState.value) return;
  e.preventDefault();
  const day = week.days[colFromEvent(e)];
  const state = dragState.value;
  dragState.value = null;
  hoverDate.value = null;
  if (!day) return;
  const shifted = shiftRange({ task: state.task, anchorDate: state.anchor, dropDate: day.date });
  if (shifted) emit('reschedule', { task: state.task, ...shifted });
}

function dayClass(day: CalendarDay) {
  return {
    'out-month': !day.inMonth,
    'is-today': day.isToday,
    'is-weekend': day.isWeekend,
    'drop-target': hoverDate.value === day.date
  };
}
</script>

<template>
  <div class="calendar-grid">
    <div class="weekday-head">
      <span v-for="name in ['周一', '周二', '周三', '周四', '周五', '周六', '周日']" :key="name">{{ name }}</span>
    </div>
    <div
      v-for="week in weeks"
      :key="week.key"
      class="week"
      @dragover="onWeekDragOver($event, week)"
      @drop="onWeekDrop($event, week)"
    >
      <div class="days">
        <div
          v-for="day in week.days"
          :key="day.date"
          class="day"
          :class="dayClass(day)"
          :style="{ minHeight: weekMinHeight(week, tall) }"
        >
          <span class="day-num">{{ day.dayNum }}</span>
        </div>
      </div>
      <div class="bars">
        <div
          v-for="seg in week.segments"
          :key="`${week.key}-${seg.task.id}`"
          class="bar"
          :class="segClass(seg)"
          :style="{ gridColumn: `${seg.startCol + 1} / span ${seg.span}`, gridRow: seg.lane + 1 }"
          :title="segTitle(seg)"
          draggable="true"
          role="button"
          tabindex="0"
          @dragstart="onDragStart($event, week, seg)"
          @dragend="onDragEnd"
          @click.stop="emit('open', String(seg.task.id))"
          @keydown.enter="emit('open', String(seg.task.id))"
        >
          <span class="bar-text">
            <template v-if="seg.task.taskCode">{{ seg.task.taskCode }}</template>
            {{ seg.task.title }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.calendar-grid {
  border: 1px solid var(--line-color);
  border-radius: var(--app-radius);
  overflow: hidden;
}
.weekday-head {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  background: var(--fill-2);
  border-bottom: 1px solid var(--line-color);
}
.weekday-head span {
  padding: 8px 6px;
  text-align: center;
  font-size: 12px;
  color: var(--text-2);
}
.week {
  position: relative;
}
.week + .week {
  border-top: 1px solid var(--line-color);
}
.days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
}
.day {
  padding: 4px 6px;
  background: var(--surface-bg-color);
}
.day + .day {
  border-left: 1px solid var(--line-color);
}
.day.is-weekend {
  background: rgb(var(--base-text-color) / 0.03);
}
.day.out-month .day-num {
  color: var(--text-4);
}
.day-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  font-size: 12px;
  color: var(--text-2);
  border-radius: 4px;
}
.day.is-today .day-num {
  background: rgb(var(--primary-color));
  color: #fff;
  font-weight: 600;
}
.day.drop-target {
  background: rgb(var(--primary-color) / 0.1);
}
.bars {
  position: absolute;
  inset: 30px 0 4px;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  grid-auto-rows: 22px;
  row-gap: 2px;
  pointer-events: none;
}
.bar {
  pointer-events: auto;
  display: flex;
  align-items: center;
  margin: 0 3px;
  padding: 0 6px;
  font-size: 12px;
  border-radius: 4px;
  background: rgb(var(--primary-color) / 0.12);
  border-left: 3px solid rgb(var(--primary-color));
  color: rgb(var(--primary-color));
  cursor: pointer;
  overflow: hidden;
  transition: background-color 0.15s;
}
.bar:hover {
  background: rgb(var(--primary-color) / 0.2);
}
.bar.is-done {
  background: rgb(var(--success-color) / 0.12);
  border-left-color: rgb(var(--success-color));
  color: rgb(var(--success-color));
}
.bar.is-done:hover {
  background: rgb(var(--success-color) / 0.2);
}
.bar.is-overdue {
  background: rgb(var(--error-color) / 0.1);
  border-left-color: rgb(var(--error-color));
  color: rgb(var(--error-color));
}
.bar.is-overdue:hover {
  background: rgb(var(--error-color) / 0.18);
}
.bar.cont-before {
  margin-left: 0;
  border-left: none;
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}
.bar.cont-after {
  margin-right: 0;
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}
.bar-text {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
