<script setup lang="ts">
/**
 * UploadControl - 上传控件
 * @description 简化的文件上传控件
 */
import { ref, watch } from 'vue';
import { NButton, NIcon, NUpload, NUploadDragger, useMessage } from 'naive-ui';
import type { UploadFile, UploadProps } from 'naive-ui';
import { getAuthorization } from '@/service/request/shared';

const props = defineProps<{
  modelValue?: string[];
  limit?: number;
  accept?: string;
  handleChangeDone?: (fileList: any[]) => void;
  handleChangeRemoved?: (fileList: any[]) => void;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: string[]): void;
}>();

defineOptions({ name: 'UploadControl' });

const message = useMessage();
const fileList = ref<any[]>([]);

// 监听 modelValue 变化
watch(
  () => props.modelValue,
  val => {
    if (val && val.length > 0) {
      fileList.value = val.map((url, index) => ({
        id: index,
        name: url.substring(url.lastIndexOf('/') + 1),
        url,
        status: 'finished'
      }));
    } else {
      fileList.value = [];
    }
  },
  { immediate: true }
);

// 上传配置
const uploadProps: UploadProps = {
  action: '/api/upload',
  headers: {
    Authorization: getAuthorization() || ''
  },
  multiple: false,
  showFileList: true,
  accept: props.accept,
  onFinish: ({ file }: { file: UploadFile }) => {
    const response = (file as any).response;
    if (response && response.data) {
      const url = response.data.url;
      const newList = [...fileList.value, { ...file, url, id: Date.now() }];
      fileList.value = newList;
      emit(
        'update:modelValue',
        newList.map(f => f.url)
      );
      props.handleChangeDone?.(newList);
      return file;
    }
    message.error('上传失败');
    return null;
  },
  onRemove: ({ file }: { file: UploadFile }) => {
    const newList = fileList.value.filter(f => f.id !== file.id);
    fileList.value = newList;
    emit(
      'update:modelValue',
      newList.map(f => f.url)
    );
    props.handleChangeRemoved?.(newList);
  }
};
</script>

<template>
  <div class="upload-control">
    <NUpload v-bind="uploadProps" :file-list="fileList" :max="props.limit || 1">
      <NButton size="small">
        <template #icon>
          <NIcon aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 16h6v-6h4l-7-7-7 7h4v6zm-4 2h14v2H5v-2z" /></svg>
          </NIcon>
        </template>
        上传
      </NButton>
    </NUpload>
  </div>
</template>

<style scoped>
.upload-control {
  display: inline-block;
}
</style>
