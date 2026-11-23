<script setup lang="ts">
/**
 * 日历面板变体1 - 紧凑型日历+日程列表
 *
 * 功能说明：
 * 1. 紧凑型日历视图（顶部）
 * 2. 日程事件列表（底部）
 * 3. 支持点击日期查看该日日程
 * 4. 日程类型颜色区分
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NBadge, NButton, NCard, NEmpty, NIcon, NScrollbar, NSpin, NTag, useMessage } from 'naive-ui';
import { AddOutline, ChevronBackOutline, ChevronForward, ChevronForwardOutline, TimeOutline } from '@vicons/ionicons5';
import { fetchScheduleList, fetchTaskListNum } from '@/service/api/project';
import PanelContainer from '../components/PanelContainer.vue';

const message = useMessage();

const loading = ref(false);
const scheduleLoading = ref(false);
const schedules = ref<
  Array<{
    id: string;
    title: string;
    type: string;
    startTime?: string;
    endTime?: string;
    bgcolor: string;
    color: string;
  }>
>([]);

// 日历相关状态
const currentDate = ref(new Date());
const selectedDate = ref(new Date());
const dotDates = ref<string[]>([]);

// Mock数据用于演示
const mockSchedules = [
  {
    id: '1',
    title: '销售分享会',
    type: 'meeting',
    startTime: '2026-04-28 14:30:00',
    endTime: '2026-04-28 16:30:00',
    bgcolor: '#FFF9E9',
    color: '#FFD754'
  },
  {
    id: '2',
    title: '产品研发研讨会议',
    type: 'task',
    startTime: '2026-04-28 09:00:00',
    endTime: '2026-04-28 12:00:00',
    bgcolor: '#EFF4FF',
    color: '#0376F5'
  },
  {
    id: '3',
    title: '团队周会',
    type: 'meeting',
    startTime: '2026-04-28 15:00:00',
    endTime: '2026-04-28 16:00:00',
    bgcolor: '#E8FBF4',
    color: '#16D193'
  }
];

/**
 * 获取日程类型配置
 */
function getScheduleTypeConfig(type: string) {
  const typeMap: Record<string, { text: string; color: string; bgcolor: string }> = {
    meeting: { text: '会议', color: '#FFD754', bgcolor: '#FFF9E9' },
    task: { text: '任务', color: '#0376F5', bgcolor: '#EFF4FF' },
    reminder: { text: '提醒', color: '#16D193', bgcolor: '#E8FBF4' },
    other: { text: '其他', color: '#909399', bgcolor: '#F5F5F5' }
  };
  return typeMap[type] || typeMap.other;
}

/**
 * 获取日程类型样式
 */
function getScheduleTypeTag(type: string) {
  const config = getScheduleTypeConfig(type);
  return {
    text: config.text,
    color: {
      color: config.bgcolor,
      textColor: config.color,
      borderColor: `${config.color}40`
    }
  };
}

/**
 * 格式化时间
 */
function formatTime(timeStr: string | undefined): string {
  if (!timeStr) return '';
  return timeStr.slice(11, 16);
}

/**
 * 获取当前月份年份显示
 */
const currentMonthYear = computed(() => {
  const year = currentDate.value.getFullYear();
  const month = currentDate.value.getMonth() + 1;
  return `${year}年${month}月`;
});

/**
 * 获取当前月份的日历数据
 */
