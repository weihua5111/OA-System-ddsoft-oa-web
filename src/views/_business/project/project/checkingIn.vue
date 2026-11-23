<script setup lang="ts">
/**
 * 打卡签到视图
 * j前端参考: checkingIn.vue
 *
 * 功能说明：
 * 1. 上班/下班打卡
 * 2. 打卡记录查询
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { NButton, NCard, NIcon, NStep, NSteps, NTag, useMessage } from 'naive-ui';
import { CheckmarkOutline } from '@vicons/ionicons5';
import { addCheckIn, fetchCheckInList } from '@/service/api/project';
import { getLocale } from '@/utils/format';
import type { CheckInRecord } from '@/types/api/project';

const message = useMessage();
const currentTime = ref(new Date());
const timer = ref<ReturnType<typeof setInterval> | null>(null);

const checkInFlag = ref<number | null>(null);
const checkOutFlag = ref<number | null>(null);
const checkInTime = ref<string | null>(null);
const checkOutTime = ref<string | null>(null);

const attendanceTime = computed(() => {
  const d = currentTime.value;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
});

const currentStep = computed(() => {
  if (checkOutFlag.value === 1) return 2;
  if (checkInFlag.value === 1) return 1;
  return 0;
});

async function loadCheckInData() {
  try {
    const res = await fetchCheckInList({ pageSize: 1 });
    if (res?.data && res.data.length > 0) {
      const record = res.data[0];
      checkInFlag.value = record.checkInFlag;
      checkOutFlag.value = record.checkOutFlag;
      checkInTime.value = record.checkInTime;
      checkOutTime.value = record.checkOutTime;
    }
  } catch (error) {
    console.error('加载打卡数据失败:', error);
  }
}

async function handleCheckIn() {
  if (checkInFlag.value === 1) {
    message.warning('今日已上班打卡');
    return;
  }

  try {
    await addCheckIn({ type: '1' });
    message.success('上班打卡成功');
    await loadCheckInData();
  } catch (error) {
    message.error('打卡失败，请重试');
  }
}

async function handleCheckOut() {
  if (checkOutFlag.value === 1) {
    message.warning('今日已下班打卡');
    return;
  }

  try {
    await addCheckIn({ type: '2' });
    message.success('下班打卡成功');
    await loadCheckInData();
  } catch (error) {
    message.error('打卡失败，请重试');
  }
}

onMounted(() => {
  loadCheckInData();
  timer.value = setInterval(() => {
    currentTime.value = new Date();
  }, 1000);
});

onBeforeUnmount(() => {
  if (timer.value) {
    clearInterval(timer.value);
  }
});
</script>

<template>
  <div class="checking-in-view">
    <div class="page-header">
      <h2>考勤打卡</h2>
      <p>{{ new Date().toLocaleDateString(getLocale()) }}</p>
    </div>

    <NCard :bordered="false" style="border-radius: 12px; margin-top: 16px">
      <div class="checkin-content">
        <div class="clock-section">
          <div class="clock-display">{{ attendanceTime }}</div>

          <div class="checkin-buttons">
            <div
              class="checkin-btn"
              :class="[{ active: checkInFlag === 1 }]"
              role="button"
              tabindex="0"
              @click="handleCheckIn"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="btn-icon">
                <NIcon :component="CheckmarkOutline" :size="32" aria-hidden="true" />
              </div>
              <div class="btn-text">上班打卡</div>
              <div v-if="checkInTime" class="btn-time">{{ checkInTime }}</div>
            </div>

            <div
              class="checkin-btn closing"
              :class="[{ active: checkOutFlag === 1 }]"
              role="button"
              tabindex="0"
              @click="handleCheckOut"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="btn-icon">
                <NIcon :component="CheckmarkOutline" :size="32" aria-hidden="true" />
              </div>
              <div class="btn-text">下班打卡</div>
              <div v-if="checkOutTime" class="btn-time">{{ checkOutTime }}</div>
            </div>
          </div>
        </div>

        <div class="status-section">
          <NSteps :current="currentStep" progress-dot vertical>
            <NStep title="上班打卡">
              <template #description>
                <span v-if="checkInTime">{{ checkInTime }}</span>
                <span v-else class="no-record">--:--:--</span>
              </template>
            </NStep>
            <NStep title="下班打卡">
              <template #description>
                <span v-if="checkOutTime">{{ checkOutTime }}</span>
                <span v-else class="no-record">--:--:--</span>
              </template>
            </NStep>
          </NSteps>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.checking-in-view {
  padding: 16px;
}

.page-header {
  padding: 20px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  color: #fff;
}

.page-header h2 {
  margin: 0 0 4px 0;
  font-size: 20px;
}

.page-header p {
  margin: 0;
  font-size: 14px;
  opacity: 0.9;
}

.checkin-content {
  display: flex;
  gap: 48px;
  padding: 24px;
}

.clock-section {
  flex: 1;
  text-align: center;
}

.clock-display {
  font-size: 56px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 32px;
  font-family: 'Roboto Mono', monospace;
}

.checkin-buttons {
  display: flex;
  justify-content: center;
  gap: 24px;
}

.checkin-btn {
  width: 120px;
  padding: 24px;
  background: var(--hover-bg-color);
  border-radius: 16px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  text-align: center;
}

.checkin-btn:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
}

.checkin-btn.active {
  background: rgb(var(--primary-color));
  color: #fff;
}

.checkin-btn.closing.active {
  background: #18a058;
}

.btn-icon {
  margin-bottom: 12px;
}

.btn-text {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 4px;
}

.btn-time {
  font-size: 12px;
  opacity: 0.8;
}

.status-section {
  flex: 1;
  padding: 24px;
  background: var(--hover-bg-color);
  border-radius: 12px;
}

.no-record {
  color: #d0d5dd;
}

:deep(.n-card) {
  border-radius: 12px;
}
</style>
