<script setup lang="ts">
/**
 * @我的列表组件
 * @author chenweihua
 */
import { onMounted, ref } from 'vue';
import { NAvatar, NBadge, NButton, NEmpty, NModal, NSpin } from 'naive-ui';
import type { CommunityWeibo } from '@/service/api/community/types';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
defineOptions({ name: 'AtMeList' });

type AtMeItem = CommunityWeibo & { atUserName: string; articleTitle?: string };

const visible = ref(false);
const loading = ref(false);
const atMeList = ref<AtMeItem[]>([]);

// 打开
function open() {
  visible.value = true;
  loadData();
}

// 关闭
function close() {
  visible.value = false;
  atMeList.value = [];
}

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    // 模拟数据
    atMeList.value = [
      {
        id: 1,
        userId: 'u1',
        userName: '张三',
        userPhoto: '',
        articleTitle: '工作分享',
        content: '@王五 今天的会议讨论了重要内容',
        createTime: '2026-04-07 10:30:00',
        atUserName: '王五',
        status: 'published'
      },
      {
        id: 2,
        userId: 'u2',
        userName: '李四',
        userPhoto: '',
        articleTitle: '项目进展',
        content: '@王五 记得参加明天的评审',
        createTime: '2026-04-07 09:15:00',
        atUserName: '王五',
        status: 'published'
      }
    ];
  } finally {
    loading.value = false;
  }
}

// 跳转到微博详情
function goToDetail(id: string | number) {
  window.open(`/community/microblog/detail/${id}`, '_blank');
}

// 跳转到用户主页
function goToUserPage(userId: string) {
  window.open(`/community/microblog/user/${userId}`, '_blank');
}

// 格式化时间
function formatTime(time?: string): string {
  if (!time) return '';
  const date = new Date(time);
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
  return time;
}

defineExpose({ open, close });
</script>

<template>
  <NModal v-model:show="visible" preset="card" title="@我的" style="width: 600px" :mask-closable="false">
    <div class="at-me-list">
      <NSpin :show="loading">
        <div class="at-me-items">
          <div
            v-for="item in atMeList"
            :key="item.id"
            class="at-me-item"
            role="button"
            tabindex="0"
            @click="goToDetail(item.id)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div
              class="user-info"
              role="button"
              tabindex="0"
              @click.stop="goToUserPage(item.userId)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NAvatar v-if="item.userPhoto" :src="item.userPhoto" :size="44" round />
              <NAvatar v-else :size="44" round>
                <icon-park-outline-user />
              </NAvatar>
            </div>
            <div class="item-content">
              <div class="item-header">
                <span class="user-name">{{ item.userName }}</span>
                <span class="at-time">{{ formatTime(item.createTime) }}</span>
              </div>
              <div v-if="item.articleTitle" class="article-title">
                {{ item.articleTitle }}
              </div>
              <div class="item-text" v-html="sanitizeRichTextHtml(item.content)"></div>
            </div>
          </div>

          <NEmpty v-if="atMeList.length === 0 && !loading" description="暂无@提醒" />
        </div>
      </NSpin>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="close">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.at-me-list {
  max-height: 500px;
  overflow-y: auto;
}

.at-me-items {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.at-me-item {
  display: flex;
  gap: 12px;
  padding: 12px;
  background: var(--n-color);
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.at-me-item:hover {
  background: var(--n-color-hover);
}

.user-info {
  flex-shrink: 0;
  cursor: pointer;
}

.item-content {
  flex: 1;
  min-width: 0;
}

.item-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}

.user-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--n-text-color);
}

.at-time {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.article-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--n-text-color);
  margin-bottom: 4px;
}

.item-text {
  font-size: 13px;
  color: var(--n-text-color-2);
  line-height: 1.6;
}

.item-text :deep(.at-user) {
  color: #1da1f2;
  font-weight: 500;
}
</style>