const calendarDays = computed(() => {
  const year = currentDate.value.getFullYear();
  const month = currentDate.value.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startWeekday = firstDay.getDay();
  const days: Array<{
    date: Date;
    isCurrentMonth: boolean;
    isToday: boolean;
    isSelected: boolean;
    hasSchedule: boolean;
    day: number;
  }> = [];

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
  const selectedStr = `${selectedDate.value.getFullYear()}-${selectedDate.value.getMonth() + 1}-${selectedDate.value.getDate()}`;

  // 上月的日期
  const prevMonthLastDay = new Date(year, month, 0).getDate();
  for (let i = startWeekday - 1; i >= 0; i--) {
    const day = prevMonthLastDay - i;
    const date = new Date(year, month - 1, day);
    const dateStr = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    days.push({
      date,
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      isSelected: dateStr === selectedStr,
      hasSchedule: dotDates.value.includes(dateStr),
      day
    });
  }

  // 当前月的日期
  for (let i = 1; i <= lastDay.getDate(); i++) {
    const date = new Date(year, month, i);
    const dateStr = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    days.push({
      date,
      isCurrentMonth: true,
      isToday: dateStr === todayStr,
      isSelected: dateStr === selectedStr,
      hasSchedule: dotDates.value.includes(dateStr),
      day: i
    });
  }

  // 下月的日期补齐6行
  const remaining = 42 - days.length;
  for (let i = 1; i <= remaining; i++) {
    const date = new Date(year, month + 1, i);
    const dateStr = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    days.push({
      date,
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      isSelected: dateStr === selectedStr,
      hasSchedule: dotDates.value.includes(dateStr),
      day: i
    });
  }

  return days;
});

/**
 * 获取选中日期字符串
 */
const selectedDateStr = computed(() => {
  const d = selectedDate.value;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
});

/**
 * 加载有日程的日期列表
 */
async function loadDotDates() {
  try {
    const year = currentDate.value.getFullYear();
    const month = currentDate.value.getMonth() + 1;
    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);

    const res = await fetchTaskListNum({
      year,
      month
    });
    if (res?.data) {
      dotDates.value = Object.keys(res.data).filter(key => res.data[key] > 0);
    }
  } catch (error) {
    console.error('加载日程标记失败:', error);
  }
}

/**
 * 加载选中日期的日程列表
 */
async function loadScheduleList() {
  scheduleLoading.value = true;

  try {
    const res = await fetchScheduleList({
      startDate: selectedDateStr.value,
      endDate: selectedDateStr.value
    });
    if (res?.data && res.data.length > 0) {
      schedules.value = res.data.map(item => ({
        ...item,
        ...getScheduleTypeConfig(item.type)
      }));
    } else {
      // 使用Mock数据
      schedules.value = mockSchedules;
    }
  } catch (error) {
    console.error('加载日程列表失败:', error);
    // 使用Mock数据
    schedules.value = mockSchedules;
  } finally {
    scheduleLoading.value = false;
  }
}

/**
 * 上个月
 */
function prevMonth() {
  const d = new Date(currentDate.value);
  d.setMonth(d.getMonth() - 1);
  currentDate.value = d;
}

/**
 * 下个月
 */
function nextMonth() {
  const d = new Date(currentDate.value);
  d.setMonth(d.getMonth() + 1);
  currentDate.value = d;
}

/**
 * 选择日期
 */
function selectDate(day: { date: Date; isCurrentMonth: boolean }) {
  selectedDate.value = day.date;
}

/**
 * 跳转到日历视图
 */
function goToCalendar() {
  window.open('/project/calendar', '_blank');
}

/**
 * 添加日程
 */
function addSchedule() {
  window.open(`/schedule/add?date=${selectedDateStr.value}`, '_blank');
}

/**
 * 查看日程详情
 */
function handleScheduleClick(schedule: { id: string }) {
  window.open(`/schedule/detail/${schedule.id}`, '_blank');
}

/**
 * 刷新
 */
function handleRefresh() {
  loadDotDates();
  loadScheduleList();
}

// 监听月份变化
watch(currentDate, () => {
  loadDotDates();
});

// 监听选中日期变化
watch(selectedDate, () => {
  loadScheduleList();
});

onMounted(() => {
  loadDotDates();
  loadScheduleList();
});
</script>

