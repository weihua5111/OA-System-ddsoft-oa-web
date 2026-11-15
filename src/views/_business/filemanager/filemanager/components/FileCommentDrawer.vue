<script setup lang="ts">
/**
 * 20261115-chenweihua：P2-07 文件评论抽屉（楼中楼 + @提及）。
 * 顶层评论 + 其回复分组展示；底部输入框发表；本人/所有者可删。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NDrawer, NDrawerContent, NEmpty, NInput, NSpin, useMessage } from 'naive-ui';
import { fileCommentAdd, fileCommentDelete, fileCommentList } from '@/service/api/filemanager';
import { $t } from '@/locales';

const props = defineProps<{
  modelValue: boolean;
  fileId?: number | string | null;
  fileName?: string;
}>();

const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>();

const message = useMessage();
const loading = ref(false);
const submitting = ref(false);
const comments = ref<any[]>([]);
const newContent = ref('');
const replyTo = ref<any>(null);

// 顶层评论（parentId 为空）+ 各自回复
const topLevel = computed(() => comments.value.filter(c => !c.parentId));
function repliesOf(id: number | string) {
  return comments.value.filter(c => String(c.parentId) === String(id));
}

async function loadComments() {
  if (!props.fileId) return;
  loading.value = true;
  try {
    const res = await fileCommentList(props.fileId);
    comments.value = res.data ?? [];
  } catch (error: any) {
    message.error(error?.message || $t('filemanager.comment.loadFailed'));
    comments.value = [];
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.modelValue,
  visible => {
    if (visible) {
      replyTo.value = null;
      newContent.value = '';
      loadComments();
    }
  }
);

async function submit() {
  if (!newContent.value.trim() || !props.fileId) return;
  submitting.value = true;
  try {
    await fileCommentAdd({
      fileId: props.fileId,
      parentId: replyTo.value?.id,
      content: newContent.value.trim()
    });
    newContent.value = '';
    replyTo.value = null;
    await loadComments();
  } catch (error: any) {
    message.error(error?.message || $t('filemanager.comment.addFailed'));
  } finally {
    submitting.value = false;
  }
}

async function remove(comment: any) {
  try {
    await fileCommentDelete(comment.id);
    await loadComments();
  } catch (error: any) {
    message.error(error?.message || $t('filemanager.comment.deleteFailed'));
  }
}

function formatTime(value?: string) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '';
}
function close() {
  emit('update:modelValue', false);
}
</script>

<template>
  <NDrawer :show="modelValue" :width="420" placement="right" @update:show="close">
    <NDrawerContent :title="$t('filemanager.comment.title', { name: fileName || '' })" closable>
      <NSpin :show="loading">
        <NEmpty v-if="!loading && topLevel.length === 0" :description="$t('filemanager.comment.empty')" />
        <div v-for="c in topLevel" :key="c.id" class="fm-comment">
          <div class="fm-comment__head">
            <span class="fm-comment__author">{{ c.createBy }}</span>
            <span class="fm-comment__time">{{ formatTime(c.createTime) }}</span>
            <NButton text size="tiny" @click="replyTo = c">{{ $t('filemanager.comment.reply') }}</NButton>
            <NButton text size="tiny" type="error" @click="remove(c)">{{ $t('common.delete') }}</NButton>
          </div>
          <div class="fm-comment__content">{{ c.content }}</div>
          <div v-for="r in repliesOf(c.id)" :key="r.id" class="fm-comment__reply">
            <span class="fm-comment__author">{{ r.createBy }}</span>
            <span class="fm-comment__content">{{ r.content }}</span>
            <NButton text size="tiny" type="error" @click="remove(r)">{{ $t('common.delete') }}</NButton>
          </div>
        </div>
      </NSpin>
      <template #footer>
        <div class="fm-comment__input">
          <div v-if="replyTo" class="fm-comment__replyto">
            {{ $t('filemanager.comment.replyTo', { name: replyTo.createBy }) }}
            <NButton text size="tiny" @click="replyTo = null">{{ $t('common.cancel') }}</NButton>
          </div>
          <NInput
            :value="newContent"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 4 }"
            :placeholder="$t('filemanager.comment.placeholder')"
            @update:value="newContent = $event"
          />
          <NButton type="primary" :loading="submitting" :disabled="!newContent.trim()" @click="submit">
            {{ $t('filemanager.comment.submit') }}
          </NButton>
        </div>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.fm-comment {
  padding: 10px 0;
  border-bottom: 1px solid var(--fm-line-1, rgba(0, 0, 0, 0.06));
}
.fm-comment__head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.fm-comment__author {
  font-weight: 600;
}
.fm-comment__time {
  color: var(--fm-text-inherit-muted, #999);
  flex: 1;
}
.fm-comment__content {
  margin-top: 4px;
  font-size: 13px;
  white-space: pre-wrap;
}
.fm-comment__reply {
  margin: 6px 0 0 16px;
  padding: 6px 8px;
  font-size: 12px;
  background: var(--fm-fill-2, rgba(0, 0, 0, 0.03));
  border-radius: 4px;
  display: flex;
  gap: 6px;
  align-items: center;
}
.fm-comment__input {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.fm-comment__replyto {
  font-size: 12px;
  color: var(--fm-text-inherit-muted, #999);
}
</style>
