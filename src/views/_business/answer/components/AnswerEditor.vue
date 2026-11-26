<script setup lang="ts">
// 20261126-chenweihua：回答编辑器——UMO 富文本 + 附件上传，提交 fetchPublishAnswer
// UMO 的 value 只在 save 时回写：提交前先 saveContent() 冲刷最新 HTML（与 ask.vue 同口径）。
import { ref } from 'vue';
import { useMessage } from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import { AttachOutline } from '@vicons/ionicons5';
import { fetchPublishAnswer } from '@/service/api/answer';
import { createUploadRequest } from '@/service/api/unified-upload';
import UmoDocEditor from '@/components/custom/umo-doc-editor.vue';
import type { AttachmentVO } from '@/types/api/answer';
import { safeHref } from './safe-href';

const props = defineProps<{ questionId: string }>();

const emit = defineEmits<{ (e: 'published'): void }>();

defineOptions({ name: 'AnswerEditor' });

const message = useMessage();

const content = ref('');
const attachments = ref<AttachmentVO[]>([]);
const submitting = ref(false);
const pendingUploads = ref(0);
const editorRef = ref<InstanceType<typeof UmoDocEditor>>();

/* ==================== 附件（统一上传入口，模块标识 answer） ==================== */

const uploadRequest = createUploadRequest('answer', result => {
  attachments.value.push({ id: String(result.id ?? ''), fileName: result.fileName, fileHref: result.fileHref });
});

async function handleUpload(options: UploadCustomRequestOptions) {
  pendingUploads.value += 1;
  try {
    await uploadRequest(options);
  } finally {
    pendingUploads.value -= 1;
  }
}

function removeAttachment(att: AttachmentVO) {
  attachments.value = attachments.value.filter(a => a !== att);
}

/* ==================== 校验与提交 ==================== */

/** 去标签取纯文本（&nbsp; 折算空格）；纯图片回答（贴截图）同样合法，与 ask.vue 同口径 */
function isContentValid(html: string): boolean {
  const text = html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .trim();
  return Boolean(text) || /<img\b/i.test(html);
}

async function onSubmit() {
  if (submitting.value) return;
  if (pendingUploads.value > 0) {
    message.warning('附件上传中，请稍候再提交');
    return;
  }
  await editorRef.value?.saveContent();
  if (!isContentValid(content.value)) {
    message.warning('请填写回答内容（文字或图片均可）');
    return;
  }
  submitting.value = true;
  try {
    const { error } = await fetchPublishAnswer({
      questionId: props.questionId,
      content: content.value,
      attachments: attachments.value.length ? attachments.value : undefined
    });
    if (error) return; // 错误提示由统一 request 全局弹出
    message.success('回答已发布');
    content.value = '';
    attachments.value = [];
    emit('published');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <NCard size="small" title="写回答" class="answer-editor">
    <div class="editor-box">
      <UmoDocEditor ref="editorRef" v-model:value="content" :toolbar="{ defaultMode: 'classic' }" />
    </div>
    <div class="editor-foot">
      <NUpload :custom-request="handleUpload" :show-file-list="false" multiple>
        <NButton size="small" :loading="pendingUploads > 0">
          <template #icon>
            <NIcon :component="AttachOutline" />
          </template>
          上传附件
        </NButton>
      </NUpload>
      <NButton type="primary" size="small" :loading="submitting" @click="onSubmit">发布回答</NButton>
    </div>
    <div v-if="attachments.length" class="att-list">
      <div v-for="att in attachments" :key="att.id || att.fileHref" class="att-row">
        <NIcon :component="AttachOutline" />
        <!-- 协议白名单守卫（safeHref）：非法协议（javascript: 等）不渲染链接，降级纯文本文件名 -->
        <a
          v-if="safeHref(att.fileHref)"
          :href="safeHref(att.fileHref)"
          target="_blank"
          rel="noopener noreferrer"
          class="att-name"
        >
          {{ att.fileName }}
        </a>
        <span v-else class="att-name">{{ att.fileName }}</span>
        <NButton text type="error" size="small" @click="removeAttachment(att)">删除</NButton>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
.answer-editor {
  margin-top: 12px;
}
.editor-box {
  height: 320px;
  border: 1px solid var(--n-border-color, #efeff5);
  border-radius: 4px;
  overflow: hidden;
}
.editor-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 10px;
}
.att-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 10px;
}
.att-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.att-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: inherit;
}
a.att-name:hover {
  text-decoration: underline;
}
</style>
