<script setup lang="ts">
import { getLocale } from '@/utils/format';
/**
 * 公共附件上传组件
 */
import { ref, computed } from 'vue';
import {
  NCard,
  NButton,
  NUpload,
  NImage,
  NImageGroup,
  NSpace,
  NText,
  NTag,
  NEmpty,
  NIcon,
  useMessage,
  NModal,
  NSpin
} from 'naive-ui';
import {
  CloudUploadOutlined,
  PaperClipOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EyeOutlined,
  FileOutlined,
  FilePdfOutlined,
  FileExcelOutlined,
  FileWordOutlined,
  FileImageOutlined
} from '@vicons/antd';
import type { UploadFile, UploadCustomRequestOptions } from 'naive-ui';
import { fetchUploadAttachment, fetchDeleteAttachment } from '@/service/api/workflow';
// 20260729-对齐 doc/FILE_UPLOAD_GUIDE.md：统一鉴权 + 统一上传
import { getAuthorization } from '@/service/request/shared';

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

const props = withDefaults(defineProps<{
  attachments?: AttachmentRecord[];
  uploadable?: boolean;
  deletable?: boolean;
  readonly?: boolean;
  uploadUrl?: string;
  instanceId?: string;
  stepId?: string;
}>(), {
  attachments: () => [],
  uploadable: true,
  deletable: true,
  readonly: false,
  // 20260729-对齐 doc/FILE_UPLOAD_GUIDE.md：默认走统一上传接口 + module=workflow
  uploadUrl: '/flowengine/file/upload',
  instanceId: '',
  stepId: ''
});

const emit = defineEmits<{
  update: [];
  upload: [attachment: AttachmentRecord];
  delete: [attachment: AttachmentRecord];
  preview: [attachment: AttachmentRecord];
}>();

const message = useMessage();

const uploading = ref(false);
const previewVisible = ref(false);
const previewFile = ref<AttachmentRecord | null>(null);
const previewLoading = ref(false);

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
  if (size < 1024) return size + ' B';
  if (size < 1024 * 1024) return (size / 1024).toFixed(1) + ' KB';
  return (size / (1024 * 1024)).toFixed(1) + ' MB';
}

function formatTime(time?: string): string {
  if (!time) return '-';
  try {
    return new Date(time).toLocaleString(getLocale());
  } catch {
    return time;
  }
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

  // 1) 走统一接口
  let fileUrl = '';
  try {
    const formData = new FormData();
    formData.append('file', file.file as Blob);

    const xhr = new XMLHttpRequest();
    // uploadUrl 已带 query 时不再追加，否则补 ?module=workflow
    const targetUrl = props.uploadUrl.includes('?')
      ? props.uploadUrl
      : `${props.uploadUrl}?module=workflow`;
    xhr.open('POST', targetUrl);

    const auth = getAuthorization();
    if (auth) xhr.setRequestHeader('Authorization', auth);

    fileUrl = await new Promise<string>((resolve, reject) => {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          onProgress?.({ percent: Math.round((e.loaded / e.total) * 100) });
        }
      };
      xhr.onload = () => {
        if (xhr.status < 200 || xhr.status >= 300) {
          // 透传后端错误信息，便于排查
          let backendMsg = '';
          try {
            backendMsg = JSON.parse(xhr.responseText)?.msg || '';
          } catch {
            // ignore
          }
          reject(new Error(backendMsg || `HTTP ${xhr.status}`));
          return;
        }
        try {
          const resp = JSON.parse(xhr.responseText);
          if (resp?.code !== 200 && resp?.code !== 0 && !resp?.success) {
            reject(new Error(resp?.msg || '上传失败'));
            return;
          }
          const payload = resp?.data || resp;
          const resolvedUrl = payload?.url || payload?.relativePath || '';
          if (!resolvedUrl) {
            reject(new Error(resp?.msg || '上传成功但响应缺 url'));
            return;
          }
          resolve(resolvedUrl);
        } catch (e: any) {
          reject(new Error('解析响应失败: ' + e.message));
        }
      };
      xhr.onerror = () => reject(new Error('网络错误'));
      xhr.send(formData);
    });
  } catch (error: unknown) {
    const err = error as Error;
    message.error(err.message || '上传失败');
    onError?.();
    uploading.value = false;
    return;
  }

  // 2) 元数据落流程实例附件表
  let attachmentId: string | number = String(Date.now());
  try {
    if (props.instanceId) {
      const persisted = await fetchUploadAttachment({
        instId: props.instanceId,
        stepId: props.stepId,
        fileName: file.name,
        fileUrl,
        fileSize: file.file?.size
      } as any);
      attachmentId = (persisted as any)?.id
        || (persisted as any)?.data?.id
        || (persisted as any)?.fileId
        || attachmentId;
    }
  } catch (persistErr) {
    console.warn('[PublicAttachment] 元数据落库失败:', persistErr);
    message.warning('已上传文件，但关联到流程实例失败');
  }

  const attachment: AttachmentRecord = {
    id: String(attachmentId),
    fileName: file.name,
    fileSize: file.file?.size,
    fileType: file.type,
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
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function handlePreview(attachment: AttachmentRecord) {
  previewFile.value = attachment;
  previewVisible.value = true;
  emit('preview', attachment);
}

function canPreview(attachment: AttachmentRecord): boolean {
  return isImageFile(attachment.fileName) || isPdfFile(attachment.fileName);
}
</script>

<template>
  <div class="public-attachment">
    <!-- 上传按钮 -->
    <div v-if="!readonly && uploadable" class="upload-area">
      <NUpload
        multiple
        directory-dnd
        :action="uploadUrl"
        :headers="{ Authorization: getAuthorization() || '' }"
        :custom-request="handleUpload"
        :show-upload-list="false"
        accept="*"
      >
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
          <NText strong class="file-name" style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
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

    <!-- 图片预览弹窗 -->
    <NModal
      v-model:show="previewVisible"
      preset="card"
      title="附件预览"
      style="width: 80%; max-width: 1000px"
    >
      <NSpin :show="previewLoading">
        <NImageGroup v-if="previewFile && isImageFile(previewFile.fileName)">
          <NSpace>
            <NImage
              :src="previewFile.fileUrl"
              :alt="previewFile.fileName"
              style="max-width: 100%; max-height: 600px"
            />
          </NSpace>
        </NImageGroup>
        <iframe
          v-if="previewFile && isPdfFile(previewFile.fileName)"
          :src="previewFile.fileUrl"
          style="width: 100%; height: 600px; border: none"
        />
      </NSpin>
    </NModal>
  </div>
</template>
