<script setup lang="ts">
/**
 * 微博/微播详情页面
 * @author chenweihua
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { request } from '@/service/request';
import type { CommunityWeibo, CommunityWeiboComment } from '@/service/api/community/types';
import { getLocale } from '@/utils/format';

// 20261226 p04：service 层未导出微博详情/评论/点赞接口（见分区汇报），按 /community/weibo
// 约定在视图内补精确类型化适配，保持页面既有调用与数据流程不变。
type WeiboDetail = CommunityWeibo & { liked?: boolean; likeCount?: number };

async function fetchWeiboDetail(id: string | number): Promise<WeiboDetail> {
  const { data, error } = await request<WeiboDetail>({ url: `/community/weibo/${id}`, method: 'get' });
  if (error || !data) throw error ?? new Error('微博详情加载失败');
  return data;
}

async function fetchWeiboCommentList(weiboId: string | number, pageNo: number, pageSize: number) {
  const { data, error } = await request<{ list: CommunityWeiboComment[]; total: number }>({
    url: '/community/weibo/comment/list',
    method: 'get',
    params: { weiboId, pageNo, pageSize }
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

async function fetchWeiboComment(weiboId: string | number, content: string) {
  const { error } = await request<void>({
    url: '/community/weibo/comment',
    method: 'post',
    data: { weiboId, content }
  });
  if (error) throw error;
}

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
defineOptions({ name: 'CommunityMicroblogDetail' });

const route = useRoute();
const router = useRouter();

const weiboId = computed(() => route.params.id as string);

const loading = ref(false);
const weibo = ref<CommunityWeibo>({
  id: '',
  userId: '',
  content: '',
  status: 'published'
});
const comments = ref<CommunityWeiboComment[]>([]);
const commentTotal = ref(0);
const commentPage = ref(1);
const commentPageSize = ref(20);
const commentContent = ref('');
const submitting = ref(false);
const likeLoading = ref(false);
const commentLoading = ref(false);
const liked = ref(false);
const likeCount = ref(0);

async function loadDetail() {
  loading.value = true;
  try {
    const res = await fetchWeiboDetail(weiboId.value);
    weibo.value = res;
    liked.value = res.liked || false;
    likeCount.value = res.likeCount || 0;
  } finally {
    loading.value = false;
  }
}

async function loadComments() {
  commentLoading.value = true;
  try {
    const res = await fetchWeiboCommentList(weiboId.value, commentPage.value, commentPageSize.value);
    if (commentPage.value === 1) {
      comments.value = res.list;
    } else {
      comments.value.push(...res.list);
    }
    commentTotal.value = res.total;
  } finally {
    commentLoading.value = false;
  }
}

async function handleLike() {
  likeLoading.value = true;
  try {
    const res = await fetchWeiboLike(weiboId.value);
    liked.value = res.liked;
    likeCount.value = res.likeCount;
  } catch {
    window.$message.error('操作失败');
  } finally {
    likeLoading.value = false;
  }
}

async function handleSubmitComment() {
  if (!commentContent.value.trim()) return;
  submitting.value = true;
  try {
    await fetchWeiboComment(weiboId.value, commentContent.value);
    window.$message.success('评论成功');
    commentContent.value = '';
    commentPage.value = 1;
    comments.value = [];
    await loadComments();
    weibo.value.commentCount = (weibo.value.commentCount || 0) + 1;
  } catch {
    window.$message.error('评论失败');
  } finally {
    submitting.value = false;
  }
}

function goBack() {
  router.back();
}

function goToUserPage(userId: string) {
  router.push(`/community/microblog/user/${userId}`);
}

function goToTopic(topicName: string) {
  router.push(`/community/microblog/topic/${topicName}`);
}

function getImageList(imageUrls?: string): string[] {
  if (!imageUrls) return [];
  try {
    return JSON.parse(imageUrls);
  } catch {
    return [];
  }
}

function formatTime(time?: string) {
  if (!time) return '';
  return new Date(time).toLocaleString(getLocale());
}

function renderContent(content: string) {
  let html = content.replace(/@(\w+)/g, '<span class="at-user">@$1</span>');
  html = html.replace(/#([^#]+)#/g, '<span class="topic">#$1#</span>');
  html = html.replace(/\n/g, '<br>');
  return html;
}

onMounted(() => {
  loadDetail();
  loadComments();
});
</script>

<template>
  <div class="microblog-detail">
    <NSpin :show="loading">
      <!-- 返回按钮 -->
      <div class="back-bar">
        <NButton text @click="goBack">
          <template #icon><icon-park-outline-left /></template>
          返回
        </NButton>
      </div>

      <!-- 微博主体 -->
      <NCard class="weibo-card">
        <!-- 用户信息 -->
        <div class="weibo-header">
          <div
            class="user-info"
            role="button"
            tabindex="0"
            @click="goToUserPage(weibo.userId)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NAvatar v-if="weibo.userPhoto" :src="weibo.userPhoto" :size="52" round class="avatar" />
            <NAvatar v-else :size="52" round class="avatar">
              <icon-park-outline-user />
            </NAvatar>
            <div class="user-detail">
              <span class="user-name">{{ weibo.userName || '匿名用户' }}</span>
              <span class="weibo-time">{{ formatTime(weibo.createTime) }}</span>
            </div>
          </div>
          <NButton v-if="weibo.location" size="small" quaternary class="location-btn">
            <template #icon>📍</template>
            {{ weibo.location }}
          </NButton>
        </div>

        <!-- 微博内容 -->
        <div class="weibo-content">
          <!-- 转发内容 -->
          <div v-if="weibo.forwardId && weibo.forwardContent" class="forwarded-content">
            <div class="forwarded-header">
              <icon-park-outline-share-one />
              <span>@{{ weibo.forwardUserId }}</span>
            </div>
            <div class="forwarded-text">{{ weibo.forwardContent }}</div>
          </div>

          <!-- 文字 -->
          <div class="weibo-text" v-html="sanitizeRichTextHtml(renderContent(weibo.content))"></div>

          <!-- 图片 -->
          <div v-if="getImageList(weibo.imageUrls).length > 0" class="weibo-images">
            <NImageGroup>
              <NSpace>
                <NImage
                  v-for="(img, idx) in getImageList(weibo.imageUrls)"
                  :key="idx"
                  :src="img"
                  width="120"
                  height="120"
                  object-fit="cover"
                  style="border-radius: 8px; cursor: pointer"
                />
              </NSpace>
            </NImageGroup>
          </div>

          <!-- 话题 -->
          <div v-if="weibo.topicNames" class="weibo-topics">
            <span
              v-for="topic in weibo.topicNames.split(',')"
              :key="topic"
              class="topic-tag"
              role="button"
              tabindex="0"
              @click="goToTopic(topic)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              #{{ topic }}#
            </span>
          </div>
        </div>

        <!-- 操作栏 -->
        <div class="weibo-footer">
          <div class="footer-stats">
            <span class="stat-item">
              <icon-park-outline-eye />
              阅读 {{ weibo.readCount || 0 }}
            </span>
            <span class="stat-item">
              <icon-park-outline-share-one />
              转发 {{ weibo.forwardCount || 0 }}
            </span>
          </div>
          <NSpace>
            <NButton size="small" :loading="likeLoading" @click="handleLike">
              <template #icon>
                <icon-park-outline-like :class="{ 'liked-icon': liked }" />
              </template>
              {{ liked ? '已赞' : '点赞' }} {{ likeCount }}
            </NButton>
            <NButton size="small">
              <template #icon><icon-park-outline-share-one /></template>
              分享
            </NButton>
          </NSpace>
        </div>
      </NCard>

      <!-- 评论区 -->
      <NCard class="comments-card">
        <template #header>
          <span>评论 {{ commentTotal }}</span>
        </template>

        <!-- 评论列表 -->
        <div v-if="comments.length === 0 && !commentLoading" class="empty-comments">
          <p>暂无评论，快来发表第一个评论吧</p>
        </div>

        <div v-else class="comments-list">
          <div v-for="comment in comments" :key="comment.id" class="comment-item">
            <div class="comment-avatar">
              <NAvatar v-if="comment.userPhoto" :src="comment.userPhoto" :size="36" round />
              <NAvatar v-else :size="36" round>
                <icon-park-outline-user />
              </NAvatar>
            </div>
            <div class="comment-body">
              <div class="comment-header">
                <span
                  class="comment-author"
                  role="button"
                  tabindex="0"
                  @click="goToUserPage(comment.userId)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  {{ comment.userName || '匿名用户' }}
                </span>
                <span class="comment-time">{{ formatTime(comment.createTime) }}</span>
              </div>
              <div class="comment-text">{{ comment.comment }}</div>
            </div>
          </div>
        </div>

        <!-- 加载更多 -->
        <div v-if="comments.length < commentTotal" class="load-more">
          <NButton
            :loading="commentLoading"
            @click="
              commentPage++;
              loadComments();
            "
          >
            加载更多评论
          </NButton>
        </div>
      </NCard>

      <!-- 发布评论 -->
      <NCard class="comment-form-card">
        <template #header><span>发表评论</span></template>
        <NInput
          v-model:value="commentContent"
          type="textarea"
          placeholder="说点什么..."
          :rows="3"
          maxlength="500"
          show-count
        />
        <template #footer>
          <div class="form-footer">
            <NButton
              type="primary"
              :loading="submitting"
              :disabled="!commentContent.trim()"
              @click="handleSubmitComment"
            >
              发布评论
            </NButton>
          </div>
        </template>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.microblog-detail {
  padding: 16px;
  max-width: 680px;
  margin: 0 auto;
}

.back-bar {
  margin-bottom: 16px;
}

.weibo-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.weibo-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 16px;
}

.user-info {
  display: flex;
  gap: 12px;
  cursor: pointer;
}

.avatar {
  flex-shrink: 0;
}

.user-detail {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.user-name {
  font-size: 16px;
  font-weight: 600;
}

.weibo-time {
  font-size: 13px;
  color: var(--n-text-color-3);
  margin-top: 4px;
}

.location-btn {
  font-size: 12px;
}

.weibo-content {
  padding-left: 64px;
}

.forwarded-content {
  background: var(--n-color-target);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 12px;
  border-left: 3px solid var(--n-primary-color);
}

.forwarded-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--n-text-color-3);
  margin-bottom: 6px;
}

.forwarded-text {
  font-size: 14px;
  color: var(--n-text-color-2);
  line-height: 1.6;
}

.weibo-text {
  font-size: 16px;
  line-height: 1.7;
  color: var(--n-text-color);
  word-break: break-word;
}

.weibo-text :deep(.at-user) {
  color: #1da1f2;
  cursor: pointer;
  font-weight: 500;
}

.weibo-text :deep(.at-user:hover) {
  text-decoration: underline;
}

.weibo-text :deep(.topic) {
  color: #f97316;
  cursor: pointer;
}

.weibo-text :deep(.topic:hover) {
  text-decoration: underline;
}

.weibo-images {
  margin-top: 12px;
}

.weibo-topics {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 12px;
}

.topic-tag {
  font-size: 14px;
  color: #f97316;
  cursor: pointer;
}

.topic-tag:hover {
  text-decoration: underline;
}

.weibo-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--n-border-color);
}

.footer-stats {
  display: flex;
  gap: 20px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  color: var(--n-text-color-3);
}

.liked-icon {
  color: #f43f5e;
}

.comments-card,
.comment-form-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.empty-comments {
  text-align: center;
  padding: 40px;
  color: var(--n-text-color-3);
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

.comment-body {
  flex: 1;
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
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 12px;
}

.form-footer {
  display: flex;
  justify-content: flex-end;
}
</style>
