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

const weekStart = ref(new Date());

const normalDays = ref(5);
const abnormalDays = ref(0);
const totalHours = ref('40.5');

const weekDays = computed(() => {
  const days = [];
  const today = new Date();
  const dayNames = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

  for (let i = 0; i < 7; i++) {
    const date = new Date();
    date.setDate(today.getDate() - today.getDay() + 1 + i);
    const isToday = date.toDateString() === today.toDateString();
    const isWeekend = i >= 5;

    const checkin =
      !isWeekend && i < 5
        ? `${8 + Math.floor(Math.random() * 2)}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}`
        : null;
    const checkout =
      !isWeekend && i < 5 && checkin
        ? `${17 + Math.floor(Math.random() * 2)}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}`
        : null;

    let hours: number | null = null;
    if (checkin && checkout) {
      const [ch, cm] = checkin.split(':').map(Number);
      const [coh, com] = checkout.split(':').map(Number);
      hours = Number((coh + com / 60 - (ch + cm / 60)).toFixed(1));
    }

    let status = '';
    let statusText = '';
    if (checkin) {
      const [ch] = checkin.split(':').map(Number);
      if (ch >= 9) {
        status = 'late';
        statusText = '迟到';
      } else {
        status = 'normal';
        statusText = '正常';
      }
    }

    days.push({
      date: `${date.getMonth() + 1}/${date.getDate()}`,
      name: dayNames[i],
      isToday,
      isWeekend,
      checkin,
      checkout,
      hours,
      status,
      statusText,
      barHeight: hours ? Math.min((hours / 10) * 100, 100) : 0
    });
  }

  return days;
});

