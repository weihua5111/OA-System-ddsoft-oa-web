<script setup lang="ts">
/**
 * 任务评论组件
 * @author chenweihua
 * @description 任务评论列表和发布评论
 */
import { ref, reactive, onMounted } from 'vue';
import {
  NCard,
  NInput,
  NButton,
  NIcon,
  NSpace,
  NAvatar,
  NEmpty,
  NSpin,
  NUpload,
  NList,
  NListItem,
  useMessage
} from 'naive-ui';
import { Icon } from '@iconify/vue';;
import { UploadCustomRequestOptions } from 'naive-ui';
import {
  fetchTaskCommentList,
  fetchTaskAddComment,
  fetchTaskCommentLike,
  type TaskComment,
  type TaskFile
} from '../api';

const props = defineProps<{
  taskId: string;
}>();

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const submitting = ref(false);
const commentList = ref<TaskComment[]>([]);
const fileList = ref<any[]>([]);

// 评论表单
const commentForm = reactive({
  content: '',
  replyTo: null as TaskComment | null,
  replyContent: ''
});

// 加载评论列表
async function loadComments() {
  loading.value = true;
  try {
    const res = await fetchTaskCommentList({ orderId: props.taskId, pageSize: 100 });
    commentList.value = res;
  } catch (error) {
    message.error('加载评论失败');
  } finally {
    loading.value = false;
  }
}

// 提交评论
async function handleSubmit() {
  if (!commentForm.content.trim()) {
    message.error('请输入评论内容');
    return;
  }

  submitting.value = true;
  try {
    const dataFileList: TaskFile[] = fileList.value.map(f => ({
      id: f.id || '',
      fileName: f.name,
      filePath: f.response?.data?.filePath || f.filePath || ''
    }));

    await fetchTaskAddComment({
      orderId: props.taskId,
      comment: commentForm.content,
      parentId: commentForm.replyTo?.id,
      replyerId: commentForm.replyTo?.user?.id,
      dataFileList,
      contentUrl: '/oa/task/detail?taskId=',
      appContentUrl: '/app/index.html#/oa/task/detail?taskId='
    });

    message.success('评论成功');
    commentForm.content = '';
    commentForm.replyTo = null;
    commentForm.replyContent = '';
    fileList.value = [];
    loadComments();
    emit('refresh');
  } catch (error) {
    message.error('评论失败');
  } finally {
    submitting.value = false;
  }
}

// 回复评论
function handleReply(comment: TaskComment) {
  commentForm.replyTo = comment;
  commentForm.replyContent = '';
}

// 取消回复
function cancelReply() {
  commentForm.replyTo = null;
  commentForm.replyContent = '';
}

// 点赞
async function handleLike(comment: TaskComment) {
  try {
    await fetchTaskCommentLike(comment.id);
    loadComments();
    emit('refresh');
  } catch (error) {
    message.error('点赞失败');
  }
}

// 自定义上传
async function customRequest({ file, onFinish, onError }: UploadCustomRequestOptions) {
  try {
    // 这里应该调用实际上传接口
    // const res = await fetchUploadFile(file.file as File);
    // onFinish();
    message.info('文件上传功能待实现');
    onError();
  } catch (error) {
    onError();
  }
}

// 初始化
onMounted(() => {
  loadComments();
});
</script>

