<script setup lang="tsx">
/**
 * 文件属性组件
 * 显示文件的详细信息
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NCard, NDescriptions, NDescriptionsItem, NIcon, NImage, NSpace, NTag, useMessage } from 'naive-ui';
import { Icon } from '@iconify/vue';
import type { FileItem } from '@/types/api/file';
import { $t } from '@/locales';

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'download', file: FileItem): void;
  (e: 'share', file: FileItem): void;
}>();

defineOptions({
  name: 'FileInfo'
});

interface Props {
  /** 文件数据 */
  file: FileItem | null;
  /** 是否显示 */
  visible: boolean;
}

const message = useMessage();

// 文件类型标签
const fileTypeLabel = computed(() => {
  if (!props.file) return '';
  if (props.file.fileType === 'dir') return $t('fileLibrary.fileInfo.folder');

  const ext = props.file.fileShowName.split('.').pop()?.toLowerCase() || '';
  const typeMap: Record<string, string> = {
    doc: 'Word',
    docx: 'Word',
    xls: 'Excel',
    xlsx: 'Excel',
    et: 'Excel',
    ppt: 'PPT',
    pptx: 'PPT',
    pdf: 'PDF',
    jpg: $t('fileLibrary.fileInfo.typeJpg'),
    jpeg: $t('fileLibrary.fileInfo.typeJpeg'),
    png: $t('fileLibrary.fileInfo.typePng'),
    gif: $t('fileLibrary.fileInfo.typeGif'),
    txt: $t('fileLibrary.fileInfo.typeTxt'),
    md: 'Markdown',
    zip: $t('fileLibrary.fileInfo.typeZip'),
    rar: $t('fileLibrary.fileInfo.typeRar')
  };
  return typeMap[ext] || $t('fileLibrary.fileInfo.typeFallback', { ext: ext.toUpperCase() });
});

// 是否为图片
const isImage = computed(() => {
  if (!props.file) return false;
  const ext = props.file.fileShowName.split('.').pop()?.toLowerCase() || '';
  return ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext);
});

// 格式化文件大小
function formatFileSize(size?: number | string): string {
  if (!size) return '-';
  const num = typeof size === 'string' ? Number.parseInt(size) : size;
  if (num === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(num) / Math.log(k));
  return `${(num / k ** i).toFixed(2)} ${sizes[i]}`;
}

// 格式化时间
function formatDateTime(dateStr: string): string {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;
  } catch {
    return dateStr;
  }
}

// 下载
function handleDownload() {
  if (props.file) {
    emit('download', props.file);
  }
}

// 分享
function handleShare() {
  if (props.file) {
    emit('share', props.file);
  }
}

// 关闭
function handleClose() {
  emit('update:visible', false);
}
</script>

<template>
  <NModal
    :show="props.visible"
    preset="card"
    :title="$t('fileLibrary.fileInfo.title')"
    :style="{ width: '500px' }"
    :mask-closable="false"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <NCard v-if="props.file" :bordered="false" size="small">
      <!-- 文件预览（如果是图片） -->
      <div v-if="isImage" class="file-preview">
        <NImage
          :src="props.file.fileHref"
          :alt="props.file.fileShowName"
          width="200"
          height="150"
          object-fit="contain"
        />
      </div>

      <!-- 文件基本信息 -->
      <NDescriptions label-placement="top" :column="1">
        <NDescriptionsItem :label="$t('fileLibrary.fileInfo.fileName')">
          <NTag>{{ props.file.fileShowName }}</NTag>
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('fileLibrary.fileInfo.fileType')">
          {{ fileTypeLabel }}
        </NDescriptionsItem>
        <NDescriptionsItem v-if="props.file.fileType !== 'dir'" :label="$t('fileLibrary.fileInfo.fileSize')">
          {{ formatFileSize(props.file.fileSize) }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('fileLibrary.fileInfo.creator')">
          {{ props.file.createUsername || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('fileLibrary.fileInfo.createTime')">
          {{ formatDateTime(props.file.createDate) }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('fileLibrary.fileInfo.updateTime')">
          {{ formatDateTime(props.file.updateDate) }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('fileLibrary.fileInfo.filePath')">
          <NTag size="small" type="info">
            {{ props.file.fileHref || props.file.fileUrl || '-' }}
          </NTag>
        </NDescriptionsItem>
      </NDescriptions>
    </NCard>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">{{ $t('common.close') }}</NButton>
        <NButton type="primary" @click="handleShare">
          <template #icon>
            <Icon icon="ion:-share-alt" aria-hidden="true" />
          </template>
          {{ $t('fileLibrary.contextMenu.share') }}
        </NButton>
        <NButton v-if="props.file?.fileType !== 'dir'" type="info" @click="handleDownload">
          <template #icon>
            <Icon icon="ion:-download" aria-hidden="true" />
          </template>
          {{ $t('common.download') }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.file-preview {
  display: flex;
  justify-content: center;
  margin-bottom: 16px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}
</style>
