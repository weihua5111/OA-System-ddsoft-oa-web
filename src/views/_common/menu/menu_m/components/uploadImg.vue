<script setup lang="ts">
import { ref, watch } from 'vue';
import { NButton, NIcon, NImage, NModal, NSpin, NUpload, useMessage } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import { useAuthStore } from '@/store/modules/auth';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';

const props = defineProps<{
  modelValue?: string;
  direName?: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'change', value: string): void;
}>();

defineOptions({ name: 'UploadImg' });

const message = useMessage();
const authStore = useAuthStore();

// 上传配置
const uploadUrl = '/api/flow/FileUploadServer/uploadFile';
const uploadData = { direName: props.direName || 'fly' };
const uploadHeaders = { userAccessToken: authStore.token || '' };

// 状态
const uploading = ref(false);
const previewVisible = ref(false);
const previewImage = ref('');
const fileList = ref<UploadFileInfo[]>([]);

// 监听值变化
watch(
  () => props.modelValue,
  val => {
    if (val) {
      fileList.value = [
        {
          id: '0',
          name: 'image',
          status: 'finished',
          url: getImageUrl(val)
        }
      ];
    } else {
      fileList.value = [];
    }
  },
  { immediate: true }
);

// 获取处理后的图片URL
function getImageUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('http')) return path;

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  // 处理API路径
  if (normalizedPath.startsWith('/api/upload/')) {
    return normalizedPath.replace('/api', '');
  }
  if (normalizedPath.startsWith('/api/userfiles/')) {
    return normalizedPath.replace('/api', '');
  }

  return normalizedPath;
}

// 预览
function handlePreview(file: UploadFileInfo) {
  previewImage.value = file.url || '';
  previewVisible.value = true;
}

/** naive-ui 当前版本 UploadFileInfo 类型未声明 response，自定义上传完成后运行时挂载该字段，按后端信封精确描述 */
type UploadFileWithResponse = UploadFileInfo & {
  response?: { data?: { url?: string } | string };
};

// 上传变化
function handleChange({ fileList: newFileList }: { fileList: UploadFileInfo[] }) {
  fileList.value = newFileList;

  if (newFileList.length > 0) {
    const file = newFileList[0] as UploadFileWithResponse;
    if (file.status === 'finished' && file.response) {
      // 假设后台返回 { code: 0, data: { url: '...' } }
      const responseData = file.response.data;
      const url =
        (typeof responseData === 'object' && responseData ? responseData.url : undefined) ||
        (typeof responseData === 'string' ? responseData : '') ||
        file.url ||
        '';
      emit('update:modelValue', url);
      emit('change', url);
    }
  } else {
    emit('update:modelValue', '');
    emit('change', '');
  }
}

// 上传前校验
const beforeUpload = (file: File) => {
  // 20261126-chenweihua：拦截可执行文件（NUpload 实参为 { file }，兼容取内层文件）
  if (!beforeUploadGuard((file as any).file ?? file)) return false;
  const isImage = file.type === 'image/jpeg' || file.type === 'image/png';
  if (!isImage) {
    message.error('只能上传 JPG/PNG 格式图片');
    return false;
  }

  const isLt500K = file.size / 1024 / 1024 < 0.49;
  if (!isLt500K) {
    message.error('图片大小不能超过 500KB');
    return false;
  }

  return true;
};

// 上传错误
function handleError({ file }: { file: UploadFileInfo }) {
  message.error(`文件 ${file.name} 上传失败`);
}
</script>

<template>
  <div class="upload-img-container">
    <NSpin :show="uploading">
      <NUpload
        v-model:file-list="fileList"
        :action="uploadUrl"
        :headers="uploadHeaders"
        :data="uploadData"
        list-type="image-card"
        :max="1"
        :on-preview="handlePreview"
        :on-change="handleChange"
        :before-upload="beforeUpload"
        @error="handleError"
      >
        <NButton v-if="fileList.length < 1">
          <template #icon>
            <NIcon aria-hidden="true"><AddOutline /></NIcon>
          </template>
          上传图片
        </NButton>
      </NUpload>
    </NSpin>

    <NModal v-model:show="previewVisible" preset="card" title="图片预览" :style="{ width: '600px' }">
      <NImage :src="previewImage" :preview-src-list="[previewImage]" width="100%" />
    </NModal>
  </div>
</template>

<style scoped lang="scss">
.upload-img-container {
  display: inline-block;
}
</style>