const weekNotes = ref([
  { id: 1, date: '周一', content: '正常打卡出勤' },
  { id: 2, date: '周二', content: '正常打卡出勤' },
  { id: 3, date: '周三', content: '正常打卡出勤' },
  { id: 4, date: '周四', content: '正常打卡出勤' },
  { id: 5, date: '周五', content: '正常打卡出勤' }
]);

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
  <div class="checkin4-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '周纪实' }}</span>
      <div class="header-right">
        <ElDatePicker
          v-model="weekStart"
          type="week"
          format="第WW周"
          placeholder="选择周"
          size="small"
          :clearable="false"
        />
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <div class="week-summary">
        <div class="summary-card normal">
          <div class="card-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <div class="card-info">
            <div class="card-value">{{ normalDays }}</div>
            <div class="card-label">正常天数</div>
          </div>
        </div>
        <div class="summary-card warning">
          <div class="card-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <div class="card-info">
            <div class="card-value">{{ abnormalDays }}</div>
            <div class="card-label">异常天数</div>
          </div>
        </div>
        <div class="summary-card time">
          <div class="card-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div class="card-info">
            <div class="card-value">{{ totalHours }}</div>
            <div class="card-label">工作时长</div>
          </div>
        </div>
      </div>

      <div class="week-calendar">
        <div class="calendar-header">
          <div class="header-cell type-col">类型</div>
          <div
            v-for="day in weekDays"
            :key="day.date"
            class="header-cell day-col"
            :class="{ today: day.isToday, weekend: day.isWeekend }"
          >
            <div class="day-name">{{ day.name }}</div>
            <div class="day-date">{{ day.date }}</div>
          </div>
        </div>

        <div class="calendar-row">
          <div class="row-label">上班</div>
          <div
            v-for="day in weekDays"
            :key="day.date"
            class="row-cell day-col"
            :class="{ today: day.isToday, weekend: day.isWeekend }"
          >
            <template v-if="day.checkin">
              <span class="time-text">{{ day.checkin }}</span>
            </template>
            <span v-else class="no-record">--</span>
          </div>
        </div>

        <div class="calendar-row">
          <div class="row-label">下班</div>
          <div
            v-for="day in weekDays"
            :key="day.date"
            class="row-cell day-col"
            :class="{ today: day.isToday, weekend: day.isWeekend }"
          >
            <template v-if="day.checkout">
              <span class="time-text">{{ day.checkout }}</span>
            </template>
            <span v-else class="no-record">--</span>
          </div>
        </div>

        <div class="calendar-row">
          <div class="row-label">时长</div>
          <div
            v-for="day in weekDays"
            :key="day.date"
            class="row-cell day-col"
            :class="{ today: day.isToday, weekend: day.isWeekend }"
          >
            <template v-if="day.hours">
              <span class="hours-text">{{ day.hours }}h</span>
            </template>
            <span v-else class="no-record">--</span>
          </div>
        </div>

        <div class="calendar-row">
          <div class="row-label">状态</div>
          <div
            v-for="day in weekDays"
            :key="day.date"
            class="row-cell day-col"
            :class="{ today: day.isToday, weekend: day.isWeekend }"
          >
            <span v-if="day.status" class="status-tag" :class="day.status">{{ day.statusText }}</span>
            <span v-else class="no-record">--</span>
          </div>
        </div>
      </div>

      <div class="weekly-chart">
        <div class="chart-title">本周工作时长趋势</div>
        <div class="chart-bars">
          <div v-for="day in weekDays" :key="day.date" class="bar-item">
            <div class="bar-wrapper">
              <div class="bar" :style="{ height: day.barHeight + '%' }" :class="day.status"></div>
            </div>
            <div class="bar-label">{{ day.name }}</div>
          </div>
        </div>
      </div>

      <div class="week-notes">
        <div class="notes-header">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
          </svg>
          <span>本周备注</span>
        </div>
        <div class="notes-list">
          <div v-for="note in weekNotes" :key="note.id" class="note-item">
            <div class="note-date">{{ note.date }}</div>
            <div class="note-content">{{ note.content }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.checkin4-panel-viewer {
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

.panel-content {
  padding: 16px;
}

.week-summary {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.summary-card {
  flex: 1;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 12px;

  .card-icon {
    width: 48px;
    height: 48px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &.normal .card-icon {
    background: #f6ffed;
    color: #52c41a;
  }

  &.warning .card-icon {
    background: #fff7e6;
    color: #fa8c16;
  }

  &.time .card-icon {
    background: #e6f7ff;
    color: #1890ff;
  }

  .card-value {
    font-size: 24px;
    font-weight: 700;
    color: var(--text-1, rgb(26, 26, 26));
  }

  .card-label {
    font-size: 12px;
    color: #999;
  }
}

.week-calendar {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  overflow: hidden;
  margin-bottom: 16px;
}

.calendar-header {
  display: grid;
  grid-template-columns: 60px repeat(7, 1fr);
  background: var(--fill-2, rgb(247, 248, 250));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.header-cell {
  padding: 12px 8px;
  text-align: center;
  font-size: 12px;

  &.type-col {
    background: #f5f5f5;
    font-weight: 600;
    color: #666;
  }

  &.day-col {
    &.today {
      background: #e6f7ff;
    }

    &.weekend {
      background: #fff7e6;
    }

    .day-name {
      color: #666;
      font-weight: 500;
    }

    .day-date {
      color: #999;
      font-size: 11px;
      margin-top: 2px;
    }
  }
}

.calendar-row {
  display: grid;
  grid-template-columns: 60px repeat(7, 1fr);
  border-bottom: 1px solid #f5f5f5;

  &:last-child {
    border-bottom: none;
  }
}

.row-label {
  padding: 12px 8px;
  background: var(--fill-2, rgb(247, 248, 250));
  font-size: 12px;
  color: #666;
  display: flex;
  align-items: center;
  justify-content: center;
}

.row-cell {
  padding: 12px 8px;
  text-align: center;
  display: flex;
  align-items: center;
  justify-content: center;

  &.today {
    background: #e6f7ff;
  }

  &.weekend {
    background: #fff7e6;
  }
}

.time-text {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}

.hours-text {
  font-size: 13px;
  font-weight: 600;
  color: #1890ff;
}

.no-record {
  font-size: 12px;
  color: #ccc;
}

.status-tag {
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 4px;

  &.normal {
    background: #f6ffed;
    color: #52c41a;
  }

  &.late {
    background: #fff7e6;
    color: #fa8c16;
  }

  &.absent {
    background: #fff1f0;
    color: #f5222d;
  }
}

.weekly-chart {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 16px;
}

.chart-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 16px;
}

.chart-bars {
  display: flex;
  justify-content: space-around;
  align-items: flex-end;
  height: 120px;
}

.bar-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.bar-wrapper {
  width: 32px;
  height: 100px;
  background: #f5f5f5;
  border-radius: 4px;
  display: flex;
  align-items: flex-end;
  overflow: hidden;
}

.bar {
  width: 100%;
  background: linear-gradient(to top, #1890ff, #69c0ff);
  border-radius: 4px;
  transition: height 0.3s;

  &.normal {
    background: linear-gradient(to top, #52c41a, #95de64);
  }

  &.late {
    background: linear-gradient(to top, #fa8c16, #ffd591);
  }

  &.absent {
    background: linear-gradient(to top, #f5222d, #ff7875);
  }
}

.bar-label {
  font-size: 12px;
  color: #666;
}

.week-notes {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  overflow: hidden;
}

.notes-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}

.notes-list {
  padding: 8px 0;
}

.note-item {
  display: flex;
  gap: 12px;
  padding: 10px 16px;

  &:not(:last-child) {
    border-bottom: 1px solid #f5f5f5;
  }
}

.note-date {
  font-size: 12px;
  color: #999;
  min-width: 40px;
}

.note-content {
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
}
</style>
