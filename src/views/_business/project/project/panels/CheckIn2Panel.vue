<script setup lang="ts">
/**
 * 打卡面板组件2 - 带日期选择和打卡地点/类型选择
 * j前端参考: Checkin2/Checkin.vue
 *
 * 功能说明：
 * 1. 日期选择器
 * 2. 打卡地点选择
 * 3. 打卡类型选择
 * 4. 上班/下班打卡
 * 5. 打卡详情展示（时间、地址、IP、类型）
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { NButton, NCard, NDatePicker, NEmpty, NIcon, NSelect, NSpin, NTag, useMessage } from 'naive-ui';
import moment from 'dayjs';
import { LaptopOutline } from '@vicons/ionicons5';
import { clockIn, clockOut, fetchAddress, fetchCheckinType, fetchClockIn } from '@/service/api/checkin';

const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 当前时间 */
const currentTime = ref(new Date());
const timer = ref<ReturnType<typeof setInterval> | null>(null);

/** 打卡数据 */
const selectedTime = ref<number>(Date.now());
const selectedAddress = ref<string | null>(null);
const selectedCheckinType = ref<string | null>(null);

const startTime = ref<string>('');
const endTime = ref<string>('');
const startAddress = ref<string>('');
const endAddress = ref<string>('');
const startTypeName = ref<string>('');
const endTypeName = ref<string>('');
const startIP = ref<string>('');
const endIP = ref<string>('');

/** 选择器选项 */
const addresses = ref<{ label: string; value: string }[]>([]);
const checkinTypeOptions = ref<{ label: string; value: string }[]>([]);

/** 时间格式化 */
const countDownTime = computed(() => {
  const d = currentTime.value;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
});

/** 格式化选中日期 */
const formattedDate = computed(() => {
  return moment(selectedTime.value).format('YYYY-MM-DD');
});

/** 获取打卡地点列表 */
async function loadAddresses() {
  try {
    const data = await fetchAddress();
    if (data && Array.isArray(data)) {
      addresses.value = data.map((item: any) => ({
        label: item.label,
        value: item.id
      }));
      if (addresses.value.length > 0) {
        selectedAddress.value = addresses.value[0].value;
      }
    }
  } catch (error) {
    console.error('加载打卡地点失败:', error);
  }
}

/** 获取打卡类型列表 */
async function loadCheckinTypes() {
  try {
    const data = await fetchCheckinType();
    if (data && Array.isArray(data)) {
      checkinTypeOptions.value = data.map((item: any) => ({
        label: item.label,
        value: item.id
      }));
      if (checkinTypeOptions.value.length > 0) {
        selectedCheckinType.value = checkinTypeOptions.value[0].value;
      }
    }
  } catch (error) {
    console.error('加载打卡类型失败:', error);
  }
}

/** 加载打卡数据 */
async function loadClockInData() {
  loading.value = true;
  try {
    const data = await fetchClockIn({ clockInDate: formattedDate.value });
    if (!data) {
      startTime.value = '';
      startAddress.value = '';
      startIP.value = '';
      startTypeName.value = '';
      endTime.value = '';
      endAddress.value = '';
      endIP.value = '';
      endTypeName.value = '';
      return;
    }

    // 解析上班打卡信息
    if (data.startTime) {
      try {
        const startInfos = JSON.parse(data.startTime);
        if (Array.isArray(startInfos) && startInfos.length > 0) {
          const startInfo = startInfos[startInfos.length - 1];
          startTime.value = startInfo.startTime || '';
          startAddress.value = startInfo.Address || '';
          startIP.value = startInfo.ip || '';
        }
      } catch (e) {
        console.error('解析上班打卡信息失败:', e);
      }
    }
    startTypeName.value = data.typeName || '';

    // 解析下班打卡信息
    if (data.endTime) {
      try {
        const endInfos = JSON.parse(data.endTime);
        if (Array.isArray(endInfos) && endInfos.length > 0) {
          const endInfo = endInfos[endInfos.length - 1];
          endTime.value = endInfo.endTime || '';
          endAddress.value = endInfo.Address || '';
          endIP.value = endInfo.ip || '';
        }
      } catch (e) {
        console.error('解析下班打卡信息失败:', e);
      }
    }
    endTypeName.value = data.endTypeName || '';
  } catch (error) {
    console.error('加载打卡数据失败:', error);
  } finally {
    loading.value = false;
  }
}

/** 日期选择变化 */
function handleDateChange() {
  loadClockInData();
}

/** 上班打卡 */
async function handleClockIn() {
  if (!selectedAddress.value || !selectedCheckinType.value) {
    message.warning('请选择打卡地点和打卡类型');
    return;
  }

  try {
    await clockIn({
      type: selectedCheckinType.value,
      clockInDate: formattedDate.value,
      addressId: selectedAddress.value
    });
    message.success('上班打卡成功');
    await loadClockInData();
  } catch (error) {
    console.error('打卡失败:', error);
    message.error('打卡失败，请重试');
  }
}

