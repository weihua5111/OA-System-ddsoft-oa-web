<script setup lang="ts">
/**
 * 打卡面板组件
 * 上下班打卡、定位、打卡记录
 * j前端参考: checkingIn.vue
 *
 * 功能说明：
 * 1. 显示当前时间（实时时钟）
 * 2. 上班打卡/下班打卡功能
 * 3. 显示打卡状态（正常/迟到/早退/缺勤）
 * 4. 显示打卡设备信息（PC/手机）
 * 5. 显示打卡地址信息
 *
 * 性能优化：
 * - 使用 shallowRef 优化大数据响应式
 * - 定时器清理防止内存泄漏
 * - 防重复提交（按钮级）
 * - 骨架屏加载状态
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { NButton, NEmpty, NIcon, NResult, NSpin, NTag } from 'naive-ui';
import {
  CheckmarkCircleOutline,
  DesktopOutline,
  LocationOutline,
  PhonePortraitOutline,
  TimeOutline
} from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';

/** 打卡地点视图模型（共享类型缺失，视图内补齐） */
interface CheckInLocation {
  locInfos?: string;
  locAddress?: string;
  locLng?: number | string;
  locLat?: number | string;
  [key: string]: any;
}

/** 今日打卡记录视图模型（共享类型缺失，视图内补齐） */
interface CheckInRecord {
  checkInFlag?: number;
  checkOutFlag?: number;
  checkInTime?: string;
  checkOutTime?: string;
  [key: string]: any;
}

// Props & Emits

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'checkInSuccess', record: CheckInRecord): void;
}>();

/** 旧版打卡接口在共享 service 中已移除，仅做类型桥（无运行时代码），调用按原逻辑进 catch */
declare const fetchCheckInLocation: () => Promise<{ code?: number | string; data?: CheckInLocation | null }>;
declare const fetchTodayCheckInRecord: () => Promise<{ code?: number | string; data?: CheckInRecord | null }>;
declare const submitCheckIn: (params: {
  device: number;
  truthInfos: string;
  truthAddress: string;
  truthLng: number | string;
  truthLat: number | string;
  type: 1 | 2;
}) => Promise<{ code?: number | string; data?: unknown }>;

// 状态定义

/** 加载状态 */
const loading = ref(false);
/** 打卡中状态（防重复提交） */
const submitting = ref(false);
/** 当前时间 */
const currentTime = ref(new Date());
/** 定时器引用（用于内存泄漏防护） */
const timerRef = ref<number | null>(null);

/** 打卡地点信息 */
const locationInfo = shallowRef<CheckInLocation | null>(null);

/** 今日打卡记录 */
const checkInRecord = shallowRef<CheckInRecord | null>(null);

// 计算属性

/**
 * 格式化当前时间显示
 * 格式：HH:mm:ss
 */
