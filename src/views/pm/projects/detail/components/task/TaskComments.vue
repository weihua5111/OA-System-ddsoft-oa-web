<script setup lang="ts">
// 20261127-chenweihua：评论 tab——@提及多选走 /pm/meta/users 远程搜索。
// 共享 PmUserPicker 只支持单选（multiple prop 未实现），多选这里直接用 NSelect，缺口已报告。
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { pmCommentApi, pmMetaApi } from '@/service/api/pm';
import { useAuthStore } from '@/store/modules/auth';
import type { PmComment, PmTask } from '@/types/api/pm';
import { errMsg } from './taskShared';

const props = defineProps<{ task: PmTask; projectId: string }>();

const message = useMessage();
const auth = useAuthStore();
const rows = ref<PmComment[]>([]);
const loading = ref(false);
const error = ref('');
const content = ref('');
const mentions = ref<string[]>([]);
const userOptions = ref<{ label: string; value: string }[]>([]);
const userLoading = ref(false);
const submitting = ref(false);

const myId = String(auth.userInfo.user?.userId ?? '');

async function load() {
  loading.value = true;
  error.value = '';
  try {
    rows.value = (await pmCommentApi.list('task', props.task.id)) || [];
  } catch (e) {
    error.value = errMsg(e);
  } finally {
    loading.value = false;
  }
}

watch(() => props.task.id, load, { immediate: true });

async function searchUsers(keyword: string) {
  userLoading.value = true;
  try {
    const users = (await pmMetaApi.users(keyword)) || [];
    userOptions.value = users.map(u => ({ label: u.nickName, value: String(u.userId) }));
  } finally {
    userLoading.value = false;
  }
}

async function submit() {
  const text = content.value.trim();
  if (!text) return;
  submitting.value = true;
  try {
    await pmCommentApi.create({
      projectId: props.projectId,
      targetType: 'task',
      targetId: props.task.id,
      content: text,
      mentions: mentions.value.length ? mentions.value.join(',') : undefined
    });
    message.success('评论已发布');
    content.value = '';
    mentions.value = [];
    load();
  } catch (e) {
    message.error(errMsg(e));
  } finally {
    submitting.value = false;
  }
}

async function removeComment(c: PmComment) {
  try {
    await pmCommentApi.remove(c.id);
    message.success('评论已删除');
    load();
  } catch (e) {
    message.error(errMsg(e));
  }
}
</script>

<template>
  <div class="pm-comments">
    <NAlert v-if="error" type="error" :bordered="false" class="pm-comments__error">{{ error }}</NAlert>
    <NSpin :show="loading">
      <NEmpty v-if="!rows.length && !loading" size="small" description="暂无评论" />
      <div v-else class="pm-comments__list">
        <div v-for="c in rows" :key="c.id" class="pm-comments__item">
          <div class="pm-comments__head">
            <span class="pm-comments__author">{{ c.creatorName || '未知用户' }}</span>
            <span class="pm-comments__time">{{ c.createTime }}</span>
            <NButton
              v-if="String(c.creatorId ?? '') === myId"
              size="tiny"
              quaternary
              type="error"
              @click="removeComment(c)"
            >
              删除
            </NButton>
          </div>
          <p class="pm-comments__content">{{ c.content }}</p>
        </div>
      </div>
    </NSpin>

    <div class="pm-comments__editor">
      <NInput v-model:value="content" type="textarea" :rows="2" placeholder="写下评论…" maxlength="2000" />
      <div class="pm-comments__actions">
        <NSelect
          v-model:value="mentions"
          multiple
          filterable
          remote
          clearable
          :options="userOptions"
          :loading="userLoading"
          placeholder="@提及成员（可多选）"
          class="pm-comments__mention"
          @search="searchUsers"
          @focus="searchUsers('')"
        />
        <NButton type="primary" size="small" :loading="submitting" :disabled="!content.trim()" @click="submit">
          发布
        </NButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pm-comments__error {
  margin-bottom: 8px;
}
.pm-comments__list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 300px;
  overflow: auto;
}
.pm-comments__item {
  padding: 8px 4px;
  border-bottom: 1px solid var(--line-color);
}
.pm-comments__head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.pm-comments__author {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.pm-comments__time {
  flex: 1;
  font-size: 12px;
  color: var(--text-3);
}
.pm-comments__content {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--text-2);
  white-space: pre-wrap;
  word-break: break-word;
}
.pm-comments__editor {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pm-comments__actions {
  display: flex;
  gap: 8px;
}
.pm-comments__mention {
  flex: 1;
}
</style>
