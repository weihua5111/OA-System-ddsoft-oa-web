<script setup lang="ts">
// 20261126-chenweihua：评论区——targetType/targetId 通用（问题/回答共用）；
// 纯文本输入 + 发送；平铺列表（replyToName 显示「回复 @xxx」）；删除仅作者/管理员。
import { computed, onMounted, ref } from 'vue';
import { useMessage } from 'naive-ui';
import { useAuthStore } from '@/store/modules/auth';
import type { CommentTargetType, CommentVO } from '@/types/api/answer';
import { fetchCommentList, fetchDeleteComment, fetchPublishComment } from '../demo/source';

const props = defineProps<{
  targetType: CommentTargetType;
  targetId: string;
  disabled?: boolean;
}>();

defineOptions({ name: 'CommentSection' });

const message = useMessage();
const authStore = useAuthStore();

/** ID 恒 string：userId 可能以 number 承载，统一 toString 后比对（与 community 详情同口径） */
const currentUserId = computed(() => authStore.userInfo.user?.userId?.toString() ?? '');
// 后端评论删除取 LoginHelper.isSuperAdmin()，前端仅认 superadmin 保持同口径
const isAdmin = computed(() => {
  const roles = authStore.userInfo.roles ?? [];
  return roles.includes('superadmin');
});

/* ==================== 列表与分页 ==================== */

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

/* ==================== 发送（纯文本）与回复目标 ==================== */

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

/* ==================== 删除（仅作者/管理员） ==================== */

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
    <div v-if="replyTo" class="reply-chip">
      回复 @{{ replyTo.authorName || '匿名用户' }}
      <NButton text size="tiny" @click="replyTo = null">取消</NButton>
    </div>
    <div v-if="!disabled" class="comment-input">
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
    <NAlert v-else type="default" :bordered="false">问题已关闭，评论已锁定</NAlert>

    <NSpin :show="loading">
      <div v-if="comments.length" class="comment-list">
        <div v-for="comment in comments" :key="comment.id" class="comment-row">
          <div class="comment-head">
            <span class="comment-author">{{ comment.authorName || '匿名用户' }}</span>
            <span v-if="comment.replyToName" class="comment-reply-to">回复 @{{ comment.replyToName }}</span>
            <span class="comment-time">{{ comment.createTime }}</span>
          </div>
          <div class="comment-content">{{ comment.content }}</div>
          <div class="comment-actions">
            <NButton text size="tiny" @click="setReply(comment)">回复</NButton>
            <NPopconfirm v-if="canDelete(comment)" @positive-click="onDelete(comment)">
              <template #trigger>
                <NButton text size="tiny" type="error">删除</NButton>
              </template>
              确定删除这条评论？
            </NPopconfirm>
          </div>
        </div>
        <div v-if="hasMore" class="comment-more">
          <NButton size="tiny" :loading="loadingMore" @click="loadMore">加载更多评论</NButton>
        </div>
      </div>
      <div v-else-if="!loading" class="comment-empty">还没有评论</div>
    </NSpin>
  </div>
</template>

<style scoped>
.comment-section {
  margin-top: 10px;
}
.reply-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  padding: 2px 8px;
  border-radius: 4px;
  background: rgba(128, 128, 128, 0.12);
  font-size: 12px;
}
.comment-input {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}
.comment-input :deep(.n-input) {
  flex: 1 1 auto;
}
.comment-list {
  display: flex;
  flex-direction: column;
  margin-top: 10px;
}
.comment-row {
  padding: 8px 0;
  border-bottom: 1px solid rgba(128, 128, 128, 0.15);
}
.comment-row:last-of-type {
  border-bottom: 0;
}
.comment-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
}
.comment-author {
  font-weight: 600;
}
.comment-reply-to {
  color: var(--primary-color, #18a058);
}
.comment-time {
  opacity: 0.55;
}
.comment-content {
  margin-top: 4px;
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}
.comment-actions {
  display: flex;
  gap: 12px;
  margin-top: 4px;
}
.comment-more {
  padding-top: 8px;
  text-align: center;
}
.comment-empty {
  padding: 12px 0;
  font-size: 12px;
  opacity: 0.55;
  text-align: center;
}
</style>
