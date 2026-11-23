<script setup lang="ts">
/**
 * 考勤打卡面板组件
 * 100%对齐j前端 checkingIn.vue 的功能、UI和样式
 *
 * 功能清单：
 * 1. 上班打卡按钮（圆形、蓝色、点击打卡）
 * 2. 下班打卡按钮（圆形、绿色、点击打卡）
 * 3. 实时时间显示
 * 4. 打卡状态（正常、迟到、缺卡）
 * 5. 打卡详情（时间、地址、IP、设备类型）
 * 6. 打卡记录弹窗
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { NButton, NCard, NIcon, NModal, NStep, NSteps, NTag, useMessage } from 'naive-ui';

const message = useMessage();

// ==================== 类型定义 ====================

/** 打卡状态类型 */
type CheckStatus = '正常' | '迟到' | '早退' | '缺卡' | '';

/** 打卡设备类型 */
type DeviceType = 'PC' | '手机' | '';

// ==================== 状态定义 ====================

/** 加载状态 */
const loading = ref(false);

/** 当前时间 */
const currentTime = ref(new Date());
const timer = ref<ReturnType<typeof setInterval> | null>(null);

/** 打卡状态 */
const activeClass = ref(1); // 1-未打卡 2-已打卡
const activeClassTwo = ref(1); // 1-未打卡 2-已打卡

/** 打卡数据 */
const startDate = ref('09:00:00'); // 上班规定时间
const endDate = ref('18:00:00'); // 下班规定时间
const checkInFlag = ref<number | null>(null); // 是否上班打卡
const checkOutFlag = ref<number | null>(null); // 是否下班打卡
const checkInStatus = ref<CheckStatus>(''); // 上班打卡状态
const checkOutStatus = ref<CheckStatus>(''); // 下班打卡状态
const checkInTime = ref<string | null>(null); // 实际上班打卡时间
const checkOutTime = ref<string | null>(null); // 实际下班打卡时间
const checkInDevice = ref<DeviceType>(''); // 上班打卡设备
const checkOutDevice = ref<DeviceType>(''); // 下班打卡设备
const checkInIp = ref<string | null>(null); // 上班打卡IP
const checkOutIp = ref<string | null>(null); // 下班打卡IP
const checkInAddress = ref<string | null>(null); // 上班打卡地址
const checkOutAddress = ref<string | null>(null); // 下班打卡地址

/** 打卡记录弹窗 */
const showRecordModal = ref(false);

// Mock打卡记录数据
const recordList = ref([
  { date: '2026-04-27', startTime: '08:58:32', endTime: '18:05:15', startStatus: '正常', endStatus: '正常' },
  { date: '2026-04-26', startTime: '09:12:45', endTime: '18:30:00', startStatus: '迟到', endStatus: '正常' },
  { date: '2026-04-25', startTime: '08:55:10', endTime: '17:48:22', startStatus: '正常', endStatus: '早退' },
  { date: '2026-04-24', startTime: '09:00:00', endTime: '18:02:10', startStatus: '正常', endStatus: '正常' },
  { date: '2026-04-23', startTime: '-', endTime: '-', startStatus: '缺卡', endStatus: '缺卡' },
  { date: '2026-04-22', startTime: '08:52:18', endTime: '18:15:40', startStatus: '正常', endStatus: '正常' }
]);

// ==================== 计算属性 ====================

/** 当前时间字符串 */
const attendanceTime = computed(() => {
  const d = currentTime.value;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
});

/** 下班打卡时间字符串 */
const closingTime = computed(() => {
  return attendanceTime.value;
});

/** 步骤条当前步骤 */
const currentStep = computed(() => {
  if (checkOutFlag.value === 1) return 2;
  if (checkInFlag.value === 1) return 1;
  return 0;
});

/** 是否已上班打卡 */
const hasCheckedIn = computed(() => checkInFlag.value === 1);

/** 是否已下班打卡 */
const hasCheckedOut = computed(() => checkOutFlag.value === 1);

// ==================== 方法 ====================

/**
 * 加载打卡数据（模拟API调用）
 */
