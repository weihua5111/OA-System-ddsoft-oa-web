<script setup lang="ts">
/**
 * P0-1: 消息撤回按钮组件
 * 在消息上显示撤回按钮（2分钟内可撤回）
 * @author FlowEngine
 * @date 2026-09-12
 * @update 2026-09-12: 增强错误处理和重试机制
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NPopconfirm, useMessage } from 'naive-ui';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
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
const systemDesignStore = useSystemDesignStore();
const loading = ref(false);
const canWithdraw = ref(false);
const retryCount = ref(0);
const maxRetries = 3;

/** 执行撤回：统一走 /fe + store（落库、本地态、推送） */
const handleWithdraw = async () => {
  if (!props.message.msgId) return;

  const currentUserId = getCurrentUserId();
  if (!currentUserId) {
    messageApi.warning('请先登录');
    return;
  }

  loading.value = true;
  try {
    await systemDesignStore.recallMessageAction(String(props.message.msgId));

    emit('withdraw', props.message);
    emit('withdrawSuccess', props.message);
    messageApi.success('消息已撤回');
    retryCount.value = 0;
  } catch (error: any) {
    console.error('撤回消息失败:', error);

    const status = error?.response?.status;
    const msg = String(error?.message || error?.msg || '');
    if (status === 401) {
      messageApi.warning('请先登录');
    } else if (msg.includes('超过可撤回') || msg.includes('无法撤回') || status === 410) {
      messageApi.warning('撤回时间已过，无法撤回');
    } else if (msg.includes('已撤回') || status === 409) {
      messageApi.warning('消息已被撤回');
    } else if (error?.code === 'NETWORK_ERROR' || !error?.response) {
      retryCount.value += 1;
      if (retryCount.value < maxRetries) {
        messageApi.warning(`网络错误，正在重试 (${retryCount.value}/${maxRetries})...`);
        setTimeout(() => handleWithdraw(), 1000 * retryCount.value);
      } else {
        messageApi.error('网络连接失败，请检查网络后重试');
        retryCount.value = 0;
      }
    } else {
      messageApi.error(msg || '撤回消息失败，请稍后重试');
    }

    emit('withdrawFailed', props.message, error);
  } finally {
    loading.value = false;
  }
};

/** 是否显示撤回按钮 */
const showWithdrawButton = computed(() => props.show && canWithdraw.value);

/** 可撤回时间窗（秒），与后端 ImMessageWithdrawServiceImpl.DEFAULT_WITHDRAW_WINDOW_SECONDS 一致 */
const WITHDRAW_WINDOW_SECONDS = 120;
/** 时间窗到期定时器：到点自动收起按钮 */
let expireTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * 本地判定是否可撤回：发送者本人 + 未被撤回 + 在时间窗内。
 * 原先组件创建时每条消息请求一次 GET /fe/im/message/withdraw/check（后端每个请求
 * 还要 findById 3 次），一屏 25~30 条自己发的消息就是 25~30 个请求，把同域
 * HTTP/1.1 的 6 条连接吃满，readInfo/history/favorite 全被挤到 10s 超时。
 * 判定所需字段（mine / isWithdraw / timestamp）消息对象里本来就有，改为纯本地计算；
 * 本地只决定按钮显隐，真正撤回时后端 withdrawMessage 仍会二次校验，无越权风险。
 */
function evaluateWithdraw(): void {
  if (expireTimer !== null) {
    clearTimeout(expireTimer);
    expireTimer = null;
  }
  const msg = props.message;
  const withdrawn = msg.isWithdraw === '1' || Boolean(msg.withdrawInfo?.withdrawTime);
  // 20261228 修复：发送中/仍持有本地占位 ID(local_<ts>) 的消息还没有服务端 msgId，
  // 此时撤回会带 local_ ID 请求后端被判「消息不存在」，发送完成（msgId 替换为服务端 ID）后再显示撤回按钮。
  const stillSending = String(msg.msgId || '').startsWith('local_') || msg.status === 'sending';
  if (!props.show || !msg.mine || withdrawn || !msg.timestamp || stillSending) {
    canWithdraw.value = false;
    return;
  }
  const remain = msg.timestamp + WITHDRAW_WINDOW_SECONDS * 1000 - Date.now();
  if (remain <= 0) {
    canWithdraw.value = false;
    return;
  }
  canWithdraw.value = true;
  expireTimer = setTimeout(() => {
    expireTimer = null;
    canWithdraw.value = false;
  }, remain);
}

// 消息被撤回/更新时对象字段会变，重新评估（撤回成功后 store 替换消息 → 按钮自动消失）
watch(() => [props.show, props.message.mine, props.message.isWithdraw, props.message.timestamp, props.message.msgId, props.message.status], evaluateWithdraw);

evaluateWithdraw();

onBeforeUnmount(() => {
  if (expireTimer !== null) clearTimeout(expireTimer);
});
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
