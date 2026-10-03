<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NEmpty, NImage, NImageGroup, NProgress, useMessage } from 'naive-ui';
import { useLoading } from '@sa/hooks';
import { fetchOssUpload } from '@/service/api/system/oss';

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  maxCount: 9,
  maxSize: 2,
  accept: 'image/jpeg,image/png,image/jpg'
});

const emit = defineEmits<Emits>();

defineOptions({
  name: 'ImagesUploader'
});

interface UploadedFile {
  id: string;
  url: string;
  status: 'uploading' | 'done' | 'error';
  progress?: number;
}

interface Props {
  modelValue?: string[];
  maxCount?: number;
  maxSize?: number;
  accept?: string;
}

interface Emits {
  (e: 'update:modelValue', value: string[]): void;
  (e: 'change', value: string[]): void;
}

const message = useMessage();

const { loading, startLoading, endLoading } = useLoading();

const fileList = ref<UploadedFile[]>([]);
const previewVisible = ref(false);
const currentPreviewIndex = ref(0);

const fileInputRef = ref<HTMLInputElement | null>(null);

const canAddMore = computed(() => fileList.value.length < props.maxCount);
const hasFiles = computed(() => fileList.value.length > 0);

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
  if (canAddMore.value) {
    fileInputRef.value?.click();
  }
}

function handleFileChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const files = Array.from(target.files || []);

  if (files.length === 0) return;

  const remainingSlots = props.maxCount - fileList.value.length;
  const filesToUpload = files.slice(0, remainingSlots);

  filesToUpload.forEach(file => {
    if (!props.accept.includes(file.type.split('/')[1])) {
      message.error('只能上传图片文件 (JPEG, PNG, JPG)');
      return;
    }

    if (file.size > props.maxSize * 1024 * 1024) {
      message.error(`图片大小不能超过 ${props.maxSize}MB`);
      return;
    }

    uploadFile(file);
  });

  target.value = '';
}

async function uploadFile(file: File) {
  const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2)}`;

  const fileItem: UploadedFile = {
    id: tempId,
    url: '',
    status: 'uploading',
    progress: 0
  };

  fileList.value.push(fileItem);

  try {
    const formData = new FormData();
    formData.append('file', file);

    const { data, error } = await fetchOssUpload(formData, {
      uploadProgress: (progressEvent: ProgressEvent) => {
        if (progressEvent.total) {
          const progress = Math.round((progressEvent.loaded / progressEvent.total) * 100);
          updateFileProgress(tempId, progress);
        }
      }
    });

    if (error) {
      updateFileStatus(tempId, 'error');
      message.error('上传失败');
      return;
    }

    const url = data?.url || data?.fileUrl || '';

    if (url) {
      updateFileUrl(tempId, url);
      updateFileStatus(tempId, 'done');
      updateModelValue();
      message.success('上传成功');
    }
  } catch {
    updateFileStatus(tempId, 'error');
    message.error('上传失败，请重试');
  }
}

function updateFileProgress(id: string, progress: number) {
  const item = fileList.value.find(f => f.id === id);
  if (item) {
    item.progress = progress;
  }
}

function updateFileStatus(id: string, status: 'uploading' | 'done' | 'error') {
  const item = fileList.value.find(f => f.id === id);
  if (item) {
    item.status = status;
  }
}

function updateFileUrl(id: string, url: string) {
  const item = fileList.value.find(f => f.id === id);
  if (item) {
    item.url = url;
  }
}

function updateModelValue() {
  const urls = fileList.value.filter(f => f.status === 'done').map(f => f.url);
  emit('update:modelValue', urls);
  emit('change', urls);
}

function handleRemove(id: string) {
  const index = fileList.value.findIndex(f => f.id === id);
  if (index !== -1) {
    fileList.value.splice(index, 1);
    updateModelValue();
  }
}

function handlePreview(index: number) {
  currentPreviewIndex.value = index;
  previewVisible.value = true;
}

function handleFileClick(index: number) {
  const file = fileList.value[index];
  if (file.status === 'done') {
    handlePreview(index);
  }
}

watch(
  () => props.modelValue,
  val => {
    if (val && val.length > 0) {
      fileList.value = val.map((url, index) => ({
        id: `existing_${index}`,
        url,
        status: 'done' as const
      }));
    } else {
      fileList.value = [];
    }
  },
  { immediate: true }
);
</script>

<template>
  <div class="images-uploader">
    <input ref="fileInputRef" type="file" :accept="accept" multiple style="display: none" @change="handleFileChange" />

    <div class="file-list">
      <div
        v-for="(file, index) in fileList"
        :key="file.id"
        class="file-item"
        :class="[{ uploading: file.status === 'uploading', error: file.status === 'error' }]"
        role="button"
        tabindex="0"
        @click="handleFileClick(index)"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        <div v-if="file.status === 'uploading'" class="uploading-overlay">
          <NProgress type="circle" :percentage="file.progress || 0" />
        </div>

        <NImage
          v-if="file.url"
          :src="getFullUrl(file.url)"
          object-fit="cover"
          class="file-image"
          :img-props="{ style: { width: '100%', height: '100%' } }"
        />

        <div v-if="file.status === 'error'" class="file-error">
          <NIcon aria-hidden="true"><i class="i-material-symbols:error-outline" /></NIcon>
          <span>上传失败</span>
        </div>

        <div class="file-actions">
          <NButton size="tiny" quaternary @click.stop="handlePreview(index)">
            <NIcon aria-hidden="true"><i class="i-material-symbols:visibility-outline" /></NIcon>
          </NButton>
          <NButton size="tiny" quaternary type="error" @click.stop="handleRemove(file.id)">
            <NIcon aria-hidden="true"><i class="i-material-symbols:close" /></NIcon>
          </NButton>
        </div>
      </div>

      <div
        v-if="canAddMore"
        class="upload-trigger"
        role="button"
        tabindex="0"
        @click="handleClick"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        <div class="empty-state">
          <NIcon aria-hidden="true"><i class="i-material-symbols:add-photo-alternate-outline" /></NIcon>
          <span class="upload-text">添加图片</span>
          <span class="upload-hint">最多{{ maxCount }}张</span>
        </div>
      </div>
    </div>

    <NEmpty v-if="!hasFiles && !canAddMore" description="暂无图片" />

    <NImageGroup>
      <NImage
        v-for="(file, index) in fileList"
        :key="file.id"
        :src="getFullUrl(file.url)"
        :preview-src-list="fileList.filter(f => f.status === 'done').map(f => getFullUrl(f.url))"
        :default-index="currentPreviewIndex"
      />
    </NImageGroup>
  </div>
</template>

<style scoped lang="scss">
.images-uploader {
  width: 100%;
}

.file-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.file-item {
  position: relative;
  width: 100px;
  height: 100px;
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;

  &:hover {
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);

    .file-actions {
      opacity: 1;
    }
  }

  &.uploading {
    pointer-events: none;
  }

  &.error {
    border: 2px solid var(--n-error-color);
  }
}

.file-image {
  width: 100%;
  height: 100%;
}

.uploading-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.9);
  z-index: 1;
}

.file-error {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: var(--n-color-error);
  color: white;
  font-size: 12px;
  gap: 4px;
}

.file-actions {
  position: absolute;
  top: 4px;
  right: 4px;
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.2s;
  z-index: 2;
}

.upload-trigger {
  width: 100px;
  height: 100px;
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
  font-size: 24px;
  color: var(--n-text-color-3);
}

.upload-text {
  font-size: 12px;
  color: var(--n-text-color-2);
}

.upload-hint {
  font-size: 10px;
  color: var(--n-text-color-3);
}
</style>
