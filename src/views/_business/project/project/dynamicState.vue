<script setup lang="ts">
/**
 * 动态视图
 * j前端参考: dynamicState.vue
 *
 * 功能说明：
 * 1. 动态列表展示
 * 2. 动态时间线
 */
import { onMounted, ref } from 'vue';
import { NAvatar, NButton, NCard, NEmpty, NIcon, NSpin, NTag, useMessage } from 'naive-ui';
import { ChatbubbleOutline, HeartOutline, TimeOutline } from '@vicons/ionicons5';

const message = useMessage();
const loading = ref(false);

interface Dynamic {
  id: string;
  userName: string;
  userAvatar: string;
  action: string;
  target: string;
  content: string;
  time: string;
  likes: number;
  comments: number;
}

const dynamics = ref<Dynamic[]>([
  {
    id: '1',
    userName: '张三',
    userAvatar: '/image/touxiang.svg',
    action: '创建了',
    target: '项目管理任务',
    content: '完成了FlowEngine项目管理系统开发任务',
    time: '2小时前',
    likes: 5,
    comments: 2
  },
  {
    id: '2',
    userName: '李四',
    userAvatar: '/image/touxiang.svg',
    action: '更新了',
    target: '项目进度',
    content: '项目进度更新至80%',
    time: '5小时前',
    likes: 3,
    comments: 1
  }
]);

function handleLike(dynamic: Dynamic) {
  dynamic.likes++;
  message.success('点赞成功');
}

function handleComment(dynamic: Dynamic) {
  message.info('评论功能开发中');
}

onMounted(() => {
  // 加载动态
});
</script>

<template>
  <div class="dynamic-state-view">
    <NCard title="动态" :bordered="false" style="border-radius: 8px">
      <div class="dynamic-list">
        <NEmpty v-if="dynamics.length === 0" description="暂无动态" />

        <div v-for="dynamic in dynamics" :key="dynamic.id" class="dynamic-item">
          <NAvatar :size="40" :src="dynamic.userAvatar" round />

          <div class="dynamic-content">
            <div class="dynamic-header">
              <span class="user-name">{{ dynamic.userName }}</span>
              <span class="action">{{ dynamic.action }}</span>
              <span class="target">{{ dynamic.target }}</span>
            </div>
            <div class="dynamic-text">{{ dynamic.content }}</div>
            <div class="dynamic-meta">
              <span class="time">
                <NIcon :component="TimeOutline" :size="12" aria-hidden="true" />
                {{ dynamic.time }}
              </span>
              <NButton text size="small" @click="handleLike(dynamic)">
                <template #icon>
                  <NIcon :component="HeartOutline" :size="14" aria-hidden="true" />
                </template>
                {{ dynamic.likes }}
              </NButton>
              <NButton text size="small" @click="handleComment(dynamic)">
                <template #icon>
                  <NIcon :component="ChatbubbleOutline" :size="14" aria-hidden="true" />
                </template>
                {{ dynamic.comments }}
              </NButton>
            </div>
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.dynamic-state-view {
  padding: 16px;
}

.dynamic-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.dynamic-item {
  display: flex;
  gap: 12px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.dynamic-content {
  flex: 1;
}

.dynamic-header {
  margin-bottom: 8px;
  font-size: 14px;
}

.user-name {
  font-weight: 600;
  color: var(--text-1);
}

.action {
  color: var(--text-2);
  margin: 0 4px;
}

.target {
  color: rgb(var(--primary-color));
}

.dynamic-text {
  font-size: 14px;
  color: var(--text-2);
  margin-bottom: 12px;
  line-height: 1.5;
}

.dynamic-meta {
  display: flex;
  align-items: center;
  gap: 16px;
}

.time {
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
