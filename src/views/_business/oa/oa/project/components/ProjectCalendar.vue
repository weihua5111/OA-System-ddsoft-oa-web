<script setup lang="ts">
/**
 * 项目日历视图组件
 * FlowEngine Reborn 前端项目
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import {
  NButton,
  NButtonGroup,
  NCard,
  NEmpty,
  NIcon,
  NPopover,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import { AddOutline, ChevronBackOutline, ChevronForwardOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import type { CalendarEvent, CalendarViewMode, Project } from '../types';
import { fetchCalendarEvents } from '../api';

const props = defineProps<{
  projectId?: string;
}>();

const emit = defineEmits<{
  (e: 'open-detail', project: Project): void;
}>();

const message = useMessage();

/** 视图模式 */
const viewMode = ref<CalendarViewMode>('month');

/** 视图模式选项 */
const viewModeOptions = [
  { label: '月视图', value: 'month' },
  { label: '周视图', value: 'week' },
  { label: '日视图', value: 'day' }
];

/** 当前日期 */
const currentDate = ref(new Date());

/** 日历数据 */
const loading = ref(false);
const events = ref<CalendarEvent[]>([]);

/** 当前月份的日期网格 */
const calendarDays = computed(() => {
  const year = currentDate.value.getFullYear();
  const month = currentDate.value.getMonth();

  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  const startWeekDay = firstDay.getDay();
  const daysInMonth = lastDay.getDate();

  const days: { date: Date; isCurrentMonth: boolean; isToday: boolean; events: CalendarEvent[] }[] = [];

  // 上月的日期
  const prevMonth = new Date(year, month, 0);
  for (let i = startWeekDay - 1; i >= 0; i--) {
    days.push({
      date: new Date(year, month - 1, prevMonth.getDate() - i),
      isCurrentMonth: false,
      isToday: false,
      events: []
    });
  }

  // 当月的日期
  const today = new Date();
  for (let i = 1; i <= daysInMonth; i++) {
    const date = new Date(year, month, i);
    days.push({
      date,
      isCurrentMonth: true,
      isToday:
        date.getDate() === today.getDate() &&
        date.getMonth() === today.getMonth() &&
        date.getFullYear() === today.getFullYear(),
      events: getEventsForDate(date)
    });
  }

  // 下月的日期
  const remainingDays = 42 - days.length;
  for (let i = 1; i <= remainingDays; i++) {
    days.push({
      date: new Date(year, month + 1, i),
      isCurrentMonth: false,
      isToday: false,
      events: []
    });
  }

  return days;
});

/** 周标题 */
const weekTitles = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/** 星期几的日期数组 */
const weekDays = computed(() => {
  const days: { date: Date; isToday: boolean; events: CalendarEvent[] }[] = [];
  const start = new Date(currentDate.value);
  start.setDate(start.getDate() - start.getDay());

  for (let i = 0; i < 7; i++) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    days.push({
      date,
      isToday: isToday(date),
      events: getEventsForDate(date)
    });
  }

  return days;
});

/** 获取某一天的事件 */
function getEventsForDate(date: Date): CalendarEvent[] {
  const dateStr = formatDateStr(date);
  return events.value.filter(e => e.date.startsWith(dateStr));
}

/** 格式化日期字符串 */
function formatDateStr(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 判断是否是今天 */
function isToday(date: Date): boolean {
  const today = new Date();
  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  );
}

/** 获取事件类型颜色 */
function getEventColor(event: CalendarEvent): string {
  if (event.color) return event.color;

  switch (event.type) {
    case 'milestone':
      return '#faad14';
    case 'deadline':
      return '#ff4d4f';
    case 'meeting':
      return '#1890ff';
    case 'task':
      return '#52c41a';
    default:
      return '#1890ff';
  }
}