<template>
  <div class="calendar1-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">日程日历</span>
          <div class="header-actions">
            <NButton text type="primary" @click="goToCalendar">
              更多
              <template #icon>
                <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
              </template>
            </NButton>
          </div>
        </div>
      </template>

      <!-- 紧凑日历 -->
      <div class="compact-calendar">
        <!-- 月份导航 -->
        <div class="calendar-nav">
          <NButton text @click="prevMonth">
            <template #icon>
              <NIcon :component="ChevronBackOutline" aria-hidden="true" />
            </template>
          </NButton>
          <span class="month-year">{{ currentMonthYear }}</span>
          <NButton text @click="nextMonth">
            <template #icon>
              <NIcon :component="ChevronForward" aria-hidden="true" />
            </template>
          </NButton>
        </div>

        <!-- 星期标题 -->
        <div class="calendar-weekdays">
          <span v-for="day in ['日', '一', '二', '三', '四', '五', '六']" :key="day" class="weekday">{{ day }}</span>
        </div>

        <!-- 日期网格 -->
        <div class="calendar-grid">
          <div
            v-for="(day, index) in calendarDays"
            :key="index"
            class="calendar-day"
            :class="{
              'other-month': !day.isCurrentMonth,
              today: day.isToday,
              selected: day.isSelected
            }"
            role="button"
            tabindex="0"
            @click="selectDate(day)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <span class="day-number">{{ day.day }}</span>
            <span v-if="day.hasSchedule" class="day-dot"></span>
          </div>
        </div>
      </div>

      <!-- 日程列表 -->
      <NSpin :show="scheduleLoading">
        <div class="schedule-list-container">
          <div class="schedule-header">
            <span class="schedule-date">{{ selectedDateStr }}</span>
            <NButton text type="primary" size="small" @click="addSchedule">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              添加
            </NButton>
          </div>

          <NScrollbar style="max-height: 200px">
            <div class="schedule-list">
              <NEmpty v-if="schedules.length === 0" description="暂无日程" size="small" />

              <div
                v-for="schedule in schedules"
                :key="schedule.id"
                class="schedule-item"
                :style="{ background: schedule.bgcolor || '#fafafa' }"
                role="button"
                tabindex="0"
                @click="handleScheduleClick(schedule)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="schedule-content">
                  <NTag size="small" :color="getScheduleTypeTag(schedule.type).color">
                    {{ getScheduleTypeTag(schedule.type).text }}
                  </NTag>
                  <span class="schedule-title">{{ schedule.title }}</span>
                </div>
                <div class="schedule-time" :style="{ color: schedule.color }">
                  <NIcon :component="TimeOutline" :size="12" aria-hidden="true" />
                  {{ formatTime(schedule.startTime) }}
                  <span v-if="schedule.endTime">- {{ formatTime(schedule.endTime) }}</span>
                </div>
              </div>
            </div>
          </NScrollbar>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.calendar1-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.header-actions {
  display: flex;
  gap: 8px;
}

/* 紧凑日历样式 */
.compact-calendar {
  padding: 0 12px 12px;
  border-bottom: 1px solid rgba(239, 246, 254, 1);
}

.calendar-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
}

.month-year {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.calendar-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  padding: 8px 0;
  border-bottom: 1px solid var(--line-color);
}

.weekday {
  font-size: 12px;
  color: var(--text-3);
  font-weight: 500;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
  padding: 4px 0;
}

.calendar-day {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 6px 0;
  cursor: pointer;
  border-radius: 50%;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.calendar-day:hover {
  background: var(--fill-3);
}

.calendar-day.other-month {
  opacity: 0.4;
}

.calendar-day.today .day-number {
  background: #0376f5;
  color: #fff;
  border-radius: 50%;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.calendar-day.selected {
  background: rgb(var(--primary-color) / 0.06);
}

.calendar-day.selected .day-number {
  color: #0376f5;
  font-weight: 600;
}

.day-number {
  font-size: 13px;
  color: var(--text-1);
}

.day-dot {
  position: absolute;
  bottom: 2px;
  width: 5px;
  height: 5px;
  background: #f81d22;
  border-radius: 50%;
}

/* 日程列表样式 */
.schedule-list-container {
  padding: 12px 16px;
}

.schedule-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.schedule-date {
  font-size: 13px;
  color: var(--text-2);
  font-weight: 500;
}

.schedule-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.schedule-item {
  padding: 10px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.schedule-item:hover {
  transform: translateX(4px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.schedule-content {
  display: flex;
  align-items: center;
  gap: 8px;
}

.schedule-title {
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.schedule-time {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  margin-left: 40px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
