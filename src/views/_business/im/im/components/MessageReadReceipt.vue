<script setup lang="ts">
/**
 * 消息已读回执展示（与 mark-read / readInfo 同源：ImReadRecordService）
 */
import { computed, onMounted, ref } from 'vue';
import { NAvatar, NPopover, NSpace, NTooltip, useMessage } from 'naive-ui';
import { getMsgReadInfo } from '@/service/api/im-message';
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

const messageApi = useMessage();
const readers = ref<Array<{ userId?: string; userName?: string; userAvatar?: string }>>([]);
const loading = ref(false);
const retryCount = ref(0);
const maxRetries = 3;

const currentUserId = computed(() => String(getCurrentUserId() || ''));

const readCount = computed(() => readers.value.length);
const isRead = computed(() => {
  if (!props.isGroup) {
    // 单聊：对方是否已读（列表里出现非自己的读者）
    return readers.value.some(r => String(r.userId || '') !== currentUserId.value);
  }
  return readCount.value > 0;
});

const fetchReadInfo = async () => {
  if (!props.message.msgId) return;
  if (!currentUserId.value) {
    messageApi.warning('请先登录');
    return;
  }

  loading.value = true;
  try {
    const res = await getMsgReadInfo({ msgId: props.message.msgId });
    const list = Array.isArray(res) ? res : Array.isArray((res as any)?.data) ? (res as any).data : [];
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
  color: #999;
  font-size: 12px;
}
</style>
