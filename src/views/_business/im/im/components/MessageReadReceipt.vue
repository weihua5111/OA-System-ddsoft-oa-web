<script setup lang="ts">
/**
 * 消息已读回执展示（与 mark-read / readInfo 同源：ImReadRecordService）
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NAvatar, NPopover, NSpace, NTooltip, useMessage } from 'naive-ui';
import { loadReaders } from '../utils/read-receipt-batch';
import { getCurrentUserId } from '../utils/user-cache';
import type { Message } from '../types/im';

interface Props {
  message: Message;
  isGroup?: boolean;
  showDetail?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isGroup: false,
  showDetail: false
});

// 20261204-chenweihua：把已读状态抛给父组件，用于「已读后不再显示撤回」
const emit = defineEmits<{
  (e: 'readChange', read: boolean): void;
}>();
const messageApi = useMessage();
const readers = ref<Array<{ userId?: string; userName?: string; userAvatar?: string }>>([]);
const loading = ref(false);
const retryCount = ref(0);
const maxRetries = 3;

const currentUserId = computed(() => String(getCurrentUserId() || ''));

const readCount = computed(() => readers.value.length);
const isRead = computed(() => {
  if (!props.isGroup) {
    // 20261204-chenweihua：以消息自身的已读态为准（对方阅读后后端会推 msg_state，
    // 归一化时写入 readState=1 / isRead=true）；读记录接口只作补充，
    // 否则对方早已阅读、接口还没查到记录时会一直显示「未读」。
    const state = String(props.message.readState ?? '');
    if (state === '1' || (props.message as Message & { isRead?: boolean }).isRead === true) return true;
    // 单聊：对方是否已读（列表里出现非自己的读者）
    return readers.value.some(r => String(r.userId || '') !== currentUserId.value);
  }
  return readCount.value > 0;
});

watch(isRead, value => emit('readChange', value), { immediate: true });

const fetchReadInfo = async () => {
  if (!props.message.msgId) return;
  if (!currentUserId.value) {
    messageApi.warning('请先登录');
    return;
  }

  loading.value = true;
  try {
    // 走合批器：一屏多条自己发的消息合并成一次 readInfo，
    // 不再每条各占一条同域连接（合批前 25~30 并发会把 history 挤到 10s 超时）
    const list = await loadReaders(props.message.msgId);
    readers.value = list.map((r: any) => ({
      userId: String(r.userId ?? r.id ?? ''),
      userName: r.userName || r.name || '',
      userAvatar: r.userAvatar || r.avatar || ''
    }));
    retryCount.value = 0;
  } catch (error: any) {
    console.error('获取已读信息失败:', error);
    if (error?.response?.status === 401) {
      messageApi.warning('请先登录');
    } else if (error?.code === 'NETWORK_ERROR' || !error?.response) {
      retryCount.value += 1;
      if (retryCount.value < maxRetries) {
        messageApi.warning(`网络错误，正在重试 (${retryCount.value}/${maxRetries})...`);
        setTimeout(() => fetchReadInfo(), 1000 * retryCount.value);
      } else {
        messageApi.error('网络连接失败，无法获取已读信息');
        retryCount.value = 0;
      }
    } else {
      messageApi.error('获取已读信息失败，请稍后重试');
    }
  } finally {
    loading.value = false;
  }
};

const showReadReceipt = computed(() => {
  if (!props.isGroup) return isRead.value;
  return readCount.value > 0;
});

const readText = computed(() => {
  if (!props.isGroup) return isRead.value ? '已读' : '未读';
  return `${readCount.value}人已读`;
});

const readColor = computed(() => (isRead.value ? '#52c41a' : '#999'));

onMounted(() => {
  fetchReadInfo();
});

defineExpose({
  refresh: fetchReadInfo
});
</script>

<template>
  <div v-if="showReadReceipt || showDetail" class="message-read-receipt">
    <NTooltip v-if="!isGroup">
      <template #trigger>
        <span class="read-status" :style="{ color: readColor }">{{ readText }}</span>
      </template>
      {{ isRead ? '对方已读' : '对方未读' }}
    </NTooltip>

    <NPopover v-else-if="showDetail || readCount > 0" trigger="click" placement="top">
      <template #trigger>
        <span class="read-status clickable" :style="{ color: readColor }">{{ readText }}</span>
      </template>
      <div class="read-users">
        <div v-if="loading" class="loading">加载中...</div>
        <NSpace v-else vertical :size="8">
          <div v-for="u in readers" :key="u.userId" class="read-user">
            <NAvatar :size="24" :src="u.userAvatar" round>{{ (u.userName || '?').charAt(0) }}</NAvatar>
            <span class="name">{{ u.userName || u.userId }}</span>
          </div>
          <div v-if="!readers.length" class="empty">暂无已读</div>
        </NSpace>
      </div>
    </NPopover>
  </div>
</template>

<style scoped>
.message-read-receipt {
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  line-height: 1;
}
.read-status.clickable {
  cursor: pointer;
}
.read-users {
  min-width: 120px;
  max-height: 240px;
  overflow: auto;
}
.read-user {
  display: flex;
  align-items: center;
  gap: 8px;
}
.read-user .name {
  font-size: 12px;
}
.empty,
.loading {
  color: var(--text-3);
  font-size: 12px;
}
</style>
