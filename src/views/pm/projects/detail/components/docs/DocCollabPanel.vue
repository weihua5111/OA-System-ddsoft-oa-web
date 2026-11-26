<script setup lang="ts">
// 20261127-chenweihua：文档评论/附件区——多态 targetType='document'。
// @提及走 mentions userId 数组（后端去重+排除自己，一人一条通知）；附件 ≤50MB 前端先拦。
import { ref, watch } from 'vue';
import type { UploadCustomRequestOptions } from 'naive-ui';
import { useMessage } from 'naive-ui';
import { AttachOutline, DownloadOutline, RefreshOutline } from '@vicons/ionicons5';
import { pmAttachmentApi, pmCommentApi, pmMetaApi } from '@/service/api/pm';
import { fetchUploadFile } from '@/service/api/system/oss';
import { useAuthStore } from '@/store/modules/auth';
import type { PmAttachment, PmComment } from '@/types/api/pm';
import { MAX_ATTACHMENT_SIZE, downloadOss, formatSize, formatTime } from './doc-utils';

const props = defineProps<{
  projectId: string;
  targetId: string;
}>();

const message = useMessage();
const authStore = useAuthStore();

const comments = ref<PmComment[]>([]);
const attachments = ref<PmAttachment[]>([]);
const commentLoading = ref(false);
const attachLoading = ref(false);
const commentError = ref('');
const attachError = ref('');

const content = ref('');
const mentions = ref<string[]>([]);
const userOptions = ref<{ label: string; value: string }[]>([]);
const userLoading = ref(false);
const posting = ref(false);
const attachUploading = ref(false);

function myId(): string {
  return String(authStore.userInfo.user?.userId ?? '');
}

async function loadComments() {
  commentLoading.value = true;
  commentError.value = '';
  try {
    const data = await pmCommentApi.list('document', props.targetId);
    comments.value = data ?? [];
  } catch {
    commentError.value = '评论加载失败';
  } finally {
    commentLoading.value = false;
  }
}

async function loadAttachments() {
  attachLoading.value = true;
  attachError.value = '';
  try {
    const data = await pmAttachmentApi.list('document', props.targetId);
    attachments.value = data ?? [];
  } catch {
    attachError.value = '附件加载失败';
  } finally {
    attachLoading.value = false;
  }
}

watch(
  () => props.targetId,
  v => {
    if (!v) return;
    content.value = '';
    mentions.value = [];
    loadComments();
    loadAttachments();
  },
  { immediate: true }
);

async function searchUsers(keyword: string) {
  userLoading.value = true;
  try {
    const data = await pmMetaApi.users(keyword || undefined);
    if (data) {
      userOptions.value = data.map(u => ({
        label: `${u.nickName}${u.deptName ? `（${u.deptName}）` : ''}`,
        value: String(u.userId)
      }));
    }
  } catch {
    // 全局已提示
  } finally {
    userLoading.value = false;
  }
}

async function postComment() {
  const text = content.value.trim();
  if (!text) {
    message.warning('请输入评论内容');
    return;
  }
  posting.value = true;
  try {
    await pmCommentApi.create({
      projectId: props.projectId,
      targetType: 'document',
      targetId: props.targetId,
      content: text,
      mentions: mentions.value
    });
    message.success('评论已发布');
    content.value = '';
    mentions.value = [];
    loadComments();
  } catch {
    // 全局已提示
  } finally {
    posting.value = false;
  }
}

async function removeComment(id: string) {
  try {
    await pmCommentApi.remove(id);
    message.success('评论已删除');
    loadComments();
  } catch {
    // 全局已提示
  }
}

async function attachRequest({ file, onFinish, onError }: UploadCustomRequestOptions) {
  const raw = file.file;
  if (!raw) {
    onError();
    return;
  }
  if (raw.size > MAX_ATTACHMENT_SIZE) {
    message.error('附件大小不能超过 50MB');
    onError();
    return;
  }
  attachUploading.value = true;
  try {
    const { data, error } = await fetchUploadFile(raw);
    if (error || !data?.ossId) throw new Error('upload failed');
    await pmAttachmentApi.create({
      projectId: props.projectId,
      targetType: 'document',
      targetId: props.targetId,
      ossId: String(data.ossId),
      fileName: data.originalName || file.name,
      fileSize: raw.size
    });
    message.success('附件已上传');
    onFinish();
    loadAttachments();
  } catch {
    onError();
  } finally {
    attachUploading.value = false;
  }
}

async function removeAttachment(id: string) {
  try {
    await pmAttachmentApi.remove(id);
    message.success('附件已删除');
    loadAttachments();
  } catch {
    // 全局已提示
  }
}
</script>

