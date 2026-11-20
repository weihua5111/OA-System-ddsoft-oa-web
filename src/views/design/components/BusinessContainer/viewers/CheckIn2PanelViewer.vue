<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { ElMessage } from 'element-plus';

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

const selectedDate = ref(new Date());
const checkinType = ref('morning');
const currentTime = ref('');
const currentDate = ref('');
const currentLocation = ref('公司总部');
const distance = ref('128');
let timer: number | null = null;

const weekDays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

const todayLabel = computed(() => {
  const day = new Date().getDay();
  return weekDays[day === 0 ? 6 : day - 1];
});

const weekDates = computed(() => {
  const dates = [];
  const now = new Date();
  const currentDay = now.getDay() === 0 ? 7 : now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() - currentDay + 1);

  for (let i = 0; i < 7; i++) {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    dates.push({
      day: date.getDate(),
      isToday: date.toDateString() === now.toDateString(),
      hasRecord: Math.random() > 0.3,
      isSelected: date.toDateString() === selectedDate.value.toDateString()
    });
  }
  return dates;
});

const recentRecords = ref([
  {
    id: 1,
    type: 'morning',
    typeText: '上班打卡',
    time: '08:25:32',
    location: '公司总部',
    status: 'normal',
    statusText: '正常'
  },
  {
    id: 2,
    type: 'evening',
    typeText: '下班打卡',
    time: '18:02:15',
    location: '公司总部',
    status: 'normal',
    statusText: '正常'
  },
  {
    id: 3,
    type: 'outdoor',
    typeText: '外出打卡',
    time: '14:30:00',
    location: '客户现场',
    status: 'normal',
    statusText: '正常'
  }
]);

const updateTime = () => {
  const now = new Date();
  currentTime.value = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  currentDate.value = now.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });
};

const handleCheckIn = () => {
  const typeMap: Record<string, string> = {
    morning: '上班打卡',
    evening: '下班打卡',
    outdoor: '外出打卡'
  };

  ElMessage.success({
    message: `${typeMap[checkinType.value]}成功！`,
    duration: 2000
  });

  const now = new Date();
  recentRecords.value.unshift({
    id: Date.now(),
    type: checkinType.value,
    typeText: typeMap[checkinType.value],
    time: now.toLocaleTimeString('zh-CN'),
    location: currentLocation.value,
    status: 'normal',
    statusText: '正常'
  });
};

onMounted(() => {
  updateTime();
  timer = window.setInterval(updateTime, 1000);
});

