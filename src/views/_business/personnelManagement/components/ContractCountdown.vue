<script setup lang="ts">
/**
 * 合同倒计时组件
 * FlowEngine - 合同管理模块
 * 功能：显示合同到期倒计时
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { NAlert, NIcon, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import { TimeOutline } from '@vicons/ionicons5';

const props = defineProps<{
  endTime?: string;
  warningDays?: number;
}>();

defineOptions({ name: 'ContractCountdown' });

// 倒计时数据
const countdown = ref({
  days: 0,
  hours: 0,
  minutes: 0,
  seconds: 0
});

let timer: ReturnType<typeof setInterval> | null = null;

// 状态类型
type StatusType = 'normal' | 'warning' | 'expired';

// 合同状态
const status = computed<StatusType>(() => {
  if (
    countdown.value.days <= 0 &&
    countdown.value.hours <= 0 &&
    countdown.value.minutes <= 0 &&
    countdown.value.seconds <= 0
  ) {
    return 'expired';
  }
  if (props.warningDays && countdown.value.days <= props.warningDays) {
    return 'warning';
  }
  return 'normal';
});

// 状态文本
const statusText = computed(() => {
  const map: Record<StatusType, string> = {
    normal: '合同正常',
    warning: `距离到期：${countdown.value.days}天 ${countdown.value.hours}时 ${countdown.value.minutes}分 ${countdown.value.seconds}秒`,
    expired: '已过期'
  };
  return map[status.value];
});

// 状态标签类型
const statusTagType = computed(() => {
  const map: Record<StatusType, 'success' | 'warning' | 'error'> = {
    normal: 'success',
    warning: 'warning',
    expired: 'error'
  };
  return map[status.value];
});

// 状态图标颜色
const iconColor = computed(() => {
  const map: Record<StatusType, string> = {
    normal: '#18a058',
    warning: '#f5a623',
    expired: '#d4240e'
  };
  return map[status.value];
});

// 计算倒计时
function calculateCountdown() {
  if (!props.endTime) {
    countdown.value = { days: 0, hours: 0, minutes: 0, seconds: 0 };
    return;
  }

  const end = dayjs(props.endTime);
  const now = dayjs();
  const diff = end.diff(now, 'second');

  if (diff <= 0) {
    countdown.value = { days: 0, hours: 0, minutes: 0, seconds: 0 };
    stopTimer();
    return;
  }

  countdown.value.days = Math.floor(diff / (24 * 60 * 60));
  countdown.value.hours = Math.floor((diff % (24 * 60 * 60)) / (60 * 60));
  countdown.value.minutes = Math.floor((diff % (60 * 60)) / 60);
  countdown.value.seconds = Math.floor(diff % 60);
}

// 开始计时器
function startTimer() {
  calculateCountdown();
  timer = setInterval(calculateCountdown, 1000);
}

// 停止计时器
function stopTimer() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

// 监听endTime变化
watch(
  () => props.endTime,
  () => {
    stopTimer();
    startTimer();
  }
);

// 监听warningDays变化
watch(
  () => props.warningDays,
  () => {
    // 重新计算状态
    calculateCountdown();
  }
);

onMounted(() => {
  startTimer();
});

onUnmounted(() => {
  stopTimer();
});
</script>

<template>
  <div class="contract-countdown">
    <NTag :type="statusTagType" size="large" class="countdown-tag">
      <template #icon>
        <NIcon aria-hidden="true"><TimeOutline /></NIcon>
      </template>
      {{ statusText }}
    </NTag>
  </div>
</template>

<style scoped>
.contract-countdown {
  display: flex;
  align-items: center;
}

.countdown-tag {
  font-size: 16px;
  padding: 8px 16px;
}
</style>