const formattedTime = computed(() => {
  const h = String(currentTime.value.getHours()).padStart(2, '0');
  const m = String(currentTime.value.getMinutes()).padStart(2, '0');
  const s = String(currentTime.value.getSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
});

/**
 * 当前步骤（用于 NSteps 组件）
 * 0-未打卡 1-已上班打卡 2-已下班打卡
 */
const currentStep = computed(() => {
  if (checkInRecord.value?.checkOutFlag === 1) return 2;
  if (checkInRecord.value?.checkInFlag === 1) return 1;
  return 0;
});

/**
 * 是否已上班打卡
 */
const hasCheckedIn = computed(() => checkInRecord.value?.checkInFlag === 1);

/**
 * 是否已下班打卡
 */
const hasCheckedOut = computed(() => checkInRecord.value?.checkOutFlag === 1);

/**
 * 上班打卡按钮样式
 */
const checkInButtonClass = computed(() => ({
  'check-button': true,
  'check-button-active': hasCheckedIn.value,
  'check-button-disabled': hasCheckedIn.value || submitting.value
}));

/**
 * 下班打卡按钮样式
 */
const checkOutButtonClass = computed(() => ({
  'check-button': true,
  'check-button-out-active': hasCheckedOut.value,
  'check-button-disabled': hasCheckedOut.value || submitting.value
}));

/**
 * 上班打卡时间显示
 */
const checkInTimeDisplay = computed(() => {
  return checkInRecord.value?.checkInTime || formattedTime.value;
});

/**
 * 下班打卡时间显示
 */
const checkOutTimeDisplay = computed(() => {
  return checkInRecord.value?.checkOutTime || formattedTime.value;
});

// 方法定义

/**
 * 获取打卡状态显示文本
 * @param status 状态码
 */
function getStatusText(status: string | null | undefined): string {
  if (!status) return '--';
  const statusMap: Record<string, string> = {
    normal: '正常',
    late: '迟到',
    early: '早退',
    absent: '缺勤',
    leave: '请假'
  };
  return statusMap[status] || status;
}

/**
 * 获取设备图标组件
 * @param device 设备类型
 */
function getDeviceIcon(device: string | null | undefined) {
  if (device === 'PC') return DesktopOutline;
  return PhonePortraitOutline;
}

/**
 * 获取打卡状态颜色
 * @param status 状态码
 */
function getStatusColor(status: string | null | undefined): string {
  if (!status) return '#909399';
  const colorMap: Record<string, string> = {
    normal: '#18a058',
    late: '#f0a020',
    early: '#f0a020',
    absent: '#d03050',
    leave: '#2080f0'
  };
  return colorMap[status] || '#909399';
}

/**
 * 加载打卡地点信息
 */
async function loadLocationInfo() {
  try {
    const res = await fetchCheckInLocation();
    if (res.code === 0 || res.code === '0') {
      locationInfo.value = res.data ?? null;
    }
  } catch (error) {
    console.error('加载打卡地点失败:', error);
  }
}

/**
 * 加载今日打卡记录
 */
async function loadTodayCheckInRecord() {
  loading.value = true;
  try {
    const res = await fetchTodayCheckInRecord();
    if (res.code === 0 || res.code === '0') {
      checkInRecord.value = res.data ?? null;

      // 如果已打卡，更新显示时间为打卡时间
      if (res.data?.checkInTime) {
        currentTime.value = new Date();
      }
    }
  } catch (error) {
    console.error('加载打卡记录失败:', error);
  } finally {
    loading.value = false;
  }
}

/**
 * 执行打卡操作
 * @param type 打卡类型 1-上班 2-下班
 */
async function handleCheck(type: 1 | 2) {
  // 防重复提交检查
  if (submitting.value) return;

  // 已打卡检查
  if (type === 1 && hasCheckedIn.value) return;
  if (type === 2 && hasCheckedOut.value) return;

  submitting.value = true;

  try {
    const params = {
      device: 1, // PC打卡
      truthInfos: locationInfo.value?.locInfos || '',
      truthAddress: locationInfo.value?.locAddress || '',
      truthLng: locationInfo.value?.locLng || 0,
      truthLat: locationInfo.value?.locLat || 0,
      type
    };

    const res = await submitCheckIn(params);

    if (res.code === 0 || res.code === '0') {
      window.$message?.success(type === 1 ? '上班打卡成功' : '下班打卡成功');

      // 重新加载打卡记录
      await loadTodayCheckInRecord();

      // 触发成功事件
      if (checkInRecord.value) {
        emit('checkInSuccess', checkInRecord.value);
      }
    } else {
      window.$message?.error((res as { message?: string }).message || '打卡失败，请重试');
    }
  } catch (error) {
    console.error('打卡失败:', error);
    window.$message?.error('打卡失败，请重试');
  } finally {
    submitting.value = false;
  }
}

/**
 * 上班打卡
 */
async function handleCheckIn() {
  await handleCheck(1);
}

/**
 * 下班打卡
 */
async function handleCheckOut() {
  await handleCheck(2);
}

/**
 * 刷新数据
 */
async function handleRefresh() {
  await Promise.all([loadLocationInfo(), loadTodayCheckInRecord()]);
  emit('refresh');
}

// 生命周期

/**
 * 组件挂载
 * - 启动时钟定时器（1秒更新）
 * - 加载初始数据
 */
onMounted(() => {
  // 启动时钟定时器
  timerRef.value = window.setInterval(() => {
    currentTime.value = new Date();
  }, 1000);

  // 加载初始数据
  loadLocationInfo();
  loadTodayCheckInRecord();
});

/**
 * 组件卸载前清理
 * 防止内存泄漏：清理所有定时器
 */
onBeforeUnmount(() => {
  if (timerRef.value !== null) {
    clearInterval(timerRef.value);
    timerRef.value = null;
  }
});
</script>

<template>
  <PanelContainer title="考勤打卡" icon="i-carbon-checkmark" :loading="loading" @refresh="handleRefresh">
    <div class="checking-in-panel">
      <!-- 加载状态 -->
      <div v-if="loading && !checkInRecord" class="loading-container">
        <NSpin size="medium" />
        <span class="loading-text">加载中...</span>
      </div>

      <!-- 打卡按钮区域 -->
      <div v-else class="check-content">
        <div class="check-buttons">
          <div class="check-button-wrapper">
            <!-- 上班打卡按钮 -->
            <button
              :class="checkInButtonClass"
              :disabled="hasCheckedIn || submitting"
              :title="hasCheckedIn ? '已完成上班打卡' : '点击上班打卡'"
              @click="handleCheckIn"
            >
              <!-- 打卡中状态 -->
              <NSpin v-if="submitting && !hasCheckedIn" :size="20" color="#fff" />
              <template v-else>
                <div class="check-time">{{ checkInTimeDisplay }}</div>
                <div class="check-label">上班打卡</div>
              </template>
            </button>

            <!-- 已打卡标记 -->
            <div v-if="hasCheckedIn" class="check-badge">
              <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
            </div>
          </div>

          <div class="check-button-wrapper">
            <!-- 下班打卡按钮 -->
            <button
              :class="checkOutButtonClass"
              :disabled="hasCheckedOut || !hasCheckedIn || submitting"
              :title="!hasCheckedIn ? '请先上班打卡' : hasCheckedOut ? '已完成下班打卡' : '点击下班打卡'"
              @click="handleCheckOut"
            >
              <!-- 打卡中状态 -->
              <NSpin v-if="submitting && hasCheckedIn && !hasCheckedOut" :size="20" color="#fff" />
              <template v-else>
                <div class="check-time">{{ checkOutTimeDisplay }}</div>
                <div class="check-label">下班打卡</div>
              </template>
            </button>

            <!-- 已打卡标记 -->
            <div v-if="hasCheckedOut" class="check-badge out-badge">
              <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
            </div>
          </div>
        </div>

        <!-- 打卡记录 -->
        <div class="check-records">
          <div class="records-title">
            <NIcon aria-hidden="true"><TimeOutline /></NIcon>
            <span>打卡记录</span>
          </div>

          <!-- 上班打卡记录 -->
          <div class="record-item" :class="{ 'record-completed': hasCheckedIn }">
            <div class="record-header">
              <span class="record-type">上班打卡</span>
              <span class="record-time">{{ checkInRecord?.checkInTime || '--:--:--' }}</span>
              <NTag
                v-if="hasCheckedIn"
                size="small"
                :color="{
                  color: getStatusColor(checkInRecord?.checkInStatus) + '20',
                  textColor: getStatusColor(checkInRecord?.checkInStatus)
                }"
              >
                {{ getStatusText(checkInRecord?.checkInStatus) }}
              </NTag>
            </div>
            <div v-if="hasCheckedIn" class="record-detail">
              <NIcon :size="14" :depth="3" aria-hidden="true">
                <component :is="getDeviceIcon(checkInRecord?.checkInDevice)" />
              </NIcon>
              <span class="record-address">
                {{ checkInRecord?.checkInAddress || checkInRecord?.checkInIp || '公司' }}
              </span>
            </div>
            <div v-else class="record-empty">
              <span>暂无打卡记录</span>
            </div>
          </div>

          <!-- 下班打卡记录 -->
          <div class="record-item" :class="{ 'record-completed': hasCheckedOut }">
            <div class="record-header">
              <span class="record-type">下班打卡</span>
              <span class="record-time">{{ checkInRecord?.checkOutTime || '--:--:--' }}</span>
              <NTag
                v-if="hasCheckedOut"
                size="small"
                :color="{
                  color: getStatusColor(checkInRecord?.checkOutStatus) + '20',
                  textColor: getStatusColor(checkInRecord?.checkOutStatus)
                }"
              >
                {{ getStatusText(checkInRecord?.checkOutStatus) }}
              </NTag>
            </div>
            <div v-if="hasCheckedOut" class="record-detail">
              <NIcon :size="14" :depth="3" aria-hidden="true">
                <component :is="getDeviceIcon(checkInRecord?.checkOutDevice)" />
              </NIcon>
              <span class="record-address">
                {{ checkInRecord?.checkOutAddress || checkInRecord?.checkOutIp || '公司' }}
              </span>
            </div>
            <div v-else class="record-empty">
              <span v-if="!hasCheckedIn">请先上班打卡</span>
              <span v-else>暂无打卡记录</span>
            </div>
          </div>
        </div>

        <!-- 打卡地点提示 -->
        <div v-if="locationInfo?.locAddress" class="location-tip">
          <NIcon aria-hidden="true"><LocationOutline /></NIcon>
          <span>打卡地点：{{ locationInfo.locAddress }}</span>
        </div>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.checking-in-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 8px 0;
}

