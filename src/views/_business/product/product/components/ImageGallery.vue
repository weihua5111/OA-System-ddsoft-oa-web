<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NBadge, NButton, NGi, NGrid, NIcon, NImage, NSpace, NText, NTooltip, useMessage } from 'naive-ui';
import { getSessionToken } from '@/utils/auth/tokenStore';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';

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

const message = useMessage();
const fileInputRef = ref<HTMLInputElement | null>(null);
const imageList = ref<string[]>([]);

const columns = computed(() => {
  if (props.maxCount <= 3) return props.maxCount;
  if (props.maxCount <= 6) return 3;
  return 4;
});

const previewList = computed(() => imageList.value.map(getImageUrl));

watch(
  () => props.modelValue,
  val => {
    imageList.value = val || [];
  },
  { immediate: true }
);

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
    // 20261126-chenweihua：拦截可执行文件
    if (!beforeUploadGuard(file)) continue;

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
        userAccessToken: getSessionToken()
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

<template>
  <div class="image-gallery">
    <NSpace vertical>
      <NText depth="3" style="font-size: 12px">
        {{ tipText }}
      </NText>
      <NGrid :cols="columns" :x-gap="12" :y-gap="12">
        <NGi v-for="(image, index) in imageList" :key="index">
          <div class="image-item" :class="{ 'is-cover': index === 0 && enableCover }">
            <NImage
              :src="getImageUrl(image)"
              object-fit="cover"
              class="image-preview"
              :preview-src-list="previewList"
              :preview-disabled="!enablePreview"
            />
            <div class="image-actions">
              <NTooltip v-if="enableCover" trigger="hover">
                <template #trigger>
                  <NButton
                    size="tiny"
                    quaternary
                    circle
                    :type="index === 0 ? 'warning' : 'default'"
                    @click="handleSetCover(index)"
                  >
                    <template #icon>
                      <NIcon aria-hidden="true"><StarIcon /></NIcon>
                    </template>
                  </NButton>
                </template>
                {{ index === 0 ? '已是封面' : '设为封面' }}
              </NTooltip>
              <NTooltip trigger="hover">
                <template #trigger>
                  <NButton
                    size="tiny"
                    quaternary
                    circle
                    type="default"
                    :disabled="index === 0"
                    @click="handleMoveLeft(index)"
                  >
                    <template #icon>
                      <NIcon aria-hidden="true"><ArrowBackIcon /></NIcon>
                    </template>
                  </NButton>
                </template>
                左移
              </NTooltip>
              <NTooltip trigger="hover">
                <template #trigger>
                  <NButton
                    size="tiny"
                    quaternary
                    circle
                    type="default"
                    :disabled="index === imageList.length - 1"
                    @click="handleMoveRight(index)"
                  >
                    <template #icon>
                      <NIcon aria-hidden="true"><ArrowForwardIcon /></NIcon>
                    </template>
                  </NButton>
                </template>
                右移
              </NTooltip>
              <NTooltip trigger="hover">
                <template #trigger>
                  <NButton size="tiny" quaternary circle type="error" @click="handleRemove(index)">
                    <template #icon>
                      <NIcon aria-hidden="true"><CloseIcon /></NIcon>
                    </template>
                  </NButton>
                </template>
                删除
              </NTooltip>
            </div>
            <NBadge v-if="index === 0 && enableCover" value="封面" class="cover-badge" />
          </div>
        </NGi>

        <!-- 上传按钮 -->
        <NGi v-if="imageList.length < maxCount">
          <div
            class="upload-trigger"
            role="button"
            tabindex="0"
            @click="handleUploadClick"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NIcon size="32" color="#999" aria-hidden="true"><AddIcon /></NIcon>
            <NText depth="3" style="margin-top: 8px">上传图片</NText>
          </div>
        </NGi>
      </NGrid>

      <NText depth="3" style="font-size: 12px">已上传 {{ imageList.length }}/{{ maxCount }} 张{{ sizeTip }}</NText>
    </NSpace>

    <!-- 隐藏的文件输入 -->
    <input ref="fileInputRef" type="file" accept="image/*" multiple style="display: none" @change="handleFileChange" />
  </div>
</template>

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
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.image-item:hover {
  border-color: rgb(var(--primary-color));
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
  border: 2px dashed var(--line-color);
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
}

.upload-trigger:hover {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
}
</style>
