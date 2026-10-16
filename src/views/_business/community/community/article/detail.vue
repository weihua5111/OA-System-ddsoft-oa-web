<script setup lang="ts">
/**
 * 文章详情页面
 * @author chenweihua
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NIcon } from 'naive-ui';
import { fetchArticleComment, fetchArticleDetail, fetchArticleLike } from '@/service/api/community';
import type { CommunityArticle, CommunityComment } from '@/service/api/community/types';
import { getLocale } from '@/utils/format';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
defineOptions({ name: 'CommunityArticleDetail' });

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const article = ref<CommunityArticle & { comments: CommunityComment[] }>({
  id: '',
  articleTitle: '',
  articleContent: '',
  auditStatus: 'pending',
  userId: ''
});
const commentContent = ref('');
const submitting = ref(false);
const pageNo = ref(1);
const pageSize = ref(20);

const articleId = computed(() => route.params.id as string);

async function loadDetail() {
  loading.value = true;
  try {
    article.value = await fetchArticleDetail(articleId.value);
  } finally {
    loading.value = false;
  }
}

async function handleLike() {
  try {
    await fetchArticleLike(articleId.value);
    await loadDetail();
    window.$message.success('点赞成功');
  } catch {
    window.$message.error('点赞失败');
  }
}

async function handleSubmitComment() {
  if (!commentContent.value.trim()) return;
  submitting.value = true;
  try {
    await fetchArticleComment({
      articleId: articleId.value,
      comment: commentContent.value
    });
    window.$message.success('评论成功');
    commentContent.value = '';
    await loadDetail();
  } catch {
    window.$message.error('评论失败');
  } finally {
    submitting.value = false;
  }
}

function goBack() {
  router.back();
}

function formatTime(time?: string) {
  if (!time) return '';
  return new Date(time).toLocaleString(getLocale());
}

function getAuditStatusTag(status: string) {
  const map: Record<string, { type: string; text: string }> = {
    pending: { type: 'warning', text: '待审核' },
    approved: { type: 'success', text: '已通过' },
    rejected: { type: 'error', text: '已拒绝' }
  };
  return map[status] || { type: 'default', text: '未知' };
}

onMounted(() => {
  loadDetail();
});
</script>

<template>
  <div class="article-detail">
    <NSpin :show="loading">
      <div class="back-bar">
        <NButton text @click="goBack">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-icon-park-outline-left" /></NIcon>
          </template>
          返回列表
        </NButton>
      </div>

      <NCard class="article-card">
        <template #header>
          <div class="article-header">
            <h1 class="article-title">
              <NTag v-if="article.topFlag === '1'" type="warning">置顶</NTag>
              <NTag v-if="article.eliteFlag === '1'" type="success">精华</NTag>
              {{ article.articleTitle }}
            </h1>
            <div class="article-meta">
              <NAvatar v-if="article.userPhoto" :src="article.userPhoto" :size="32" round />
              <NAvatar v-else :size="32" round>
                <NIcon aria-hidden="true"><i class="i-icon-park-outline-user" /></NIcon>
              </NAvatar>
              <span class="author">{{ article.userName }}</span>
              <span class="time">{{ formatTime(article.createTime) }}</span>
              <NTag :type="getAuditStatusTag(article.auditStatus).type as any" size="small">
                {{ getAuditStatusTag(article.auditStatus).text }}
              </NTag>
            </div>
          </div>
        </template>

        <div class="article-body" v-html="sanitizeRichTextHtml(article.articleContent)"></div>

        <div class="article-actions">
          <NSpace>
            <NButton size="small" @click="handleLike">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-icon-park-outline-like" /></NIcon>
              </template>
              点赞 {{ article.likeCount || 0 }}
            </NButton>
            <NButton size="small">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-icon-park-outline-share" /></NIcon>
              </template>
              分享 {{ article.shareCount || 0 }}
            </NButton>
          </NSpace>
        </div>
      </NCard>

      <NCard class="comments-card">
        <template #header>
          <span>评论 {{ article.comments?.length || 0 }}</span>
        </template>

        <div v-if="!article.comments?.length" class="empty-comments">
          <p>暂无评论，快来发表第一个评论吧</p>
        </div>

        <div v-else class="comments-list">
          <div v-for="comment in article.comments" :key="comment.id" class="comment-item">
            <NAvatar v-if="comment.userPhoto" :src="comment.userPhoto" :size="32" round />
            <NAvatar v-else :size="32" round>
              <NIcon aria-hidden="true"><i class="i-icon-park-outline-user" /></NIcon>
            </NAvatar>
            <div class="comment-content">
              <div class="comment-header">
                <span class="comment-author">{{ comment.userName }}</span>
                <span class="comment-time">{{ formatTime(comment.createTime) }}</span>
              </div>
              <div class="comment-body" v-html="sanitizeRichTextHtml(comment.comment)"></div>
            </div>
          </div>
        </div>
      </NCard>

      <NCard class="comment-form-card">
        <template #header><span>发表评论</span></template>
        <NInput v-model:value="commentContent" type="textarea" placeholder="请输入评论内容..." :rows="3" />
        <template #footer>
          <div class="form-footer">
            <NButton
              type="primary"
              :loading="submitting"
              :disabled="!commentContent.trim()"
              @click="handleSubmitComment"
            >
              发表评论
            </NButton>
          </div>
        </template>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.article-detail {
  padding: 16px;
  max-width: 900px;
  margin: 0 auto;
}

.back-bar {
  margin-bottom: 16px;
}

.article-card,
.comments-card,
.comment-form-card {
  margin-bottom: 16px;
}

.article-header {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.article-title {
  font-size: 22px;
  font-weight: 600;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.article-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--n-text-color-3);
}

.author {
  font-weight: 500;
}

.article-body {
  font-size: 15px;
  line-height: 1.8;
  color: var(--n-text-color);
}

.article-actions {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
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

.comment-content {
  flex: 1;
}

.comment-header {
  display: flex;
  gap: 8px;
  margin-bottom: 4px;
}

.comment-author {
  font-weight: 500;
  font-size: 14px;
}

.comment-time {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.comment-body {
  font-size: 14px;
  line-height: 1.6;
}

.form-footer {
  display: flex;
  justify-content: flex-end;
}
</style>