/** 加载日历事件 */
async function loadCalendarEvents() {
  loading.value = true;

  try {
    let startDate: Date;
    let endDate: Date;

    if (viewMode.value === 'month') {
      startDate = new Date(currentDate.value.getFullYear(), currentDate.value.getMonth() - 1, 1);
      endDate = new Date(currentDate.value.getFullYear(), currentDate.value.getMonth() + 2, 0);
    } else if (viewMode.value === 'week') {
      startDate = new Date(currentDate.value);
      startDate.setDate(startDate.getDate() - startDate.getDay());
      endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + 6);
    } else {
      startDate = new Date(currentDate.value);
      endDate = new Date(currentDate.value);
    }

    const res = await fetchCalendarEvents({
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
      projectId: props.projectId
    });

    if (res.data?.data) {
      events.value = res.data.data || [];
    } else {
      events.value = [];
    }
  } catch (error) {
    message.error('加载日历数据失败');
    console.error('Load calendar events error:', error);
  } finally {
    loading.value = false;
  }
}

/** 上一步 */
function handlePrev() {
  if (viewMode.value === 'month') {
    currentDate.value = new Date(currentDate.value.getFullYear(), currentDate.value.getMonth() - 1, 1);
  } else if (viewMode.value === 'week') {
    currentDate.value = new Date(currentDate.value.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else {
    currentDate.value = new Date(currentDate.value.getTime() - 24 * 60 * 60 * 1000);
  }
}

/** 下一步 */
function handleNext() {
  if (viewMode.value === 'month') {
    currentDate.value = new Date(currentDate.value.getFullYear(), currentDate.value.getMonth() + 1, 1);
  } else if (viewMode.value === 'week') {
    currentDate.value = new Date(currentDate.value.getTime() + 7 * 24 * 60 * 60 * 1000);
  } else {
    currentDate.value = new Date(currentDate.value.getTime() + 24 * 60 * 60 * 1000);
  }
}

/** 回到今天 */
function handleToday() {
  currentDate.value = new Date();
}

/** 获取月份标题 */
function getMonthTitle(): string {
  const year = currentDate.value.getFullYear();
  const month = currentDate.value.getMonth() + 1;
  return `${year}年${month}月`;
}

/** 获取周标题 */
function getWeekTitle(): string {
  const start = new Date(currentDate.value);
  start.setDate(start.getDate() - start.getDay());
  const end = new Date(start);
  end.setDate(end.getDate() + 6);

  const formatDate = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
  return `${formatDate(start)} - ${formatDate(end)}`;
}

/** 获取日期标题 */
function getDateTitle(): string {
  return currentDate.value.toLocaleDateString(getLocale(), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  });
}

/** 获取标题 */
function getTitle(): string {
  switch (viewMode.value) {
    case 'month':
      return getMonthTitle();
    case 'week':
      return getWeekTitle();
    case 'day':
      return getDateTitle();
    default:
      return '';
  }
}

/** 事件点击 */
function handleEventClick(event: CalendarEvent) {
  emit('open-detail', {
    id: event.projectId,
    name: event.title,
    status: event.status
  } as Project);
}

/** 监听配置变化 */
watch(
  [viewMode, () => props.projectId],
  () => {
    loadCalendarEvents();
  },
  { immediate: true }
);

/** 生命周期 */
onMounted(() => {
  loadCalendarEvents();
});
</script>

<template>
  <div class="project-calendar">
    <!-- 工具栏 -->
    <div class="calendar-toolbar">
      <NSpace>
        <NSelect v-model:value="viewMode" :options="viewModeOptions" style="width: 100px" />
        <NButtonGroup>
          <NButton @click="handlePrev">
            <template #icon>
              <NIcon aria-hidden="true"><ChevronBackOutline /></NIcon>
            </template>
          </NButton>
          <NButton @click="handleToday">
            <template #icon>
              <Icon icon="ion:-today-outline" aria-hidden="true" />
            </template>
            今天
          </NButton>
          <NButton @click="handleNext">
            <template #icon>
              <NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon>
            </template>
          </NButton>
        </NButtonGroup>
      </NSpace>

      <span class="current-title">{{ getTitle() }}</span>

      <NButton type="primary">
        <template #icon>
          <NIcon aria-hidden="true"><AddOutline /></NIcon>
        </template>
        新建日程
      </NButton>
    </div>

    <!-- 日历内容 -->
    <NCard :bordered="false" class="calendar-container">
      <NSpin :show="loading">
        <!-- 月视图 -->
        <div v-if="viewMode === 'month'" class="calendar-month">
          <!-- 星期标题 -->
          <div class="calendar-header">
            <div v-for="title in weekTitles" :key="title" class="calendar-header-cell">
              {{ title }}
            </div>
          </div>

          <!-- 日期网格 -->
          <div class="calendar-grid">
            <div
              v-for="(day, index) in calendarDays"
              :key="index"
              class="calendar-cell"
              :class="{
                'is-other-month': !day.isCurrentMonth,
                'is-today': day.isToday
              }"
            >
              <div class="cell-date">
                <span class="date-number">{{ day.date.getDate() }}</span>
              </div>
              <div class="cell-events">
                <div
                  v-for="event in day.events.slice(0, 3)"
                  :key="event.id"
                  class="event-item"
                  :style="{ backgroundColor: getEventColor(event) }"
                  role="button"
                  tabindex="0"
                  @click="handleEventClick(event)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NPopover trigger="hover" placement="top">
                    <template #trigger>
                      <span class="event-title">{{ event.title }}</span>
                    </template>
                    <div class="event-popover">
                      <div class="popover-title">{{ event.title }}</div>
                      <div class="popover-time">{{ event.date }} {{ event.time || '' }}</div>
                      <div v-if="event.projectName" class="popover-project">项目：{{ event.projectName }}</div>
                    </div>
                  </NPopover>
                </div>
                <div v-if="day.events.length > 3" class="more-events">+{{ day.events.length - 3 }} 更多</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 周视图 -->
        <div v-else-if="viewMode === 'week'" class="calendar-week">
          <!-- 星期标题 -->
          <div class="calendar-header">
            <div class="header-time"></div>
            <div
              v-for="(day, index) in weekDays"
              :key="index"
              class="calendar-header-cell"
              :class="{ 'is-today': day.isToday }"
            >
              <span class="week-title">{{ weekTitles[index] }}</span>
              <span class="week-date" :class="{ 'is-today': day.isToday }">{{ day.date.getDate() }}</span>
            </div>
          </div>

          <!-- 时间网格 -->
          <div class="calendar-body">
            <div class="time-column">
              <div v-for="hour in 24" :key="hour" class="time-slot">{{ String(hour - 1).padStart(2, '0') }}:00</div>
            </div>
            <div class="events-column">
              <div v-for="(day, dayIndex) in weekDays" :key="dayIndex" class="day-column">
                <div v-for="hour in 24" :key="hour" class="hour-slot"></div>
                <div
                  v-for="event in day.events"
                  :key="event.id"
                  class="week-event"
                  :style="{ backgroundColor: getEventColor(event) }"
                  role="button"
                  tabindex="0"
                  @click="handleEventClick(event)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="event-time">{{ event.time || '' }}</span>
                  <span class="event-title">{{ event.title }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 日视图 -->
        <div v-else class="calendar-day">
          <div class="day-header">
            <div class="header-time">时间</div>
            <div class="header-content">
              <span class="day-title">{{ currentDate.toLocaleDateString(getLocale(), { weekday: 'long' }) }}</span>
              <span class="day-date">
                {{ currentDate.toLocaleDateString(getLocale(), { month: 'long', day: 'numeric' }) }}
              </span>
            </div>
          </div>

          <div class="day-body">
            <div class="time-column">
              <div v-for="hour in 24" :key="hour" class="time-slot">{{ String(hour - 1).padStart(2, '0') }}:00</div>
            </div>
            <div class="day-events">
              <div v-for="hour in 24" :key="hour" class="hour-slot"></div>
              <div
                v-for="event in events"
                :key="event.id"
                class="day-event"
                :style="{ backgroundColor: getEventColor(event) }"
                role="button"
                tabindex="0"
                @click="handleEventClick(event)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="event-time">{{ event.time || '' }}</div>
                <div class="event-title">{{ event.title }}</div>
                <div v-if="event.projectName" class="event-project">{{ event.projectName }}</div>
              </div>
            </div>
          </div>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.project-calendar {
  min-height: 500px;
}

.calendar-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.current-title {
  font-size: 18px;
  font-weight: 600;
  color: #262626;
}

.calendar-container {
  border-radius: 8px;
  min-height: 600px;
}

/* 月视图 */
.calendar-month {
  width: 100%;
}

.calendar-header {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  background: var(--hover-bg-color);
  border-bottom: 1px solid var(--line-color);
}

.calendar-header-cell {
  padding: 12px;
  text-align: center;
  font-weight: 600;
  color: var(--text-2);
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  grid-auto-rows: minmax(100px, auto);
}

.calendar-cell {
  border-right: 1px solid var(--line-color);
  border-bottom: 1px solid var(--line-color);
  min-height: 100px;
  padding: 4px;
}

.calendar-cell.is-other-month {
  background: var(--hover-bg-color);
}

.calendar-cell.is-today {
  background: rgb(var(--primary-color) / 0.06);
}

.cell-date {
  display: flex;
  justify-content: center;
  margin-bottom: 4px;
}

.date-number {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-weight: 500;
}

.is-today .date-number {
  background: rgb(var(--primary-color));
  color: white;
}

.cell-events {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.event-item {
  padding: 2px 4px;
  border-radius: 2px;
  color: white;
  font-size: 12px;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.event-title {
  overflow: hidden;
  text-overflow: ellipsis;
}

.more-events {
  font-size: 11px;
  color: var(--text-3);
  cursor: pointer;
}

.more-events:hover {
  color: rgb(var(--primary-color));
}

/* 周视图 */
.calendar-week {
  width: 100%;
  overflow-x: auto;
}

.calendar-week .calendar-header {
  display: flex;
  position: sticky;
  top: 0;
  z-index: 10;
}

.header-time {
  width: 60px;
  flex-shrink: 0;
}

.calendar-week .calendar-header-cell {
  flex: 1;
  min-width: 120px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.calendar-week .is-today {
  background: rgb(var(--primary-color) / 0.06);
}

.week-title {
  font-size: 12px;
  color: var(--text-2);
}

.week-date {
  font-size: 20px;
  font-weight: 600;
  margin-top: 4px;
}

.week-date.is-today {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--primary-color));
  color: white;
  border-radius: 50%;
}

.calendar-body {
  display: flex;
  max-height: 600px;
  overflow-y: auto;
}

.time-column {
  width: 60px;
  flex-shrink: 0;
}

.time-slot {
  height: 40px;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 4px;
  font-size: 12px;
  color: var(--text-3);
  border-bottom: 1px solid var(--line-color);
}

.events-column {
  display: flex;
  flex: 1;
}

.day-column {
  flex: 1;
  min-width: 120px;
  position: relative;
  border-right: 1px solid var(--line-color);
}

.hour-slot {
  height: 40px;
  border-bottom: 1px solid var(--line-color);
}

.week-event {
  position: absolute;
  left: 2px;
  right: 2px;
  padding: 4px;
  border-radius: 4px;
  color: white;
  font-size: 12px;
  cursor: pointer;
  overflow: hidden;
}

.event-time {
  font-size: 11px;
  opacity: 0.8;
}

/* 日视图 */
.calendar-day {
  width: 100%;
}

.day-header {
  display: flex;
  background: var(--hover-bg-color);
  border-bottom: 1px solid var(--line-color);
}

.header-content {
  flex: 1;
  padding: 12px;
  text-align: center;
}

.day-title {
  font-weight: 600;
  font-size: 16px;
  display: block;
}

.day-date {
  font-size: 14px;
  color: var(--text-2);
}

.day-body {
  display: flex;
  max-height: 600px;
  overflow-y: auto;
}

.day-events {
  flex: 1;
  position: relative;
}

.day-event {
  position: absolute;
  left: 4px;
  right: 4px;
  padding: 8px;
  border-radius: 4px;
  color: white;
  cursor: pointer;
}

.day-event .event-time {
  font-size: 12px;
  opacity: 0.8;
}

.day-event .event-title {
  font-size: 14px;
  font-weight: 500;
}

.day-event .event-project {
  font-size: 12px;
  opacity: 0.8;
  margin-top: 4px;
}

/* 事件气泡 */
.event-popover {
  padding: 4px;
}

.popover-title {
  font-weight: 600;
  margin-bottom: 4px;
}

.popover-time {
  font-size: 12px;
  color: var(--text-2);
}

.popover-project {
  font-size: 12px;
  color: rgb(var(--primary-color));
  margin-top: 4px;
}
</style>
