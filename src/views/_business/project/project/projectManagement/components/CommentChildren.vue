<script setup lang="ts">
/**
 * 评论子组件
 * 用于展示嵌套回复的评论列表
 * 
 * 功能说明：
 * 1. 评论列表展示
 * 2. 嵌套回复
 * 3. 点赞功能
 * 4. 评论操作
 */
import { ref, computed } from 'vue';
import {
  NAvatar,
  NButton,
  NInput,
  NIcon,
  NSpace,
  NEmpty,
  NSpin,
  useMessage
} from 'naive-ui';
;
import type { CommentItem } from '../types';
import { fetchProjectCommentList, addProjectComment, likeProjectComment } from '../api';

interface Props {
  /** 项目ID */
  projectId?: string;
  /** 是否加载中 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  projectId: '',
  loading: false
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();

/** 评论列表 */
const commentList = ref<CommentItem[]>([]);

/** 本地加载状态 */
const localLoading = ref(false);

/** 新评论内容 */
const newComment = ref('');

/** 回复目标 */
const replyingTo = ref<{ id: string; name: string } | null>(null);

/** 回复内容 */
const replyContent = ref('');

/** 格式化时间 */
function formatTime(timeStr?: string): string {
  if (!timeStr) return '';
  const date = new Date(timeStr);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes}分钟前`;
  if (hours < 24) return `${hours}小时前`;
  if (days < 7) return `${days}天前`;
  
  return timeStr.substring(0, 10);
}

/** 获取用户头像 */
function getAvatar(user?: { photo?: string }): string {
  return user?.photo || '/image/touxiang.svg';
}

/** 加载评论列表 */
async function loadComments() {
  if (!props.projectId) return;
  
  localLoading.value = true;
  
  try {
    const res = await fetchProjectCommentList(props.projectId);
    if (res?.code === '0') {
      commentList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载评论失败:', error);
    message.error('加载评论失败');
  } finally {
    localLoading.value = false;
  }
}

/** 提交评论 */
async function submitComment() {
  if (!newComment.value.trim()) {
    message.warning('请输入评论内容');
    return;
  }
  
  try {
    await addProjectComment({
      projectId: props.projectId,
      content: newComment.value.trim()
    });
    message.success('评论成功');
    newComment.value = '';
    await loadComments();
    emit('refresh');
  } catch (error) {
    console.error('评论失败:', error);
    message.error('评论失败');
  }
}

/** 提交回复 */
async function submitReply() {
  if (!replyContent.value.trim()) {
    message.warning('请输入回复内容');
    return;
  }
  
  try {
    await addProjectComment({
      projectId: props.projectId,
      content: replyContent.value.trim(),
      parentId: replyingTo.value?.id
    });
    message.success('回复成功');
    replyContent.value = '';
    replyingTo.value = null;
    await loadComments();
    emit('refresh');
  } catch (error) {
    console.error('回复失败:', error);
    message.error('回复失败');
  }
}

/** 点赞评论 */
async function handleLike(comment: CommentItem) {
  try {
    await likeProjectComment(comment.id);
    comment.isLiked = !comment.isLiked;
    comment.likeCount = (comment.likeCount || 0) + (comment.isLiked ? 1 : -1);
  } catch (error) {
    console.error('点赞失败:', error);
    message.error('点赞失败');
  }
}

/** 显示回复输入框 */
function showReplyInput(comment: CommentItem) {
  replyingTo.value = {
    id: comment.id,
    name: comment.createUser?.name || '用户'
  };
}

/** 取消回复 */
function cancelReply() {
  replyingTo.value = null;
  replyContent.value = '';
}

/** 暴露方法 */
defineExpose({
  reload: loadComments
});
</script>

<template>
  <div class="comment-children">
    <!-- 评论输入 -->
    <div class="comment-input">
      <NAvatar :size="36" round src="/image/touxiang.svg" />
      <div class="input-wrapper">
        <NInput
          v-model:value="newComment"
          type="textarea"
          placeholder="发表你的评论..."
          :autosize="{ minRows: 2, maxRows: 4 }"
        />
        <div class="input-actions">
          <NButton
            type="primary"
            size="small"
            :disabled="!newComment.trim()"
            @click="submitComment"
          >
            <template #icon>
              <NIcon :component="SendOutline" aria-hidden="true" />
            </template>
            发布
          </NButton>
        </div>
      </div>
    </div>

    <!-- 回复输入框 -->
    <div v-if="replyingTo" class="reply-input">
      <div class="reply-header">
        <span>回复 @{{ replyingTo.name }}</span>
        <NButton size="tiny" quaternary @click="cancelReply">取消</NButton>
      </div>
      <NInput
        v-model:value="replyContent"
        type="textarea"
        placeholder="请输入回复内容..."
        :autosize="{ minRows: 2, maxRows: 4 }"
      />
      <div class="input-actions">
        <NButton
          type="primary"
          size="small"
          :disabled="!replyContent.trim()"
          @click="submitReply"
        >
          <template #icon>
            <NIcon :component="SendOutline" aria-hidden="true" />
          </template>
          回复
        </NButton>
      </div>
    </div>

    <!-- 评论列表 -->
    <NSpin :show="localLoading || loading">
      <div v-if="commentList.length === 0 && !localLoading" class="comment-empty">
        <NEmpty description="暂无评论，来说两句吧" />
      </div>

      <div v-else class="comment-list">
        <div
          v-for="comment in commentList"
          :key="comment.id"
          class="comment-item"
        >
          <!-- 主评论 -->
          <div class="comment-main">
            <NAvatar
              :size="40"
              round
              :src="getAvatar(comment.createUser)"
            />
            <div class="comment-content">
              <div class="comment-header">
                <span class="comment-author">{{ comment.createUser?.name || '匿名用户' }}</span>
                <span class="comment-time">{{ formatTime(comment.createTime) }}</span>
              </div>
              <div class="comment-body">{{ comment.content }}</div>
              <div class="comment-actions">
                <NButton
                  size="tiny"
                  quaternary
                  :type="comment.isLiked ? 'error' : 'default'"
                  @click="handleLike(comment)"
                >
                  <template #icon>
                    <NIcon :component="comment.isLiked ? Heart : HeartOutline" aria-hidden="true" />
                  </template>
                  {{ comment.likeCount || 0 }}
                </NButton>
                <NButton
                  size="tiny"
                  quaternary
                  @click="showReplyInput(comment)"
                >
                  <template #icon>
                    <NIcon :component="ChatboxEllipsesOutline" aria-hidden="true" />
                  </template>
                  回复
                </NButton>
              </div>
            </div>
          </div>

          <!-- 子评论 -->
          <div v-if="comment.children && comment.children.length > 0" class="comment-replies">
            <div
              v-for="reply in comment.children"
              :key="reply.id"
              class="reply-item"
            >
              <NAvatar
                :size="32"
                round
                :src="getAvatar(reply.createUser)"
              />
              <div class="reply-content">
                <div class="reply-header">
                  <span class="reply-author">{{ reply.createUser?.name || '匿名用户' }}</span>
                  <span v-if="reply.parentId === comment.id" class="reply-to">@{{ comment.createUser?.name }}</span>
                  <span class="reply-time">{{ formatTime(reply.createTime) }}</span>
                </div>
                <div class="reply-body">{{ reply.content }}</div>
                <div class="reply-actions">
                  <NButton
                    size="tiny"
                    quaternary
                    :type="reply.isLiked ? 'error' : 'default'"
                    @click="handleLike(reply)"
                  >
                    <template #icon>
                      <NIcon :component="reply.isLiked ? Heart : HeartOutline" aria-hidden="true" />
                    </template>
                    {{ reply.likeCount || 0 }}
                  </NButton>
                  <NButton
                    size="tiny"
                    quaternary
                    @click="showReplyInput(comment)"
                  >
                    <template #icon>
                      <NIcon :component="ChatboxEllipsesOutline" aria-hidden="true" />
                    </template>
                    回复
                  </NButton>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.comment-children {
  padding: 16px;
}

.comment-input {
  display: flex;
  gap: 12px;
  margin-bottom: 24px;
}

.input-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.input-actions {
  display: flex;
  justify-content: flex-end;
}

.reply-input {
  margin-left: 52px;
  margin-bottom: 16px;
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;
}

.reply-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  font-size: 13px;
  color: #666;
}

.comment-empty {
  padding: 40px;
  text-align: center;
}

.comment-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.comment-item {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.comment-main {
  display: flex;
  gap: 12px;
}

.comment-content {
  flex: 1;
}

.comment-header,
.reply-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.comment-author,
.reply-author {
  font-weight: 600;
  font-size: 14px;
  color: #333;
}

.comment-time,
.reply-time {
  font-size: 12px;
  color: #999;
}

.reply-to {
  font-size: 12px;
  color: #0088fe;
}

.reply-to::before {
  content: '@';
}

.comment-body,
.reply-body {
  font-size: 14px;
  color: #333;
  line-height: 1.6;
  margin-bottom: 8px;
}

.comment-actions,
.reply-actions {
  display: flex;
  gap: 12px;
}

.comment-replies {
  margin-left: 52px;
  padding-left: 16px;
  border-left: 2px solid #e8e8e8;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.reply-item {
  display: flex;
  gap: 8px;
}

.reply-content {
  flex: 1;
}

.reply-body {
  font-size: 13px;
}
</style>