async function loadCheckData() {
  loading.value = true;
  try {
    // 模拟API延迟
    await new Promise(resolve => setTimeout(resolve, 500));

    // 随机模拟已打卡或未打卡状态（演示用）
    // 实际项目中从API获取
    if (Math.random() > 0.3) {
      checkInFlag.value = 1;
      checkInTime.value = `0${8 + Math.floor(Math.random() * 2)}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}`;
      checkInDevice.value = Math.random() > 0.5 ? 'PC' : '手机';
      checkInIp.value = `192.168.1.${Math.floor(Math.random() * 255)}`;
      checkInAddress.value = '广州市天河区科技园';
      checkInStatus.value = checkInTime.value > '09:00:00' ? '迟到' : '正常';
      activeClass.value = 2;

      if (Math.random() > 0.2) {
        checkOutFlag.value = 1;
        checkOutTime.value = `${17 + Math.floor(Math.random() * 2)}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}`;
        checkOutDevice.value = Math.random() > 0.5 ? 'PC' : '手机';
        checkOutIp.value = `192.168.1.${Math.floor(Math.random() * 255)}`;
        checkOutAddress.value = '广州市天河区科技园';
        checkOutStatus.value = checkOutTime.value < '18:00:00' ? '早退' : '正常';
        activeClassTwo.value = 2;
        currentStep.value;
      }
    }
  } catch (error) {
    console.error('加载打卡数据失败:', error);
  } finally {
    loading.value = false;
  }
}

/**
 * 执行打卡
 */
async function doCheckIn(type: 1 | 2) {
  try {
    // 模拟API调用
    await new Promise(resolve => setTimeout(resolve, 800));

    if (type === 1) {
      // 上班打卡
      checkInFlag.value = 1;
      checkInTime.value = attendanceTime.value;
      checkInDevice.value = 'PC'; // 模拟PC端打卡
      checkInIp.value = '192.168.1.100';
      checkInAddress.value = '广州市天河区科技园';
      checkInStatus.value = attendanceTime.value > '09:00:00' ? '迟到' : '正常';
      activeClass.value = 2;
      message.success('上班打卡成功');
    } else {
      // 下班打卡
      checkOutFlag.value = 1;
      checkOutTime.value = attendanceTime.value;
      checkOutDevice.value = 'PC';
      checkOutIp.value = '192.168.1.100';
      checkOutAddress.value = '广州市天河区科技园';
      checkOutStatus.value = attendanceTime.value < '18:00:00' ? '早退' : '正常';
      activeClassTwo.value = 2;
      message.success('下班打卡成功');
    }
  } catch (error) {
    console.error('打卡失败:', error);
    message.error('打卡失败，请重试');
  }
}

/**
 * 上班打卡点击
 */
function handleCheckIn() {
  if (checkInFlag.value === 1) {
    return; // 已打卡，不重复操作
  }
  doCheckIn(1);
}

/**
 * 下班打卡点击
 */
function handleCheckOut() {
  if (checkOutFlag.value === 1) {
    return; // 已打卡，不重复操作
  }
  doCheckIn(2);
}

/**
 * 打开打卡记录弹窗
 */
function openRecordModal() {
  showRecordModal.value = true;
}

/**
 * 关闭打卡记录弹窗
 */
function closeRecordModal() {
  showRecordModal.value = false;
}

/**
 * 跳转到打卡页面
 */
function goToCheckInPage() {
  window.open('/project/checkin', '_blank');
}

// ==================== 生命周期 ====================

onMounted(() => {
  // 启动时钟
  timer.value = setInterval(() => {
    currentTime.value = new Date();
  }, 1000);

  // 加载打卡数据
  loadCheckData();
});

onBeforeUnmount(() => {
  // 清理定时器，防止内存泄漏
  if (timer.value) {
    clearInterval(timer.value);
  }
});
</script>

