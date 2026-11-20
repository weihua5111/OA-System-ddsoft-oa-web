<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

interface CalendarDay {
  date: Date | null;
  day: number;
  isToday: boolean;
  isWeekend: boolean;
  hasRecord: boolean;
  recordType: string;
}

const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
const currentMonth = ref('');
const currentYear = ref(new Date().getFullYear());
const currentMonthIndex = ref(new Date().getMonth());
const currentTime = ref('');
const hasCheckedToday = ref(false);
let timer: number | null = null;

const totalDays = computed(() => {
  const year = currentYear.value;
  const month = currentMonthIndex.value;
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const days = lastDay.getDate();
  let count = 0;
  for (let i = 1; i <= days; i++) {
    const date = new Date(year, month, i);
    const day = date.getDay();
    if (day !== 0 && day !== 6) count++;
  }
  return count;
});

const normalDays = ref(18);
const lateDays = ref(2);
const absentDays = ref(0);

const calendarDays = computed(() => {
  const year = currentYear.value;
  const month = currentMonthIndex.value;
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const days: CalendarDay[] = [];

  const startWeekday = firstDay.getDay() === 0 ? 7 : firstDay.getDay();
  for (let i = 1; i < startWeekday; i++) {
    days.push({ date: null, day: 0, isToday: false, isWeekend: false, hasRecord: false, recordType: '' });
  }

  const today = new Date();
  for (let i = 1; i <= lastDay.getDate(); i++) {
    const date = new Date(year, month, i);
    const day = date.getDay();
    const isWeekend = day === 0 || day === 6;
    const isToday = date.toDateString() === today.toDateString();

    const hasRecord = !isWeekend && i <= 20 && Math.random() > 0.2;
    let recordType = 'normal';
    if (hasRecord) {
      const rand = Math.random();
      if (rand > 0.9) recordType = 'late';
      else if (rand > 0.85) recordType = 'early';
      else if (rand > 0.8) recordType = 'absent';
    }

    days.push({
      date,
      day: i,
      isToday,
      isWeekend,
      hasRecord,
      recordType
    });
  }

  return days;
});

const todayStatus = computed(() => {
  if (hasCheckedToday.value) {
    return { type: 'checked', text: '今日已打卡', class: 'success' };
  }
  const now = new Date();
  const hours = now.getHours();
  if (hours >= 9) {
    return { type: 'late', text: '已迟到', class: 'warning' };
  }
  return { type: 'pending', text: '等待打卡', class: 'pending' };
});

const updateMonth = () => {
  const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
  currentMonth.value = `${currentYear.value}年${months[currentMonthIndex.value]}`;
};

const prevMonth = () => {
  if (currentMonthIndex.value === 0) {
    currentMonthIndex.value = 11;
    currentYear.value--;
  } else {
    currentMonthIndex.value--;
  }
  updateMonth();
};

const nextMonth = () => {
  if (currentMonthIndex.value === 11) {
    currentMonthIndex.value = 0;
    currentYear.value++;
  } else {
    currentMonthIndex.value++;
  }
  updateMonth();
};

const updateTime = () => {
  const now = new Date();
  currentTime.value = now.toLocaleTimeString('zh-CN');
};

const handleCheckIn = () => {
  hasCheckedToday.value = true;
};

onMounted(() => {
  updateMonth();
  updateTime();
  timer = window.setInterval(updateTime, 1000);
});

onUnmounted(() => {
  if (timer) clearInterval(timer);
});
</script>

