<script setup lang="ts">
/**
 * 公共附件上传组件
 */
import { computed, ref } from 'vue';
import { NButton, NEmpty, NIcon, NSpace, NText, NUpload, useMessage } from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import {
  CloudUploadOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EyeOutlined,
  FileExcelOutlined,
  FileImageOutlined,
  FileOutlined,
  FilePdfOutlined,
  FileWordOutlined
} from '@vicons/antd';
import { fetchDeleteAttachment, fetchUploadAttachment } from '@/service/api/workflow';
// 20261123-chenweihua：上传经 uploadToHref 走统一入口 /admin/file_upload/direct
import { uploadToHref } from '@/service/api/unified-upload';
import { getLocale } from '@/utils/format';
import { openFilePreview } from '@/components/file-viewer';

interface AttachmentRecord {
  id: string;
  fileName: string;
  fileSize?: number;
  fileType?: string;
  fileUrl: string;
  createBy?: string;
  createByName?: string;
  createTime?: string;
  instanceId?: string;
  stepId?: string;
}

const props = withDefaults(
  defineProps<{
    attachments?: AttachmentRecord[];
    uploadable?: boolean;
    deletable?: boolean;
    readonly?: boolean;
    /** 保留兼容（20261123-chenweihua：上传已走统一入口，此地址不再使用） */
    uploadUrl?: string;
    instanceId?: string;
    stepId?: string;
  }>(),
  {
    attachments: () => [],
    uploadable: true,
    deletable: true,
    readonly: false,
    instanceId: '',
    stepId: ''
  }
);

const emit = defineEmits<{
  update: [];
  upload: [attachment: AttachmentRecord];
  delete: [attachment: AttachmentRecord];
  preview: [attachment: AttachmentRecord];
}>();

const message = useMessage();

const uploading = ref(false);

function isImageFile(fileName: string): boolean {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  return ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext);
}

function isPdfFile(fileName: string): boolean {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  return ext === 'pdf';
}

function isWordFile(fileName: string): boolean {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  return ['doc', 'docx'].includes(ext);
}

function isExcelFile(fileName: string): boolean {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  return ['xls', 'xlsx'].includes(ext);
}

function getFileIconComponent(fileName: string) {
  if (isImageFile(fileName)) return FileImageOutlined;
  if (isPdfFile(fileName)) return FilePdfOutlined;
  if (isWordFile(fileName)) return FileWordOutlined;
  if (isExcelFile(fileName)) return FileExcelOutlined;
  return FileOutlined;
}

