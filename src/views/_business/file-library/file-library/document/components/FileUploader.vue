<script setup lang="ts">
/**
 * 文件上传组件
 * 支持拖拽上传和点击上传
 */
import { ref, computed, watch } from 'vue';
import { NUpload, NUploadDragger, NButton, NProgress, NIcon, useMessage } from 'naive-ui';
import type { UploadFile, UploadRequestOptions } from 'naive-ui';



defineOptions({
  name: 'FileUploader'
});

interface Props {
  /** 上传按钮文字 */
  buttonText?: string;
  /** 是否显示上传按钮 */
  showButton?: boolean;
  /** 是否显示拖拽区域 */
  showDragger?: boolean;
  /** 上传文件大小限制(MB) */
  maxSize?: number;
  /** 允许的文件类型 */
  accept?: string;
  /** 是否禁用 */
  disabled?: boolean;
  /** 上传到的父目录ID */
  parentId?: string | number;
  /** 上传到的路径 */
  path?: string;
}

const props = withDefaults(defineProps<Props>(), {
  buttonText: '上传文件',
  showButton: true,
  showDragger: false,
  maxSize: 100,
  disabled: false,
  parentId: '',
  path: ''
});

const emit = defineEmits<{
  (e: 'success', file: any): void;
  (e: 'error', error: any): void;
  (e: 'progress', progress: number, file: UploadFile): void;
}>();

const message = useMessage();

// 文件列表
const fileList = ref<UploadFile[]>([]);

// 上传提示文字
const uploadTip = computed(() => {
  return `上传文件大小不能超过 ${props.maxSize}MB`;
});

// 获取Token
function getToken(): string {
  const token = localStorage.getItem('pro__Access-Token');
  if (token) {
    const parsed = JSON.parse(token);
    return parsed.value || '';
  }
  return '';
}

// 上传前校验
function beforeUpload(options: { file: UploadFile }) {
  const { file } = options;

  // 检查文件大小
  const fileSizeMB = file.file?.size ? file.file.size / 1024 / 1024 : 0;
  if (fileSizeMB > props.maxSize) {
    message.warning(`文件 ${file.name} 大小超过 ${props.maxSize}MB 限制`);
    return false;
  }

  return true;
}

// 自定义上传
async function customRequest(options: UploadRequestOptions) {
  const { file, onProgress, onFinish, onError } = options;

  try {
    const token = getToken();
    const formData = new FormData();
    formData.append('upfile', file as any);

    if (props.parentId) {
      formData.append('parentId', String(props.parentId));
    }
    if (props.path) {
      formData.append('path', props.path);
    }
    formData.append('type', 'normal');

    const xhr = new XMLHttpRequest();

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        const percent = Math.round((e.loaded / e.total) * 100);
        onProgress?.({ event: e, percent } as any);
        emit('progress', percent, file as UploadFile);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const res = JSON.parse(xhr.responseText);
        if (res.code === '0' || res.code === 0) {
          message.success('文件上传成功');
          emit('success', res.data || res);
          onFinish?.();
        } else {
          message.error(res.message || res.msg || '上传失败');
          onError?.(new Error(res.message || '上传失败'));
          emit('error', res);
        }
      } else {
        message.error('上传失败');
        onError?.(new Error('上传失败'));
        emit('error', xhr);
      }
    };

    xhr.onerror = () => {
      message.error('上传请求失败');
      onError?.(new Error('上传请求失败'));
      emit('error', xhr);
    };

    xhr.open('POST', '/api/fe/file_upload/direct');
    xhr.setRequestHeader('Access-Token', token);
    xhr.setRequestHeader('userAccessToken', token);
    xhr.send(formData);

  } catch (error) {
    console.error('上传异常:', error);
    message.error('上传异常');
    onError?.(error as Error);
    emit('error', error);
  }
}

// 处理文件变化
watch(fileList, (newList) => {
  // 可以在此处处理文件列表变化
});

// 清除文件列表
function clearFiles() {
  fileList.value = [];
}

// 移除单个文件
function removeFile(file: UploadFile) {
  const index = fileList.value.findIndex(f => f.id === file.id);
  if (index > -1) {
    fileList.value.splice(index, 1);
  }
}

defineExpose({ clearFiles, removeFile, fileList });
</script>

<template>
  <div class="file-uploader">
    <NUpload
      v-model:file-list="fileList"
      :custom-request="customRequest"
      :before-upload="beforeUpload"
      :accept="accept"
      :disabled="disabled"
      :max="999"
    >
      <template v-if="showDragger">
        <NUploadDragger>
          <div style="padding: 20px 0">
            <NIcon size="48" depth="3" aria-hidden="true">
              <span style="font-size: 48px">📁</span>
            </NIcon>
            <p style="margin: 8px 0 0">
              点击或者拖拽文件到该区域来上传
            </p>
            <p style="margin: 4px 0 0; font-size: 13px; color: #999">
              {{ uploadTip }}
            </p>
          </div>
        </NUploadDragger>
      </template>
      <NButton v-if="showButton" type="primary" :disabled="disabled">
        {{ buttonText }}
      </NButton>
    </NUpload>
  </div>
</template>

<style scoped>
.file-uploader {
  display: inline-block;
}
</style>
