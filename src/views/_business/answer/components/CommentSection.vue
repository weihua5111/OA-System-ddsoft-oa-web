<script setup lang="ts">
// 20261127-chenweihua：评论区——targetType/targetId 通用（问题/回答共用）。
// 依赖：demo/source、auth store、utils/time。被依赖：detail 与 AnswerItem。
// 约束：纯文本输入 + 1000 字上限；平铺列表显示「回复 @xxx」；删除仅作者/超管。
import { computed, onMounted, ref } from 'vue';
import { useMessage } from 'naive-ui';
import { useAuthStore } from '@/store/modules/auth';
import type { CommentTargetType, CommentVO } from '@/types/api/answer';
import { fetchCommentList, fetchDeleteComment, fetchPublishComment } from '../demo/source';
import { relativeTime } from '../utils/time';

const props = defineProps<{
  targetType: CommentTargetType;
  targetId: string;
  disabled?: boolean;
}>();

defineOptions({ name: 'CommentSection' });

const message = useMessage();
const authStore = useAuthStore();

const currentUserId = computed(() => authStore.userInfo.user?.userId?.toString() ?? '');
const isAdmin = computed(() => {
  const roles = authStore.userInfo.roles ?? [];
  return roles.includes('superadmin');
});

function initial(name: string | null): string {
  return Array.from((name || '').trim())[0] || '匿';
}

/* 列表与分页 */

const PAGE_SIZE = 10;
const comments = ref<CommentVO[]>([]);
const total = ref(0);
const loading = ref(false);
const loadingMore = ref(false);
const hasMore = computed(() => comments.value.length < total.value);

/** 竞态守卫：发送/删除后的整段重载与「加载更多」并发时只认最后一次 */
let loadSeq = 0;

async function loadFirstPage() {
  loadSeq += 1;
  const seq = loadSeq;
  loading.value = true;
  const { data, error } = await fetchCommentList(props.targetType, props.targetId, 1, PAGE_SIZE);
  loading.value = false;
  if (seq !== loadSeq || error) return;
  comments.value = data.rows;
  total.value = data.total;
}

/** 发送/删除后重载：保留已展开的条数，不把用户折叠回第一页 */
async function reload() {
  loadSeq += 1;
  const seq = loadSeq;
  const size = Math.max(PAGE_SIZE, comments.value.length);
  const { data, error } = await fetchCommentList(props.targetType, props.targetId, 1, size);
  if (seq !== loadSeq || error) return;
  comments.value = data.rows;
  total.value = data.total;
}

async function loadMore() {
  if (loadingMore.value) return;
  loadingMore.value = true;
  const pageNum = Math.floor(comments.value.length / PAGE_SIZE) + 1;
  const { data, error } = await fetchCommentList(props.targetType, props.targetId, pageNum, PAGE_SIZE);
  loadingMore.value = false;
  if (error) return;
  comments.value = [...comments.value, ...data.rows];
  total.value = data.total;
}

onMounted(loadFirstPage);

/* 发送（纯文本）与回复目标 */

const content = ref('');
const submitting = ref(false);
const replyTo = ref<CommentVO | null>(null);

function setReply(comment: CommentVO) {
  replyTo.value = comment;
}

async function onSend() {
  const text = content.value.trim();
  if (!text || submitting.value) return;
  submitting.value = true;
  try {
    const { error } = await fetchPublishComment({
      targetType: props.targetType,
      targetId: props.targetId,
      content: text,
      replyToId: replyTo.value?.id
    });
    if (error) return; // 错误提示由统一 request 全局弹出
    content.value = '';
    replyTo.value = null;
    await reload();
  } finally {
    submitting.value = false;
  }
}

/* 删除（仅作者/管理员） */

function canDelete(comment: CommentVO): boolean {
  return (Boolean(currentUserId.value) && comment.authorId === currentUserId.value) || isAdmin.value;
}