onUnmounted(() => {
  if (timer) clearInterval(timer);
});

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
  <div class="checkin2-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '考勤打卡' }}</span>
      <div class="header-right">
        <ElDatePicker
          v-model="selectedDate"
          type="date"
          placeholder="选择日期"
          size="small"
          format="MM-DD"
          :clearable="false"
        />
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <div class="location-card">
        <div class="location-info">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
          <span>{{ currentLocation }}</span>
        </div>
        <div class="location-distance">
          <span class="distance-value">{{ distance }}</span>
          <span class="distance-unit">米</span>
        </div>
      </div>

      <div class="checkin-options">
        <div class="option-label">打卡类型</div>
        <ElRadioGroup v-model="checkinType" size="large">
          <ElRadioButton value="morning">上班打卡</ElRadioButton>
          <ElRadioButton value="evening">下班打卡</ElRadioButton>
          <ElRadioButton value="outdoor">外出打卡</ElRadioButton>
        </ElRadioGroup>
      </div>

      <div class="checkin-action">
        <div class="time-display">
          <div class="current-time">{{ currentTime }}</div>
          <div class="current-date">{{ currentDate }}</div>
        </div>
        <ElButton type="primary" size="large" class="checkin-btn" @click="handleCheckIn">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
          立即打卡
        </ElButton>
      </div>

      <div class="week-calendar">
        <div class="calendar-header">
          <span v-for="day in weekDays" :key="day" :class="{ 'is-today': day === todayLabel }">{{ day }}</span>
        </div>
        <div class="calendar-dates">
          <div
            v-for="(date, index) in weekDates"
            :key="index"
            class="date-cell"
            :class="{
              'is-today': date.isToday,
              'has-record': date.hasRecord,
              'is-selected': date.isSelected
            }"
          >
            {{ date.day }}
          </div>
        </div>
      </div>

      <div class="recent-records">
        <div class="records-title">最近打卡记录</div>
        <div v-for="record in recentRecords" :key="record.id" class="record-item">
          <div class="record-icon" :class="record.type">
            <svg
              v-if="record.type === 'morning'"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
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
            <svg
              v-else-if="record.type === 'evening'"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
            <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
          </div>
          <div class="record-content">
            <div class="record-type-text">{{ record.typeText }}</div>
            <div class="record-detail">{{ record.time }} · {{ record.location }}</div>
          </div>
          <div class="record-status" :class="record.status">{{ record.statusText }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.checkin2-panel-viewer {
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

.location-card {
  background: linear-gradient(135deg, #1890ff 0%, #096dd9 100%);
  padding: 16px;
  color: #fff;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.location-info {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.location-distance {
  text-align: right;

  .distance-value {
    font-size: 24px;
    font-weight: 700;
  }

  .distance-unit {
    font-size: 12px;
    opacity: 0.8;
    margin-left: 2px;
  }
}

.checkin-options {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 16px;
  margin-bottom: 16px;

  .option-label {
    font-size: 14px;
    color: #666;
    margin-bottom: 12px;
  }

  :deep(.el-radio-group) {
    width: 100%;
    display: flex;

    .el-radio-button {
      flex: 1;

      .el-radio-button__inner {
        width: 100%;
        border-radius: 0;
        border-left: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
      }

      &:first-child .el-radio-button__inner {
        border-radius: 8px 0 0 8px;
      }

      &:last-child .el-radio-button__inner {
        border-radius: 0 8px 8px 0;
      }
    }
  }
}

.checkin-action {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 20px;
  text-align: center;
  margin-bottom: 16px;
}

.time-display {
  margin-bottom: 16px;

  .current-time {
    font-size: 36px;
    font-weight: 700;
    color: var(--text-1, rgb(26, 26, 26));
  }

  .current-date {
    font-size: 14px;
    color: #999;
    margin-top: 4px;
  }
}

.checkin-btn {
  width: 100%;
  height: 52px;
  font-size: 16px;
  border-radius: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: linear-gradient(135deg, #52c41a 0%, #389e0d 100%);
  border: none;

  &:hover {
    background: linear-gradient(135deg, #73d13d 0%, #52c41a 100%);
  }
}

.week-calendar {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 16px;
  margin-bottom: 16px;
}

.calendar-header {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  margin-bottom: 12px;

  span {
    font-size: 12px;
    color: #999;

    &.is-today {
      color: #1890ff;
      font-weight: 600;
    }
  }
}

.calendar-dates {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
}

.date-cell {
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  border-radius: 50%;
  position: relative;

  &.is-today {
    background: #e6f7ff;
    color: #1890ff;
    font-weight: 600;
  }

  &.has-record::after {
    content: '';
    position: absolute;
    bottom: 2px;
    width: 4px;
    height: 4px;
    background: #52c41a;
    border-radius: 50%;
  }

  &.is-selected {
    background: #1890ff;
    color: #fff;

    &::after {
      background: rgb(var(--container-bg-color, 255 255 255));
    }
  }
}

.recent-records {
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
}

.records-title {
  padding: 12px 16px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.record-item {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #f5f5f5;

  &:last-child {
    border-bottom: none;
  }
}

.record-icon {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 12px;

  &.morning {
    background: #fff7e6;
    color: #fa8c16;
  }

  &.evening {
    background: #f6ffed;
    color: #52c41a;
  }

  &.outdoor {
    background: #e6f7ff;
    color: #1890ff;
  }
}

.record-content {
  flex: 1;
}

.record-type-text {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 2px;
}

.record-detail {
  font-size: 12px;
  color: #999;
}

.record-status {
  font-size: 12px;
  padding: 4px 8px;
  border-radius: 4px;

  &.normal {
    background: #f6ffed;
    color: #52c41a;
  }

  &.late {
    background: #fff1f0;
    color: #f5222d;
  }
}
</style>
