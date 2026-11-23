<script setup lang="ts">
/**
 * 消息中心视图
 * j前端参考: ByTheNewsTwo.vue
 *
 * 功能说明：
 * 1. 消息中心
 * 2. 消息管理
 */
import { onMounted, ref } from 'vue';
import { NBadge, NButton, NCard, NEmpty, NIcon, NSpin, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import { MailOutline, NotificationsOutline, PersonOutline } from '@vicons/ionicons5';

const message = useMessage();
const loading = ref(false);

interface Notice {
  id: string;
  title: string;
  content: string;
  type: string;
  time: string;
  unread: boolean;
}

const notices = ref<Notice[]>([]);

const tabOptions = [
  { label: '通知', value: 'notice', icon: NotificationsOutline },
  { label: '私信', value: 'message', icon: MailOutline },
  { label: '@我', value: 'mention', icon: PersonOutline }
];

async function loadNotices() {
  loading.value = true;
  try {
    notices.value = [
      { id: '1', title: '系统通知', content: '系统更新公告', type: 'notice', time: '1小时前', unread: true },
      { id: '2', title: '任务提醒', content: '您有一个任务即将到期', type: 'notice', time: '3小时前', unread: false }
    ];
  } catch (error) {
    console.error('加载消息失败:', error);
  } finally {
    loading.value = false;
  }
}

function markAllAsRead() {
  notices.value.forEach(n => (n.unread = false));
  message.success('已全部标记为已读');
}

onMounted(() => {
  loadNotices();
});
</script>

<template>
  <div class="by-the-news-two-view">
    <NCard :bordered="false" style="border-radius: 8px">
      <div class="header-bar">
        <NTabs type="line">
          <NTabPane v-for="tab in tabOptions" :key="tab.value" :name="tab.value">
            <template #tab>
              <NBadge :dot="tab.value === 'notice' && notices.some(n => n.unread)">
                <NIcon :component="tab.icon" :size="18" aria-hidden="true" />
                <span style="margin-left: 4px">{{ tab.label }}</span>
              </NBadge>
            </template>
          </NTabPane>
        </NTabs>
        <NButton text @click="markAllAsRead">全部已读</NButton>
      </div>

      <NSpin :show="loading">
        <div class="notice-list">
          <NEmpty v-if="!loading && notices.length === 0" description="暂无消息" />

          <div v-for="notice in notices" :key="notice.id" class="notice-item">
            <div class="notice-indicator" :class="{ unread: notice.unread }"></div>
            <div class="notice-content">
              <div class="notice-header">
                <span class="notice-title">{{ notice.title }}</span>
                <span class="notice-time">{{ notice.time }}</span>
              </div>
              <div class="notice-text">{{ notice.content }}</div>
            </div>
          </div>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.by-the-news-two-view {
  padding: 16px;
}

.header-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.notice-list {
  max-height: calc(100vh - 250px);
  overflow-y: auto;
}

.notice-item {
  display: flex;
  gap: 12px;
  padding: 16px;
  border-bottom: 1px solid #f5f5f5;
  transition: background 0.2s;
}

.notice-item:hover {
  background: var(--hover-bg-color);
}

.notice-indicator {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #d9d9d9;
  margin-top: 6px;
  flex-shrink: 0;
}

.notice-indicator.unread {
  background: rgb(var(--primary-color));
}

.notice-content {
  flex: 1;
}

.notice-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 4px;
}

.notice-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.notice-time {
  font-size: 12px;
  color: var(--text-3);
}

.notice-text {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.5;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
