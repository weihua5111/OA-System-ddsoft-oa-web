<script setup lang="ts">
// 20261127-chenweihua：上传登记——NUpload 自定义请求先直传 OSS 拿 ossId，再 pmDocApi.create 登记。
// fetchUploadFile 未暴露 onUploadProgress（签名已核对），进度条用 processing 动画表示上传中。
import { computed, reactive, ref, watch } from 'vue';
import type { FormInst, FormRules, UploadCustomRequestOptions, UploadFileInfo } from 'naive-ui';
import { useMessage } from 'naive-ui';
import { CloudUploadOutline } from '@vicons/ionicons5';
import { pmDocApi, pmMilestoneApi, pmTaskApi } from '@/service/api/pm';
import { fetchUploadFile } from '@/service/api/system/oss';
import { formatSize } from './doc-utils';

const props = defineProps<{
  show: boolean;
  projectId: string;
  dirId: string | null;
  dirName: string;
}>();

const emit = defineEmits<{
  (e: 'update:show', v: boolean): void;
  (e: 'saved'): void;
}>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);
const uploading = ref(false);
const fileList = ref<UploadFileInfo[]>([]);

const uploaded = ref<{ ossId: string; fileName: string; fileSize: number } | null>(null);

const model = reactive({
  name: '',
  docType: 'general',
  taskId: null as string | null,
  milestoneId: null as string | null
});

const rules: FormRules = {
  name: [{ required: true, message: '请输入文档名称', trigger: ['input', 'blur'] }]
};

const taskOptions = ref<{ label: string; value: string }[]>([]);
const milestoneOptions = ref<{ label: string; value: string }[]>([]);
const taskLoading = ref(false);

const canSubmit = computed(() => Boolean(uploaded.value) && !uploading.value);

watch(
  () => props.show,
  v => {
    if (!v) return;
    uploaded.value = null;
    fileList.value = [];
    model.name = '';
    model.docType = 'general';
    model.taskId = null;
    model.milestoneId = null;
    searchTasks('');
    loadMilestones();
  }
);

async function searchTasks(keyword: string) {
  taskLoading.value = true;
  try {
    const data = await pmTaskApi.page({
      projectId: props.projectId,
      keyword: keyword || undefined,
      pageNum: 1,
      pageSize: 20
    });
    if (data) {
      taskOptions.value = (data.rows ?? []).map(t => ({ label: t.title, value: String(t.id) }));
    }
  } catch {
    // 全局已提示
  } finally {
    taskLoading.value = false;
  }
}

async function loadMilestones() {
  try {
    const data = await pmMilestoneApi.page({ projectId: props.projectId, pageNum: 1, pageSize: 100 });
    if (data) {
      milestoneOptions.value = (data.rows ?? []).map(m => ({ label: m.name, value: String(m.id) }));
    }
  } catch {
    // 全局已提示
  }
}

async function customRequest({ file, onFinish, onError }: UploadCustomRequestOptions) {
  const raw = file.file;
  if (!raw) {
    onError();
    return;
  }
  uploading.value = true;
  try {
    // 文档可能较大，放宽超时到 5 分钟
    const { data, error } = await fetchUploadFile(raw, 5 * 60 * 1000);
    if (error || !data?.ossId) throw new Error('upload failed');
    uploaded.value = {
      ossId: String(data.ossId),
      fileName: data.originalName || file.name,
      fileSize: raw.size
    };
    if (!model.name) model.name = (data.originalName || file.name).replace(/\.[^.]+$/, '');
    onFinish();
  } catch {
    uploaded.value = null;
    onError();
  } finally {
    uploading.value = false;
  }
}

function onRemove() {
  uploaded.value = null;
  fileList.value = [];
  return true;
}

function close() {
  emit('update:show', false);
}

async function submit() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }
  if (!uploaded.value) {
    message.warning('请先上传文件');
    return;
  }
  submitting.value = true;
  try {
    await pmDocApi.create({
      projectId: props.projectId,
      dirId: props.dirId,
      name: model.name.trim(),
      docType: model.docType,
      taskId: model.taskId,
      milestoneId: model.milestoneId,
      ossId: uploaded.value.ossId,
      fileName: uploaded.value.fileName,
      fileSize: uploaded.value.fileSize
    });
    message.success('文档已登记');
    emit('saved');
    close();
  } catch {
    // 全局已提示，保留弹窗
  } finally {
    submitting.value = false;
  }
}
const modalStyle = { width: '560px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    title="上传文档"
    class="doc-upload-modal"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <p class="target-dir">登记到：{{ dirName }}</p>
    <NUpload
      v-model:file-list="fileList"
      :max="1"
      :custom-request="customRequest"
      :disabled="uploading"
      @remove="onRemove"
    >
      <NUploadDragger>
        <div class="dragger-body">
          <NIcon size="36" :depth="3"><CloudUploadOutline /></NIcon>
          <p class="dragger-text">点击或拖拽文件到此处上传</p>
          <p class="dragger-hint">先直传 OSS，成功后再登记文档信息</p>
        </div>
      </NUploadDragger>
    </NUpload>
    <div v-if="uploading" class="upload-progress">
      <NProgress type="line" :percentage="100" processing :show-indicator="false" />
      <span class="progress-text">文件上传中…</span>
    </div>
    <p v-if="uploaded" class="uploaded-info">已上传：{{ uploaded.fileName }}（{{ formatSize(uploaded.fileSize) }}）</p>

    <NForm ref="formRef" :model="model" :rules="rules" label-placement="top" class="upload-form">
      <NFormItem label="文档名称" path="name" required>
        <NInput v-model:value="model.name" placeholder="最多 200 个字符" maxlength="200" show-count />
      </NFormItem>
      <NFormItem label="文档类型" path="docType">
        <NRadioGroup v-model:value="model.docType">
          <NRadio value="general">普通文档</NRadio>
          <NRadio value="deliverable">交付物（需验收）</NRadio>
        </NRadioGroup>
      </NFormItem>
      <NFormItem label="关联任务（可选）" path="taskId">
        <NSelect
          v-model:value="model.taskId"
          :options="taskOptions"
          :loading="taskLoading"
          filterable
          remote
          clearable
          placeholder="搜索任务标题"
          @search="searchTasks"
        />
      </NFormItem>
      <NFormItem label="关联里程碑（可选）" path="milestoneId">
        <NSelect
          v-model:value="model.milestoneId"
          :options="milestoneOptions"
          filterable
          clearable
          placeholder="选择里程碑"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="modal-footer">
        <NButton @click="close">取消</NButton>
        <NButton type="primary" :disabled="!canSubmit" :loading="submitting" @click="submit">登记文档</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.doc-upload-modal {
  width: 520px;
}
.target-dir {
  margin: 0 0 12px;
  font-size: 12px;
  color: var(--text-2);
}
.dragger-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;
  padding: 16px 0;
}
.dragger-text {
  margin: 0;
  font-size: 14px;
  color: var(--text-1);
}
.dragger-hint {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
}
.upload-progress {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-top: 8px;
}
.upload-progress :deep(.n-progress) {
  flex: 1;
}
.progress-text {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--text-2);
}
.uploaded-info {
  margin: 8px 0 0;
  font-size: 12px;
  color: rgb(var(--success-color));
}
.upload-form {
  margin-top: 16px;
}
.modal-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
</style>