<template>
  <div class="checkin3-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '考勤日历' }}</span>
      <div class="header-actions">
        <ElButton text @click="prevMonth">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </ElButton>
        <span class="current-month">{{ currentMonth }}</span>
        <ElButton text @click="nextMonth">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <div class="summary-stats">
        <div class="stat-item">
          <div class="stat-value success">{{ normalDays }}</div>
          <div class="stat-label">正常</div>
        </div>
        <div class="stat-item">
          <div class="stat-value warning">{{ lateDays }}</div>
          <div class="stat-label">迟到</div>
        </div>
        <div class="stat-item">
          <div class="stat-value info">{{ absentDays }}</div>
          <div class="stat-label">缺勤</div>
        </div>
        <div class="stat-item">
          <div class="stat-value">{{ totalDays }}</div>
          <div class="stat-label">应到</div>
        </div>
      </div>

      <div class="calendar">
        <div class="calendar-weekdays">
          <span v-for="day in weekdays" :key="day" :class="{ weekend: day === '六' || day === '日' }">
            {{ day }}
          </span>
        </div>
        <div class="calendar-days">
          <div
            v-for="(day, index) in calendarDays"
            :key="index"
            class="calendar-day"
            :class="{
              empty: !day.date,
              today: day.isToday,
              'has-record': day.hasRecord,
              'record-late': day.recordType === 'late',
              'record-absent': day.recordType === 'absent',
              'record-early': day.recordType === 'early',
              weekend: day.isWeekend
            }"
          >
            <template v-if="day.date">
              <span class="day-number">{{ day.day }}</span>
              <div v-if="day.hasRecord" class="record-dot" :class="day.recordType"></div>
            </template>
          </div>
        </div>
      </div>

      <div class="legend">
        <div class="legend-item">
          <span class="legend-dot normal"></span>
          <span>正常</span>
        </div>
        <div class="legend-item">
          <span class="legend-dot late"></span>
          <span>迟到</span>
        </div>
        <div class="legend-item">
          <span class="legend-dot absent"></span>
          <span>缺勤</span>
        </div>
        <div class="legend-item">
          <span class="legend-dot early"></span>
          <span>早退</span>
        </div>
      </div>

      <div class="today-checkin">
        <div class="checkin-info">
          <div class="checkin-time">
            <span class="time-label">当前时间</span>
            <span class="time-value">{{ currentTime }}</span>
          </div>
          <div class="checkin-status" :class="todayStatus.class">
            <svg
              v-if="todayStatus.type === 'checked'"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
            {{ todayStatus.text }}
          </div>
        </div>
        <ElButton type="primary" size="large" class="checkin-btn" @click="handleCheckIn">
          {{ todayStatus.type === 'checked' ? '已打卡' : '立即打卡' }}
        </ElButton>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.checkin3-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: var(--fill-2, rgb(247, 248, 250));
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));

  .title {
    font-size: 16px;
    font-weight: 600;
    color: var(--text-1, rgb(26, 26, 26));
  }
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.current-month {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  min-width: 100px;
  text-align: center;
}

.panel-content {
  padding: 16px;
}

.summary-stats {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.stat-item {
  flex: 1;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  padding: 12px;
  text-align: center;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-1, rgb(26, 26, 26));

  &.success {
    color: #52c41a;
  }
  &.warning {
    color: #fa8c16;
  }
  &.info {
    color: #f5222d;
  }
}

.stat-label {
  font-size: 12px;
  color: #999;
  margin-top: 4px;
}

.calendar {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 16px;
}

.calendar-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  margin-bottom: 12px;

  span {
    font-size: 12px;
    color: #666;
    font-weight: 500;

    &.weekend {
      color: #f5222d;
    }
  }
}

.calendar-days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
}

.calendar-day {
  aspect-ratio: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  position: relative;
  background: var(--fill-2, rgb(247, 248, 250));

  &.empty {
    background: transparent;
  }

  &.today {
    background: #e6f7ff;

    .day-number {
      color: #1890ff;
      font-weight: 600;
    }
  }

  &.weekend:not(.empty) {
    background: #fff7e6;
  }

  &.has-record {
    background: #f6ffed;
  }

  &.record-late {
    background: #fff7e6;
  }

  &.record-absent {
    background: #fff1f0;
  }

  &.record-early {
    background: #f9f0ff;
  }
}

.day-number {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}

.record-dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  position: absolute;
  bottom: 4px;

  &.normal {
    background: #52c41a;
  }
  &.late {
    background: #fa8c16;
  }
  &.absent {
    background: #f5222d;
  }
  &.early {
    background: #722ed1;
  }
}

.legend {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin-bottom: 16px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #666;
}

.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;

  &.normal {
    background: #52c41a;
  }
  &.late {
    background: #fa8c16;
  }
  &.absent {
    background: #f5222d;
  }
  &.early {
    background: #722ed1;
  }
}

.today-checkin {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  padding: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.checkin-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.checkin-time {
  display: flex;
  align-items: center;
  gap: 8px;

  .time-label {
    font-size: 12px;
    color: #999;
  }

  .time-value {
    font-size: 18px;
    font-weight: 600;
    color: var(--text-1, rgb(26, 26, 26));
  }
}

.checkin-status {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;

  &.success {
    color: #52c41a;
  }

  &.warning {
    color: #fa8c16;
  }

  &.pending {
    color: #999;
  }
}

.checkin-btn {
  border-radius: 20px;
  min-width: 100px;
}
</style>
