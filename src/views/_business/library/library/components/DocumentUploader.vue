<script setup lang="ts">
import { computed, ref } from 'vue';
import { NButton, NIcon, NModal, NProgress, useDialog, useMessage } from 'naive-ui';
import { CloudUploadOutline, EyeOutline, TrashOutline } from '@vicons/ionicons5';
import UploadProgress from './UploadProgress.vue';
import { getSessionToken } from '@/utils/auth/tokenStore';

interface UploadFile {
  uid: string;
  name: string;
  size?: number;
  percentage?: number;
  status: 'pending' | 'uploading' | 'done' | 'error' | 'removed';
  errorMessage?: string;
  url?: string;
  relativeUrl?: string;
  previewUrl?: string;
  file?: File;
}

const props = withDefaults(
  defineProps<{
    accept?: string;
    multiple?: boolean;
    maxSize?: number;
    maxCount?: number;
    disabled?: boolean;
    showProgress?: boolean;
    showFileList?: boolean;
    autoUpload?: boolean;
    uploadUrl?: string;
    uploadDir?: string;
    modelValue?: UploadFile[];
  }>(),
  {
    accept: '.doc,.docx,.pdf,.xls,.xlsx,.ppt,.pptx,.txt,.md',
    multiple: false,
    maxSize: 50,
    maxCount: 10,
    disabled: false,
    showProgress: true,
    showFileList: true,
    autoUpload: false,
    uploadUrl: '/api/flow/FileUploadServer/uploadFile',
    uploadDir: 'library'
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: UploadFile[]): void;
  (e: 'change', value: UploadFile[]): void;
  (e: 'success', file: UploadFile): void;
  (e: 'error', file: UploadFile, error: string): void;
  (e: 'remove', file: UploadFile, index: number): void;
}>();

const message = useMessage();
const dialog = useDialog();

const fileInputRef = ref<HTMLInputElement | null>(null);
const isDragOver = ref(false);
const uploadList = ref<UploadFile[]>([]);
const fileList = ref<UploadFile[]>([]);
const previewVisible = ref(false);
const currentPreview = ref('');

const acceptText = computed(() => {
  const exts = props.accept.split(',').map(e => e.replace('.', '').toUpperCase());
  return exts.join('、');
});

const getFileIcon = (fileName: string) => {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'];
  if (imageExts.includes(ext)) return ImageOutline;
  return DocumentOutline;
};

const formatSize = (bytes?: number) => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Number.parseFloat((bytes / k ** i).toFixed(1))} ${sizes[i]}`;
};

const getStatusText = (status?: string) => {
  const statusMap: Record<string, string> = {
    pending: '等待上传',
    uploading: '上传中',
    done: '上传成功',
    error: '上传失败',
    removed: '已移除'
  };
  return statusMap[status || 'pending'] || '等待上传';
};

const generateUid = () => {
  return `file_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

const validateFile = (file: File): { valid: boolean; message?: string } => {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const allowedExts = props.accept.split(',').map(e => e.replace('.', '').toLowerCase());

  if (!allowedExts.includes(ext)) {
    return { valid: false, message: `不支持 ${ext} 格式` };
  }

  const maxSizeBytes = props.maxSize * 1024 * 1024;
  if (file.size > maxSizeBytes) {
    return { valid: false, message: `文件大小不能超过 ${props.maxSize}MB` };
  }

  return { valid: true };
};

const createFileItem = (file: File): UploadFile => {
  const item: UploadFile = {
    uid: generateUid(),
    name: file.name,
    size: file.size,
    status: 'pending',
    file
  };

  if (file.type.startsWith('image/')) {
    item.previewUrl = URL.createObjectURL(file);
  }

  return item;
};

const handleDragOver = () => {
  if (!props.disabled) {
    isDragOver.value = true;
  }
};

const handleDragLeave = () => {
  isDragOver.value = false;
};

const handleDrop = (e: DragEvent) => {
  isDragOver.value = false;
  if (props.disabled) return;

  const files = e.dataTransfer?.files;
  if (files && files.length > 0) {
    handleFiles(Array.from(files));
  }
};

const triggerFileInput = () => {
  if (!props.disabled) {
    fileInputRef.value?.click();
  }
};

