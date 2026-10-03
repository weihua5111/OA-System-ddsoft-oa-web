<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NImage, NImageGroup, NProgress, useMessage } from 'naive-ui';
import { useLoading } from '@sa/hooks';
import { fetchOssUpload } from '@/service/api/system/oss';

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  action: '/api/flow/oss/upload',
  maxSize: 2,
  accept: 'image/jpeg,image/png,image/jpg'
});

const emit = defineEmits<Emits>();

defineOptions({
  name: 'ImageUploader'
});

interface Props {
  modelValue?: string;
  action?: string;
  maxSize?: number;
  accept?: string;
}

interface Emits {
  (e: 'update:modelValue', value: string): void;
  (e: 'change', value: string): void;
}

const message = useMessage();

const { loading, startLoading, endLoading } = useLoading();

const previewVisible = ref(false);
const uploadProgress = ref(0);
const currentUrl = ref(props.modelValue);

const fileInputRef = ref<HTMLInputElement | null>(null);

const hasImage = computed(() => Boolean(currentUrl.value));

function getFullUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  if (url.startsWith('/api/upload/')) {
    return url.replace('/api', '');
  }
  if (url.startsWith('/api/userfiles/')) {
    return url.replace('/api', '');
  }
  return `/api${url}`;
}

function handleClick() {
  fileInputRef.value?.click();
}

function handleFileChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];

  if (!file) return;

  if (!props.accept.includes(file.type.split('/')[1])) {
    message.error('只能上传图片文件 (JPEG, PNG, JPG)');
    target.value = '';
    return;
  }

  if (file.size > props.maxSize * 1024 * 1024) {
    message.error(`图片大小不能超过 ${props.maxSize}MB`);
    target.value = '';
    return;
  }

  uploadFile(file);
  target.value = '';
}

async function uploadFile(file: File) {
  startLoading();
  uploadProgress.value = 0;

  try {
    const formData = new FormData();
    formData.append('file', file);

    const { data, error } = await fetchOssUpload(formData, {
      uploadProgress: (progressEvent: ProgressEvent) => {
        if (progressEvent.total) {
          uploadProgress.value = Math.round((progressEvent.loaded / progressEvent.total) * 100);
        }
      }
    });

    if (error) {
      message.error('上传失败');
      return;
    }

    const url = data?.url || data?.fileUrl || '';

    if (url) {
      currentUrl.value = url;
      emit('update:modelValue', url);
      emit('change', url);
      message.success('上传成功');
    }
  } catch {
    message.error('上传失败，请重试');
  } finally {
    endLoading();
    uploadProgress.value = 0;
  }
}

function handleRemove() {
  currentUrl.value = '';
  emit('update:modelValue', '');
  emit('change', '');
}

function handlePreview() {
  if (currentUrl.value) {
    previewVisible.value = true;
  }
}

watch(
  () => props.modelValue,
  val => {
    currentUrl.value = val;
  }
);
</script>

<template>
  <div class="image-uploader">
    <input ref="fileInputRef" type="file" :accept="accept" style="display: none" @change="handleFileChange" />

    <div
      v-if="!hasImage"
      class="upload-trigger"
      role="button"
      tabindex="0"
      @click="handleClick"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
    >
      <div v-if="loading" class="loading-state">
        <NProgress
          type="circle"
          :percentage="uploadProgress"
          :status="uploadProgress === 100 ? 'success' : 'default'"
        />
      </div>
      <div v-else class="empty-state">
        <NIcon aria-hidden="true"><i class="i-material-symbols:add-photo-alternate-outline" /></NIcon>
        <span class="upload-text">点击上传</span>
        <span class="upload-hint">建议尺寸 200x200，最大 {{ maxSize }}MB</span>
      </div>
    </div>

    <div v-else class="preview-container">
      <NImage
        :src="getFullUrl(currentUrl)"
        :preview-src-list="[getFullUrl(currentUrl)]"
        object-fit="cover"
        class="preview-image"
        :img-props="{ style: { width: '100%', height: '100%' } }"
      />

      <div class="preview-actions">
        <NButton size="small" @click="handlePreview">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-material-symbols:visibility-outline" /></NIcon>
          </template>
          预览
        </NButton>
        <NButton size="small" type="error" @click="handleRemove">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-material-symbols:delete-outline" /></NIcon>
          </template>
          删除
        </NButton>
      </div>
    </div>

    <NImageGroup>
      <NImage :src="getFullUrl(currentUrl)" />
    </NImageGroup>
  </div>
</template>

<style scoped lang="scss">
.image-uploader {
  width: 100%;
}

.upload-trigger {
  width: 100%;
  height: 120px;
  border: 2px dashed var(--n-border-color);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;

  &:hover {
    border-color: var(--n-primary-color);
    background-color: var(--n-primary-color-hover);
  }
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.upload-icon {
  font-size: 32px;
  color: var(--n-text-color-3);
}

.upload-text {
  font-size: 14px;
  color: var(--n-text-color-2);
}

.upload-hint {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.loading-state {
  display: flex;
  align-items: center;
  justify-content: center;
}

.preview-container {
  position: relative;
  width: 100%;
  height: 120px;
  border-radius: 8px;
  overflow: hidden;
}

.preview-image {
  width: 100%;
  height: 100%;
}

.preview-actions {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  gap: 8px;
  padding: 8px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.6));
  opacity: 0;
  transition: opacity 0.2s;

  .preview-container:hover & {
    opacity: 1;
  }
}
</style>
