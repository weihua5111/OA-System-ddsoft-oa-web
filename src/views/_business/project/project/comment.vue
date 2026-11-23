<script setup lang="ts">
/**
 * 评论视图
 * j前端参考: comment.vue
 *
 * 功能说明：
 * 1. 评论列表
 * 2. 评论管理
 */
import { onMounted, ref } from 'vue';
import { NAvatar, NButton, NCard, NEmpty, NIcon, NInput, NSpin, useMessage } from 'naive-ui';
import { ChatbubbleOutline, HeartOutline, SendOutline } from '@vicons/ionicons5';
import { addComment, fetchCommentList, likeComment } from '@/service/api/project';

const message = useMessage();
const loading = ref(false);
const comments = ref<
  Array<{
    id: string;
    content: string;
    createUser: { name: string; photo?: string };
    createTime: string;
    likeCount: number;
    isLiked: boolean;
  }>
>([]);
const newComment = ref('');

async function loadComments() {
  loading.value = true;
  try {
    const res = await fetchCommentList('1');
    if (res?.data) {
      comments.value = res.data;
    }
  } catch (error) {
    console.error('加载评论失败:', error);
  } finally {
    loading.value = false;
  }
}

async function handleLike(comment: (typeof comments.value)[0]) {
  comment.isLiked = !comment.isLiked;
  comment.likeCount += comment.isLiked ? 1 : -1;
  try {
    if (comment.isLiked) {
      await likeComment(comment.id);
    }
  } catch (error) {
    console.error('点赞失败:', error);
  }
}

async function handleSubmit() {
  if (!newComment.value.trim()) return;
  try {
    await addComment('1', newComment.value);
    message.success('评论成功');
    newComment.value = '';
    await loadComments();
  } catch (error) {
    message.error('评论失败');
  }
}

onMounted(() => {
  loadComments();
});
</script>

<template>
  <div class="comment-view">
    <NCard title="评论" :bordered="false" style="border-radius: 8px">
      <div class="comment-input">
        <NInput v-model:value="newComment" type="textarea" placeholder="写下你的评论..." :rows="3" />
        <div class="input-actions">
          <NButton type="primary" @click="handleSubmit">
            <template #icon>
              <NIcon :component="SendOutline" aria-hidden="true" />
            </template>
            发布
          </NButton>
        </div>
      </div>

      <NSpin :show="loading">
        <div class="comment-list">
          <NEmpty v-if="!loading && comments.length === 0" description="暂无评论" />

          <div v-for="comment in comments" :key="comment.id" class="comment-item">
            <NAvatar :size="40" :src="comment.createUser.photo || '/image/touxiang.svg'" round />
            <div class="comment-body">
              <div class="comment-header">
                <span class="comment-author">{{ comment.createUser.name }}</span>
                <span class="comment-time">{{ comment.createTime }}</span>
              </div>
              <div class="comment-text">{{ comment.content }}</div>
              <div class="comment-actions">
                <NButton text :type="comment.isLiked ? 'error' : 'default'" @click="handleLike(comment)">
                  <template #icon>
                    <NIcon :component="HeartOutline" aria-hidden="true" />
                  </template>
                  {{ comment.likeCount }}
                </NButton>
                <NButton text>
                  <template #icon>
                    <NIcon :component="ChatbubbleOutline" aria-hidden="true" />
                  </template>
                  回复
                </NButton>
              </div>
            </div>
          </div>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.comment-view {
  padding: 16px;
  max-width: 800px;
  margin: 0 auto;
}

.comment-input {
  margin-bottom: 24px;
}

.input-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.comment-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.comment-item {
  display: flex;
  gap: 12px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.comment-body {
  flex: 1;
}

.comment-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.comment-author {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.comment-time {
  font-size: 12px;
  color: var(--text-3);
}

.comment-text {
  font-size: 14px;
  color: var(--text-2);
  line-height: 1.6;
  margin-bottom: 12px;
}

.comment-actions {
  display: flex;
  gap: 16px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