<template>
  <div class="checkin-panel">
    <NCard
      :bordered="false"
      :body-style="{ paddingBottom: '0', paddingLeft: '20px' }"
      style="border-radius: 12px; min-height: 270px"
    >
      <template #header>
        <div class="panel-header">
          <span class="panel-title">
            <span class="title-wire"></span>
            考勤打卡
          </span>
          <NButton text size="small" @click="openRecordModal">打卡记录</NButton>
        </div>
      </template>

      <div class="checkin-content">
        <!-- 左侧：打卡按钮区 -->
        <div class="clock-in-left">
          <!-- 上班打卡按钮 -->
          <div
            class="time-btn"
            :class="[activeClass === 1 ? 'time' : 'time-two']"
            role="button"
            tabindex="0"
            @click="handleCheckIn"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="btn-content">
              <div class="btn-time">{{ attendanceTime }}</div>
              <div class="btn-label">上班打卡</div>
            </div>
          </div>

          <!-- 下班打卡按钮 -->
          <div
            class="time-btn closing"
            :class="[activeClassTwo === 1 ? 'closing-time' : 'time-two']"
            style="margin-top: 15px"
            role="button"
            tabindex="0"
            @click="handleCheckOut"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="btn-content">
              <div class="btn-time">{{ closingTime }}</div>
              <div class="btn-label">下班打卡</div>
            </div>
          </div>
        </div>

        <!-- 右侧：打卡详情步骤条 -->
        <div class="clock-in-right">
          <NSteps :current="currentStep" progress-dot vertical size="small">
            <!-- 上班打卡步骤 -->
            <NStep>
              <template #title>
                <div class="step-title">
                  <span v-if="checkInTime" class="time-text">{{ checkInTime }}</span>
                  <span v-else class="time-text-placeholder">{{ startDate }}</span>
                  <NTag v-if="checkInStatus" size="tiny" :type="checkInStatus === '正常' ? 'success' : 'warning'">
                    {{ checkInStatus }}
                  </NTag>
                </div>
              </template>

              <template #description>
                <div class="step-description">
                  <div class="desc-card">
                    <div class="desc-header">
                      <span class="desc-label">上班打卡</span>
                    </div>
                    <div v-if="checkInFlag === 1" class="desc-detail">
                      <!-- PC端打卡 -->
                      <div v-if="checkInDevice === 'PC'" class="device-info">
                        <img src="@/assets/DcIcon/pc.png" alt="PC" class="device-icon" />
                        <span class="ip-text">{{ checkInIp }}</span>
                      </div>
                      <!-- 手机端打卡 -->
                      <div v-else class="device-info">
                        <img src="@/assets/DcIcon/phone.png" alt="手机" class="device-icon" />
                        <span class="ip-text">{{ checkInAddress }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </template>
            </NStep>

            <!-- 下班打卡步骤 -->
            <NStep>
              <template #title>
                <div class="step-title">
                  <span v-if="checkOutTime" class="time-text">{{ checkOutTime }}</span>
                  <span v-else class="time-text-placeholder">{{ endDate }}</span>
                  <NTag v-if="checkOutStatus" size="tiny" :type="checkOutStatus === '正常' ? 'success' : 'warning'">
                    {{ checkOutStatus }}
                  </NTag>
                </div>
              </template>

              <template #description>
                <div class="step-description">
                  <div class="desc-card">
                    <div class="desc-header">
                      <span class="desc-label">下班打卡</span>
                    </div>
                    <div v-if="checkOutFlag === 1" class="desc-detail">
                      <!-- PC端打卡 -->
                      <div v-if="checkOutDevice === 'PC'" class="device-info">
                        <img src="@/assets/DcIcon/pc.png" alt="PC" class="device-icon" />
                        <span class="ip-text">{{ checkOutIp }}</span>
                      </div>
                      <!-- 手机端打卡 -->
                      <div v-else class="device-info">
                        <img src="@/assets/DcIcon/phone.png" alt="手机" class="device-icon" />
                        <span class="ip-text">{{ checkOutAddress }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </template>
            </NStep>
          </NSteps>
        </div>
      </div>
    </NCard>

    <!-- 打卡记录弹窗 -->
    <NModal v-model:show="showRecordModal" preset="card" title="打卡记录" style="width: 600px" :bordered="false">
      <div class="record-list">
        <table class="record-table">
          <thead>
            <tr>
              <th>日期</th>
              <th>上班时间</th>
              <th>上班状态</th>
              <th>下班时间</th>
              <th>下班状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(record, index) in recordList" :key="index">
              <td>{{ record.date }}</td>
              <td>{{ record.startTime }}</td>
              <td>
                <NTag
                  size="tiny"
                  :type="
                    record.startStatus === '正常' ? 'success' : record.startStatus === '缺卡' ? 'error' : 'warning'
                  "
                >
                  {{ record.startStatus }}
                </NTag>
              </td>
              <td>{{ record.endTime }}</td>
              <td>
                <NTag
                  size="tiny"
                  :type="record.endStatus === '正常' ? 'success' : record.endStatus === '缺卡' ? 'error' : 'warning'"
                >
                  {{ record.endStatus }}
                </NTag>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <template #footer>
        <div class="modal-footer">
          <NButton @click="goToCheckInPage">查看更多</NButton>
          <NButton type="primary" @click="closeRecordModal">关闭</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
/* 面板容器 */
.checkin-panel {
  width: 100%;
}

/* 面板头部 */
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: #878f9e;
  display: flex;
  align-items: center;
}

.title-wire {
  width: 4px;
  height: 20px;
  background: #0376f5;
  display: inline-block;
  margin-right: 8px;
  border-radius: 5px;
}

/* 内容区域 */
.checkin-content {
  display: flex;
  padding: 16px 20px 20px 0;
}

/* 左侧打卡按钮区 */
.clock-in-left {
  display: inline-block;
  float: left;
  width: 120px;
  flex-shrink: 0;
}

/* 圆形打卡按钮基础样式 */
.time-btn {
  left: 10px;
  position: relative;
  width: 77px;
  height: 77px;
  border-radius: 50%;
  display: flex;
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
}

.btn-content {
  text-align: center;
  color: #ffffff;
}

.btn-time {
  font-size: 14px;
  font-weight: 600;
  font-family: 'Courier New', monospace;
}

.btn-label {
  font-size: 12px;
  margin-top: 4px;
}

/* 上班打卡按钮 - 已打卡状态 */
.time {
  background: rgba(0, 136, 254, 1);
  color: #ffffff;
}

/* 上班打卡按钮 - 未打卡状态 */
.time-two {
  background: #eff6fe;
  color: #96a8c7;
}

/* 下班打卡按钮 - 已打卡状态 */
.closing-time {
  background: #16d193;
  color: #ffffff;
}

/* 下班打卡按钮 - 未打卡状态 */
.closing.time-two {
  background: #eff6fe;
  color: #96a8c7;
}

/* 悬停效果 */
.time-btn:hover {
  transform: scale(1.05);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.time-btn.time-two:hover {
  background: #e0e9fa;
}

/* 右侧打卡详情区 */
.clock-in-right {
  display: inline-block;
  float: right;
  width: calc(100% - 120px);
}

/* 步骤标题 */
.step-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.time-text {
  color: #96a8c7;
}

.time-text-placeholder {
  color: #96a8c7;
}

/* 步骤描述 */
.step-description {
  margin-top: 8px;
}

.desc-card {
  height: 55px;
  background: rgba(239, 246, 254, 1);
  border-radius: 3px;
  padding: 10px;
}

.desc-header {
  margin-bottom: 4px;
}

.desc-label {
  color: #0376f5;
  font-size: 14px;
  font-weight: 500;
}

.desc-detail {
  margin-top: 4px;
}

.device-info {
  display: flex;
  align-items: center;
  gap: 6px;
}

.device-icon {
  width: 14px;
  height: 14px;
}

.ip-text {
  font-size: 12px;
  color: #878f9e;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 150px;
}

/* 打卡记录弹窗 */
.record-list {
  max-height: 400px;
  overflow-y: auto;
}

.record-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.record-table th,
.record-table td {
  padding: 10px 8px;
  text-align: center;
  border-bottom: 1px solid var(--line-color);
}

.record-table th {
  background: var(--fill-2);
  color: var(--text-2);
  font-weight: 500;
}

.record-table tbody tr:hover {
  background: var(--fill-2);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

/* 深色样式覆盖 */
:deep(.n-card-header) {
  padding: 12px 20px;
}

:deep(.n-steps) {
  padding: 0;
}

:deep(.n-step) {
  padding-bottom: 0;
}

:deep(.n-steps-vertical) {
  padding-left: 0;
}

:deep(.n-step-marker) {
  background: #e0e9fa !important;
}

:deep(.n-step-marker--finished) {
  background: #0376f5 !important;
}

:deep(.n-step-marker--process) {
  background: #0376f5 !important;
}
</style>
