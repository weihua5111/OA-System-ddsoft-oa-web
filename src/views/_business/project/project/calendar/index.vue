<script setup lang="ts">
/**
 * 日历视图
 * j前端参考: calendar.vue
 *
 * 功能说明：
 * 1. 日历视图展示
 * 2. 日程事件展示
 * 3. 月份切换
 * 4. 日程点击详情
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NEmpty, NIcon, NSpin, NTag, useMessage } from 'naive-ui';
import { ChevronBackOutline, ChevronForwardOutline, TodayOutline } from '@vicons/ionicons5';
import { fetchScheduleList } from '@/service/api/project';
import type { Schedule } from '@/types/api/project';
import PanelContainer from '../components/PanelContainer.vue';

// ========== Props ==========

interface Props {
  config?: Record<string, unknown>;
  panelData?: Record<string, unknown>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'scheduleClick', schedule: Schedule): void;
}>();

// ========== 状态定义 ==========

const message = useMessage();
const loading = ref(false);
const currentDate = ref(new Date());
const selectedDate = ref<string | null>(null);
const schedules = ref<Schedule[]>([]);

// ========== 计算属性 ==========

const year = computed(() => currentDate.value.getFullYear());
const month = computed(() => currentDate.value.getMonth() + 1);
const day = computed(() => currentDate.value.getDate());

const weekDays = ['日', '一', '二', '三', '四', '五', '六'];

const weekDaysShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const calendarDays = computed(() => {
  const firstDay = new Date(year.value, month.value - 1, 1);
  const lastDay = new Date(year.value, month.value, 0);
  const startDay = firstDay.getDay();
  const totalDays = lastDay.getDate();

  const days: Array<{
    day: number;
    isCurrentMonth: boolean;
    isToday: boolean;
    isSelected: boolean;
    hasSchedule: boolean;
    dateStr: string;
  }> = [];

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const selectedStr = selectedDate.value;

  // 上月日期填充
  const prevMonthLastDay = new Date(year.value, month.value - 1, 0).getDate();
  for (let i = startDay - 1; i >= 0; i--) {
    const d = prevMonthLastDay - i;
    const dateStr = `${year.value}-${String(month.value - 1 <= 0 ? 12 : month.value - 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    days.push({
      day: d,
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      isSelected: dateStr === selectedStr,
      hasSchedule: checkHasSchedule(dateStr),
      dateStr
    });
  }

  // 当前月日期
  for (let i = 1; i <= totalDays; i++) {
    const dateStr = `${year.value}-${String(month.value).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    days.push({
      day: i,
      isCurrentMonth: true,
      isToday: dateStr === todayStr,
      isSelected: dateStr === selectedStr,
      hasSchedule: checkHasSchedule(dateStr),
      dateStr
    });
  }

  // 下月日期填充
  const remaining = 42 - days.length;
  for (let i = 1; i <= remaining; i++) {
    const dateStr = `${year.value}-${String(month.value + 1 > 12 ? 1 : month.value + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    days.push({
      day: i,
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      isSelected: dateStr === selectedStr,
      hasSchedule: checkHasSchedule(dateStr),
      dateStr
    });
  }

  return days;
});

const selectedDateSchedules = computed(() => {
  if (!selectedDate.value) {
    const todayStr = `${year.value}-${String(month.value).padStart(2, '0')}-${String(day.value).padStart(2, '0')}`;
    return schedules.value.filter(s => s.date === todayStr);
  }
  return schedules.value.filter(s => s.date === selectedDate.value);
});

const todayDateStr = computed(() => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
});

// ========== 方法定义 ==========

function checkHasSchedule(dateStr: string): boolean {
  return schedules.value.some(s => s.date === dateStr);
}

function getScheduleTypeTag(type: string) {
  const typeMap: Record<string, { text: string; color: string }> = {
    meeting: { text: '会议', color: '#0088fe' },
    task: { text: '任务', color: '#18a058' },
    reminder: { text: '提醒', color: '#f0a020' },
    other: { text: '其他', color: '#909399' }
  };
  return typeMap[type] || typeMap.other;
}

function prevMonth() {
  const d = new Date(currentDate.value);
  d.setMonth(d.getMonth() - 1);
  currentDate.value = d;
  loadSchedules();
}

function nextMonth() {
  const d = new Date(currentDate.value);
  d.setMonth(d.getMonth() + 1);
  currentDate.value = d;
  loadSchedules();
}

function goToToday() {
  currentDate.value = new Date();
  selectedDate.value = null;
  loadSchedules();
}

function selectDay(dayInfo: (typeof calendarDays.value)[0]) {
  if (!dayInfo.isCurrentMonth) {
    currentDate.value = new Date(dayInfo.dateStr);
  }
  selectedDate.value = dayInfo.dateStr;
}

function handleScheduleClick(schedule: Schedule) {
  emit('scheduleClick', schedule);
}

async function loadSchedules() {
  loading.value = true;

  try {
    const startDate = `${year.value}-${String(month.value).padStart(2, '0')}-01`;
    const lastDay = new Date(year.value, month.value, 0).getDate();
    const endDate = `${year.value}-${String(month.value).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    const res = await fetchScheduleList({ startDate, endDate });

    if (res?.data) {
      schedules.value = res.data.map((s: Schedule) => ({
        ...s,
        color: s.color || getScheduleTypeTag(s.type).color,
        bgcolor: s.bgcolor || `${getScheduleTypeTag(s.type).color}15`
      }));
    }
  } catch (error) {
    console.error('加载日程失败:', error);
  } finally {
    loading.value = false;
  }
}

function handleRefresh() {
  loadSchedules();
  emit('refresh');
}

// ========== 生命周期 ==========

onMounted(() => {
  loadSchedules();
});
</script>

<template>
  <PanelContainer title="日历" icon="i-carbon:calendar" @refresh="handleRefresh">
    <div class="calendar-view">
      <!-- 日历头部 -->
      <div class="calendar-header">
        <NButton text @click="prevMonth">
          <template #icon>
            <NIcon :component="ChevronBackOutline" aria-hidden="true" />
          </template>
        </NButton>

        <div class="calendar-title">
          <span class="year-month">{{ year }}年{{ month }}月</span>
          <NButton text size="small" @click="goToToday">
            <template #icon>
              <NIcon :component="TodayOutline" aria-hidden="true" />
            </template>
            今天
          </NButton>
        </div>

        <NButton text @click="nextMonth">
          <template #icon>
            <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
          </template>
        </NButton>
      </div>

      <!-- 星期标题 -->
      <div class="week-header">
        <div
          v-for="(day, index) in weekDays"
          :key="day"
          class="week-day"
          :class="{ weekend: index === 0 || index === 6 }"
        >
          {{ day }}
        </div>
      </div>

      <!-- 日期网格 -->
      <div class="calendar-grid">
        <div
          v-for="(dayInfo, index) in calendarDays"
          :key="index"
          class="calendar-day"
          :class="{
            'other-month': !dayInfo.isCurrentMonth,
            today: dayInfo.isToday,
            selected: dayInfo.isSelected,
            'has-schedule': dayInfo.hasSchedule
          }"
          role="button"
          tabindex="0"
          @click="selectDay(dayInfo)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <span class="day-number">{{ dayInfo.day }}</span>
          <div v-if="dayInfo.hasSchedule && dayInfo.isCurrentMonth" class="schedule-indicator"></div>
        </div>
      </div>

      <!-- 今日日程 -->
      <div class="today-schedule">
        <div class="schedule-header">
          <span class="schedule-date">
            {{ selectedDate ? `${selectedDate.slice(5)} 日程` : `${month}月${day}日 今日日程` }}
          </span>
          <span v-if="selectedDateSchedules.length > 0" class="schedule-count">
            {{ selectedDateSchedules.length }}个
          </span>
        </div>

        <div v-if="loading" class="schedule-loading">
          <NSpin size="small" />
        </div>

        <div v-else-if="selectedDateSchedules.length > 0" class="schedule-list">
          <div
            v-for="item in selectedDateSchedules"
            :key="item.id"
            class="schedule-item"
            :style="{ borderLeftColor: item.color || getScheduleTypeTag(item.type).color }"
            role="button"
            tabindex="0"
            @click="handleScheduleClick(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="schedule-time">
              {{ item.startTime?.slice(11, 16) || '' }}
              <span v-if="item.endTime">- {{ item.endTime?.slice(11, 16) }}</span>
            </div>
            <div class="schedule-info">
              <NTag
                size="small"
                :color="{
                  color: (item.color || getScheduleTypeTag(item.type).color) + '20',
                  textColor: item.color || getScheduleTypeTag(item.type).color
                }"
              >
                {{ getScheduleTypeTag(item.type).text }}
              </NTag>
              <span class="schedule-title">{{ item.title }}</span>
            </div>
          </div>
        </div>

        <NEmpty v-else size="small" description="暂无日程" />
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.calendar-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.calendar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
}

.calendar-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.year-month {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.week-header {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
}

.week-day {
  padding: 8px 0;
  font-size: 12px;
  color: var(--text-2);
  font-weight: 500;
}

.week-day.weekend {
  color: #d03050;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}

.calendar-day {
  aspect-ratio: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-radius: 8px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  position: relative;
  min-height: 36px;
}

.calendar-day:hover {
  background: var(--hover-bg-color);
}

.calendar-day.other-month {
  opacity: 0.3;
}

.calendar-day.today {
  background: #0088fe10;
}

.calendar-day.today .day-number {
  color: rgb(var(--primary-color));
  font-weight: 600;
}

.calendar-day.selected {
  background: rgb(var(--primary-color));
}

.calendar-day.selected .day-number {
  color: #fff;
}

.day-number {
  font-size: 14px;
  color: var(--text-1);
  line-height: 1;
}

.schedule-indicator {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: rgb(var(--primary-color));
  position: absolute;
  bottom: 4px;
}

.calendar-day.today .schedule-indicator {
  background: rgb(var(--primary-color));
}

.calendar-day.selected .schedule-indicator {
  background: rgb(var(--container-bg-color));
}

.today-schedule {
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.schedule-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.schedule-date {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.schedule-count {
  font-size: 12px;
  color: var(--text-3);
  background: var(--hover-bg-color);
  padding: 2px 8px;
  border-radius: 10px;
}

.schedule-loading {
  display: flex;
  justify-content: center;
  padding: 20px 0;
}

.schedule-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 200px;
  overflow-y: auto;
}

.schedule-item {
  display: flex;
  gap: 12px;
  padding: 10px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  border-left: 3px solid;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.schedule-item:hover {
  background: var(--fill-3);
  transform: translateX(2px);
}

.schedule-time {
  font-size: 12px;
  color: var(--text-2);
  white-space: nowrap;
  min-width: 80px;
  padding-top: 2px;
}

.schedule-info {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  flex: 1;
  flex-wrap: wrap;
}

.schedule-title {
  font-size: 13px;
  color: var(--text-1);
  line-height: 1.4;
  flex: 1;
}
</style>
