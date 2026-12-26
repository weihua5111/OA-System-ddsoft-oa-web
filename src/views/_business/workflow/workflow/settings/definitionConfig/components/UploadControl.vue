<script setup lang="ts">
/**
 * UploadControl - 上传控件
 * @description 简化的文件上传控件
 */
import { ref, watch } from 'vue';
import { NButton, NIcon, NUpload, NUploadDragger, useMessage } from 'naive-ui';
import type { UploadCustomRequestOptions, UploadFileInfo, UploadProps } from 'naive-ui';
import { uploadToHref } from '@/service/api/unified-upload';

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
// 20261123-chenweihua：上传统一走 /admin/file_upload/direct（customRequest），
// 旧 action='/api/upload' 后端不存在，且 onFinish 只认 response.data.url，拿不到统一入口的数组结构。
const uploadProps: UploadProps = {
  multiple: false,
  showFileList: true,
  accept: props.accept,
  customRequest: async ({ file, onFinish, onError }: UploadCustomRequestOptions) => {
    const raw = (file as any)?.file as File | undefined;
    if (!raw) {
      onError();
      return;
    }
    try {
      const uploaded = await uploadToHref(raw, 'workflow');
      const newList = [
        ...fileList.value,
        { id: Date.now(), name: uploaded.fileName, url: uploaded.fileHref, status: 'finished' as const }
      ];
      fileList.value = newList;
      emit(
        'update:modelValue',
        newList.map(f => f.url)
      );
      props.handleChangeDone?.(newList);
      onFinish();
    } catch (e) {
      console.error('[UploadControl] 上传失败', e);
      message.error('上传失败');
      onError();
    }
  },
  onRemove: ({ file }: { file: UploadFileInfo }) => {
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
