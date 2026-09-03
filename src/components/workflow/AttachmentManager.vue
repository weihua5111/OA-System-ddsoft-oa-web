<script setup lang="ts">
import { getLocale } from '@/utils/format';
/**
 * AttachmentManager - 流程附件管理组件
 *
 * 功能:
 * 1. 附件上传下载管理
 * 2. 支持拖拽上传
 * 3. 支持仅PDF、Office文档在线预览
 * 4. 预览
 * 5. 下载
 * 6. 删除
 *
 * 属性:
 * - 实例ID
 * - 步骤ID
 * - 附件列表
 * - 只读
 * - 最大数量
 */
import { defineOptions } from 'vue';
import { ref, computed, watch } from 'vue';
import {
  NCard,
  NUpload,
  NButton,
  NSpace,
  NImage,
  NImageGroup,
  NProgress,
  NTag,
  NEmpty,
  NSpin,
  NModal,
  NPopconfirm,
  NPopover,
  useMessage,
  useDialog,
  type UploadFileInfo,
  type UploadCustomRequestOptions
} from 'naive-ui';
import { $t } from '@/locales';
// 20260729-对齐 doc/FILE_UPLOAD_GUIDE.md：上传到 /flowengine/file/upload 后，再调 addattach 写流程实例附件表
import { fetchUploadAttachment, fetchDeleteAttachment } from '@/service/api/workflow';
import type { FlowAttachment } from '@/service/api/workflow/types';
// 20260729-对齐：统一鉴权 + 统一上传
import { getAuthorization } from '@/service/request/shared';

defineOptions({ name: 'AttachmentManager' });

interface Props {
  /** 实例ID */
  instId: string;
  /** 步骤ID */
  stepId?: string;
  /** 附件列表 */
  attachments?: FlowAttachment[];
  /** 只读 */
  readonly?: boolean;
  /** 最大数量 */
  maxCount?: number;
  /** 最大大小(MB) */
  maxSize?: number;
  /** 接受的文件类型 */
  accept?: string;
  /** 显示进度条 */
  showProgress?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  instId: '',
  stepId: '',
  attachments: () => [],
  readonly: false,
  maxCount: 10,
  maxSize: 100,
  accept: '*',
  showProgress: true
});

const emit = defineEmits<{
  (e: 'update:attachments', attachments: FlowAttachment[]): void;
  (e: 'change', attachments: FlowAttachment[]): void;
  (e: 'preview', attachment: FlowAttachment): void;
  (e: 'download', attachment: FlowAttachment): void;
}>();

const message = useMessage();
const dialog = useDialog();

// ==================== 状态 ====================

/** 附件列表 */
const attachmentList = ref<FlowAttachment[]>([...props.attachments]);

/** 上传中的文件映射 */
const uploadingFiles = ref<Map<string, { name: string; progress: number; status: 'uploading' | 'success' | 'error' }>>(new Map());

/** 预览状态 */
const previewVisible = ref(false);
const previewFile = ref<FlowAttachment | null>(null);
const previewUrl = ref('');

/** 拖拽状态 */
const isDragging = ref(false);

/**
 * 上传地址 —— 20260729-对齐 doc/FILE_UPLOAD_GUIDE.md：
 * 上传本身走统一接口 /flowengine/file/upload?module=workflow，
 * 然后再调用 /workflow/inststep/addattach 把元数据 + url 写入流程实例附件表。
 */
const uploadUrl = '/flowengine/file/upload?module=workflow';

// ==================== 计算属性 ====================

/** 是否可以上传 */
const canUpload = computed(() => {
  if (props.readonly) return false;
  return attachmentList.value.length < props.maxCount;
});

/** 剩余数量 */
const remainingCount = computed(() => {
  return Math.max(0, props.maxCount - attachmentList.value.length);
});

/** 上传中的文件列表 */
const uploadingList = computed(() => {
  return Array.from(uploadingFiles.value.entries()).map(([id, info]) => ({
    id,
    ...info
  }));
});

// ==================== 方法 ====================

/** 是否为图片文件 */
function isImageFile(fileName: string): boolean {
  return /\.(jpg|jpeg|png|gif|bmp|webp|svg)$/i.test(fileName);
}

/** 是否为PDF文件 */
function isPdfFile(fileName: string): boolean {
  return /\.pdf$/i.test(fileName);
}

/** 是否为Office文件 */
function isOfficeFile(fileName: string): boolean {
  return /\.(doc|docx|xls|xlsx|ppt|pptx)$/i.test(fileName);
}

