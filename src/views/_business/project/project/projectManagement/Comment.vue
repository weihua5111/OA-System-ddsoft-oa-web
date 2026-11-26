<script setup lang="ts">
/**
 * 项目评论组件
 * 从 Vue 2 + Ant Design Vue 迁移到 Vue 3 + Naive UI + TypeScript
 */
import { h, onMounted, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NEmpty,
  NIcon,
  NInput,
  NList,
  NListItem,
  NSpace,
  NThing,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { AddOutline, ThumbsUpOutline } from '@vicons/ionicons5';
import { useAuthStore } from '@/store/modules/auth';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import { addComment, addLike, deleteLike, fetchCommentList } from './api';
import type { ProjectComment } from './types';
import CommentChildren from './CommentChildren.vue';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
const props = defineProps<{
  projectId: string;
}>();

const emit = defineEmits<{
  (e: 'getLog'): void;
  (e: 'getSpin', value: boolean): void;
}>();

const message = useMessage();
const authStore = useAuthStore();

// 评论列表
const commentList = ref<ProjectComment[]>([]);

// 评论内容
const commentText = ref('');

// 回复内容
const replyText = ref('');

// 附件列表
const fileList = ref<UploadFileInfo[]>([]);

// 回复弹窗状态
const replyVisible = ref(false);
const currentReplyId = ref<string | null>(null);

// 当前用户
const currentUserId = computed(() => authStore.userInfo.user?.userId || '');
const currentUserPhoto = computed(() => authStore.userInfo.user?.avatar || '');
const currentUserName = computed(() => authStore.userInfo.user?.name || authStore.userInfo.user?.username || '');

// API基础路径
const baseImgUrl = '/api';

// 加载评论
async function loadComments() {
  try {
    const res = await fetchCommentList({ id: props.projectId });
    if (res.data) {
      commentList.value = res.data;
    }
  } catch (error) {
    console.error('加载评论失败:', error);
  }
}

// 发布评论
async function handlePublishComment() {
  if (!commentText.value.trim()) {
    message.warning('请输入评论内容');
    return;
  }

  try {
    const fileData = fileList.value
      .filter(f => f.status === 'finished')
      .map(f => ({
        fileName: f.name,
        filePath: (f as any).response?.data?.relativeUrl || ''
      }));

    await addComment({
      userId: currentUserId.value,
      projectId: props.projectId,
      comment: commentText.value,
      commentType: '1',
      projectType: '1',
      dataFileList: fileData
    });

    message.success('评论成功');
    commentText.value = '';
    fileList.value = [];
    emit('getSpin', true);
    await loadComments();
    emit('getLog');
  } catch (error) {
    console.error('评论失败:', error);
    message.error('评论失败');
  }
}

// 点赞
async function handleLike(comment: ProjectComment) {
  try {
    if (comment.like) {
      // 取消点赞
      await deleteLike({ userId: currentUserId.value, orderId: comment.id });
    } else {
      // 添加点赞
      await addLike({
        userId: currentUserId.value,
        id: comment.id,
        likeCount: (comment.likeCount || 0) + 1
      });
    }
    emit('getSpin', true);
    await loadComments();
  } catch (error) {
    console.error('操作失败:', error);
    message.error('操作失败');
  }
}

// 显示回复输入框
function showReplyInput(comment: ProjectComment) {
  currentReplyId.value = comment.id;
  replyVisible.value = true;
  replyText.value = '';
}

// 提交回复
async function handleSubmitReply() {
  if (!replyText.value.trim()) {
    message.warning('请输入回复内容');
    return;
  }

  try {
    await addComment({
      userId: currentUserId.value,
      projectId: props.projectId,
      comment: replyText.value,
      commentType: '1',
      projectType: '1',
      parentId: currentReplyId.value || undefined
    });

    message.success('回复成功');
    replyText.value = '';
    replyVisible.value = false;
    currentReplyId.value = null;
    emit('getSpin', true);
    await loadComments();
    emit('getLog');
  } catch (error) {
    console.error('回复失败:', error);
    message.error('回复失败');
  }
}

// 取消回复
function cancelReply() {
  replyVisible.value = false;
  currentReplyId.value = null;
  replyText.value = '';
}

// 格式化时间
function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  return dateStr;
}

