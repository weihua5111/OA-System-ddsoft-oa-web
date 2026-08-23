<script setup lang="ts">
import { ref, computed } from 'vue';
import { $t } from '@/locales';

defineOptions({
  name: 'CalendarPanel'
});

interface ScheduleItem {
  id: number;
  title: string;
  time: string;
  color: string;
  bgColor: string;
}

const currentDate = ref(new Date());
const selectedDate = ref<Date | null>(null);

const currentYear = computed(() => currentDate.value.getFullYear());
const currentMonth = computed(() => currentDate.value.getMonth());
const currentMonthName = computed(() => {
  const months = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
  return months[currentMonth.value];
});

const weekDays = ['日', '一', '二', '三', '四', '五', '六'];

const scheduleList = ref<ScheduleItem[]>([
  { id: 1, title: '销售分配会', time: '10:00-12:00', color: '#ffa940', bgColor: '#fff9e6' },
  { id: 2, title: '产品研发评审会议', time: '14:00-16:00', color: '#1890ff', bgColor: '#e6f7ff' },
  { id: 3, title: '周例会', time: '09:00-10:00', color: '#52c41a', bgColor: '#f6ffed' },
  { id: 4, title: '项目评审', time: '15:00-17:00', color: '#722ed1', bgColor: '#f9f0ff' }
]);

const calendarDays = computed(() => {
  const year = currentYear.value;
  const month = currentMonth.value;
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days: Array<{ day: number; isCurrentMonth: boolean; isToday: boolean; hasSchedule: boolean }> = [];

  const today = new Date();
  const todayYear = today.getFullYear();
  const todayMonth = today.getMonth();
  const todayDay = today.getDate();

  // 上个月天数
  const prevMonthDays = new Date(year, month, 0).getDate();
  for (let i = firstDay - 1; i >= 0; i--) {
    const day = prevMonthDays - i;
    days.push({
      day,
      isCurrentMonth: false,
      isToday: false,
      hasSchedule: false
    });
  }

  // 当月天数
  for (let i = 1; i <= daysInMonth; i++) {
    days.push({
      day: i,
      isCurrentMonth: true,
      isToday: year === todayYear && month === todayMonth && i === todayDay,
      hasSchedule: [5, 10, 15, 20, 25].includes(i)
    });
  }

  // 下个月天数
  const remainingDays = 42 - days.length;
  for (let i = 1; i <= remainingDays; i++) {
    days.push({
      day: i,
      isCurrentMonth: false,
      isToday: false,
      hasSchedule: [1, 8].includes(i)
    });
  }

  return days;
});

function selectDate(day: typeof calendarDays.value[0]) {
  if (day.isCurrentMonth) {
    selectedDate.value = new Date(currentYear.value, currentMonth.value, day.day);
  }
}

function prevMonth() {
  currentDate.value = new Date(currentYear.value, currentMonth.value - 1, 1);
}

function nextMonth() {
  currentDate.value = new Date(currentYear.value, currentMonth.value + 1, 1);
}
</script>

<template>
  <NCard :bordered="false" class="card-wrapper">
    <div class="calendar-container">
      <div class="calendar-header">
        <div class="month-nav">
          <NButton quaternary circle size="small" @click="prevMonth">
            <template #icon>
              <SvgIcon icon="ant-design:left-outlined" />
            </template>
          </NButton>
          <span class="month-title">{{ currentYear }}年{{ currentMonthName }}</span>
          <NButton quaternary circle size="small" @click="nextMonth">
            <template #icon>
              <SvgIcon icon="ant-design:right-outlined" />
            </template>
          </NButton>
        </div>
      </div>

      <NGrid :cols="7" class="week-header">
        <NGi v-for="day in weekDays" :key="day" class="week-cell">
          <span class="week-label">周{{ day }}</span>
        </NGi>
      </NGrid>

      <NGrid :cols="7" class="calendar-grid">
        <NGi
          v-for="(day, index) in calendarDays"
          :key="index"
          class="day-cell"
          :class="{
            'is-other-month': !day.isCurrentMonth,
            'is-today': day.isToday,
            'has-schedule': day.hasSchedule
          }"
          @click="selectDate(day)"
        >
          <span class="day-number">{{ day.day }}</span>
          <span v-if="day.hasSchedule" class="schedule-dot" />
        </NGi>
      </NGrid>
    </div>

    <NDivider />

    <div class="schedule-list">
      <div class="schedule-title">{{ $t('page.home.todaySchedule') }}</div>
      <div v-if="scheduleList.length === 0" class="empty-schedule">
        <SvgIcon icon="ant-design:calendar-outlined" class="text-32px text-gray-400" />
        <span class="mt-8px">{{ $t('page.home.noSchedule') }}</span>
      </div>
      <div v-else class="schedule-items">
        <div
          v-for="item in scheduleList"
          :key="item.id"
          class="schedule-item"
          :style="{ backgroundColor: item.bgColor }"
        >
          <div class="schedule-color" :style="{ backgroundColor: item.color }" />
          <div class="schedule-content">
            <div class="schedule-name">{{ item.title }}</div>
            <div class="schedule-time">{{ item.time }}</div>
          </div>
        </div>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
.calendar-container {
  padding: 0 8px;
}

.calendar-header {
  display: flex;
  justify-content: center;
  align-items: center;
  margin-bottom: 12px;
}

.month-nav {
  display: flex;
  align-items: center;
  gap: 12px;
}

.month-title {
  font-size: 16px;
  font-weight: 600;
  min-width: 120px;
  text-align: center;
}

.week-header {
  margin-bottom: 8px;
}

.week-cell {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 8px 0;
}

.week-label {
  font-size: 12px;
  color: #999;
}

.calendar-grid {
  gap: 0;
}

.day-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 40px;
  cursor: pointer;
  position: relative;
  transition: all 0.2s;
  border-radius: 8px;
}

.day-cell:hover {
  background-color: #f5f5f5;
}

.day-cell.is-other-month .day-number {
  color: #ccc;
}

.day-cell.is-today {
  background-color: #e6f7ff;
}

.day-cell.is-today .day-number {
  color: #1890ff;
  font-weight: 600;
}

.day-number {
  font-size: 14px;
}

.schedule-dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background-color: #ff4d4f;
  position: absolute;
  bottom: 4px;
}

.schedule-list {
  margin-top: 12px;
}

.schedule-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin-bottom: 12px;
}

.empty-schedule {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px 0;
  color: #999;
}

.schedule-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.schedule-item {
  display: flex;
  align-items: center;
  padding: 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.schedule-item:hover {
  transform: translateX(4px);
}

.schedule-color {
  width: 4px;
  height: 36px;
  border-radius: 2px;
  margin-right: 12px;
}

.schedule-content {
  flex: 1;
}

.schedule-name {
  font-size: 14px;
  color: #333;
  margin-bottom: 4px;
}

.schedule-time {
  font-size: 12px;
  color: #999;
}
</style>