/** 获取文件图标 */
function getFileIcon(fileName: string): string {
  if (isImageFile(fileName)) return 'material-symbols:image';
  if (isPdfFile(fileName)) return 'material-symbols:picture-as-pdf';
  if (isOfficeFile(fileName)) {
    if (/\.(doc|docx)$/i.test(fileName)) return 'material-symbols:description';
    if (/\.(xls|xlsx)$/i.test(fileName)) return 'material-symbols:table-chart';
    if (/\.(ppt|pptx)$/i.test(fileName)) return 'material-symbols:slides';
  }
  return 'material-symbols:attach-file';
}

/** 格式化文件大小 */
function formatFileSize(bytes?: number): string {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

/**
 * 处理上传 —— 20260729-对齐 doc/FILE_UPLOAD_GUIDE.md：
 *   1) 把文件 POST 到 /flowengine/file/upload?module=workflow（统一接口）
 *   2) 拿 url 后调用 /workflow/inststep/addattach 存流程实例附件表
 *   3) 把元数据 + url 拼到本地 attachmentList
 */
async function handleUpload(options: UploadCustomRequestOptions) {
  const { file, onProgress, onFinish, onError } = options;
  const fileInfo = file as File;

  // 检查大小
  const maxBytes = props.maxSize * 1024 * 1024;
  if (fileInfo.size > maxBytes) {
    message.warning(`文件大小不能超过 ${props.maxSize}MB`);
    onError();
    return;
  }

  const fileId = `upload_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  uploadingFiles.value.set(fileId, {
    name: fileInfo.name,
    progress: 0,
    status: 'uploading'
  });

  try {
    // 步骤 1：统一接口上传物理文件
    const formData = new FormData();
    formData.append('file', fileInfo);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', uploadUrl);

    // Sa-Token Bearer Authorization
    const auth = getAuthorization();
    if (auth) xhr.setRequestHeader('Authorization', auth);

    const fileUrl: string = await new Promise<string>((resolve, reject) => {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const percent = Math.round((e.loaded / e.total) * 100);
          uploadingFiles.value.set(fileId, {
            name: fileInfo.name,
            progress: percent,
            status: 'uploading'
          });
          onProgress?.({ percent });
        }
      };
      xhr.onload = () => {
        if (xhr.status < 200 || xhr.status >= 300) {
          // 透传后端错误信息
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

    // 步骤 2：把元数据存到流程实例附件表
    let attachmentId: string | number = fileId;
    try {
      const persisted = await fetchUploadAttachment({
        instId: props.instId,
        stepId: props.stepId,
        fileName: fileInfo.name,
        fileUrl,
        fileSize: fileInfo.size
      } as any);
      // 任一字段兼容
      attachmentId = (persisted as any)?.id
        || (persisted as any)?.data?.id
        || (persisted as any)?.fileId
        || fileId;
    } catch (persistErr) {
      // 业务落库失败仅提示，已上传的文件保留在统一存储中
      console.warn('[AttachmentManager] 元数据落库失败，但文件已上传：', persistErr);
      message.warning('文件已上传，但关联到流程实例失败，可稍后重试');
    }

    // 步骤 3：推到本地列表
    const attachment: FlowAttachment = {
      id: attachmentId,
      instanceId: props.instId,
      stepId: props.stepId,
      fileName: fileInfo.name,
      fileUrl,
      fileSize: fileInfo.size,
      fileType: fileInfo.type,
      uploadUserId: '',
      uploadUserName: ''
    };

    attachmentList.value = [...attachmentList.value, attachment];
    emit('update:attachments', attachmentList.value);
    emit('change', attachmentList.value);

    uploadingFiles.value.set(fileId, {
      name: fileInfo.name,
      progress: 100,
      status: 'success'
    });
    message.success('上传成功');
    onFinish?.();

    setTimeout(() => {
      uploadingFiles.value.delete(fileId);
    }, 2000);
  } catch (error) {
    uploadingFiles.value.set(fileId, {
      name: fileInfo.name,
      progress: 0,
      status: 'error'
    });
    message.error((error as Error)?.message || '上传失败');
    onError?.();
    // 错误状态停留 2 秒后清理，避免堆积在列表里
    setTimeout(() => {
      uploadingFiles.value.delete(fileId);
    }, 2000);
  }
}

/** 预览 */
function handlePreview(attachment: FlowAttachment) {
  previewFile.value = attachment;
  previewUrl.value = attachment.fileUrl;
  previewVisible.value = true;
  emit('preview', attachment);
}

/** 下载 */
function handleDownload(attachment: FlowAttachment) {
  const link = document.createElement('a');
  link.href = attachment.fileUrl;
  link.download = attachment.fileName;
  link.target = '_blank';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  emit('download', attachment);
}

/** 删除 */
async function handleDelete(attachment: FlowAttachment) {
  if (props.readonly) return;

  try {
    if (attachment.id && !attachment.id.startsWith('upload_')) {
      await fetchDeleteAttachment(attachment.id);
    }
    attachmentList.value = attachmentList.value.filter(a => a.id !== attachment.id);
    emit('update:attachments', attachmentList.value);
    emit('change', attachmentList.value);
    message.success('删除成功');
  } catch {
    message.error('删除失败');
  }
}

/** 复制链接 */
function handleCopyLink(attachment: FlowAttachment) {
  navigator.clipboard.writeText(attachment.fileUrl);
  message.success('链接已复制到剪贴板');
}

/** 拖拽进入 */
function handleDragEnter(e: DragEvent) {
  if (props.readonly) return;
  e.preventDefault();
  isDragging.value = true;
}

function handleDragOver(e: DragEvent) {
  if (props.readonly) return;
  e.preventDefault();
}

function handleDragLeave(e: DragEvent) {
  if (props.readonly) return;
  e.preventDefault();
  isDragging.value = false;
}

function handleDrop(e: DragEvent) {
  if (props.readonly) return;
  e.preventDefault();
  isDragging.value = false;

  const files = e.dataTransfer?.files;
  if (files && files.length > 0) {
    const fileList = Array.from(files);
    fileList.forEach(file => {
      handleUpload({
        file,
        onProgress: () => {},
        onFinish: () => {},
        onError: () => {}
      } as any);
    });
  }
}

/** 20260729-对齐：统一鉴权（Sa-Token Bearer） */
function getHeaders(): Record<string, string> {
  return {
    Authorization: getAuthorization() || ''
  };
}

/** 格式化时间 */
function formatTime(time?: string): string {
  if (!time) return '';
  const date = new Date(time);
  return date.toLocaleString(getLocale(), {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/** 获取文件类型 */
function getFileType(fileName: string): string {
  if (/\.(jpg|jpeg|png|gif|bmp|webp|svg)$/i.test(fileName)) return 'image';
  if (/\.pdf$/i.test(fileName)) return 'pdf';
  if (/\.(doc|docx)$/i.test(fileName)) return 'word';
  if (/\.(xls|xlsx)$/i.test(fileName)) return 'excel';
  if (/\.(ppt|pptx)$/i.test(fileName)) return 'ppt';
  return 'other';
}

// ==================== 监听 ====================

watch(() => props.attachments, (val) => {
  attachmentList.value = [...val];
}, { immediate: true, deep: true });

// ==================== 暴露 ====================

defineExpose({
  getAttachments: () => attachmentList.value,
  setAttachments: (attachments: FlowAttachment[]) => {
    attachmentList.value = [...attachments];
    emit('update:attachments', attachmentList.value);
    emit('change', attachmentList.value);
  },
  clearAttachments: () => {
    attachmentList.value = [];
    emit('update:attachments', []);
    emit('change', []);
  }
});
</script>

<template>
  <div
    class="attachment-manager"
    @dragenter="handleDragEnter"
    @dragover="handleDragOver"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
  >
    <NCard
      :title="$t('workflow.form.attachment')"
      :bordered="true"
      size="small"
      class="attachment-card"
    >
      <template #header-extra>
        <NSpace :size="12">
          <NTag v-if="!readonly" type="info" size="small">
            {{ attachmentList.length }} / {{ maxCount }}
          </NTag>
          <NTag v-if="!readonly && remainingCount > 0" type="success" size="small">
            剩余 {{ remainingCount }} 个
          </NTag>
        </NSpace>
      </template>

      <!-- 上传区域 -->
      <div
        v-if="!readonly && canUpload"
        class="upload-area"
        :class="{ 'upload-area--dragging': isDragging }"
      >
        <NUpload
          :multiple="true"
          :max="remainingCount"
          :accept="accept === '*' ? '' : accept"
          :custom-request="handleUpload"
          :headers="getHeaders()"
          :show-file-list="false"
          drag
        >
          <div class="upload-content">
            <Icon icon="material-symbols:cloud-upload" class="upload-icon" aria-hidden="true" />
            <p class="upload-text">
              将文件拖拽到此处，或<span class="upload-link">点击上传</span>
            </p>
            <p class="upload-hint">
              支持多种格式，单个文件不超过{{ maxSize }}MB
            </p>
          </div>
        </NUpload>
      </div>

      <!-- 上传列表 -->
      <div v-if="showProgress && uploadingList.length > 0" class="uploading-list">
        <div
          v-for="item in uploadingList"
          :key="item.id"
          class="uploading-item"
        >
          <Icon :icon="getFileIcon(item.name)" class="file-icon" aria-hidden="true" />
          <span class="file-name">{{ item.name }}</span>
          <NProgress
            v-if="item.status === 'uploading'"
            type="line"
            :percentage="item.progress"
            :show-indicator="false"
            status="primary"
            class="upload-progress"
          />
          <NTag v-else-if="item.status === 'success'" type="success" size="small">
            上传成功
          </NTag>
          <NTag v-else type="error" size="small">
            上传失败
          </NTag>
        </div>
      </div>

      <!-- 附件列表 -->
      <NScrollbar v-if="attachmentList.length > 0" style="max-height: 400px">
        <div class="attachment-list">
          <div
            v-for="attachment in attachmentList"
            :key="attachment.id"
            class="attachment-item"
          >
            <!-- 缩略图 -->
            <div class="attachment-thumb">
              <NImage
                v-if="isImageFile(attachment.fileName)"
                :src="attachment.fileUrl"
                width="48"
                height="48"
                object-fit="cover"
                preview
                :preview-src="attachment.fileUrl"
                style="border-radius: 6px"
              />
              <div v-else class="file-icon-wrapper" :class="`file-icon--${getFileType(attachment.fileName)}`">
                <Icon :icon="getFileIcon(attachment.fileName)" class="thumb-icon" aria-hidden="true" />
              </div>
            </div>

            <!-- 文件信息 -->
            <div class="attachment-info">
              <p class="file-name" :title="attachment.fileName">
                {{ attachment.fileName }}
              </p>
              <p class="file-meta">
                <span class="file-size">{{ formatFileSize(attachment.fileSize) }}</span>
                <span v-if="attachment.createTime" class="file-time">
                  {{ formatTime(attachment.createTime) }}
                </span>
              </p>
            </div>

            <!-- 操作按钮 -->
            <div class="attachment-actions">
              <!-- 预览 -->
              <NPopover trigger="hover" placement="top">
                <template #trigger>
                  <NButton
                    text
                    size="small"
                    @click="handlePreview(attachment)"
                  >
                    <template #icon>
                      <Icon icon="material-symbols:visibility" aria-hidden="true" />
                    </template>
                  </NButton>
                </template>
                预览
              </NPopover>

              <!-- 下载 -->
              <NPopover trigger="hover" placement="top">
                <template #trigger>
                  <NButton
                    text
                    size="small"
                    @click="handleDownload(attachment)"
                  >
                    <template #icon>
                      <Icon icon="material-symbols:download" aria-hidden="true" />
                    </template>
                  </NButton>
                </template>
                下载
              </NPopover>

              <!-- 复制链接 -->
              <NPopover trigger="hover" placement="top">
                <template #trigger>
                  <NButton
                    text
                    size="small"
                    @click="handleCopyLink(attachment)"
                  >
                    <template #icon>
                      <Icon icon="material-symbols:content-copy" aria-hidden="true" />
                    </template>
                  </NButton>
                </template>
                复制链接
              </NPopover>

              <!-- 删除 -->
              <NPopconfirm
                v-if="!readonly"
                @positive-click="handleDelete(attachment)"
              >
                <template #trigger>
                  <NButton
                    text
                    size="small"
                    type="error"
                  >
                    <template #icon>
                      <Icon icon="material-symbols:delete" aria-hidden="true" />
                    </template>
                  </NButton>
                </template>
                {{ $t('common.confirmDelete') }}
              </NPopconfirm>
            </div>
          </div>
        </div>
      </NScrollbar>

      <!-- 空状态 -->
      <NEmpty
        v-else-if="attachmentList.length === 0 && !readonly"
        :description="'暂无附件'"
        class="attachment-empty"
      >
        <template #icon>
          <Icon icon="material-symbols:folder-open" aria-hidden="true" />
        </template>
      </NEmpty>
    </NCard>

    <!-- 预览弹窗 -->
    <NModal
      v-model:show="previewVisible"
      preset="card"
      :title="previewFile?.fileName || '预览'"
      style="width: 90%; max-width: 1200px"
      :bordered="false"
    >
      <div class="preview-content">
        <!-- 图片预览 -->
        <NImage
          v-if="previewFile && isImageFile(previewFile.fileName)"
          :src="previewUrl"
          preview
          style="max-height: 70vh"
        />

        <!-- PDF预览 -->
        <iframe
          v-else-if="previewFile && isPdfFile(previewFile.fileName)"
          :src="previewUrl"
          class="pdf-preview"
        />

        <!-- Office文档在线预览 -->
        <div
          v-else-if="previewFile && isOfficeFile(previewFile.fileName)"
          class="office-preview"
        >
          <Icon :icon="getFileIcon(previewFile.fileName)" class="office-icon" aria-hidden="true" />
          <p class="office-text">正在预览 {{ previewFile.fileName }}...</p>
          <NButton
            type="primary"
            tag="a"
            :href="`https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(previewUrl)}`"
            target="_blank"
          >
            Office在线预览
          </NButton>
          <NButton @click="handleDownload(previewFile)">
            <template #icon>
              <Icon icon="material-symbols:download" aria-hidden="true" />
            </template>
            下载文件
          </NButton>
        </div>

        <!-- 其他文件 -->
        <div v-else class="other-preview">
          <Icon :icon="getFileIcon(previewFile?.fileName || '')" class="file-icon-large" aria-hidden="true" />
          <p>{{ previewFile?.fileName }}</p>
          <NSpace>
            <NButton @click="handleDownload(previewFile!)">
              <template #icon>
                <Icon icon="material-symbols:download" aria-hidden="true" />
              </template>
              下载
            </NButton>
          </NSpace>
        </div>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.attachment-manager {
  width: 100%;
}

.attachment-card {
  border-radius: 8px;
}

.upload-area {
  border: 2px dashed var(--n-border-color);
  border-radius: 8px;
  padding: 24px;
  margin-bottom: 16px;
  transition: transform 0.3s ease, opacity 0.3s ease, background-color 0.3s ease, border-color 0.3s ease, color 0.3s ease, box-shadow 0.3s ease;
}

.upload-area--dragging {
  border-color: var(--n-primary-color);
  background: var(--n-primary-color-hover);
}

.upload-content {
  text-align: center;
}

.upload-icon {
  font-size: 48px;
  color: var(--n-primary-color);
  margin-bottom: 12px;
}

.upload-text {
  font-size: 14px;
  color: var(--n-text-color-2);
  margin-bottom: 8px;
}

.upload-link {
  color: var(--n-primary-color);
  cursor: pointer;
}

.upload-hint {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.uploading-list {
  margin-bottom: 16px;
  padding: 12px;
  background: #fafafa;
  border-radius: 8px;
}

.uploading-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
}

.uploading-item:not(:last-child) {
  border-bottom: 1px solid var(--n-border-color);
}

.file-icon {
  font-size: 20px;
  color: var(--n-text-color-2);
}

.upload-progress {
  flex: 1;
  max-width: 200px;
}

.attachment-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.attachment-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 8px;
  transition: transform 0.2s ease, opacity 0.2s ease, background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
}

.attachment-item:hover {
  background: var(--n-color-hover);
}

.attachment-thumb {
  flex-shrink: 0;
}

.file-icon-wrapper {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f5f5f5;
  border-radius: 6px;
}

.thumb-icon {
  font-size: 24px;
  color: var(--n-text-color-2);
}

.file-icon-wrapper.file-icon--pdf .thumb-icon {
  color: #e74c3c;
}

.file-icon-wrapper.file-icon--word .thumb-icon {
  color: #3498db;
}

.file-icon-wrapper.file-icon--excel .thumb-icon {
  color: #27ae60;
}

.file-icon-wrapper.file-icon--ppt .thumb-icon {
  color: #e67e22;
}

.attachment-info {
  flex: 1;
  min-width: 0;
}

.attachment-info .file-name {
  font-size: 14px;
  color: var(--n-text-color-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin: 0 0 4px 0;
}

.file-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--n-text-color-3);
  margin: 0;
}

.attachment-actions {
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.attachment-item:hover .attachment-actions {
  opacity: 1;
}

.attachment-empty {
  padding: 32px 0;
}

.preview-content {
  min-height: 300px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.pdf-preview {
  width: 100%;
  height: 70vh;
  border: none;
}

.office-preview {
  text-align: center;
  padding: 48px;
}

.office-icon {
  font-size: 64px;
  color: var(--n-primary-color);
  margin-bottom: 16px;
}

.office-text {
  color: var(--n-text-color-2);
  margin-bottom: 16px;
}

.other-preview {
  text-align: center;
  padding: 48px;
}

.file-icon-large {
  font-size: 64px;
  color: var(--n-text-color-3);
  margin-bottom: 16px;
}
</style>
