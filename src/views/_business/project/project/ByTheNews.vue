<script setup lang="ts">
/**
 * 消息通知视图
 * j前端参考: ByTheNews.vue
 *
 * 功能说明：
 * 1. 消息列表
 * 2. 消息分类筛选
 */
import { onMounted, ref } from 'vue';
import { NButton, NCard, NEmpty, NIcon, NSpin, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import { NotificationsOutline, TimeOutline } from '@vicons/ionicons5';

const message = useMessage();
const loading = ref(false);

interface News {
  id: string;
  title: string;
  content: string;
  type: string;
  createTime: string;
  isRead: boolean;
}

const newsList = ref<News[]>([]);
const activeTab = ref('all');

const newsTypes = [
  { label: '全部', value: 'all' },
  { label: '系统通知', value: 'system' },
  { label: '任务通知', value: 'task' },
  { label: '流程通知', value: 'flow' }
];

async function loadNews() {
  loading.value = true;
  try {
    // 模拟数据
    newsList.value = [
      {
        id: '1',
        title: '系统更新通知',
        content: '系统将于今晚进行更新维护',
        type: 'system',
        createTime: '2小时前',
        isRead: false
      },
      {
        id: '2',
        title: '新任务分配',
        content: '您有一个新任务待处理',
        type: 'task',
        createTime: '5小时前',
        isRead: true
      }
    ];
  } catch (error) {
    console.error('加载消息失败:', error);
  } finally {
    loading.value = false;
  }
}

function markAsRead(news: News) {
  news.isRead = true;
  message.success('已标记为已读');
}

function handleTabChange(tab: string) {
  activeTab.value = tab;
  loadNews();
}

onMounted(() => {
  loadNews();
});
</script>

<template>
  <div class="by-the-news-view">
    <NCard title="消息通知" :bordered="false" style="border-radius: 8px">
      <NTabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
        <NTabPane v-for="type in newsTypes" :key="type.value" :name="type.value" :tab="type.label" />
      </NTabs>

      <NSpin :show="loading">
        <div class="news-list">
          <NEmpty v-if="!loading && newsList.length === 0" description="暂无消息" />

          <div
            v-for="news in newsList"
            :key="news.id"
            class="news-item"
            role="button"
            tabindex="0"
            @click="markAsRead(news)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="news-icon" :class="[{ unread: !news.isRead }]">
              <NIcon :component="NotificationsOutline" :size="20" aria-hidden="true" />
            </div>
            <div class="news-content">
              <div class="news-header">
                <span class="news-title">{{ news.title }}</span>
                <NTag v-if="!news.isRead" type="error" size="small">未读</NTag>
              </div>
              <div class="news-text">{{ news.content }}</div>
              <div class="news-time">
                <NIcon :component="TimeOutline" :size="12" aria-hidden="true" />
                {{ news.createTime }}
              </div>
            </div>
          </div>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.by-the-news-view {
  padding: 16px;
}

.news-list {
  margin-top: 16px;
}

.news-item {
  display: flex;
  gap: 12px;
  padding: 16px;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
  transition: background 0.2s;
}

.news-item:hover {
  background: var(--hover-bg-color);
}

.news-item:last-child {
  border-bottom: none;
}

.news-icon {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--hover-bg-color);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
  flex-shrink: 0;
}

.news-icon.unread {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}

.news-content {
  flex: 1;
  min-width: 0;
}

.news-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.news-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.news-text {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.news-time {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-3);
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