<template>
  <div class="task-comment">
    <!-- 发布评论 -->
    <div class="comment-form">
      <div class="comment-input-wrapper">
        <NInput
          v-model:value="commentForm.content"
          type="textarea"
          :rows="3"
          placeholder="发表你的看法..."
        />
        
        <!-- 回复提示 -->
        <div v-if="commentForm.replyTo" class="reply-hint">
          <span>回复 @{{ commentForm.replyTo.user?.name }}:</span>
          <NButton text @click="cancelReply">取消回复</NButton>
        </div>
        
        <div class="comment-actions">
          <NSpace>
            <NUpload
              v-model:file-list="fileList"
              :custom-request="customRequest"
              multiple
              show-file-list
            >
              <NButton size="small">附件</NButton>
            </NUpload>
          </NSpace>
          <NButton
            type="primary"
            :loading="submitting"
            @click="handleSubmit"
          >
            发表评论
          </NButton>
        </div>
      </div>
    </div>

    <!-- 评论列表 -->
    <NSpin :show="loading">
      <NEmpty v-if="commentList.length === 0" description="暂无评论" />
      
      <NList v-else class="comment-list">
        <NListItem v-for="comment in commentList" :key="comment.id">
          <div class="comment-item">
            <NAvatar
              :src="comment.user?.photo"
              :size="36"
              round
              fallback-src="https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg"
            />
            
            <div class="comment-content">
              <div class="comment-header">
                <span class="comment-author">{{ comment.user?.name }}</span>
                <span class="comment-time">{{ comment.createDate }}</span>
              </div>
              
              <div class="comment-body">
                <div v-if="comment.parentId" class="reply-to">
                  回复 @{{ comment.replyerName }}:
                </div>
                <div class="comment-text" v-html="comment.comment"></div>
              </div>
              
              <!-- 附件 -->
              <div v-if="comment.dataFileList?.length" class="comment-files">
                <a
                  v-for="file in comment.dataFileList"
                  :key="file.id"
                  :href="file.filePath"
                  target="_blank"
                  class="file-item"
                >
                  {{ file.fileName }}
                </a>
              </div>
              
              <!-- 操作 -->
              <div class="comment-footer">
                <NSpace>
                  <NButton text @click="handleLike(comment)">
                    <template #icon>
                      <NIcon aria-hidden="true">
                        <HeartOutline v-if="false" />
                        <HeartOutline v-else />
                      </NIcon>
                    </template>
                    {{ comment.likeNum || 0 }}
                  </NButton>
                  <NButton text @click="handleReply(comment)">
                    <template #icon><Icon icon="ion:-chatbubble-ellipses-outline" aria-hidden="true" /></template>
                    回复
                  </NButton>
                </NSpace>
              </div>
              
              <!-- 子评论 -->
              <div v-if="comment.children?.length" class="comment-children">
                <div
                  v-for="child in comment.children"
                  :key="child.id"
                  class="comment-child"
                >
                  <NAvatar
                    :src="child.user?.photo"
                    :size="28"
                    round
                    fallback-src="https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg"
                  />
                  <div class="child-content">
                    <div class="child-header">
                      <span class="child-author">{{ child.user?.name }}</span>
                      <span v-if="child.replyerName" class="reply-tag">回复 @{{ child.replyerName }}</span>
                      <span class="child-time">{{ child.createDate }}</span>
                    </div>
                    <div class="child-text" v-html="child.comment"></div>
                    <div class="child-actions">
                      <NButton text size="tiny" @click="handleLike(child)">
                        {{ child.likeNum || 0 }}
                      </NButton>
                      <NButton text size="tiny" @click="handleReply(child)">
                        回复
                      </NButton>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </NListItem>
      </NList>
    </NSpin>
  </div>
</template>

<style scoped>
.task-comment {
  padding: 16px 0;
}

.comment-form {
  margin-bottom: 24px;
}

.comment-input-wrapper {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.reply-hint {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  font-size: 13px;
  color: #666;
}

.comment-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.comment-list {
  background: transparent;
}

.comment-item {
  display: flex;
  gap: 12px;
}

.comment-content {
  flex: 1;
  min-width: 0;
}

.comment-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.comment-author {
  font-weight: 500;
  color: #333;
}

.comment-time {
  font-size: 12px;
  color: #999;
}

.comment-body {
  margin-bottom: 8px;
}

.reply-to {
  font-size: 13px;
  color: #1890ff;
  margin-bottom: 4px;
}

.comment-text {
  color: #333;
  line-height: 1.6;
  word-break: break-all;
}

.comment-files {
  margin: 8px 0;
}

.file-item {
  display: inline-block;
  margin-right: 12px;
  color: #1890ff;
  text-decoration: none;
  font-size: 13px;
}

.comment-footer {
  margin-top: 8px;
}

.comment-children {
  margin-top: 16px;
  padding-left: 16px;
  border-left: 2px solid #f0f0f0;
}

.comment-child {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.child-content {
  flex: 1;
}

.child-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
  font-size: 13px;
}

.child-author {
  font-weight: 500;
}

.reply-tag {
  color: #1890ff;
  font-size: 12px;
}

.child-time {
  color: #999;
  font-size: 12px;
}

.child-text {
  color: #333;
  line-height: 1.5;
  word-break: break-all;
}

.child-actions {
  margin-top: 4px;
}
</style>
