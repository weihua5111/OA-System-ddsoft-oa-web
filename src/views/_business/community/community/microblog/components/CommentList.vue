/** * 评论列表组件 * 用于展示微博/动态的评论列表 * @author chenweihua */
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { NIcon } from 'naive-ui';
import { request } from '@/service/request';
import type { CommunityWeiboComment } from '@/service/api/community/types';
import { getLocale } from '@/utils/format';

// 20261226 p04：service 层未导出微博评论列表/点赞接口（见分区汇报），按 /community/weibo
// 约定在视图内补精确类型化适配。
async function fetchWeiboCommentList(
  weiboId: string | number,
  params: { pageNo: number; pageSize: number }
): Promise<{ list: CommunityWeiboComment[]; total: number }> {
  const { data, error } = await request<{ list: CommunityWeiboComment[]; total: number }>({
    url: '/community/weibo/comment/list',
    method: 'get',
    params: { weiboId, ...params }
  });
  if (error || !data) throw error ?? new Error('评论列表加载失败');
  return data;
}

async function fetchWeiboLike(weiboId: string | number) {
  const { data, error } = await request<{ liked: boolean; likeCount: number }>({
    url: '/community/weibo/like',
    method: 'post',
    data: { weiboId }
  });
  if (error || !data) throw error ?? new Error('点赞操作失败');
  return data;
}

const props = defineProps<{
  /** 微博ID */
  weiboId: string | number;
  /** 评论总数 */
  totalCount?: number;
}>();

const emit = defineEmits<{
  (e: 'load-more'): void;
  (e: 'reply', comment: CommunityWeiboComment): void;
  (e: 'update-count', count: number): void;
  (e: 'go-user', userId: string | number): void;
}>();

defineOptions({ name: 'CommentList' });

const loading = ref(false);
const comments = ref<CommunityWeiboComment[]>([]);
const total = ref(props.totalCount || 0);
const pageNo = ref(1);
const pageSize = ref(20);

async function loadComments() {
  loading.value = true;
  try {
    const res = await fetchWeiboCommentList(props.weiboId, { pageNo: pageNo.value, pageSize: pageSize.value });
    if (pageNo.value === 1) {
      comments.value = res.list;
    } else {
      comments.value.push(...res.list);
    }
    total.value = res.total;
    emit('update-count', res.total);
  } finally {
    loading.value = false;
  }
}

async function handleLikeComment(comment: CommunityWeiboComment) {
  try {
    const res = await fetchWeiboLike(props.weiboId);
    comment.liked = res.liked;
    comment.likeCount = res.likeCount;
  } catch {
    window.$message.error('操作失败');
  }
}

function handleReply(comment: CommunityWeiboComment) {
  emit('reply', comment);
}

function loadMore() {
  if (loading.value) return;
  if (comments.value.length >= total.value) return;
  pageNo.value++;
  loadComments();
}

function formatTime(time?: string) {
  if (!time) return '';
  const date = new Date(time);
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;
  return date.toLocaleDateString(getLocale());
}

onMounted(() => {
  loadComments();
});

defineExpose({ loadComments });
</script>

<template>
  <div class="comment-list">
    <div v-if="comments.length === 0 && !loading" class="empty-comments">
      <NIcon class="empty-icon" aria-hidden="true"><i class="i-icon-park-outline-comment" /></NIcon>
      <p>暂无评论，快来发表第一个评论吧</p>
    </div>

    <div v-else class="comments-list">
      <div v-for="comment in comments" :key="comment.id" class="comment-item">
        <div
          class="comment-avatar"
          role="button"
          tabindex="0"
          @click="$emit('go-user', comment.userId)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NAvatar v-if="comment.userPhoto" :src="comment.userPhoto" :size="36" round />
          <NAvatar v-else :size="36" round>
            <NIcon aria-hidden="true"><i class="i-icon-park-outline-user" /></NIcon>
          </NAvatar>
        </div>
        <div class="comment-body">
          <div class="comment-header">
            <span
              class="comment-author"
              role="button"
              tabindex="0"
              @click="$emit('go-user', comment.userId)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              {{ comment.userName || '匿名用户' }}
            </span>
            <span class="comment-time">{{ formatTime(comment.createTime) }}</span>
          </div>
          <div class="comment-text">{{ comment.comment }}</div>
          <div class="comment-actions">
            <span
              class="action-btn"
              :class="{ 'is-liked': comment.liked }"
              role="button"
              tabindex="0"
              @click="handleLikeComment(comment)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NIcon :class="{ liked: comment.liked }" aria-hidden="true"><i class="i-icon-park-outline-like" /></NIcon>
              {{ comment.likeCount || 0 }}
            </span>
            <span
              class="action-btn"
              role="button"
              tabindex="0"
              @click="handleReply(comment)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NIcon aria-hidden="true"><i class="i-icon-park-outline-comment-one" /></NIcon>
              回复
            </span>
          </div>
        </div>
      </div>

      <div v-if="comments.length < total" class="load-more">
        <NButton :loading="loading" @click="loadMore">加载更多评论</NButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.comment-list {
  padding: 12px 0;
}

.empty-comments {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 20px;
  color: var(--n-text-color-3);
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 12px;
  opacity: 0.5;
}

.comments-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.comment-item {
  display: flex;
  gap: 12px;
}

.comment-avatar {
  flex-shrink: 0;
  cursor: pointer;
}

.comment-body {
  flex: 1;
  min-width: 0;
}

.comment-header {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 4px;
}

.comment-author {
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  color: var(--n-text-color);
}

.comment-author:hover {
  color: var(--n-primary-color);
}

.comment-time {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.comment-text {
  font-size: 14px;
  line-height: 1.6;
  color: var(--n-text-color-2);
  word-break: break-word;
}

.comment-actions {
  display: flex;
  gap: 16px;
  margin-top: 8px;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--n-text-color-3);
  cursor: pointer;
  transition: color 0.2s;
}

.action-btn:hover {
  color: var(--n-primary-color);
}

.action-btn.is-liked {
  color: #f43f5e;
}

.liked {
  color: #f43f5e;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 12px;
}
</style>
