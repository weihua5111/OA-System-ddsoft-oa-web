<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
  }>(),
  {
    showBuiltinTitle: true
  }
);

const companyName = ref('若依科技');
const userName = ref('张明');
const currentTime = ref('');
const currentDate = ref('');
const currentWeekday = ref('');
const location = ref('公司总部');
const distance = ref('86');

const hasPunchedIn = ref(false);
const hasPunchedOut = ref(false);
const punchInTime = ref('');
const punchOutTime = ref('');

const records = ref([
  { id: 1, date: '今天', inTime: '08:32', outTime: '18:05', status: 'normal', statusText: '正常' },
  { id: 2, date: '昨天', inTime: '08:28', outTime: '18:12', status: 'normal', statusText: '正常' },
  { id: 3, date: '前天', inTime: '08:45', outTime: '18:03', status: 'late', statusText: '迟到' },
  { id: 4, date: '周一', inTime: '08:30', outTime: '17:58', status: 'normal', statusText: '正常' }
]);

let timer: number | null = null;

const updateTime = () => {
  const now = new Date();
  currentTime.value = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  currentDate.value = now.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' });

  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  currentWeekday.value = weekdays[now.getDay()];
};

const handlePunchIn = () => {
  if (hasPunchedIn.value) return;
  const now = new Date();
  punchInTime.value = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  hasPunchedIn.value = true;
};

const handlePunchOut = () => {
  if (!hasPunchedIn.value || hasPunchedOut.value) return;
  const now = new Date();
  punchOutTime.value = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  hasPunchedOut.value = true;
};

onMounted(() => {
  updateTime();
  timer = window.setInterval(updateTime, 1000);
});

onUnmounted(() => {
  if (timer) clearInterval(timer);
});
</script>