<template>
  <div class="collab">
    <section class="collab-section">
      <div class="section-head">
        <span class="section-title">评论（{{ comments.length }}）</span>
        <NButton size="tiny" quaternary :loading="commentLoading" @click="loadComments">
          <template #icon>
            <NIcon><RefreshOutline /></NIcon>
          </template>
        </NButton>
      </div>
      <div class="comment-editor">
        <NInput
          v-model:value="content"
          type="textarea"
          :rows="3"
          maxlength="2000"
          placeholder="写评论，可通过下方选择 @提及成员"
        />
        <div class="editor-bar">
          <NSelect
            v-model:value="mentions"
            multiple
            filterable
            remote
            clearable
            size="small"
            class="mention-select"
            :options="userOptions"
            :loading="userLoading"
            placeholder="@提及成员"
            @search="searchUsers"
            @focus="searchUsers('')"
          />
          <NButton size="small" type="primary" :loading="posting" @click="postComment">发布</NButton>
        </div>
      </div>
      <NAlert v-if="commentError" type="error" :bordered="false">
        {{ commentError }}
        <NButton size="tiny" text type="primary" @click="loadComments">重试</NButton>
      </NAlert>
      <NSpin v-else :show="commentLoading" size="small">
        <NEmpty v-if="!comments.length" description="暂无评论" size="small" />
        <div v-else class="comment-list">
          <div v-for="c in comments" :key="c.id" class="comment-item">
            <div class="comment-meta">
              <span class="comment-author">{{ c.creatorName || '—' }}</span>
              <span class="comment-time">{{ formatTime(c.createTime) }}</span>
              <NPopconfirm v-if="myId() && String(c.creatorId) === myId()" @positive-click="removeComment(c.id)">
                <template #trigger>
                  <NButton size="tiny" quaternary type="error">删除</NButton>
                </template>
                删除这条评论？
              </NPopconfirm>
            </div>
            <p class="comment-content">{{ c.content }}</p>
          </div>
        </div>
      </NSpin>
    </section>

    <section class="collab-section">
      <div class="section-head">
        <span class="section-title">附件（{{ attachments.length }}）</span>
        <NUpload :custom-request="attachRequest" :show-file-list="false" :disabled="attachUploading">
          <NButton size="tiny" :loading="attachUploading">
            <template #icon>
              <NIcon><AttachOutline /></NIcon>
            </template>
            上传附件
          </NButton>
        </NUpload>
      </div>
      <NAlert v-if="attachError" type="error" :bordered="false">
        {{ attachError }}
        <NButton size="tiny" text type="primary" @click="loadAttachments">重试</NButton>
      </NAlert>
      <NSpin v-else :show="attachLoading" size="small">
        <NEmpty v-if="!attachments.length" description="暂无附件（≤50MB）" size="small" />
        <div v-else class="attach-list">
          <div v-for="a in attachments" :key="a.id" class="attach-item">
            <button class="attach-name" type="button" title="下载" @click="downloadOss(a.ossId)">
              <NIcon size="14" class="attach-icon"><DownloadOutline /></NIcon>
              {{ a.fileName || '未命名文件' }}
            </button>
            <span class="attach-meta">
              {{ formatSize(a.fileSize) }} · {{ a.uploaderName || '—' }} · {{ formatTime(a.createTime) }}
            </span>
            <NPopconfirm @positive-click="removeAttachment(a.id)">
              <template #trigger>
                <NButton size="tiny" quaternary type="error">删除</NButton>
              </template>
              删除该附件？
            </NPopconfirm>
          </div>
        </div>
      </NSpin>
    </section>
  </div>
</template>

<style scoped>
.collab {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.comment-editor {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}
.editor-bar {
  display: flex;
  gap: 8px;
  align-items: center;
}
.mention-select {
  flex: 1;
  min-width: 0;
}
.comment-list {
  display: flex;
  flex-direction: column;
}
.comment-item {
  padding: 10px 0;
  border-bottom: 1px solid var(--line-color);
}
.comment-item:last-child {
  border-bottom: none;
}
.comment-meta {
  display: flex;
  gap: 8px;
  align-items: center;
}
.comment-author {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.comment-time {
  flex: 1;
  font-size: 12px;
  color: var(--text-3);
}
.comment-content {
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-2);
  white-space: pre-wrap;
  word-break: break-word;
}
.attach-list {
  display: flex;
  flex-direction: column;
}
.attach-item {
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 44px;
  border-bottom: 1px solid var(--line-color);
}
.attach-item:last-child {
  border-bottom: none;
}
.attach-name {
  display: inline-flex;
  flex: 1;
  gap: 4px;
  align-items: center;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: rgb(var(--primary-color));
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: none;
}
.attach-icon {
  flex: 0 0 auto;
}
.attach-meta {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--text-3);
}
</style>