function formatFileSize(size?: number): string {
  if (!size) return '-';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTime(time?: string): string {
  if (!time) return '-';
  try {
    return new Date(time).toLocaleString(getLocale());
  } catch {
    return time;
  }
}

/** 元数据落流程实例附件表；失败仅警告，不影响已完成的文件上传 */
async function persistAttachmentMeta(file: UploadCustomRequestOptions['file'], fileUrl: string): Promise<string | number> {
  let attachmentId: string | number = String(Date.now());
  if (!props.instanceId) return attachmentId;
  try {
    const persisted = await fetchUploadAttachment({
      instId: props.instanceId,
      stepId: props.stepId,
      fileName: file.name,
      fileUrl,
      fileSize: file.file?.size
    } as any);
    attachmentId =
      (persisted as any)?.id || (persisted as any)?.data?.id || (persisted as any)?.fileId || attachmentId;
  } catch (persistErr) {
    console.warn('[PublicAttachment] 元数据落库失败:', persistErr);
    message.warning('已上传文件，但关联到流程实例失败');
  }
  return attachmentId;
}

/**
 * 处理上传 —— 20260729-对齐 doc/FILE_UPLOAD_GUIDE.md：
 *   1) 走统一接口 /flowengine/file/upload?module=workflow
 *   2) 拿 url，调 /workflow/inststep/addattach 写流程实例附件表
 *   3) emit 上传事件给父组件
 */
async function handleUpload(options: UploadCustomRequestOptions) {
  const { file, onFinish, onError, onProgress } = options;

  uploading.value = true;
  onProgress?.({ percent: 0 });

  // 1) 走统一上传入口（20261123-chenweihua：不再自拼 XHR）
  let fileUrl = '';
  try {
    const raw = (file as any)?.file as File | undefined;
    if (!raw) {
      throw new Error('未取到文件对象');
    }
    const uploaded = await uploadToHref(raw, 'workflow');
    fileUrl = uploaded.fileHref;
    onProgress?.({ percent: 100 });
  } catch (error: unknown) {
    const err = error as Error;
    message.error(err.message || '上传失败');
    onError?.();
    uploading.value = false;
    return;
  }

  // 2) 元数据落流程实例附件表
  const attachmentId = await persistAttachmentMeta(file, fileUrl);

  const attachment: AttachmentRecord = {
    id: String(attachmentId),
    fileName: file.name,
    fileSize: file.file?.size,
    fileType: file.type ?? undefined,
    fileUrl,
    createTime: new Date().toISOString(),
    instanceId: props.instanceId,
    stepId: props.stepId
  };

  message.success('上传成功');
  emit('upload', attachment);
  emit('update');
  onFinish?.();
  uploading.value = false;
}

function handleDelete(attachment: AttachmentRecord) {
  if (!props.deletable) return;

  window.$dialog?.warning({
    title: '删除确认',
    content: `确定要删除文件"${attachment.fileName}"吗？`,
    positiveText: '确认删除',
    negativeText: '取消',
    async onPositiveClick() {
      try {
        await fetchDeleteAttachment(attachment.id);
        message.success('删除成功');
        emit('delete', attachment);
        emit('update');
      } catch (error: unknown) {
        const err = error as Error;
        message.error(err.message || '删除失败');
      }
    }
  });
}

function handleDownload(attachment: AttachmentRecord) {
  const link = document.createElement('a');
  link.href = attachment.fileUrl;
  link.download = attachment.fileName;
  link.target = '_blank';
  link.setAttribute('data-no-file-preview', '');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function handlePreview(attachment: AttachmentRecord) {
  if (!attachment) return;
  // 旧附件记录可能带 url/fileHref 字段，服务层 AttachmentRecord 未声明，局部兼容
  const legacyAttachment = attachment as AttachmentRecord & { url?: string; fileHref?: string };
  openFilePreview({
    fileName: attachment.fileName || '文件',
    fileHref: attachment.fileUrl || legacyAttachment.url || legacyAttachment.fileHref || '',
    // 勿把流程附件表主键当 filemanager fileId
    fileId: (attachment as any).fileId ?? (attachment as any).file_id ?? null,
    fileSize: attachment.fileSize ?? (attachment as any).size ?? null
  });
}

function canPreview(_attachment: AttachmentRecord): boolean {
  return true;
}
</script>

<template>
  <div class="public-attachment">
    <!-- 上传按钮 -->
    <div v-if="!readonly && uploadable" class="upload-area">
      <NUpload multiple directory-dnd :custom-request="handleUpload" :show-upload-list="false" accept="*">
        <NButton type="primary" :loading="uploading">
          <template #icon>
            <NIcon aria-hidden="true"><CloudUploadOutlined /></NIcon>
          </template>
          上传附件
        </NButton>
      </NUpload>
    </div>

    <!-- 附件列表 -->
    <div v-if="attachments && attachments.length > 0" class="attachment-list">
      <div v-for="attachment in attachments" :key="attachment.id" class="attachment-item">
        <!-- 文件图标 -->
        <div class="attachment-icon">
          <NIcon :size="32" :component="getFileIconComponent(attachment.fileName)" aria-hidden="true" />
        </div>

        <!-- 文件信息 -->
        <div class="attachment-info">
          <NText
            strong
            class="file-name"
            style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap"
          >
            {{ attachment.fileName }}
          </NText>
          <NSpace size="small" align="center">
            <NText depth="3" style="font-size: 12px">{{ formatFileSize(attachment.fileSize) }}</NText>
            <NText depth="3" style="font-size: 12px">{{ formatTime(attachment.createTime) }}</NText>
            <NText v-if="attachment.createByName" depth="3" style="font-size: 12px">
              上传人：{{ attachment.createByName }}
            </NText>
          </NSpace>
        </div>

        <!-- 操作按钮 -->
        <div class="attachment-actions">
          <NButton v-if="canPreview(attachment)" text size="small" @click="handlePreview(attachment)">
            <NIcon aria-hidden="true"><EyeOutlined /></NIcon>
          </NButton>
          <NButton text size="small" @click="handleDownload(attachment)">
            <NIcon aria-hidden="true"><DownloadOutlined /></NIcon>
          </NButton>
          <NButton v-if="!readonly && deletable" text size="small" type="error" @click="handleDelete(attachment)">
            <NIcon aria-hidden="true"><DeleteOutlined /></NIcon>
          </NButton>
        </div>
      </div>
    </div>
    <NEmpty v-else description="暂无附件" />
  </div>
</template>
