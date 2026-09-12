<script setup lang="ts">
/**
 * P0-1: 消息已读回执展示组件
 * 显示消息的已读状态、已读人数、已读用户列表
 * @author FlowEngine
 * @date 2026-09-12
 * @update 2026-09-12: 增强错误处理和重试机制
 */
import { computed, onMounted, ref } from 'vue';
import { NAvatar, NPopover, NSpace, NTooltip, useMessage } from 'naive-ui';
import { getReadCount, getReadUserIds, isReadByUser } from '@/service/api/im-message';
import { getCurrentUserId } from '../utils/user-cache';
import type { Message } from '../types/im';

interface Props {
  /** 消息对象 */
  message: Message;
  /** 是否是群聊 */
  isGroup?: boolean;
  /** 是否显示详情 */
  showDetail?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isGroup: false,
  showDetail: false
});

const messageApi = useMessage();
const readUserIds = ref<number[]>([]);
const readCount = ref(0);
const isRead = ref(false);
const loading = ref(false);
const retryCount = ref(0);
const maxRetries = 3;

/** 获取已读信息（带重试机制） */
const fetchReadInfo = async () => {
  if (!props.message.msgId) return;

  const currentUserId = getCurrentUserId();
  if (!currentUserId) {
    messageApi.warning('请先登录');
    return;
  }

  loading.value = true;
  try {
    // 并行获取已读信息
    const [count, users, read] = await Promise.all([
      getReadCount({ msgId: props.message.msgId }),
      getReadUserIds({ msgId: props.message.msgId }),
      isReadByUser({ msgId: props.message.msgId, userId: currentUserId })
    ]);

    readCount.value = count;
    readUserIds.value = users;
    isRead.value = read;
    retryCount.value = 0; // 重置重试计数
  } catch (error: any) {
    console.error('获取已读信息失败:', error);

    // 根据错误类型提供友好的提示
    if (error?.response?.status === 401) {
      messageApi.warning('请先登录');
    } else if (error?.response?.status === 404) {
      messageApi.warning('消息不存在');
    } else if (error?.code === 'NETWORK_ERROR' || !error?.response) {
      // 网络错误，提供重试选项
      retryCount.value += 1;
      if (retryCount.value < maxRetries) {
        messageApi.warning(`网络错误，正在重试 (${retryCount.value}/${maxRetries})...`);
        setTimeout(() => fetchReadInfo(), 1000 * retryCount.value); // 指数退避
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

/** 是否显示已读回执 */
const showReadReceipt = computed(() => {
  // 单聊显示已读状态
  if (!props.isGroup) {
    return isRead.value;
  }
  // 群聊显示已读人数
  return readCount.value > 0;
});

/** 已读文本 */
const readText = computed(() => {
  if (!props.isGroup) {
    return isRead.value ? '已读' : '未读';
  }
  return `${readCount.value}人已读`;
});

/** 已读颜色 */
const readColor = computed(() => {
  return isRead.value ? '#52c41a' : '#999';
});

/** 组件挂载时获取已读信息 */
onMounted(() => {
  fetchReadInfo();
});

/** 暴露刷新方法供外部调用 */
defineExpose({
  refresh: fetchReadInfo
});
</script>

<template>
  <div v-if="showReadReceipt" class="message-read-receipt">
    <!-- 单聊：简单显示已读状态 -->
    <div v-if="!isGroup" class="read-status" :style="{ color: readColor }">
      <i class="i-carbon-checkmark" />
      <span>{{ readText }}</span>
    </div>

    <!-- 群聊：显示已读人数，点击可查看详情 -->
    <NPopover v-else-if="showDetail" trigger="click" placement="top">
      <template #trigger>
        <div class="read-count" :style="{ color: readColor }">
          <i class="i-carbon-checkmark" />
          <span>{{ readText }}</span>
        </div>
      </template>
      <div class="read-detail">
        <div class="read-detail-title">已读用户</div>
        <NSpace vertical size="small">
          <div v-if="loading" class="loading">加载中...</div>
          <div v-else-if="readUserIds.length === 0" class="empty">暂无已读用户</div>
          <div v-else class="user-list">
            <div v-for="userId in readUserIds" :key="userId" class="user-item">
              <NAvatar size="small" round />
              <span>用户 {{ userId }}</span>
            </div>
          </div>
        </NSpace>
      </div>
    </NPopover>

    <!-- 群聊：只显示已读人数 -->
    <NTooltip v-else>
      <template #trigger>
        <div class="read-count" :style="{ color: readColor }">
          <i class="i-carbon-checkmark" />
          <span>{{ readText }}</span>
        </div>
      </template>
      <span>{{ readCount }}人已读此消息</span>
    </NTooltip>
  </div>
</template>

<style scoped lang="scss">
.message-read-receipt {
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  color: var(--text-3);
  margin-left: 4px;
  cursor: pointer;

  .read-status,
  .read-count {
    display: inline-flex;
    align-items: center;
    gap: 4px;

    i {
      font-size: 14px;
    }

    span {
      font-size: 12px;
    }
  }

  .read-detail {
    min-width: 200px;
    max-width: 300px;

    .read-detail-title {
      font-weight: 500;
      margin-bottom: 8px;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--border-color);
    }

    .loading,
    .empty {
      text-align: center;
      color: var(--text-3);
      padding: 8px;
    }

    .user-list {
      max-height: 200px;
      overflow-y: auto;

      .user-item {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 4px 0;

        span {
          font-size: 12px;
        }
      }
    }
  }
}
</style>
