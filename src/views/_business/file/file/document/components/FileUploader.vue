<script setup lang="tsx">
/**
 * 文件上传组件
 * 支持拖拽上传、覆盖上传功能
 */
import { ref, computed } from 'vue';
import {
  NUpload,
  NButton,
  NProgress,
  NIcon,
  NText,
  NSpace,
  NModal,
  useMessage,
  UploadFileInfo,
  UploadCustomRequestOptions
} from 'naive-ui';
import type { UploadProps } from 'naive-ui';
import { Icon } from '@iconify/vue';;
import { fetchFileUpload } from '@/service/api/document-api';

defineOptions({
  name: 'FileUploader'
});

interface Props {
  /** 上传按钮文字 */
  text?: string;
  /** 上传目标路径 */
  path?: string;
  /** 上传目标父ID */
  parentId?: string | number;
  /** 是否显示上传列表 */
  showUploadList?: boolean;
  /** 上传数量限制 */
  maxCount?: number;
  /** 是否禁用 */
  disabled?: boolean;
  /** 是否显示按钮 */
  showButton?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  text: '上传文件',
  path: '',
  parentId: '',
  showUploadList: true,
  maxCount: 10,
  disabled: false,
  showButton: true
});

const emit = defineEmits<{
  (e: 'success', file: any): void;
  (e: 'error', error: any): void;
  (e: 'change', fileList: any[]): void;
}>();

const message = useMessage();

// 上传文件列表
const fileList = ref<UploadFileInfo[]>([]);

// 上传进度
const uploadProgress = ref<Record<string, number>>({});

// 上传状态
const uploadStatus = ref<Record<string, 'pending' | 'uploading' | 'success' | 'error'>>({});

// 自定义上传请求
async function customRequest({ file, action, headers, onFinish, onError, onProgress }: UploadCustomRequestOptions) {
  try {
    uploadStatus.value[file.id] = 'uploading';
    uploadProgress.value[file.id] = 0;

    const formData = new FormData();
    formData.append('upfile', file.file as File);
    
    if (props.parentId) {
      formData.append('parentId', String(props.parentId));
    }
    if (props.path) {
      formData.append('path', props.path);
    }
    formData.append('type', 'normal');

    const res = await fetchFileUpload(formData);

    if (res.code === 0 || res.code === '0') {
      uploadStatus.value[file.id] = 'success';
      uploadProgress.value[file.id] = 100;
      message.success(`${file.name} 上传成功`);
      emit('success', res.data?.[0] || file);
      onFinish();
    } else {
      uploadStatus.value[file.id] = 'error';
      message.error(res.message || res.msg || `${file.name} 上传失败`);
      onError(new Error(res.message || '上传失败'));
      emit('error', res);
    }
  } catch (error: any) {
    uploadStatus.value[file.id] = 'error';
    message.error(`${file.name} 上传失败: ${error.message}`);
    onError(error);
    emit('error', error);
  }
}

// 处理文件变化
function handleChange(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  fileList.value = options.fileList;
  emit('change', options.fileList);
}

// 获取上传列表
function getUploadList() {
  return fileList.value;
}

// 清除上传列表
function clearFiles() {
  fileList.value = [];
  uploadProgress.value = {};
  uploadStatus.value = {};
}

// 移除文件
function removeFile(file: UploadFileInfo) {
  const index = fileList.value.findIndex(f => f.id === file.id);
  if (index > -1) {
    fileList.value.splice(index, 1);
    delete uploadProgress.value[file.id];
    delete uploadStatus.value[file.id];
  }
}

// 获取文件状态图标
function getStatusIcon(status: string) {
  switch (status) {
    case 'success':
      return CheckmarkCircle;
    case 'error':
      return CloseCircle;
    case 'uploading':
      return AlertCircle;
    default:
      return AlertCircle;
  }
}

// 获取文件状态颜色
function getStatusColor(status: string) {
  switch (status) {
    case 'success':
      return '#18a058';
    case 'error':
      return '#d03050';
    case 'uploading':
      return '#2080f0';
    default:
      return '#999';
  }
}

// 暴露方法给父组件
defineExpose({
  getUploadList,
  clearFiles,
  removeFile
});
</script>

<template>
  <div class="file-uploader">
    <NUpload
      :action="undefined"
      :custom-request="customRequest"
      :show-file-list="showUploadList"
      :file-list="fileList"
      multiple
      :max="maxCount"
      :disabled="disabled"
      draggable
      @change="handleChange"
    >
      <div v-if="showButton" class="upload-trigger">
        <Icon icon="ion:-cloud-upload" aria-hidden="true" />
        <NText depth="3" style="margin-top: 8px;">
          {{ text || '点击或拖拽文件到此处上传' }}
        </NText>
      </div>
    </NUpload>

    <!-- 自定义上传进度列表 -->
    <div v-if="Object.keys(uploadProgress).length > 0" class="upload-progress-list">
      <div
        v-for="(progress, fileId) in uploadProgress"
        :key="fileId"
        class="upload-progress-item"
      >
        <div class="progress-info">
          <NIcon
            :color="getStatusColor(uploadStatus[fileId])"
            size="16"
           aria-hidden="true">
            <component :is="getStatusIcon(uploadStatus[fileId])" />
          </NIcon>
          <span class="file-name">{{ fileId }}</span>
        </div>
        <NProgress
          v-if="uploadStatus[fileId] === 'uploading'"
          type="line"
          :percentage="progress"
          :show-indicator="false"
          :height="4"
          status="success"
        />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.file-uploader {
  .upload-trigger {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 32px;
    border: 1px dashed #d9d9d9;
    border-radius: 8px;
    cursor: pointer;
    transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
    
    &:hover {
      border-color: #2080f0;
      background: var(--hover-bg-color);
    }
  }
  
  .upload-progress-list {
    margin-top: 16px;
    
    .upload-progress-item {
      padding: 8px 12px;
      background: var(--hover-bg-color);
      border-radius: 4px;
      margin-bottom: 8px;
      
      .progress-info {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 4px;
        
        .file-name {
          font-size: 13px;
          color: #666;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      }
    }
  }
}
</style>
