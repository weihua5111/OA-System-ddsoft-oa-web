<script setup lang="ts">
/**
 * 知识库文档入库弹窗。20261221-chenweihua：支持文本录入、本地文本文件读取与网页链接三种来源。
 */
import { ref, watch } from 'vue';
import { NButton, NForm, NFormItem, NInput, NModal, NRadio, NRadioGroup, NSpace, useMessage } from 'naive-ui';
import { uploadDoc } from '@/service/api/ai';
import { errText, readFileAsBase64 } from '../shared';

const props = defineProps<{ show: boolean; kbId: string }>();
const emit = defineEmits<{ (e: 'update:show', value: boolean): void; (e: 'uploaded'): void }>();

defineOptions({ name: 'AiKbDocUploadModal' });

const message = useMessage();
const sourceType = ref<'TEXT' | 'FILE' | 'URL'>('TEXT');
const docName = ref('');
const docContent = ref('');
const docUrl = ref('');
const docFileName = ref('');
const docFileBase64 = ref('');
const docFileSize = ref(0);
const fileInput = ref<HTMLInputElement | null>(null);
const uploading = ref(false);

const ALLOWED_EXT = /\.(txt|md|markdown|csv|json|log|html|htm|pdf|docx|xlsx)$/i;

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    sourceType.value = 'TEXT';
    docName.value = '';
    docContent.value = '';
    docUrl.value = '';
    docFileName.value = '';
    docFileBase64.value = '';
    docFileSize.value = 0;
  }
);

async function onFileChange(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;
  if (!ALLOWED_EXT.test(file.name)) {
    message.warning('仅支持 txt / md / csv / json / html / pdf / docx / xlsx 文件');
    target.value = '';
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    message.warning('文件不能超过 10MB，请拆分后上传');
    target.value = '';
    return;
  }
  try {
    docFileName.value = file.name;
    docFileSize.value = file.size;
    if (!docName.value.trim()) docName.value = file.name.replace(/\.[^.]+$/, '');
    docFileBase64.value = await readFileAsBase64(file);
    message.success(`已选择 ${file.name}，入库时将在服务端解析文本`);
  } catch (e) {
    message.error(errText(e));
  }
  target.value = '';
}

async function save(): Promise<void> {
  if (!props.kbId) return;
  const body: Record<string, unknown> = { kbId: props.kbId };
  if (sourceType.value === 'URL') {
    if (!docUrl.value.trim()) {
      message.warning('请填写网页地址');
      return;
    }
    body.sourceType = 'URL';
    body.url = docUrl.value.trim();
  } else if (sourceType.value === 'FILE') {
    if (!docFileBase64.value) {
      message.warning('请先选择文件');
      return;
    }
    body.sourceType = 'FILE';
    body.fileName = docFileName.value || '未命名.txt';
    body.contentBase64 = docFileBase64.value;
  } else {
    if (!docContent.value.trim()) {
      message.warning('请填写文档内容');
      return;
    }
    body.sourceType = 'TEXT';
    body.content = docContent.value;
  }
  if (docName.value.trim()) body.name = docName.value.trim();
  uploading.value = true;
  try {
    await uploadDoc(body);
    message.success('文档已入库并完成分块');
    emit('update:show', false);
    emit('uploaded');
  } catch (e) {
    message.error(errText(e));
  } finally {
    uploading.value = false;
  }
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="添加文档"
    style="width: 620px"
    @update:show="value => emit('update:show', value)"
  >
    <NForm label-placement="left" label-width="90">
      <NFormItem label="来源类型">
        <NRadioGroup v-model:value="sourceType">
          <NRadio value="TEXT">文本录入</NRadio>
          <NRadio value="FILE">上传文本文件</NRadio>
          <NRadio value="URL">网页链接</NRadio>
        </NRadioGroup>
      </NFormItem>
      <NFormItem label="文档名称">
        <NInput v-model:value="docName" placeholder="留空由内容自动生成" maxlength="100" />
      </NFormItem>
      <NFormItem v-if="sourceType === 'URL'" label="网页地址">
        <NInput v-model:value="docUrl" placeholder="https://example.com/page.html" />
      </NFormItem>
      <template v-else-if="sourceType === 'FILE'">
        <input
          ref="fileInput"
          type="file"
          accept=".txt,.md,.markdown,.csv,.json,.log,.html,.htm,.pdf,.docx,.xlsx,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          class="hidden-file"
          @change="onFileChange"
        />
        <NFormItem label="选择文件">
          <NSpace align="center">
            <NButton size="small" @click="fileInput?.click()">选择文件</NButton>
            <span class="file-hint">
              {{
                docFileName
                  ? `${docFileName}（${(docFileSize / 1024).toFixed(1)} KB）`
                  : '支持 txt / md / pdf / docx / xlsx，≤10MB'
              }}
            </span>
          </NSpace>
        </NFormItem>
      </template>
      <NFormItem v-else label="文档内容">
        <NInput v-model:value="docContent" type="textarea" :rows="10" placeholder="粘贴制度、手册、FAQ 等文本内容" />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="uploading" @click="save">入库</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.hidden-file {
  display: none;
}
.file-hint {
  font-size: 12px;
  opacity: 0.65;
}
</style>
