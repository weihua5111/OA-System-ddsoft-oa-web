<script setup lang="ts">
/**
 * P0-1: 消息状态图标组件
 * 显示消息的发送状态（发送中、已发送、已送达、已读）
 * @author FlowEngine
 * @date 2026-09-12
 */
import { computed } from 'vue';
import type { MessageDetailStatus } from '../types/im';

interface Props {
  /** 消息状态 */
  status?: MessageDetailStatus;
  /** 是否是群聊 */
  isGroup?: boolean;
  /** 已读状态（旧版兼容） */
  readState?: number | string;
}

const props = withDefaults(defineProps<Props>(), {
  status: 'SENT',
  isGroup: false,
  readState: 0
});

/** 状态图标 */
const statusIcon = computed(() => {
  switch (props.status) {
    case 'SENDING':
      return 'i-carbon-in-progress';
    case 'SENT':
      return 'i-carbon-send';
    case 'DELIVERED':
      return 'i-carbon-checkmark-filled';
    case 'READ':
      return 'i-carbon-checkmark-filled';
    default:
      return 'i-carbon-send';
  }
});

/** 状态颜色 */
const statusColor = computed(() => {
  switch (props.status) {
    case 'SENDING':
      return '#999';
    case 'SENT':
      return '#999';
    case 'DELIVERED':
      return '#999';
    case 'READ':
      return '#52c41a';
    default:
      return '#999';
  }
});

/** 兼容旧版已读状态 */
const isRead = computed(() => {
  // 如果新状态是READ，显示已读
  if (props.status === 'READ') return true;
  // 兼容旧版readState字段
  return props.readState === 1 || props.readState === '1';
});

/** 是否显示状态图标 */
const showStatus = computed(() => {
  // 单聊显示状态，群聊只显示已读
  if (props.isGroup) {
    return isRead.value;
  }
  return true;
});
</script>

<template>
  <div v-if="showStatus" class="message-status-icon">
    <i v-if="status === 'SENDING'" :class="statusIcon" :style="{ color: statusColor }" />
    <i v-else-if="status === 'SENT'" :class="statusIcon" :style="{ color: statusColor }" />
    <i v-else-if="status === 'DELIVERED'" :class="statusIcon" :style="{ color: statusColor }" />
    <i v-else-if="status === 'READ'" :class="statusIcon" :style="{ color: statusColor }" />
    <!-- 兼容旧版 -->
    <i v-else-if="isRead" class="i-carbon-checkmark" style="color: #52c41a" />
  </div>
</template>

<style scoped lang="scss">
.message-status-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--text-3);
  margin-left: 4px;
}
</style>
