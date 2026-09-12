<script setup lang="ts">
/**
 * P0-1: 消息撤回按钮组件
 * 在消息上显示撤回按钮（2分钟内可撤回）
 * @author FlowEngine
 * @date 2026-09-12
 * @update 2026-09-12: 增强错误处理和重试机制
 */
import { computed, ref } from 'vue';
import { NButton, NPopconfirm, useMessage } from 'naive-ui';
import { checkWithdraw, withdrawMessage } from '@/service/api/im-message';
import { getCurrentUserId } from '../utils/user-cache';
import type { Message } from '../types/im';

interface Props {
  /** 消息对象 */
  message: Message;
  /** 是否显示按钮 */
  show?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  show: false
});

const emit = defineEmits<{
  (e: 'withdraw', message: Message): void;
  (e: 'withdrawSuccess', message: Message): void;
  (e: 'withdrawFailed', message: Message, error: any): void;
}>();

const messageApi = useMessage();
const loading = ref(false);
const canWithdraw = ref(false);
const retryCount = ref(0);
const maxRetries = 3;

/** 检查是否可以撤回 */
const checkCanWithdraw = async () => {
  try {
    const currentUserId = getCurrentUserId();
    if (!currentUserId || !props.message.msgId) return;

    const result = await checkWithdraw({
      msgId: props.message.msgId,
      userId: currentUserId
    });
    canWithdraw.value = result;
  } catch (error: any) {
    console.error('检查撤回权限失败:', error);
    canWithdraw.value = false;

    // 友好的错误提示
    if (error?.response?.status === 401) {
      messageApi.warning('请先登录');
    } else if (error?.response?.status === 403) {
      messageApi.warning('您没有权限撤回此消息');
    } else if (error?.response?.status === 404) {
      messageApi.warning('消息不存在');
    } else {
      messageApi.error('检查撤回权限失败，请稍后重试');
    }
  }
};

/** 判断是否是自己的消息 */
const _isOwnMessage = computed(() => {
  const currentUserId = getCurrentUserId();
  return props.message.fromId === String(currentUserId);
});

/** 判断是否在撤回时间窗口内（2分钟） */
const _isInWithdrawWindow = computed(() => {
  if (!props.message.timestamp) return false;
  const messageTime = new Date(props.message.timestamp).getTime();
  const now = Date.now();
  const twoMinutes = 2 * 60 * 1000; // 2分钟
  return now - messageTime < twoMinutes;
});

/** 是否显示撤回按钮 */
const showWithdrawButton = computed(() => {
  // 使用后端权限检查结果，而不是前端简单判断
  return props.show && canWithdraw.value;
});

/** 执行撤回操作（带重试机制） */
const handleWithdraw = async () => {
  if (!props.message.msgId) return;

  const currentUserId = getCurrentUserId();
  if (!currentUserId) {
    messageApi.warning('请先登录');
    return;
  }

  loading.value = true;
  try {
    await withdrawMessage({
      msgId: props.message.msgId,
      userId: currentUserId
    });

    emit('withdraw', props.message);
    emit('withdrawSuccess', props.message);
    messageApi.success('消息已撤回');
    retryCount.value = 0; // 重置重试计数
  } catch (error: any) {
    console.error('撤回消息失败:', error);

    // 根据错误类型提供友好的提示
    if (error?.response?.status === 401) {
      messageApi.warning('请先登录');
    } else if (error?.response?.status === 403) {
      messageApi.warning('您没有权限撤回此消息');
    } else if (error?.response?.status === 404) {
      messageApi.warning('消息不存在或已被删除');
    } else if (error?.response?.status === 409) {
      messageApi.warning('消息已被撤回');
    } else if (error?.response?.status === 410) {
      messageApi.warning('撤回时间已过，无法撤回');
    } else if (error?.code === 'NETWORK_ERROR' || !error?.response) {
      // 网络错误，提供重试选项
      retryCount.value += 1;
      if (retryCount.value < maxRetries) {
        messageApi.warning(`网络错误，正在重试 (${retryCount.value}/${maxRetries})...`);
        setTimeout(() => handleWithdraw(), 1000 * retryCount.value); // 指数退避
      } else {
        messageApi.error('网络连接失败，请检查网络后重试');
        retryCount.value = 0;
      }
    } else {
      messageApi.error('撤回消息失败，请稍后重试');
    }

    emit('withdrawFailed', props.message, error);
  } finally {
    loading.value = false;
  }
};

// 组件挂载时检查撤回权限
checkCanWithdraw();
</script>

<template>
  <div v-if="showWithdrawButton" class="message-withdraw-button">
    <NPopconfirm positive-text="确认撤回" negative-text="取消" @positive-click="handleWithdraw">
      <template #trigger>
        <NButton size="tiny" text type="error" :loading="loading" @click.stop>撤回</NButton>
      </template>
      <span>确定要撤回这条消息吗？撤回后对方将无法看到。</span>
    </NPopconfirm>
  </div>
</template>

<style scoped lang="scss">
.message-withdraw-button {
  display: inline-flex;
  align-items: center;
  margin-left: 8px;
}
</style>
