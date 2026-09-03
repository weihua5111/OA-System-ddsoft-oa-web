<template>
  <div class="image-gallery">
    <n-space vertical>
      <n-text depth="3" style="font-size: 12px">
        {{ tipText }}
      </n-text>
      <n-grid :cols="columns" :x-gap="12" :y-gap="12">
        <n-gi v-for="(image, index) in imageList" :key="index">
          <div class="image-item" :class="{ 'is-cover': index === 0 && enableCover }">
            <n-image
              :src="getImageUrl(image)"
              object-fit="cover"
              class="image-preview"
              :preview-src-list="previewList"
              :preview-disabled="!enablePreview"
            />
            <div class="image-actions">
              <n-tooltip v-if="enableCover" trigger="hover">
                <template #trigger>
                  <n-button
                    size="tiny"
                    quaternary
                    circle
                    :type="index === 0 ? 'warning' : 'default'"
                    @click="handleSetCover(index)"
                  >
                    <template #icon>
                      <n-icon aria-hidden="true"><star-icon /></n-icon>
                    </template>
                  </n-button>
                </template>
                {{ index === 0 ? '已是封面' : '设为封面' }}
              </n-tooltip>
              <n-tooltip trigger="hover">
                <template #trigger>
                  <n-button size="tiny" quaternary circle type="default" @click="handleMoveLeft(index)" :disabled="index === 0">
                    <template #icon>
                      <n-icon aria-hidden="true"><arrow-back-icon /></n-icon>
                    </template>
                  </n-button>
                </template>
                左移
              </n-tooltip>
              <n-tooltip trigger="hover">
                <template #trigger>
                  <n-button size="tiny" quaternary circle type="default" @click="handleMoveRight(index)" :disabled="index === imageList.length - 1">
                    <template #icon>
                      <n-icon aria-hidden="true"><arrow-forward-icon /></n-icon>
                    </template>
                  </n-button>
                </template>
                右移
              </n-tooltip>
              <n-tooltip trigger="hover">
                <template #trigger>
                  <n-button size="tiny" quaternary circle type="error" @click="handleRemove(index)">
                    <template #icon>
                      <n-icon aria-hidden="true"><close-icon /></n-icon>
                    </template>
                  </n-button>
                </template>
                删除
              </n-tooltip>
            </div>
            <n-badge v-if="index === 0 && enableCover" value="封面" class="cover-badge" />
          </div>
        </n-gi>

        <!-- 上传按钮 -->
        <n-gi v-if="imageList.length < maxCount">
          <div class="upload-trigger" @click="handleUploadClick" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <n-icon size="32" color="#999" aria-hidden="true"><add-icon /></n-icon>
            <n-text depth="3" style="margin-top: 8px">上传图片</n-text>
          </div>
        </n-gi>
      </n-grid>

      <n-text depth="3" style="font-size: 12px">
        已上传 {{ imageList.length }}/{{ maxCount }} 张{{ sizeTip }}
      </n-text>
    </n-space>

    <!-- 隐藏的文件输入 -->
    <input
      ref="fileInputRef"
      type="file"
      accept="image/*"
      multiple
      style="display: none"
      @change="handleFileChange"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import {
  NSpace, NText, NGrid, NGi, NImage, NButton, NIcon,
  NTooltip, NBadge, useMessage
} from 'naive-ui';
;

defineOptions({
  name: 'ImageGallery'
});

interface Props {
  modelValue?: string[];
  maxCount?: number;
  enableCover?: boolean;
  enablePreview?: boolean;
  sizeTip?: string;
  tipText?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  maxCount: 9,
  enableCover: true,
  enablePreview: true,
  sizeTip: '，建议尺寸 800x600',
  tipText: '支持上传 jpg/png/gif 格式图片'
});

const emit = defineEmits<{
  'update:modelValue': [value: string[]];
}>();

const message = useMessage();
const fileInputRef = ref<HTMLInputElement | null>(null);
const imageList = ref<string[]>([]);

const columns = computed(() => {
  if (props.maxCount <= 3) return props.maxCount;
  if (props.maxCount <= 6) return 3;
  return 4;
});

const previewList = computed(() => imageList.value.map(getImageUrl));

watch(() => props.modelValue, (val) => {
  imageList.value = val || [];
}, { immediate: true });

function getImageUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('/api') || url.startsWith('data:')) {
    return url;
  }
  return `/api${url.startsWith('/') ? '' : '/'}${url}`;
}

function handleUploadClick() {
  fileInputRef.value?.click();
}

async function handleFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  if (!input.files || input.files.length === 0) return;

  const files = Array.from(input.files);
  const remainingSlots = props.maxCount - imageList.value.length;
  const filesToUpload = files.slice(0, remainingSlots);

  for (const file of filesToUpload) {
    if (!file.type.startsWith('image/')) {
      message.warning(`${file.name} 不是图片文件`);
      continue;
    }
    if (file.size > 5 * 1024 * 1024) {
      message.warning(`${file.name} 文件大小超过 5MB`);
      continue;
    }

    try {
      const url = await uploadImage(file);
      imageList.value.push(url);
    } catch {
      message.error(`${file.name} 上传失败`);
    }
  }

  emit('update:modelValue', [...imageList.value]);
  input.value = '';
}

async function uploadImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('direName', 'product');

    fetch('/api/fe/FileUploadServer/uploadFile', {
      method: 'POST',
      headers: {
        userAccessToken: localStorage.getItem('userAccessToken') || ''
      },
      body: formData
    })
      .then(res => res.json())
      .then(data => {
        if (data.code === 0 || data.code === '0') {
          resolve(data.data?.url || data.url);
        } else {
          reject(new Error(data.message || '上传失败'));
        }
      })
      .catch(reject);
  });
}

function handleSetCover(index: number) {
  if (index === 0) return;
  const cover = imageList.value[index];
  imageList.value.splice(index, 1);
  imageList.value.unshift(cover);
  emit('update:modelValue', [...imageList.value]);
  message.success('已设为封面');
}

function handleMoveLeft(index: number) {
  if (index === 0) return;
  const temp = imageList.value[index];
  imageList.value[index] = imageList.value[index - 1];
  imageList.value[index - 1] = temp;
  emit('update:modelValue', [...imageList.value]);
}

function handleMoveRight(index: number) {
  if (index === imageList.value.length - 1) return;
  const temp = imageList.value[index];
  imageList.value[index] = imageList.value[index + 1];
  imageList.value[index + 1] = temp;
  emit('update:modelValue', [...imageList.value]);
}

function handleRemove(index: number) {
  imageList.value.splice(index, 1);
  emit('update:modelValue', [...imageList.value]);
}
</script>

<style scoped>
.image-gallery {
  width: 100%;
}

.image-item {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  border-radius: 8px;
  overflow: hidden;
  border: 2px solid transparent;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.image-item:hover {
  border-color: #1890ff;
}

.image-item.is-cover {
  border-color: #f0a020;
}

.image-preview {
  width: 100%;
  height: 100%;
}

.image-preview :deep(img) {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.image-actions {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.6));
  padding: 8px;
  display: flex;
  justify-content: center;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.2s;
}

.image-item:hover .image-actions {
  opacity: 1;
}

.cover-badge {
  position: absolute;
  top: 8px;
  right: 8px;
}

.upload-trigger {
  width: 100%;
  aspect-ratio: 4 / 3;
  border: 2px dashed #d9d9d9;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.upload-trigger:hover {
  border-color: #1890ff;
  background: #f0f7ff;
}
</style>
