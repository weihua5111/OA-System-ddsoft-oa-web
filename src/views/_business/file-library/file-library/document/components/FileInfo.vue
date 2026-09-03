<script setup lang="tsx">
/**
 * 文件属性组件
 * 显示文件的详细信息
 */
import { ref, computed, onMounted } from 'vue';
import {
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NImage,
  NButton,
  NSpace,
  NIcon,
  NTag,
  useMessage
} from 'naive-ui';
import { Icon } from '@iconify/vue';;
import type { FileItem } from '@/types/api/file';

defineOptions({
  name: 'FileInfo'
});

interface Props {
  /** 文件数据 */
  file: FileItem | null;
  /** 是否显示 */
  visible: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'download', file: FileItem): void;
  (e: 'share', file: FileItem): void;
}>();

const message = useMessage();

// 文件类型标签
const fileTypeLabel = computed(() => {
  if (!props.file) return '';
  if (props.file.fileType === 'dir') return '文件夹';
  
  const ext = props.file.fileShowName.split('.').pop()?.toLowerCase() || '';
  const typeMap: Record<string, string> = {
    'doc': 'Word', 'docx': 'Word',
    'xls': 'Excel', 'xlsx': 'Excel', 'et': 'Excel',
    'ppt': 'PPT', 'pptx': 'PPT',
    'pdf': 'PDF',
    'jpg': 'JPG图片', 'jpeg': 'JPEG图片', 'png': 'PNG图片', 'gif': 'GIF图片',
    'txt': '文本', 'md': 'Markdown',
    'zip': 'ZIP压缩包', 'rar': 'RAR压缩包'
  };
  return typeMap[ext] || ext.toUpperCase() + '文件';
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
  const num = typeof size === 'string' ? parseInt(size) : size;
  if (num === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(num) / Math.log(k));
  return `${(num / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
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
  <n-modal
    :show="props.visible"
    preset="card"
    title="文件属性"
    :style="{ width: '500px' }"
    :mask-closable="false"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <n-card v-if="props.file" :bordered="false" size="small">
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
      <n-descriptions label-placement="top" :column="1">
        <n-descriptions-item label="文件名称">
          <NTag>{{ props.file.fileShowName }}</NTag>
        </n-descriptions-item>
        <n-descriptions-item label="文件类型">
          {{ fileTypeLabel }}
        </n-descriptions-item>
        <n-descriptions-item v-if="props.file.fileType !== 'dir'" label="文件大小">
          {{ formatFileSize(props.file.fileSize) }}
        </n-descriptions-item>
        <n-descriptions-item label="创建者">
          {{ props.file.createUsername || '-' }}
        </n-descriptions-item>
        <n-descriptions-item label="创建时间">
          {{ formatDateTime(props.file.createDate) }}
        </n-descriptions-item>
        <n-descriptions-item label="修改时间">
          {{ formatDateTime(props.file.updateDate) }}
        </n-descriptions-item>
        <n-descriptions-item label="文件路径">
          <NTag size="small" type="info">
            {{ props.file.fileHref || props.file.fileUrl || '-' }}
          </NTag>
        </n-descriptions-item>
      </n-descriptions>
    </n-card>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">关闭</NButton>
        <NButton type="primary" @click="handleShare">
          <template #icon>
            <Icon icon="ion:-share-alt" aria-hidden="true" />
          </template>
          分享
        </NButton>
        <NButton v-if="props.file?.fileType !== 'dir'" type="info" @click="handleDownload">
          <template #icon>
            <Icon icon="ion:-download" aria-hidden="true" />
          </template>
          下载
        </NButton>
      </NSpace>
    </template>
  </n-modal>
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