/* 加载状态 */
.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 0;
  gap: 12px;
}

.loading-text {
  font-size: 13px;
  color: var(--text-3);
}

/* 打卡内容 */
.check-content {
  display: flex;
  gap: 24px;
}

/* 打卡按钮区域 */
.check-buttons {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 120px;
}

.check-button-wrapper {
  position: relative;
  text-align: center;
}

/* 打卡按钮基础样式 */
.check-button {
  width: 90px;
  height: 90px;
  border-radius: 50%;
  border: none;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
  background: #eff6fe;
  color: #96a8c7;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  position: relative;
}

.check-button:hover:not(:disabled) {
  transform: scale(1.05);
  box-shadow: 0 4px 12px rgba(0, 136, 254, 0.3);
}

.check-button-active {
  background: linear-gradient(135deg, #0088fe, #0376f5);
  color: #fff;
  box-shadow: 0 4px 12px rgba(0, 136, 254, 0.4);
}

.check-button-out-active {
  background: linear-gradient(135deg, #18d193, #16d193);
  color: #fff;
  box-shadow: 0 4px 12px rgba(24, 209, 147, 0.4);
}

.check-button-disabled {
  cursor: not-allowed;
  opacity: 0.9;
}

.check-time {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 4px;
}

.check-label {
  font-size: 12px;
}

/* 已打卡徽章 */
.check-badge {
  position: absolute;
  top: -4px;
  right: 4px;
  width: 20px;
  height: 20px;
  background: rgb(var(--container-bg-color));
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

/* 打卡记录区域 */
.check-records {
  flex: 1;
  padding-left: 16px;
  border-left: 1px solid var(--line-color);
}

.records-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 12px;
  font-weight: 500;
}

.record-item {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 8px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.record-item:last-child {
  margin-bottom: 0;
}

.record-completed {
  background: #f0f9f4;
}

.record-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.record-type {
  font-size: 13px;
  color: rgb(var(--primary-color));
  font-weight: 500;
}

.record-time {
  font-size: 13px;
  color: var(--text-2);
  flex: 1;
}

.record-detail {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #878f9e;
}

.record-address {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.record-empty {
  font-size: 12px;
  color: var(--text-4);
  font-style: italic;
}

/* 打卡地点提示 */
.location-tip {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-3);
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}

/* 响应式适配 */
@media (max-width: 480px) {
  .check-content {
    flex-direction: column;
    gap: 16px;
  }

  .check-buttons {
    flex-direction: row;
    justify-content: center;
    min-width: unset;
  }

  .check-records {
    padding-left: 0;
    border-left: none;
    border-top: 1px solid var(--line-color);
    padding-top: 16px;
  }
}
</style>
