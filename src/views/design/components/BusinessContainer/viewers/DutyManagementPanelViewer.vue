<script setup lang="ts">
import { computed, ref } from 'vue';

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

const currentMonth = ref(new Date());
const showApplyDialog = ref(false);

interface DutyDay {
  day: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  dutyType: 'day' | 'night' | 'holiday' | null;
}

const dayShiftCount = computed(() => 10);
const nightShiftCount = computed(() => 10);
const holidayCount = computed(() => 11);
const totalDays = computed(() => 31);

const calendarWeeks = ref<DutyDay[][]>([
  [
    { day: 29, isCurrentMonth: false, isToday: false, dutyType: null },
    { day: 30, isCurrentMonth: false, isToday: false, dutyType: 'holiday' },
    { day: 31, isCurrentMonth: false, isToday: false, dutyType: null },
    { day: 1, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 2, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 3, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 4, isCurrentMonth: true, isToday: false, dutyType: 'night' }
  ],
  [
    { day: 5, isCurrentMonth: true, isToday: false, dutyType: 'holiday' },
    { day: 6, isCurrentMonth: true, isToday: false, dutyType: null },
    { day: 7, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 8, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 9, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 10, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 11, isCurrentMonth: true, isToday: false, dutyType: 'holiday' }
  ],
  [
    { day: 12, isCurrentMonth: true, isToday: false, dutyType: null },
    { day: 13, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 14, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 15, isCurrentMonth: true, isToday: true, dutyType: 'night' },
    { day: 16, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 17, isCurrentMonth: true, isToday: false, dutyType: 'holiday' },
    { day: 18, isCurrentMonth: true, isToday: false, dutyType: null }
  ],
  [
    { day: 19, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 20, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 21, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 22, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 23, isCurrentMonth: true, isToday: false, dutyType: 'holiday' },
    { day: 24, isCurrentMonth: true, isToday: false, dutyType: null },
    { day: 25, isCurrentMonth: true, isToday: false, dutyType: 'day' }
  ],
  [
    { day: 26, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 27, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 28, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 29, isCurrentMonth: true, isToday: false, dutyType: 'holiday' },
    { day: 30, isCurrentMonth: true, isToday: false, dutyType: null },
    { day: 1, isCurrentMonth: false, isToday: false, dutyType: null },
    { day: 2, isCurrentMonth: false, isToday: false, dutyType: null }
  ]
]);

const todayDuty = ref({
  type: 'night' as 'day' | 'night' | 'holiday',
  time: '20:00 - 次日08:00',
  person: '张明'
});

const nextDuty = ref({
  type: 'holiday' as 'day' | 'night' | 'holiday',
  time: '休息日',
  person: '李华'
});

const handleDayClick = (day: DutyDay) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};
</script>