onMounted(() => {
  loadComments();
});
</script>

<template>
  <div class="project-comment">
    <NCard title="最新评论" :bordered="false" style="border-radius: 12px">
      <!-- 发布评论 -->
      <div class="comment-input">
        <NAvatar :src="currentUserPhoto" :size="40" round />
        <NInput v-model:value="commentText" type="textarea" placeholder="发表评论..." :rows="3" style="flex: 1" />
      </div>

      <div class="comment-actions">
        <NUpload
          action="/api/admin/FileUploadServer/uploadFile"
          :before-upload="({ file }) => beforeUploadGuard(file)"
          :data="{ direName: 'project' }"
          :file-list="fileList"
          multiple
          @update:file-list="list => (fileList = list)"
        >
          <NButton quaternary size="small">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            附件
          </NButton>
        </NUpload>

        <NButton type="primary" size="small" @click="handlePublishComment">发表</NButton>
      </div>

      <NDivider />

      <!-- 评论列表 -->
      <div class="comment-list">
        <NEmpty v-if="commentList.length === 0" description="暂无评论" />

        <div v-for="comment in commentList" :key="comment.id" class="comment-item">
          <!-- NComment 在 naive-ui 2.45 不存在，改用 NThing 还原头像+作者+内容+点赞/回复操作的评论样式 -->
          <NThing :title="comment.userName" :description="formatDate(comment.createDate)">
            <template #avatar>
              <NAvatar :src="baseImgUrl + comment.userImage" :size="40" round />
            </template>
            <template #action>
              <span
                class="action-btn"
                role="button"
                tabindex="0"
                @click="handleLike(comment)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NIcon
                  :component="ThumbsUpOutline"
                  :style="{ color: comment.like ? '#1890ff' : '#999' }"
                  aria-hidden="true"
                />
                {{ comment.likeCount || 0 }}
              </span>
              <span
                class="action-btn"
                role="button"
                tabindex="0"
                @click="showReplyInput(comment)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                回复
              </span>
            </template>

            <template #default>
              <div class="comment-content" v-html="sanitizeRichTextHtml(comment.comment)"></div>

              <!-- 附件 -->
              <div v-if="comment.dataFileList?.length" class="comment-files">
                <a
                  v-for="file in comment.dataFileList"
                  :key="file.id"
                  :href="baseImgUrl + file.filePath"
                  target="_blank"
                  class="file-link"
                >
                  {{ file.fileName }}
                </a>
              </div>

              <!-- 回复列表（必须放在 #default 插槽内，否则 NThing 已有具名默认插槽时会丢弃这些子节点） -->
              <div v-if="comment.children && comment.children.length > 0" class="reply-list">
                <CommentChildren
                  v-for="reply in comment.children"
                  :key="reply.id"
                  :data="reply"
                  :parent="comment"
                  @reply="showReplyInput"
                  @like="handleLike"
                />
              </div>

              <!-- 回复输入框 -->
              <div v-if="currentReplyId === comment.id" class="reply-input">
                <NInput v-model:value="replyText" type="textarea" placeholder="输入回复..." :rows="2" />
                <div class="reply-actions">
                  <NButton size="small" @click="cancelReply">取消</NButton>
                  <NButton type="primary" size="small" @click="handleSubmitReply">回复</NButton>
                </div>
              </div>
            </template>
          </NThing>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.project-comment {
  margin-top: 16px;
}

.comment-input {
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
  margin-top: 16px;
}

.comment-item {
  margin-bottom: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
}

.comment-item:last-child {
  border-bottom: none;
}

.comment-content {
  margin: 8px 0;
  line-height: 1.6;
}

.comment-files {
  margin-top: 8px;
}

.file-link {
  display: inline-block;
  margin-right: 12px;
  color: rgb(var(--primary-color));
  font-size: 13px;
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-right: 12px;
  cursor: pointer;
  color: var(--text-2);
  font-size: 13px;
}

.action-btn:hover {
  color: rgb(var(--primary-color));
}

.reply-list {
  margin-top: 12px;
  margin-left: 24px;
  padding-left: 16px;
  border-left: 2px solid var(--line-color);
}

.reply-input {
  margin-top: 12px;
  margin-left: 24px;
}

.reply-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}

:deep(.n-card) {
  border-radius: 12px;
}
</style>
