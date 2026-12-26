<script setup lang="ts">
/**
 * 发表评论组件
 * 用于在微博/动态下发表评论
 * @author chenweihua
 */
import { ref } from 'vue';
import { NIcon } from 'naive-ui';
import { request } from '@/service/request';

// 20261226 p04：service 层未导出 fetchWeiboComment（见分区汇报），按 /community/weibo
// 约定在视图内补类型化适配，保持评论提交交互不变。
async function fetchWeiboComment(weiboId: string | number, content: string) {
  const { error } = await request<void>({
    url: '/community/weibo/comment',
    method: 'post',
    data: { weiboId, content }
  });
  if (error) throw error;
}

const props = defineProps<{
  /** 微博ID */
  weiboId: string | number;
  /** 回复的目标评论（可选） */
  replyTo?: { id: string | number; userName: string } | null;
}>();

const emit = defineEmits<{
  (e: 'success'): void;
  (e: 'cancel-reply'): void;
}>();

defineOptions({ name: 'CommentInput' });

const content = ref('');
const submitting = ref(false);
const maxLength = 500;

async function handleSubmit() {
  if (!content.value.trim()) return;
  if (content.value.length > maxLength) {
    window.$message.warning(`评论不能超过${maxLength}字`);
    return;
  }

  submitting.value = true;
  try {
    await fetchWeiboComment(props.weiboId, content.value);
    window.$message.success('评论成功');
    content.value = '';
    emit('success');
    emit('cancel-reply');
  } catch {
    window.$message.error('评论失败，请重试');
  } finally {
    submitting.value = false;
  }
}

function handleCancel() {
  content.value = '';
  emit('cancel-reply');
}

defineExpose({ focus: () => {} });
</script>

<template>
  <div class="comment-input">
    <div v-if="replyTo" class="reply-hint">
      <span>回复 @{{ replyTo.userName }}</span>
      <NButton text size="small" @click="emit('cancel-reply')">
        <NIcon aria-hidden="true"><i class="i-carbon-close" /></NIcon>
      </NButton>
    </div>
    <NInput
      v-model:value="content"
      type="textarea"
      placeholder="说点什么..."
      :rows="3"
      :maxlength="maxLength"
      show-count
      @keydown.ctrl.enter="handleSubmit"
    />
    <div class="input-footer">
      <span class="hint">Ctrl+Enter 发表</span>
      <NSpace>
        <NButton @click="handleCancel">取消</NButton>
        <NButton
          type="primary"
          :loading="submitting"
          :disabled="!content.trim() || content.length > maxLength"
          @click="handleSubmit"
        >
          发布评论
        </NButton>
      </NSpace>
    </div>
  </div>
</template>

<style scoped>
.comment-input {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.reply-hint {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  margin-bottom: 8px;
  background: var(--n-color);
  border-radius: 4px;
  font-size: 13px;
  color: var(--n-text-color-2);
}

.input-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
}

.hint {
  font-size: 12px;
  color: var(--n-text-color-3);
}
</style>