<template>
  <div class="duty-management-panel">
    <!-- 顶部标题 -->
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <div class="header-left">
        <svg class="header-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
        <span class="header-title">{{ builtinTitle || '值班管理' }}</span>
      </div>
      <div class="header-right">
        <ElDatePicker v-model="currentMonth" type="month" size="small" placeholder="选择月份" class="month-picker" />
        <ElButton size="small" type="primary" @click="showApplyDialog = true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          申请调班
        </ElButton>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>

    <!-- 统计卡片 -->
    <div class="stats-cards">
      <div class="stat-card">
        <div class="stat-icon day">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="5" />
            <line x1="12" y1="1" x2="12" y2="3" />
            <line x1="12" y1="21" x2="12" y2="23" />
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
            <line x1="1" y1="12" x2="3" y2="12" />
            <line x1="21" y1="12" x2="23" y2="12" />
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
          </svg>
        </div>
        <div class="stat-info">
          <div class="stat-value">{{ dayShiftCount }}</div>
          <div class="stat-label">白班</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon night">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
        </div>
        <div class="stat-info">
          <div class="stat-value">{{ nightShiftCount }}</div>
          <div class="stat-label">夜班</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon holiday">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
          </svg>
        </div>
        <div class="stat-info">
          <div class="stat-value">{{ holidayCount }}</div>
          <div class="stat-label">休息</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon total">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="8.5" cy="7" r="4" />
            <line x1="20" y1="8" x2="20" y2="14" />
            <line x1="23" y1="11" x2="17" y2="11" />
          </svg>
        </div>
        <div class="stat-info">
          <div class="stat-value">{{ totalDays }}</div>
          <div class="stat-label">本月天数</div>
        </div>
      </div>
    </div>

    <!-- 班次图例 -->
    <div class="legend">
      <div class="legend-item">
        <span class="legend-dot day"></span>
        <span>白班 08:00-20:00</span>
      </div>
      <div class="legend-item">
        <span class="legend-dot night"></span>
        <span>夜班 20:00-次日08:00</span>
      </div>
      <div class="legend-item">
        <span class="legend-dot holiday"></span>
        <span>休息</span>
      </div>
    </div>

    <!-- 值班表 -->
    <div class="duty-calendar">
      <div class="calendar-header">
        <div class="header-cell week">日</div>
        <div class="header-cell week">一</div>
        <div class="header-cell week">二</div>
        <div class="header-cell week">三</div>
        <div class="header-cell week">四</div>
        <div class="header-cell week">五</div>
        <div class="header-cell week">六</div>
      </div>
      <div class="calendar-body">
        <div v-for="(week, wIndex) in calendarWeeks" :key="wIndex" class="calendar-week">
          <div
            v-for="(day, dIndex) in week"
            :key="dIndex"
            class="calendar-cell"
            :class="{
              'other-month': !day.isCurrentMonth,
              today: day.isToday,
              'has-duty': day.dutyType
            }"
            role="button"
            tabindex="0"
            @click="handleDayClick(day)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <span class="day-number">{{ day.day }}</span>
            <div v-if="day.dutyType" class="duty-badge" :class="day.dutyType">
              {{ day.dutyType === 'day' ? '白' : day.dutyType === 'night' ? '夜' : '休' }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 当前班次信息 -->
    <div class="current-duty-info">
      <div class="info-card">
        <div class="info-header">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          今日值班
        </div>
        <div class="info-content">
          <div class="duty-type-badge" :class="todayDuty.type">
            {{ todayDuty.type === 'day' ? '白班' : todayDuty.type === 'night' ? '夜班' : '休息' }}
          </div>
          <div class="duty-time">{{ todayDuty.time }}</div>
          <div class="duty-person">
            <ElAvatar :size="32" :style="{ backgroundColor: '#667eea' }">
              {{ todayDuty.person.charAt(0) }}
            </ElAvatar>
            <span>{{ todayDuty.person }}</span>
          </div>
        </div>
      </div>
      <div class="info-card next">
        <div class="info-header">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 16 16 12 12 8" />
            <line x1="8" y1="12" x2="16" y2="12" />
          </svg>
          下一班次
        </div>
        <div class="info-content">
          <div class="duty-type-badge" :class="nextDuty.type">
            {{ nextDuty.type === 'day' ? '白班' : nextDuty.type === 'night' ? '夜班' : '休息' }}
          </div>
          <div class="duty-time">{{ nextDuty.time }}</div>
          <div class="duty-person">
            <ElAvatar :size="32" :style="{ backgroundColor: '#67c23a' }">
              {{ nextDuty.person.charAt(0) }}
            </ElAvatar>
            <span>{{ nextDuty.person }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.duty-management-panel {
  width: 100%;
  height: 100%;
  background: var(--fill-2, rgb(247, 248, 250));
  display: flex;
  flex-direction: column;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  overflow-y: auto;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.header-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.header-icon {
  width: 24px;
  height: 24px;
  color: #667eea;
}

.header-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.month-picker {
  width: 130px;
}

.stats-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  padding: 16px 20px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.stat-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-icon.day {
  background: linear-gradient(135deg, #fff7e6 0%, #ffe4b5 100%);
  color: #ff9800;
}

.stat-icon.night {
  background: linear-gradient(135deg, #e8e8ff 0%, #d4d4ff 100%);
  color: #667eea;
}

.stat-icon.holiday {
  background: linear-gradient(135deg, #f6ffed 0%, #d9f7be 100%);
  color: #52c41a;
}

.stat-icon.total {
  background: linear-gradient(135deg, #f0f5ff 0%, #d6e4ff 100%);
  color: #1890ff;
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-1, rgb(26, 26, 26));
}

.stat-label {
  font-size: 12px;
  color: #999;
}

.legend {
  display: flex;
  justify-content: center;
  gap: 24px;
  padding: 12px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
  margin: 0 20px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #666;
}

.legend-dot {
  width: 12px;
  height: 12px;
}

.legend-dot.day {
  background: #ff9800;
}

.legend-dot.night {
  background: #667eea;
}

.legend-dot.holiday {
  background: #52c41a;
}

.duty-calendar {
  margin: 16px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.calendar-header {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  background: var(--fill-2, rgb(247, 248, 250));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.header-cell.week {
  padding: 10px;
  text-align: center;
  font-size: 13px;
  font-weight: 600;
  color: #666;
}

.header-cell.week:first-child,
.header-cell.week:last-child {
  color: #f56c6c;
}

.calendar-body {
  padding: 8px;
}

.calendar-week {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
}

.calendar-cell {
  aspect-ratio: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
  min-height: 60px;
}

.calendar-cell:hover {
  background: #f5f5f5;
}

.calendar-cell.other-month {
  opacity: 0.3;
}

.calendar-cell.today {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
}

.calendar-cell.today .day-number {
  color: #fff;
}

.day-number {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}

.duty-badge {
  margin-top: 4px;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 500;
  color: #fff;
}

.duty-badge.day {
  background: #ff9800;
}

.duty-badge.night {
  background: #667eea;
}

.duty-badge.holiday {
  background: #52c41a;
}

.current-duty-info {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  padding: 16px 20px;
}

.info-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.info-card.next {
  background: linear-gradient(135deg, #f0f7ff 0%, #e6f0ff 100%);
}

.info-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 12px;
}

.info-header svg {
  color: #667eea;
}

.info-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.duty-type-badge {
  display: inline-flex;
  padding: 4px 12px;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  width: fit-content;
}

.duty-type-badge.day {
  background: #ff9800;
}

.duty-type-badge.night {
  background: #667eea;
}

.duty-type-badge.holiday {
  background: #52c41a;
}

.duty-time {
  font-size: 13px;
  color: #666;
}

.duty-person {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}
</style>