/** 下班打卡 */
async function handleClockOut() {
  if (!selectedAddress.value || !selectedCheckinType.value) {
    message.warning('请选择打卡地点和打卡类型');
    return;
  }

  try {
    await clockOut({
      type: selectedCheckinType.value,
      clockInDate: formattedDate.value,
      addressId: selectedAddress.value
    });
    message.success('下班打卡成功');
    await loadClockInData();
  } catch (error) {
    console.error('打卡失败:', error);
    message.error('打卡失败，请重试');
  }
}

/** 获取设备图标 */
function getDeviceIcon(ip: string | null): string {
  return ip ? 'i-carbon:laptop' : 'i-carbon:device-mobile';
}

onMounted(() => {
  loadAddresses();
  loadCheckinTypes();
  loadClockInData();

  // 启动时钟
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
  <div class="checkin2-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 12px; min-height: 280px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">考勤打卡</span>
          <NDatePicker
            v-model:value="selectedTime"
            type="date"
            format="yyyy-MM-dd"
            style="width: 140px"
            @update:value="handleDateChange"
          />
        </div>
      </template>

      <div class="checkin-content">
        <!-- 选择器区域 -->
        <div class="selectors">
          <NSelect
            v-model:value="selectedAddress"
            :options="addresses"
            placeholder="选择打卡地点"
            style="width: 100%; margin-bottom: 10px"
          />
          <NSelect
            v-model:value="selectedCheckinType"
            :options="checkinTypeOptions"
            placeholder="选择打卡类型"
            style="width: 100%"
          />
        </div>

        <!-- 打卡区域 -->
        <div class="clock-section">
          <div class="clock-buttons">
            <div
              class="clock-btn clock-in"
              :class="[{ disabled: startTime }]"
              role="button"
              tabindex="0"
              @click="handleClockIn"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="clock-time">{{ countDownTime }}</div>
              <div class="clock-label">{{ startTime ? '已打卡' : '上班打卡' }}</div>
            </div>

            <div
              class="clock-btn clock-out"
              :class="[{ disabled: endTime }]"
              role="button"
              tabindex="0"
              @click="handleClockOut"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="clock-time">{{ countDownTime }}</div>
              <div class="clock-label">{{ endTime ? '已打卡' : '下班打卡' }}</div>
            </div>
          </div>

          <!-- 分隔线 -->
          <div class="divider">
            <div class="circle top"></div>
            <div class="line"></div>
            <div class="circle bottom"></div>
          </div>

          <!-- 打卡详情 -->
          <div class="clock-details">
            <div class="detail-item">
              <div class="detail-header">
                <span class="detail-title">上班打卡</span>
                <span v-if="startTime" class="detail-time">{{ startTime }}</span>
                <span v-else class="detail-time placeholder">--:--</span>
                <span class="detail-ip">{{ startIP }}</span>
              </div>
              <div class="detail-info">
                <NIcon :component="LaptopOutline" :size="14" aria-hidden="true" />
                <span>{{ startAddress || '暂无地址' }}</span>
                <span>{{ startTypeName }}</span>
              </div>
            </div>

            <div class="detail-item">
              <div class="detail-header">
                <span class="detail-title">下班打卡</span>
                <span v-if="endTime" class="detail-time">{{ endTime }}</span>
                <span v-else class="detail-time placeholder">--:--</span>
                <span class="detail-ip">{{ endIP }}</span>
              </div>
              <div class="detail-info">
                <NIcon :component="LaptopOutline" :size="14" aria-hidden="true" />
                <span>{{ endAddress || '暂无地址' }}</span>
                <span>{{ endTypeName }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.checkin2-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.checkin-content {
  padding: 12px 20px 20px;
}

.selectors {
  display: flex;
  gap: 10px;
  margin-bottom: 15px;
}

.selectors :deep(.n-select) {
  flex: 1;
}

.clock-section {
  display: flex;
  gap: 20px;
  align-items: flex-start;
}

.clock-buttons {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.clock-btn {
  width: 70px;
  height: 70px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  color: #fff;
}

.clock-btn.clock-in {
  background: rgb(var(--primary-color));
}

.clock-btn.clock-out {
  background: #ff6333;
}

.clock-btn:hover {
  transform: scale(1.05);
}

.clock-btn.disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.clock-btn.disabled:hover {
  transform: none;
}

.clock-time {
  font-size: 14px;
  font-weight: 600;
}

.clock-label {
  font-size: 12px;
  margin-top: 2px;
}

.divider {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 10px;
  height: 140px;
}

.circle {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #eff6fe;
}

.circle.top {
  background: rgb(var(--primary-color));
}

.circle.bottom {
  background: #d0d5dd;
}

.line {
  flex: 1;
  width: 1px;
  background: #96a8c7;
  margin: 8px 0;
}

.clock-details {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detail-item {
  background: #eff6fe;
  border-radius: 6px;
  padding: 10px 12px;
}

.detail-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.detail-title {
  color: rgb(var(--primary-color));
  font-weight: 600;
  font-size: 13px;
}

.detail-time {
  color: var(--text-1);
  font-size: 13px;
}

.detail-time.placeholder {
  color: #d0d5dd;
}

.detail-ip {
  color: #96a8c7;
  font-size: 12px;
}

.detail-info {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #878f9e;
}

:deep(.n-card) {
  border-radius: 12px;
}

:deep(.n-card-header) {
  padding: 0 20px;
}
</style>
