<script setup lang="ts">
/**
 * 评论面板组件
 * ProjectManagement 模块
 * 
 * 功能说明：
 * 1. 评论列表展示
 * 2. 发表评论
 * 3. 回复评论
 * 4. 点赞功能
 * 迁移自 旧tr/src/views/projectManagement/comment.vue
 */
import { ref, onMounted, computed, h } from 'vue';
import {
  NCard,
  NButton,
  NIcon,
  NAvatar,
  NInput,
  NSpace,
  NEmpty,
  NSpin,
  useMessage,
  NUpload,
  NComment,
  NList,
  NListItem,
  NPopover,
  NTag
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
;
import {
  addComment,
  addLike,
  delLike,
  isLike,
  getProjectDetails
} from '../api';
import type { ProjectComment } from '../types';

interface Props {
  /** 项目ID */
  projectId: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();

// ========== 状态定义 ==========

/** 加载状态 */
const loading = ref(false);

/** 评论列表 */
const commentList = ref<ProjectComment[]>([]);

/** 当前评论内容 */
const commentContent = ref('');

/** 回复内容 */
const replyContent = ref('');

/** 当前回复的评论 */
const replyingTo = ref<string | null>(null);

/** 回复输入框显示 */
const showReplyInput = ref<Record<string, boolean>>({});

/** 用户信息 */
const userInfo = ref<any>({
  id: 1,
  name: '当前用户',
  photo: '/image/touxiang.svg'
});

/** 上传文件列表 */
const fileList = ref<UploadFileInfo[]>([]);

// ========== 函数定义 ==========

/** 加载评论列表 */
async function loadComments() {
  loading.value = true;
  try {
    const res = await getProjectDetails({ id: props.projectId });
    if (res.data?.oaProjectCommentListT) {
      commentList.value = res.data.oaProjectCommentListT;
    }
  } catch (error) {
    console.error('加载评论失败:', error);
  } finally {
    loading.value = false;
  }
}

/** 发表评论 */
async function handleSubmitComment() {
  if (!commentContent.value.trim()) {
    message.warning('请输入评论内容');
    return;
  }
  
  try {
    await addComment({
      userId: userInfo.value.id,
      projectId: props.projectId,
      comment: commentContent.value,
      commentType: '1',
      projectType: '1'
    });
    message.success('评论成功');
    commentContent.value = '';
    fileList.value = [];
    loadComments();
    emit('refresh');
  } catch (error) {
    message.error('评论失败');
  }
}

/** 显示回复输入框 */
function showReply(commentId: string) {
  showReplyInput.value[commentId] = true;
  replyingTo.value = commentId;
}

/** 隐藏回复输入框 */
function hideReply(commentId: string) {
  showReplyInput.value[commentId] = false;
  replyingTo.value = null;
  replyContent.value = '';
}

/** 提交回复 */
async function handleSubmitReply(comment: ProjectComment) {
  if (!replyContent.value.trim()) {
    message.warning('请输入回复内容');
    return;
  }
  
  try {
    await addComment({
      userId: userInfo.value.id,
      projectId: props.projectId,
      comment: replyContent.value,
      commentType: '1',
      projectType: '1',
      parentId: comment.id
    });
    message.success('回复成功');
    replyContent.value = '';
    hideReply(comment.id!);
    loadComments();
    emit('refresh');
  } catch (error) {
    message.error('回复失败');
  }
}

/** 点赞 */
async function handleLike(comment: ProjectComment) {
  try {
    if (comment.like) {
      await delLike({
        userId: userInfo.value.id,
        orderId: comment.id!
      });
    } else {
      await addLike({
        userId: userInfo.value.id,
        id: comment.id!,
        likeCount: (comment.likeCount || 0) + 1
      });
    }
    loadComments();
    emit('refresh');
  } catch (error) {
    message.error('操作失败');
  }
}

/** 获取头像URL */
function getAvatarUrl(image?: string): string {
  if (!image) return '/image/touxiang.svg';
  return image.startsWith('/') ? `/api${image}` : image;
}

/** 时间格式化 */
function formatTime(dateStr?: string): string {
  if (!dateStr) return '';
  return dateStr.substring(0, 19);
}

// ========== 生命周期 ==========

onMounted(() => {
  loadComments();
});
</script>

<template>
  <div class="comment-panel">
    <NCard :bordered="false" class="comment-card">
      <!-- 标题 -->
      <template #header>
        <div class="card-title">
          最新评论
          <NTag round size="small">{{ commentList.length }}</NTag>
        </div>
      </template>
      
      <!-- 发布评论 -->
      <div class="comment-form">
        <div class="comment-input-wrapper">
          <NAvatar :src="userInfo.photo" round />
          <NInput
            v-model:value="commentContent"
            type="textarea"
            placeholder="发表评论..."
            :rows="3"
            style="flex: 1;"
          />
        </div>
        <div class="comment-actions">
          <NUpload
            v-model:file-list="fileList"
            multiple
            :max="5"
            :show-file-list="false"
          >
            <NButton size="small" quaternary>添加附件</NButton>
          </NUpload>
          <NButton type="primary" @click="handleSubmitComment">发表评论</NButton>
        </div>
      </div>
      
      <NDivider />
      
      <!-- 评论列表 -->
      <NSpin :show="loading">
        <NEmpty v-if="!loading && commentList.length === 0" description="暂无评论" />
        
        <div v-else class="comment-list">
          <div v-for="comment in commentList" :key="comment.id" class="comment-item">
            <!-- 主评论 -->
            <div class="main-comment">
              <NAvatar :src="getAvatarUrl(comment.userImage)" round size="large" />
              <div class="comment-content">
                <div class="comment-header">
                  <span class="comment-author">{{ comment.userName }}</span>
                  <span class="comment-time">{{ formatTime(comment.createDate) }}</span>
                </div>
                <div class="comment-body" v-html="comment.comment"></div>
                
                <!-- 操作按钮 -->
                <div class="comment-actions-row">
                  <NButton text @click="handleLike(comment)">
                    <template #icon>
                      <NIcon :component="comment.like ? Heart : HeartOutline" aria-hidden="true" />
                    </template>
                    {{ comment.likeCount || 0 }}
                  </NButton>
                  <NButton text @click="showReply(comment.id!)">
                    <template #icon>
                      <NIcon :component="ChatboxEllipsesOutline" aria-hidden="true" />
                    </template>
                    回复
                  </NButton>
                </div>
                
                <!-- 回复输入框 -->
                <div v-if="showReplyInput[comment.id!]" class="reply-form">
                  <NInput
                    v-model:value="replyContent"
                    type="textarea"
                    placeholder="输入回复..."
                    :rows="2"
                  />
                  <NSpace>
                    <NButton size="small" @click="hideReply(comment.id!)">取消</NButton>
                    <NButton type="primary" size="small" @click="handleSubmitReply(comment)">回复</NButton>
                  </NSpace>
                </div>
                
                <!-- 子评论 -->
                <div v-if="comment.children?.length" class="children-comments">
                  <div v-for="child in comment.children" :key="child.id" class="child-comment">
                    <NAvatar :src="getAvatarUrl(child.userImage)" round size="small" />
                    <div class="child-content">
                      <div class="comment-header">
                        <span class="comment-author">{{ child.userName }}</span>
                        <span v-if="child.replyerName">回复 {{ child.replyerName }}</span>
                        <span class="comment-time">{{ formatTime(child.createDate) }}</span>
                      </div>
                      <div class="comment-body" v-html="child.comment"></div>
                      <div class="comment-actions-row">
                        <NButton text @click="handleLike(child)">
                          <template #icon>
                            <NIcon :component="child.like ? Heart : HeartOutline" aria-hidden="true" />
                          </template>
                          {{ child.likeCount || 0 }}
                        </NButton>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.comment-panel {
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
}

.comment-card {
  border-radius: 12px;
}

.card-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
}

.comment-form {
  margin-bottom: 16px;
}

.comment-input-wrapper {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.comment-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
}

.comment-list {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.comment-item {
  border-bottom: 1px solid #f0f0f0;
  padding-bottom: 16px;
}

.comment-item:last-child {
  border-bottom: none;
}

.main-comment {
  display: flex;
  gap: 12px;
}

.comment-content {
  flex: 1;
}

.comment-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.comment-author {
  font-weight: 600;
  color: #333;
}

.comment-time {
  font-size: 12px;
  color: #999;
}

.comment-body {
  line-height: 1.8;
  color: #333;
  word-break: break-all;
}

.comment-actions-row {
  display: flex;
  gap: 16px;
  margin-top: 8px;
}

.reply-form {
  margin-top: 12px;
  padding: 12px;
  background: #f9f9f9;
  border-radius: 8px;
}

.children-comments {
  margin-top: 16px;
  padding-left: 20px;
  border-left: 2px solid #e8e8e8;
}

.child-comment {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.child-content {
  flex: 1;
}

:deep(.n-divider) {
  margin: 16px 0;
}
</style>