const handleFileChange = (e: Event) => {
  const input = e.target as HTMLInputElement;
  if (input.files && input.files.length > 0) {
    handleFiles(Array.from(input.files));
    input.value = '';
  }
};

const handleFiles = async (files: File[]) => {
  if (files.length + fileList.value.length > props.maxCount) {
    message.warning(`最多只能上传 ${props.maxCount} 个文件`);
    return;
  }

  const newFiles: UploadFile[] = [];

  for (const file of files) {
    const validation = validateFile(file);
    if (!validation.valid) {
      message.warning(validation.message);
      continue;
    }

    const item = createFileItem(file);
    newFiles.push(item);
  }

  fileList.value.push(...newFiles);
  emit('update:modelValue', fileList.value);
  emit('change', fileList.value);

  if (props.autoUpload) {
    for (const file of newFiles) {
      await uploadFile(file);
    }
  }
};

const uploadFile = async (item: UploadFile) => {
  if (!item.file) return;

  item.status = 'uploading';
  item.percentage = 0;

  const formData = new FormData();
  formData.append('file', item.file);
  formData.append('direName', props.uploadDir);

  try {
    const xhr = new XMLHttpRequest();

    xhr.upload.onprogress = e => {
      if (e.lengthComputable) {
        item.percentage = Math.round((e.loaded / e.total) * 100);
      }
    };

    xhr.onload = () => {
      if (xhr.status === 200) {
        try {
          const res = JSON.parse(xhr.responseText);
          if (res.code === 0) {
            item.status = 'done';
            item.url = `/api${res.data.url}`;
            item.relativeUrl = res.data.relativeUrl;
            message.success('上传成功');
            emit('success', item);
          } else {
            item.status = 'error';
            item.errorMessage = res.message || '上传失败';
            emit('error', item, res.message);
          }
        } catch {
          item.status = 'error';
          item.errorMessage = '解析响应失败';
          emit('error', item, '解析响应失败');
        }
      } else {
        item.status = 'error';
        item.errorMessage = '上传失败';
        emit('error', item, '上传失败');
      }
      updateUploadList();
    };

    xhr.onerror = () => {
      item.status = 'error';
      item.errorMessage = '网络错误';
      emit('error', item, '网络错误');
      updateUploadList();
    };

    xhr.open('POST', props.uploadUrl);
    const token = getSessionToken();
    if (token) {
      xhr.setRequestHeader('userAccessToken', token);
    }
    xhr.send(formData);
  } catch (error) {
    item.status = 'error';
    item.errorMessage = '上传异常';
    emit('error', item, String(error));
    updateUploadList();
  }
};

const updateUploadList = () => {
  uploadList.value = [...fileList.value];
};

const handlePreview = (file: UploadFile) => {
  if (file.previewUrl) {
    currentPreview.value = file.previewUrl;
    previewVisible.value = true;
  } else if (file.url) {
    currentPreview.value = file.url;
    previewVisible.value = true;
  }
};

const handleRemove = (file: UploadFile, index: number) => {
  dialog.warning({
    title: '确认移除',
    content: '确定要移除此文件吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      if (file.previewUrl) {
        URL.revokeObjectURL(file.previewUrl);
      }
      fileList.value.splice(index, 1);
      updateUploadList();
      emit('update:modelValue', fileList.value);
      emit('change', fileList.value);
      emit('remove', file, index);
      message.success('已移除');
    }
  });
};

const getUploadedFiles = () => {
  return fileList.value
    .filter(f => f.status === 'done')
    .map(f => ({
      name: f.name,
      url: f.url,
      relativeUrl: f.relativeUrl
    }));
};

const clearFiles = () => {
  fileList.value.forEach(f => {
    if (f.previewUrl) {
      URL.revokeObjectURL(f.previewUrl);
    }
  });
  fileList.value = [];
  uploadList.value = [];
  emit('update:modelValue', fileList.value);
  emit('change', fileList.value);
};

const uploadAll = async () => {
  const pendingFiles = fileList.value.filter(f => f.status === 'pending');
  for (const file of pendingFiles) {
    await uploadFile(file);
  }
};

defineExpose({
  getUploadedFiles,
  clearFiles,
  uploadAll,
  fileList
});
</script>

