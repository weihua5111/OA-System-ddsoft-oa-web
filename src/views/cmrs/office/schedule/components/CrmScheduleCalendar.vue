<script setup lang="ts">
/**
 * 日程日历（日视图 / 周视图）
 *
 * 20261027-chenweihua：原型《日程管理》的日历模式是**按小时铺的时间轴网格** ——
 * 左边一列是时间刻度（00 ~ 23），上面一条是日期表头，下面是全天行 + 各小时行，
 * 事件按开始时间落在对应的小时格里（同一格多条就往下排）。
 *
 * <p>日视图只有一列（当天），周视图七列（本周一到周日）。
 * 事件配色按状态：未开始=黄、进行中=蓝、已超时=红、已完成=绿、已取消=灰。
 */
import { computed } from 'vue';
import { formatCrmText } from '@/views/cmrs/utils/format';
import { CRM_SCHEDULE_STATUS_LABEL } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import type { CrmSchedule } from '@/types/api/cmrs';

interface Props {
  /** 日程数据 */
  schedules: CrmSchedule[];
  /** 视图模式 */
  mode: 'day' | 'week';
  /** 基准日期（日视图 = 当天；周视图 = 该周任意一天） */
  anchor: Date;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  eventClick: [schedule: CrmSchedule];
}>();

/** 小时刻度（00 ~ 23） */
const HOURS = Array.from({ length: 24 }, (_, index) => index);

/** 状态配色类 */
const STATUS_CLASS: Record<string, string> = {
  not_started: 'crm-schedule-calendar__event--pending',
  doing: 'crm-schedule-calendar__event--doing',
  timeout: 'crm-schedule-calendar__event--timeout',
  finished: 'crm-schedule-calendar__event--finished',
  cancelled: 'crm-schedule-calendar__event--cancelled'
};

/** 取某天的零点 */
function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

/** 视图里的日期列 */
const days = computed(() => {
  const anchor = startOfDay(props.anchor);
  if (props.mode === 'day') return [anchor];
  // 周视图：取本周周一
  const weekday = anchor.getDay() === 0 ? 7 : anchor.getDay();
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() - (weekday - 1));
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + index);
    return day;
  });
});

/** 星期文案 */
const WEEK_TEXT = ['日', '一', '二', '三', '四', '五', '六'];

/** 日期表头 */
const headers = computed(() =>
  days.value.map(day => ({
    key: day.toISOString(),
    weekday: `周${WEEK_TEXT[day.getDay()]}`,
    date: `${day.getMonth() + 1}/${day.getDate()}`
  }))
);

/** 某天的日程（全天 + 按小时分组） */
interface DayBucket {
  allDay: CrmSchedule[];
  byHour: CrmSchedule[][];
}

const buckets = computed<Map<string, DayBucket>>(() => {
  const map = new Map<string, DayBucket>();
  days.value.forEach(day => {
    const key = day.toISOString();
    map.set(key, { allDay: [], byHour: HOURS.map(() => []) });
  });
  props.schedules.forEach(item => {
    if (!item.startTime) return;
    const start = new Date(item.startTime);
    if (Number.isNaN(start.getTime())) return;
    const key = startOfDay(start).toISOString();
    const bucket = map.get(key);
    if (!bucket) return;
    const end = item.endTime ? new Date(item.endTime) : null;
    const isAllDay = !end || end.getTime() - start.getTime() >= 24 * 3600 * 1000;
    if (isAllDay) {
      bucket.allDay.push(item);
      return;
    }
    bucket.byHour[start.getHours()].push(item);
  });
  return map;
});

function bucketOf(key: string): DayBucket {
  return buckets.value.get(key) ?? { allDay: [], byHour: HOURS.map(() => []) };
}

/** 事件标题：状态 + 标题（原型上是「未开始跟进任务事件」这种连写） */
function eventText(item: CrmSchedule): string {
  return `${crmLabel(CRM_SCHEDULE_STATUS_LABEL, item.status)}${formatCrmText(item.title)}`;
}
</script>

