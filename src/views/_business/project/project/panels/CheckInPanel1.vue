<script setup lang="ts">
/**
 * 打卡面板组件1 - Puncher面板样式
 * j前端参考: PuncherPanels/PuncherPanel1.vue
 *
 * 功能说明：
 * 1. 上班/下班打卡按钮
 * 2. 打卡状态展示
 * 3. 打卡详情（时间、地址、IP、类型）
 * 4. 打卡地点/类型选择器
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { NButton, NCard, NEmpty, NGi, NGrid, NIcon, NSelect, NTag, useMessage } from 'naive-ui';
import { CheckmarkCircle } from '@vicons/ionicons5';
import { clockIn, clockOut, fetchAddress, fetchCheckinType, fetchClockIn } from '@/service/api/checkin';

const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 当前时间 */
const currentTime = ref(new Date());
const timer = ref<ReturnType<typeof setInterval> | null>(null);

/** 打卡数据 */
const startTime = ref<string>('');
const endTime = ref<string>('');
const startAddress = ref<string>('');
const endAddress = ref<string>('');
const startTypeName = ref<string>('');
const endTypeName = ref<string>('');
const startIP = ref<string>('');
const endIP = ref<string>('');

/** 选择器 */
const selectedAddress = ref<string | null>(null);
const selectedCheckinType = ref<string | null>(null);
const selectedTime = ref<number>(Date.now());

/** 选择器选项 */
const addresses = ref<{ label: string; value: string }[]>([]);
const checkinTypeOptions = ref<{ label: string; value: string }[]>([]);

/** 时间格式化 */
const currentTimeStr = computed(() => {
  const d = currentTime.value;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
});

/** 格式化日期 */
const formattedDate = computed(() => {
  const d = new Date(selectedTime.value);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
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

/** 上班打卡 */
async function handlePuncherIn() {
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
async function handlePuncherOut() {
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
  <div class="puncher1-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 12px; min-height: 280px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">考勤打卡</span>
        </div>
      </template>

      <div class="puncher-content">
        <!-- 选择器区域 -->
        <div class="selectors">
          <NSelect
            v-model:value="selectedAddress"
            :options="addresses"
            placeholder="选择打卡地点"
            style="width: 100%"
          />
          <NSelect
            v-model:value="selectedCheckinType"
            :options="checkinTypeOptions"
            placeholder="选择打卡类型"
            style="width: 100%"
          />
        </div>

        <!-- 打卡按钮 -->
        <div class="puncher-section">
          <div class="puncher-buttons">
            <div
              class="puncher-btn in"
              :class="[{ checked: startTime }]"
              role="button"
              tabindex="0"
              @click="handlePuncherIn"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="btn-status">{{ startTime ? '已打卡' : '未打卡' }}</div>
              <div class="btn-time">{{ currentTimeStr }}</div>
            </div>

            <div
              class="puncher-btn out"
              :class="[{ checked: endTime }]"
              role="button"
              tabindex="0"
              @click="handlePuncherOut"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="btn-status">{{ endTime ? '已打卡' : '未打卡' }}</div>
              <div class="btn-time">{{ currentTimeStr }}</div>
            </div>
          </div>

          <!-- 连接线 -->
          <div class="connector">
            <div class="connector-dot top"></div>
            <div class="connector-line"></div>
            <div class="connector-dot bottom"></div>
          </div>

          <!-- 打卡详情 -->
          <div class="puncher-details">
            <div class="detail-card in">
              <div class="detail-row">
                <span class="detail-label">上班打卡</span>
                <NIcon v-if="startTime" :component="CheckmarkCircle" :size="16" color="#3186fb" aria-hidden="true" />
                <span class="detail-time">{{ startTime || '--:--' }}</span>
              </div>
              <div class="detail-info">
                <span>{{ startAddress || '暂无' }}</span>
                <span>{{ startTypeName }}</span>
                <span>{{ startIP }}</span>
              </div>
            </div>

            <div class="detail-card out">
              <div class="detail-row">
                <span class="detail-label">下班打卡</span>
                <NIcon v-if="endTime" :component="CheckmarkCircle" :size="16" color="#3186fb" aria-hidden="true" />
                <span class="detail-time">{{ endTime || '--:--' }}</span>
              </div>
              <div class="detail-info">
                <span>{{ endAddress || '暂无' }}</span>
                <span>{{ endTypeName }}</span>
                <span>{{ endIP }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.puncher1-panel {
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

.puncher-content {
  padding: 0 17px 30px;
}

.selectors {
  display: flex;
  gap: 14px;
  margin-bottom: 25px;
}

.selectors :deep(.n-select) {
  flex: 1;
}

.puncher-section {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.puncher-buttons {
  display: flex;
  flex-direction: column;
  gap: 29px;
}

.puncher-btn {
  width: 93px;
  height: 93px;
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

.puncher-btn.in {
  background: rgb(var(--primary-color));
}

.puncher-btn.out {
  background: #ff9743;
}

.puncher-btn.checked {
  opacity: 0.8;
}

.puncher-btn:hover {
  transform: scale(1.05);
}

.btn-status {
  font-size: 16px;
  font-weight: 400;
}

.btn-time {
  font-size: 14px;
  margin-top: 4px;
}

.connector {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 10px;
  height: 200px;
}

.connector-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
}

.connector-dot.top {
  background: rgb(var(--primary-color));
}

.connector-dot.bottom {
  background: #ebedf0;
}

.connector-line {
  flex: 1;
  width: 1px;
  background: #eeeeee;
  margin: 10px 0;
}

.puncher-details {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.detail-card {
  flex: 1;
  background: #f8f9fb;
  border-radius: 10px;
  padding: 19px 14px 21px;
}

.detail-card.in {
  margin-bottom: 33px;
}

.detail-row {
  display: flex;
  align-items: center;
  gap: 19px;
  margin-bottom: 19px;
}

.detail-label {
  font-size: 16px;
  color: var(--text-1);
}

.detail-time {
  font-size: 16px;
  color: var(--text-1);
  margin-left: auto;
}

.detail-info {
  display: flex;
  gap: 16px;
  font-size: 14px;
  color: #96999e;
}

.detail-info span {
  white-space: nowrap;
}

:deep(.n-card) {
  border-radius: 12px;
}

:deep(.n-card-header) {
  padding: 0 20px;
}
</style>
