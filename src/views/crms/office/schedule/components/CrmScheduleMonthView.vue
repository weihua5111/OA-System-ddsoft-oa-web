<script setup lang="ts">
/**
 * 日程月视图
 *
 * 20261030-chenweihua：原型《日程管理》的月视图是一张七列月历，
 * 每格里按天摆事件条（状态 + 类型 + 事件），超过 4 条的折成「查看全部(N条)」链接。
 * 框架复用 {@link CrmOfficeMonthGrid}（与《考勤日历》同一套月历），
 * 这里只负责把日程按天分桶、把事件条摆进格子里。
 */
import { computed } from 'vue';
import CrmOfficeMonthGrid from '@/views/crms/office/components/CrmOfficeMonthGrid.vue';
import type { OfficeMonthCell } from '@/views/crms/office/components/officeMonthGrid';
import {
  SCHEDULE_EVENT_CELL_LIMIT,
  scheduleEventText,
  scheduleEventToneOf
} from '@/views/crms/office/schedule/components/scheduleEventDict';
import type { CrmSchedule } from '@/types/api/crms';

interface Props {
  /** 当前月份的第一天（'YYYY-MM-DD'） */
  monthStart: string;
  /** 日程数据 */
  schedules: CrmSchedule[];
  /** 加载中 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), { loading: false });

const emit = defineEmits<{
  /** 点击事件 */
  eventClick: [schedule: CrmSchedule];
}>();

/** 一格里要显示的事件 */
interface CellEvents {
  /** 摆在格子里的（前 4 条） */
  shown: CrmSchedule[];
  /** 折叠掉的条数 */
  moreCount: number;
}

const EMPTY_EVENTS: CellEvents = { shown: [], moreCount: 0 };

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const cellEvents = computed<Map<string, CellEvents>>(() => {
  const map = new Map<string, CellEvents>();
  props.schedules.forEach(item => {
    if (!item.startTime) return;
    const start = new Date(item.startTime);
    if (Number.isNaN(start.getTime())) return;
    const key = formatDate(start);
    const bucket = map.get(key) ?? { shown: [], moreCount: 0 };
    bucket.shown.push(item);
    map.set(key, bucket);
  });
  map.forEach(bucket => {
    const total = bucket.shown.length;
    bucket.shown = bucket.shown.slice(0, SCHEDULE_EVENT_CELL_LIMIT);
    bucket.moreCount = total - bucket.shown.length;
  });
  return map;
});

function eventsOf(date: string): CellEvents {
  return cellEvents.value.get(date) ?? EMPTY_EVENTS;
}

/** 「查看全部(N条)」链接 */
function moreTextOf(events: CellEvents): string {
  return `查看全部(${events.shown.length + events.moreCount}条)`;
}

/** 事件条的配色类名 */
function toneClassOf(item: CrmSchedule): string {
  return `crm-schedule-month__event--${scheduleEventToneOf(item)}`;
}

defineSlots<{
  cell: (props: { cell: OfficeMonthCell }) => unknown;
}>();
</script>

<template>
  <div class="crm-schedule-month">
    <CrmOfficeMonthGrid :month-start="props.monthStart" :loading="props.loading">
      <template #cell="{ cell }">
        <div
          v-for="item in eventsOf(cell.date).shown"
          :key="item.id"
          class="crm-schedule-month__event"
          :class="toneClassOf(item)"
          @click="emit('eventClick', item)"
        >
          {{ scheduleEventText(item) }}
        </div>
        <div v-if="eventsOf(cell.date).moreCount > 0" class="crm-schedule-month__more">
          {{ moreTextOf(eventsOf(cell.date)) }}
        </div>
      </template>
    </CrmOfficeMonthGrid>
  </div>
</template>

<style scoped>
.crm-schedule-month__event {
  padding: 2px 6px;
  margin-bottom: 2px;
  border-radius: 2px;
  font-size: 12px;
  color: #fff;
  cursor: pointer;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.crm-schedule-month__event--pending {
  background: rgb(var(--n-color-warning));
}

.crm-schedule-month__event--doing {
  background: rgb(var(--n-color-info));
}

.crm-schedule-month__event--timeout {
  background: rgb(var(--n-color-error));
}

.crm-schedule-month__event--done {
  background: rgb(var(--n-color-success));
}

.crm-schedule-month__event--cancelled {
  background: rgb(var(--n-color-3));
}

.crm-schedule-month__more {
  font-size: 12px;
  color: rgb(var(--n-color-info));
  cursor: pointer;
}
</style>