<template>
  <div class="crm-schedule-calendar">
    <!-- 日期表头 -->
    <div class="crm-schedule-calendar__head" :style="{ gridTemplateColumns: `64px repeat(${days.length}, 1fr)` }">
      <div class="crm-schedule-calendar__head-cell">时间</div>
      <div v-for="header in headers" :key="header.key" class="crm-schedule-calendar__head-cell">
        <div class="crm-schedule-calendar__weekday">{{ header.weekday }}</div>
        <div class="crm-schedule-calendar__date">{{ header.date }}</div>
      </div>
    </div>

    <!-- 全天行 -->
    <div class="crm-schedule-calendar__row" :style="{ gridTemplateColumns: `64px repeat(${days.length}, 1fr)` }">
      <div class="crm-schedule-calendar__time">全天</div>
      <div
        v-for="header in headers"
        :key="header.key"
        class="crm-schedule-calendar__cell crm-schedule-calendar__cell--allday"
      >
        <div
          v-for="item in bucketOf(header.key).allDay"
          :key="item.id"
          class="crm-schedule-calendar__event"
          :class="STATUS_CLASS[item.status] ?? 'crm-schedule-calendar__event--pending'"
          @click="emit('eventClick', item)"
        >
          {{ eventText(item) }}
        </div>
      </div>
    </div>

    <!-- 各小时行 -->
    <div
      v-for="hour in HOURS"
      :key="hour"
      class="crm-schedule-calendar__row"
      :style="{ gridTemplateColumns: `64px repeat(${days.length}, 1fr)` }"
    >
      <div class="crm-schedule-calendar__time">{{ String(hour).padStart(2, '0') }}</div>
      <div v-for="header in headers" :key="header.key" class="crm-schedule-calendar__cell">
        <div
          v-for="item in bucketOf(header.key).byHour[hour]"
          :key="item.id"
          class="crm-schedule-calendar__event"
          :class="STATUS_CLASS[item.status] ?? 'crm-schedule-calendar__event--pending'"
          @click="emit('eventClick', item)"
        >
          {{ eventText(item) }}
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.crm-schedule-calendar {
  border: 1px solid rgb(var(--n-border-color));
  border-radius: 4px;
  overflow: hidden;
}

.crm-schedule-calendar__head,
.crm-schedule-calendar__row {
  display: grid;
  align-items: stretch;
}

.crm-schedule-calendar__head {
  background: rgb(var(--n-color-modal));
  border-bottom: 1px solid rgb(var(--n-border-color));
}

.crm-schedule-calendar__head-cell {
  padding: 8px 10px;
  text-align: center;
  border-left: 1px solid rgb(var(--n-border-color));
}

.crm-schedule-calendar__weekday {
  font-size: 13px;
  font-weight: 600;
}

.crm-schedule-calendar__date {
  font-size: 12px;
  opacity: 0.65;
}

.crm-schedule-calendar__row {
  min-height: 44px;
  border-bottom: 1px solid rgb(var(--n-border-color));
}

.crm-schedule-calendar__time {
  padding: 6px 8px;
  font-size: 12px;
  opacity: 0.65;
  border-right: 1px solid rgb(var(--n-border-color));
}

.crm-schedule-calendar__cell {
  padding: 4px;
  border-left: 1px solid rgb(var(--n-border-color));
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.crm-schedule-calendar__cell--allday {
  min-height: 32px;
}

.crm-schedule-calendar__event {
  padding: 4px 8px;
  border-radius: 3px;
  font-size: 12px;
  color: #fff;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.crm-schedule-calendar__event--pending {
  background: rgb(var(--n-color-warning));
}

.crm-schedule-calendar__event--doing {
  background: rgb(var(--n-color-info));
}

.crm-schedule-calendar__event--timeout {
  background: rgb(var(--n-color-error));
}

.crm-schedule-calendar__event--finished {
  background: rgb(var(--n-color-success));
}

.crm-schedule-calendar__event--cancelled {
  background: rgb(var(--n-color-3));
}
</style>
