<script setup lang="ts">
/**
 * 图片上传组件
 * 支持拖拽上传、预览、删除
 */
import { computed, ref } from 'vue';
import { NButton, NIcon, NImage, NImageGroup, NProgress, NSpace, NUpload, useMessage } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { AddOutline, CloseOutline, ImageOutline } from '@vicons/ionicons5';
import { $t } from '@/locales';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';

interface Props {
  modelValue?: string[];
  limit?: number;
  accept?: string;
  maxSize?: number;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  limit: 1,
  accept: 'image/*',
  maxSize: 5 // MB
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string[]): void;
  (e: 'change', value: string[]): void;
}>();

const message = useMessage();

// 状态
const fileList = ref<UploadFileInfo[]>([]);

// 计算属性
const canUpload = computed(() => fileList.value.length < props.limit);

// 上传请求配置
const uploadRequest = async ({ file }: { file: UploadFileInfo }) => {
  // 模拟上传，实际项目中替换为真实API
  return new Promise<{ url: string }>(resolve => {
    setTimeout(() => {
      // 模拟返回图片URL
      const url = URL.createObjectURL(file.file as File);
      resolve({ url });
    }, 1000);
  });
};

// 处理文件变化
function handleFileChange(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  fileList.value = options.fileList;
  updateValue();
}

// 处理上传成功
function handleSuccess({ file }: { file: UploadFileInfo }) {
  if (file.url) {
    message.success($t('common.uploadSuccess'));
    updateValue();
  }
}

// 处理上传错误
function handleError() {
  message.error($t('portal.common.uploadFailedRetry'));
}

// 处理移除文件
function handleRemove({ file }: { file: UploadFileInfo }) {
  fileList.value = fileList.value.filter(f => f.id !== file.id);
  updateValue();
  return true;
}

// 更新绑定的值
function updateValue() {
  const urls = fileList.value.filter(f => f.status === 'finished' && f.url).map(f => f.url as string);
  emit('update:modelValue', urls);
  emit('change', urls);
}

// 预览图片
function handlePreview(file: UploadFileInfo) {
  // 可以在实际项目中使用图片预览组件
  if (file.url) {
    window.open(file.url, '_blank');
  }
}

// 手动添加图片URL（用于编辑回填）
function setUrls(urls: string[]) {
  fileList.value = urls.map((url, index) => ({
    id: `edit-${index}`,
    name: url.split('/').pop() || `image-${index}`,
    url,
    status: 'finished'
  }));
}

// 暴露方法给父组件
defineExpose({ setUrls });
</script>

<template>
  <div class="image-upload">
    <NUpload
      v-model:file-list="fileList"
      :action="uploadRequest"
      :before-upload="({ file }) => beforeUploadGuard(file)"
      :accept="accept"
      :max="limit"
      :multiple="limit > 1"
      list-type="image-card"
      :show-preview-file-list="false"
      @change="handleFileChange"
      @finish="handleSuccess"
      @error="handleError"
      @remove="handleRemove"
    >
      <div v-if="canUpload" class="upload-trigger">
        <NIcon :component="AddOutline" :size="24" aria-hidden="true" />
        <span>{{ $t('portal.imageUpload.clickToUpload') }}</span>
      </div>
    </NUpload>

    <!-- 已上传文件列表 -->
    <div v-if="fileList.length > 0" class="file-list">
      <div
        v-for="file in fileList"
        :key="file.id"
        class="file-item"
        :class="{ 'upload-success': file.status === 'finished', 'upload-error': file.status === 'error' }"
      >
        <div
          class="file-preview"
          role="button"
          tabindex="0"
          @click="handlePreview(file)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <img v-if="file.url" :src="file.url" :alt="file.name" />
          <div v-else class="upload-loading">
            <NProgress
              v-if="file.percent !== undefined"
              type="line"
              :percentage="file.percent"
              :show-indicator="false"
            />
          </div>
        </div>
        <div class="file-actions">
          <NButton quaternary circle size="tiny" @click.stop="handlePreview(file)">
            <template #icon>
              <NIcon :component="ImageOutline" aria-hidden="true" />
            </template>
          </NButton>
          <NButton quaternary circle size="tiny" type="error" @click.stop="handleRemove({ file })">
            <template #icon>
              <NIcon :component="CloseOutline" aria-hidden="true" />
            </template>
          </NButton>
        </div>
      </div>
    </div>

    <!-- 提示信息 -->
    <div class="upload-hint">
      <span>{{ $t('portal.imageUpload.formatTip', { accept, maxSize }) }}</span>
    </div>
  </div>
</template>

<style scoped>
.image-upload {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.upload-trigger {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 100%;
  height: 100%;
  color: var(--text-3);
  font-size: 12px;
  cursor: pointer;
}

.upload-trigger:hover {
  color: rgb(var(--primary-color));
}

.file-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.file-item {
  position: relative;
  width: 80px;
  height: 80px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--line-color);
}

.file-item.upload-error {
  border-color: #f5222d;
}

.file-preview {
  width: 100%;
  height: 100%;
  cursor: pointer;
}

.file-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.upload-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: var(--hover-bg-color);
}

.file-actions {
  position: absolute;
  top: 4px;
  right: 4px;
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.2s;
}

.file-item:hover .file-actions {
  opacity: 1;
}

.upload-hint {
  font-size: 12px;
  color: var(--text-3);
}

:deep(.n-upload) {
  width: auto !important;
}

:deep(.n-upload-file-list) {
  display: flex !important;
  gap: 8px !important;
}

:deep(.n-upload-trigger) {
  width: 80px !important;
  height: 80px !important;
}
</style>
