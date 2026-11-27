<script setup lang="ts">
// 20261127-chenweihua：上传新版本——直传 OSS 后 pmDocApi.newVersion，旧版本保留在版本链可下载
import { computed, ref, watch } from 'vue';
import type { UploadCustomRequestOptions, UploadFileInfo } from 'naive-ui';
import { useMessage } from 'naive-ui';
import { CloudUploadOutline } from '@vicons/ionicons5';
import { pmDocApi } from '@/service/api/pm';
import { fetchUploadFile } from '@/service/api/system/oss';
import type { PmDocument } from '@/types/api/pm';
import { formatSize } from './doc-utils';

const props = defineProps<{
  show: boolean;
  doc: PmDocument | null;
}>();

const emit = defineEmits<{
  (e: 'update:show', v: boolean): void;
  (e: 'saved'): void;
}>();

const message = useMessage();
const submitting = ref(false);
const uploading = ref(false);
const fileList = ref<UploadFileInfo[]>([]);
const remark = ref('');
const uploaded = ref<{ ossId: string; fileName: string; fileSize: number } | null>(null);

const nextVersion = computed(() => Number(props.doc?.currentVersion ?? 1) + 1);
const canSubmit = computed(() => Boolean(uploaded.value) && !uploading.value);

watch(
  () => props.show,
  v => {
    if (!v) return;
    uploaded.value = null;
    fileList.value = [];
    remark.value = '';
  }
);

async function customRequest({ file, onFinish, onError }: UploadCustomRequestOptions) {
  const raw = file.file;
  if (!raw) {
    onError();
    return;
  }
  uploading.value = true;
  try {
    const { data, error } = await fetchUploadFile(raw, 5 * 60 * 1000);
    if (error || !data?.ossId) throw new Error('upload failed');
    uploaded.value = {
      ossId: String(data.ossId),
      fileName: data.originalName || file.name,
      fileSize: raw.size
    };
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
  if (!props.doc || !uploaded.value) {
    message.warning('请先上传文件');
    return;
  }
  submitting.value = true;
  try {
    await pmDocApi.newVersion(props.doc.id, {
      ossId: uploaded.value.ossId,
      fileName: uploaded.value.fileName,
      fileSize: uploaded.value.fileSize,
      remark: remark.value.trim() || undefined
    });
    message.success(`已上传新版本 v${nextVersion.value}`);
    emit('saved');
    close();
  } catch {
    // 乐观锁冲突等后端错误全局已提示，保留弹窗
  } finally {
    submitting.value = false;
  }
}
const modalStyle = { width: '520px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    :title="`上传新版本：${doc?.name ?? ''}`"
    class="doc-version-modal"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <p class="version-hint">
      当前 v{{ doc?.currentVersion ?? 1 }}，上传后成为 v{{ nextVersion }}，旧版本仍可在版本链下载。
    </p>
    <NUpload
      v-model:file-list="fileList"
      :max="1"
      :custom-request="customRequest"
      :disabled="uploading"
      @remove="onRemove"
    >
      <NUploadDragger>
        <div class="dragger-body">
          <NIcon size="32" :depth="3"><CloudUploadOutline /></NIcon>
          <p class="dragger-text">点击或拖拽新版本文件到此处</p>
        </div>
      </NUploadDragger>
    </NUpload>
    <div v-if="uploading" class="upload-progress">
      <NProgress type="line" :percentage="100" processing :show-indicator="false" />
      <span class="progress-text">文件上传中…</span>
    </div>
    <p v-if="uploaded" class="uploaded-info">已上传：{{ uploaded.fileName }}（{{ formatSize(uploaded.fileSize) }}）</p>
    <div class="remark-block">
      <span class="remark-label">版本说明（可选）</span>
      <NInput
        v-model:value="remark"
        type="textarea"
        :rows="3"
        maxlength="500"
        show-count
        placeholder="本次变更内容，最多 500 字"
      />
    </div>
    <template #footer>
      <div class="modal-footer">
        <NButton @click="close">取消</NButton>
        <NButton type="primary" :disabled="!canSubmit" :loading="submitting" @click="submit">
          上传为 v{{ nextVersion }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.doc-version-modal {
  width: 480px;
}
.version-hint {
  margin: 0 0 12px;
  font-size: 12px;
  color: var(--text-2);
}
.dragger-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;
  padding: 12px 0;
}
.dragger-text {
  margin: 0;
  font-size: 13px;
  color: var(--text-1);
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
.remark-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 14px;
}
.remark-label {
  font-size: 13px;
  color: var(--text-2);
}
.modal-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
</style>
