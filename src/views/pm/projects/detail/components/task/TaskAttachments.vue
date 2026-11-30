<script setup lang="ts">
// 20261127-chenweihua：附件 tab——上传成功后登记 pm_attachment。
// 20261130-chenweihua：改为统一上传指南的磁盘链路（uploadToHref type=oaproject 拿 fileHref），
// 下载走 PM 自己的 blob 端点（后端 requireView 把关，绕开 fe_file_manager 上传者归属限制）。
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import { downloadPmAttachment, pmAttachmentApi } from '@/service/api/pm';
import { uploadToHref } from '@/service/api/unified-upload';
import type { PmAttachment, PmTask } from '@/types/api/pm';
import { errMsg } from './taskShared';

const props = defineProps<{ task: PmTask; projectId: string }>();

const message = useMessage();
const rows = ref<PmAttachment[]>([]);
const loading = ref(false);
const error = ref('');
const MAX_ATTACH = 50 * 1024 * 1024; // 与后端 PmAttachmentApplicationService.MAX_FILE_SIZE 对齐，先拦避免无谓上传

function formatSize(bytes?: number): string {
  const n = Number(bytes ?? 0);
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${n} B`;
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    rows.value = (await pmAttachmentApi.list('task', props.task.id)) || [];
  } catch (e) {
    error.value = errMsg(e);
  } finally {
    loading.value = false;
  }
}

watch(() => props.task.id, load, { immediate: true });

async function customUpload({ file, onFinish, onError }: UploadCustomRequestOptions) {
  const raw = file.file;
  if (!raw) {
    onError();
    return;
  }
  if (raw.size > MAX_ATTACH) {
    message.error(`「${raw.name}」超过 50MB，无法上传`);
    onError();
    return;
  }
  try {
    const info = await uploadToHref(raw, 'oaproject');
    await pmAttachmentApi.create({
      projectId: props.projectId,
      targetType: 'task',
      targetId: props.task.id,
      fileHref: info.fileHref,
      fileName: info.fileName || raw.name,
      fileSize: info.fileSize || raw.size
    });
    message.success('附件已上传');
    onFinish();
    load();
  } catch (e) {
    message.error(errMsg(e));
    onError();
  }
}

async function download(a: PmAttachment) {
  try {
    await downloadPmAttachment(a.id, a.fileName);
  } catch (e) {
    message.error(errMsg(e));
  }
}

async function removeAttachment(a: PmAttachment) {
  try {
    await pmAttachmentApi.remove(a.id);
    message.success('附件已删除');
    load();
  } catch (e) {
    message.error(errMsg(e));
  }
}
</script>

<template>
  <div class="pm-attach">
    <NAlert v-if="error" type="error" :bordered="false" class="pm-attach__error">{{ error }}</NAlert>
    <NSpin :show="loading">
      <NEmpty v-if="!rows.length && !loading" size="small" description="暂无附件" />
      <div v-else class="pm-attach__list">
        <div v-for="a in rows" :key="a.id" class="pm-attach__row">
          <span class="pm-attach__name">{{ a.fileName || '未命名文件' }}</span>
          <span class="pm-attach__meta">
            {{ formatSize(a.fileSize) }} · {{ a.uploaderName || '—' }} · {{ a.createTime }}
          </span>
          <NButton v-if="a.fileHref" size="tiny" quaternary type="primary" @click="download(a)">下载</NButton>
          <NButton size="tiny" quaternary type="error" @click="removeAttachment(a)">删除</NButton>
        </div>
      </div>
    </NSpin>
    <NUpload :custom-request="customUpload" :show-file-list="false" class="pm-attach__upload">
      <NButton size="small" type="primary" ghost>上传附件</NButton>
    </NUpload>
  </div>
</template>

<style scoped>
.pm-attach__error {
  margin-bottom: 8px;
}
.pm-attach__row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 4px;
  border-bottom: 1px solid var(--line-color);
}
.pm-attach__row:hover {
  background: var(--hover-bg-color);
}
.pm-attach__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--text-1);
}
.pm-attach__meta {
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
}
.pm-attach__upload {
  margin-top: 8px;
}
</style>