<template>
  <div class="checkin-panel1-viewer">
    <!-- 20260429-显示内置标题 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '考勤打卡' }}</span>
    </div>
    <div class="puncher-container">
      <div class="puncher-header">
        <div class="header-left">
          <span class="company-name">{{ companyName }}</span>
          <span class="user-name">{{ userName }}</span>
        </div>
        <div class="header-right">
          <span class="current-date">{{ currentDate }}</span>
        </div>
      </div>

      <div class="puncher-main">
        <div class="time-display">
          <div class="time-value">{{ currentTime }}</div>
          <div class="time-weekday">{{ currentWeekday }}</div>
        </div>

        <div class="puncher-buttons">
          <div
            class="puncher-btn punchin"
            :class="{ disabled: hasPunchedIn }"
            role="button"
            tabindex="0"
            @click="handlePunchIn"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="btn-icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <div class="btn-text">上班打卡</div>
            <div v-if="punchInTime" class="btn-time">{{ punchInTime }}</div>
            <div v-else class="btn-time placeholder">--:--</div>
          </div>

          <div
            class="puncher-btn punchout"
            :class="{ disabled: !hasPunchedIn || hasPunchedOut }"
            role="button"
            tabindex="0"
            @click="handlePunchOut"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="btn-icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <div class="btn-text">下班打卡</div>
            <div v-if="punchOutTime" class="btn-time">{{ punchOutTime }}</div>
            <div v-else class="btn-time placeholder">--:--</div>
          </div>
        </div>
      </div>

      <div class="puncher-records">
        <div class="records-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="8" y1="6" x2="21" y2="6" />
            <line x1="8" y1="12" x2="21" y2="12" />
            <line x1="8" y1="18" x2="21" y2="18" />
            <line x1="3" y1="6" x2="3.01" y2="6" />
            <line x1="3" y1="12" x2="3.01" y2="12" />
            <line x1="3" y1="18" x2="3.01" y2="18" />
          </svg>
          打卡记录
        </div>
        <div class="records-list">
          <div v-for="record in records" :key="record.id" class="record-row">
            <div class="record-date">{{ record.date }}</div>
            <div class="record-times">
              <span class="time-item">
                <span class="time-label">上班</span>
                <span class="time-value">{{ record.inTime }}</span>
              </span>
              <span class="time-divider">-</span>
              <span class="time-item">
                <span class="time-label">下班</span>
                <span class="time-value">{{ record.outTime }}</span>
              </span>
            </div>
            <div class="record-status" :class="record.status">{{ record.statusText }}</div>
          </div>
        </div>
      </div>

      <div class="puncher-footer">
        <div class="footer-info">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
          <span>{{ location }}</span>
        </div>
        <div class="footer-distance">
          <span>距离 {{ distance }} 米</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.checkin-panel1-viewer {
  width: 100%;
  min-height: 100%;
  background: linear-gradient(180deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.puncher-container {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.puncher-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  color: #fff;
}

.header-left {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.company-name {
  font-size: 16px;
  opacity: 0.8;
}

.user-name {
  font-size: 20px;
  font-weight: 600;
}

.current-date {
  font-size: 14px;
  opacity: 0.8;
}

.puncher-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 24px;
}

.time-display {
  text-align: center;
  margin-bottom: 48px;
}

.time-value {
  font-size: 64px;
  font-weight: 200;
  color: #fff;
  letter-spacing: 4px;
  text-shadow: 0 0 40px rgba(255, 255, 255, 0.3);
}

.time-weekday {
  font-size: 16px;
  color: rgba(255, 255, 255, 0.6);
  margin-top: 8px;
}

.puncher-buttons {
  display: flex;
  gap: 32px;
}

.puncher-btn {
  width: 140px;
  height: 140px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.3s;
  border: 3px solid transparent;
  position: relative;
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    opacity: 0.2;
    transition: opacity 0.3s;
  }

  &:active:not(.disabled) {
    transform: scale(0.95);
  }

  &.disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.puncher-btn.punchin {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-color: rgba(255, 255, 255, 0.3);

  .btn-icon {
    color: #fff;
  }

  .btn-text {
    color: #fff;
    font-size: 15px;
    font-weight: 500;
    margin: 8px 0 4px;
  }

  .btn-time {
    color: rgba(255, 255, 255, 0.8);
    font-size: 13px;

    &.placeholder {
      opacity: 0.5;
    }
  }
}

.puncher-btn.punchout {
  background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%);
  border-color: rgba(255, 255, 255, 0.3);

  .btn-icon {
    color: #fff;
  }

  .btn-text {
    color: #fff;
    font-size: 15px;
    font-weight: 500;
    margin: 8px 0 4px;
  }

  .btn-time {
    color: rgba(255, 255, 255, 0.8);
    font-size: 13px;

    &.placeholder {
      opacity: 0.5;
    }
  }
}

.puncher-records {
  background: rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(10px);
  padding: 20px 24px;
}

.records-title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: rgba(255, 255, 255, 0.8);
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 16px;
}

.records-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.record-row {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.05);
}

.record-date {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.6);
  min-width: 50px;
}

.record-times {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
}

.time-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.time-label {
  font-size: 10px;
  color: rgba(255, 255, 255, 0.4);
}

.time-value {
  font-size: 14px;
  color: #fff;
  font-weight: 500;
}

.time-divider {
  color: rgba(255, 255, 255, 0.3);
}

.record-status {
  font-size: 12px;
  padding: 4px 10px;

  &.normal {
    background: rgba(82, 196, 26, 0.2);
    color: #73d13d;
  }

  &.late {
    background: rgba(250, 140, 22, 0.2);
    color: #ffc53d;
  }
}

.puncher-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px 32px;
  background: rgba(255, 255, 255, 0.05);
}

.footer-info {
  display: flex;
  align-items: center;
  gap: 6px;
  color: rgba(255, 255, 255, 0.6);
  font-size: 12px;
}

.footer-distance {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.4);
}
</style>