async function onDelete(comment: CommentVO) {
  const { error } = await fetchDeleteComment(comment.id);
  if (error) return;
  message.success('评论已删除');
  await reload();
}
</script>

<template>
  <div class="comment-section">
    <div v-if="!disabled" class="comment-input">
      <div v-if="replyTo" class="reply-chip">
        回复 @{{ replyTo.authorName || '匿名用户' }}
        <NButton text size="tiny" @click="replyTo = null">取消</NButton>
      </div>
      <div class="comment-input-row">
        <NInput
          v-model:value="content"
          type="textarea"
          :autosize="{ minRows: 2, maxRows: 4 }"
          :maxlength="1000"
          show-count
          placeholder="写下你的评论（纯文本，1000 字以内）"
        />
        <NButton type="primary" size="small" :loading="submitting" :disabled="!content.trim()" @click="onSend">
          发送
        </NButton>
      </div>
    </div>
    <div v-else class="answer-banner answer-banner--muted">
      <span>问题已关闭，评论已锁定。</span>
    </div>

    <NSpin :show="loading">
      <div v-if="comments.length" class="comment-list">
        <div v-for="comment in comments" :key="comment.id" class="comment-row">
          <span class="answer-avatar comment-avatar">{{ initial(comment.authorName) }}</span>
          <div class="comment-main">
            <div class="comment-head">
              <span class="comment-author">{{ comment.authorName || '匿名用户' }}</span>
              <span v-if="comment.replyToName" class="comment-reply-to">回复 @{{ comment.replyToName }}</span>
              <span class="answer-meta">· {{ relativeTime(comment.createTime) }}</span>
            </div>
            <div class="comment-content">{{ comment.content }}</div>
            <div class="comment-actions">
              <button type="button" class="comment-action" @click="setReply(comment)">回复</button>
              <NPopconfirm v-if="canDelete(comment)" @positive-click="onDelete(comment)">
                <template #trigger>
                  <button type="button" class="comment-action comment-action--danger">删除</button>
                </template>
                确定删除这条评论？
              </NPopconfirm>
            </div>
          </div>
        </div>
        <div v-if="hasMore" class="comment-more">
          <NButton size="tiny" quaternary :loading="loadingMore" @click="loadMore">
            加载更多评论（{{ total - comments.length }}）
          </NButton>
        </div>
      </div>
      <div v-else-if="!loading" class="comment-empty">还没有评论，来说两句。</div>
    </NSpin>
  </div>
</template>

<style scoped>
.comment-section {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed var(--divider-base);
}
.reply-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  padding: 2px 10px;
  border-radius: 999px;
  background: rgb(var(--primary-color) / 0.08);
  font-size: 12px;
  color: rgb(var(--primary-color));
}
.comment-input-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}
.comment-input-row :deep(.n-input) {
  flex: 1 1 auto;
}
.comment-list {
  display: flex;
  flex-direction: column;
  margin-top: 12px;
}
.comment-row {
  display: flex;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--divider-soft);
}
.comment-row:last-of-type {
  border-bottom: 0;
}
.comment-avatar {
  margin-top: 1px;
}
.comment-main {
  flex: 1 1 auto;
  min-width: 0;
}
.comment-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
}
.comment-author {
  font-weight: 600;
  color: var(--text-1);
}
.comment-reply-to {
  color: rgb(var(--primary-color));
}
.comment-content {
  margin-top: 3px;
  font-size: 13px;
  line-height: 1.65;
  color: var(--text-1);
  white-space: pre-wrap;
  word-break: break-word;
}
.comment-actions {
  display: flex;
  gap: 12px;
  margin-top: 4px;
}
.comment-action {
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 12px;
  color: var(--text-3);
  cursor: pointer;
}
.comment-action:hover {
  color: rgb(var(--primary-color));
}
.comment-action--danger:hover {
  color: var(--answer-danger);
}
.comment-more {
  padding-top: 10px;
  text-align: center;
}
.comment-empty {
  padding: 16px 0 6px;
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
}
</style>