<template>
  <div class="document-uploader">
    <!-- 拖拽上传区域 -->
    <div
      class="drop-zone"
      :class="[{ 'is-dragover': isDragOver, 'is-disabled': disabled }]"
      role="button"
      tabindex="0"
      @dragover.prevent="handleDragOver"
      @dragleave="handleDragLeave"
      @drop.prevent="handleDrop"
      @click="triggerFileInput"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
    >
      <input
        ref="fileInputRef"
        type="file"
        :accept="accept"
        :multiple="multiple"
        :disabled="disabled"
        hidden
        @change="handleFileChange"
      />
      <div class="drop-zone-content">
        <NIcon size="48" color="#999" aria-hidden="true">
          <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
        </NIcon>
        <p class="drop-text">
          将文件拖拽到此处，或
          <span class="link">点击选择文件</span>
        </p>
        <p class="hint-text">支持 {{ acceptText }} 格式，单个文件不超过 {{ maxSize }}MB</p>
      </div>
    </div>

    <!-- 上传进度 -->
    <UploadProgress v-if="showProgress && uploadList.length > 0" :upload-list="uploadList" />

    <!-- 文件列表 -->
    <div v-if="showFileList && fileList.length > 0" class="file-list">
      <TransitionGroup name="file-item">
        <div v-for="(file, index) in fileList" :key="file.uid || index" class="file-item">
          <div v-if="file.previewUrl" class="file-preview">
            <img :src="file.previewUrl" :alt="file.name" />
          </div>
          <div v-else class="file-icon">
            <NIcon size="32" :component="getFileIcon(file.name)" aria-hidden="true" />
          </div>
          <div class="file-info">
            <div class="file-name">{{ file.name }}</div>
            <div class="file-meta">
              <span class="file-size">{{ formatSize(file.size) }}</span>
              <span class="file-status" :class="file.status">
                {{ getStatusText(file.status) }}
              </span>
            </div>
            <div v-if="file.status === 'uploading'" class="progress-bar">
              <NProgress
                type="line"
                :percentage="file.percentage || 0"
                :show-indicator="false"
                :height="4"
                :border-radius="2"
              />
            </div>
          </div>
          <div class="file-actions">
            <NButton v-if="file.status === 'done'" text type="primary" @click="handlePreview(file)">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                </NIcon>
              </template>
            </NButton>
            <NButton text type="error" :disabled="file.status === 'uploading'" @click="handleRemove(file, index)">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                </NIcon>
              </template>
            </NButton>
          </div>
        </div>
      </TransitionGroup>
    </div>

    <!-- 图片预览弹窗 -->
    <NModal v-model:show="previewVisible" preset="card" title="图片预览" style="max-width: 800px">
      <img :src="currentPreview" alt="Preview" style="width: 100%" />
    </NModal>
  </div>
</template>

<style scoped>
.document-uploader {
  width: 100%;
}

.drop-zone {
  border: 2px dashed #d9d9d9;
  border-radius: 8px;
  padding: 40px 20px;
  text-align: center;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  background: var(--hover-bg-color);
}

.drop-zone:hover {
  border-color: #1890ff;
  background: #f0f7ff;
}

.drop-zone.is-dragover {
  border-color: #1890ff;
  background: #e6f4ff;
}

.drop-zone.is-disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.drop-zone-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.drop-text {
  font-size: 14px;
  color: #666;
  margin: 0;
}

.drop-text .link {
  color: #1890ff;
  cursor: pointer;
}

.hint-text {
  font-size: 12px;
  color: #999;
  margin: 0;
}

.file-list {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.file-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.file-item:hover {
  background: #f0f0f0;
}

.file-preview {
  width: 48px;
  height: 48px;
  border-radius: 6px;
  overflow: hidden;
  flex-shrink: 0;
}

.file-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.file-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #e6e6e6;
  border-radius: 6px;
  flex-shrink: 0;
  color: #666;
}

.file-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.file-name {
  font-size: 14px;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
}

.file-size {
  color: #999;
}

.file-status {
  color: #1890ff;
}

.file-status.done {
  color: #52c41a;
}

.file-status.error {
  color: #ff4d4f;
}

.progress-bar {
  margin-top: 4px;
}

.file-actions {
  display: flex;
  gap: 8px;
}

.file-item-enter-active,
.file-item-leave-active {
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.file-item-enter-from,
.file-item-leave-to {
  opacity: 0;
  transform: translateX(-20px);
}
</style>
