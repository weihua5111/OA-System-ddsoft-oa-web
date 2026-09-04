<script setup lang="ts">
/**
 * 附件列表组件
 * 显示附件列表，支持单个下载和批量下载
 */
import { defineOptions } from 'vue';
import { ref } from 'vue';
import { NButton, NIcon, NEmpty, NProgress, useMessage, useDialog } from 'naive-ui';


defineOptions({ name: 'AttachmentList' });

export interface DataFile {
  id?: string | number;
  fileName: string;
  filePath: string;
  fileSize?: string;
  fileType?: string;
}

interface Props {
  files: DataFile[];
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  files: () => [],
  loading: false
});

const emit = defineEmits<{
  download: [file: DataFile];
  downloadAll: [files: DataFile[]];
}>();

const message = useMessage();
const downloadingId = ref<string | number | null>(null);

/** 获取文件图标 */
function getFileIcon(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const iconMap: Record<string, string> = {
    pdf: 'i-ant-design-file-pdf-outlined',
    doc: 'i-ant-design-file-word-outlined',
    docx: 'i-ant-design-file-word-outlined',
    xls: 'i-ant-design-file-excel-outlined',
    xlsx: 'i-ant-design-file-excel-outlined',
    ppt: 'i-ant-design-file-ppt-outlined',
    pptx: 'i-ant-design-file-ppt-outlined',
    zip: 'i-ant-design-file-zip-outlined',
    rar: 'i-ant-design-file-zip-outlined',
    '7z': 'i-ant-design-file-zip-outlined',
    txt: 'i-ant-design-file-text-outlined',
    md: 'i-ant-design-file-text-outlined'
  };
  return iconMap[ext] || 'i-ant-design-paper-clip-outlined';
}

/** 格式化文件大小 */
function formatFileSize(bytes?: string): string {
  if (!bytes) return '';
  const size = parseFloat(bytes);
  if (isNaN(size)) return bytes;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

/** 下载单个文件 */
function handleDownload(file: DataFile) {
  downloadingId.value = file.id || file.fileName;
  emit('download', file);

  setTimeout(() => {
    downloadingId.value = null;
    message.success(`开始下载: ${file.fileName}`);
  }, 500);
}

/** 批量下载 */
function handleDownloadAll() {
  if (props.files.length === 0) {
    message.warning('暂无附件可下载');
    return;
  }

  emit('downloadAll', props.files);

  let count = 0;
  props.files.forEach((file, index) => {
    setTimeout(() => {
      handleDownload(file);
      count++;
      if (count === props.files.length) {
        message.success(`已开始批量下载 ${props.files.length} 个文件`);
      }
    }, index * 300);
  });
}

/** 获取文件类型标签 */
function getFileTypeLabel(fileName: string): string {
  const ext = fileName.split('.').pop()?.toUpperCase() || '';
  return ext;
}
</script>

<template>
  <div class="attachment-list">
    <!-- 下载头部 -->
    <div class="attachment-header" v-if="files.length > 0">
      <span class="file-count">共 {{ files.length }} 个文件</span>
      <NButton
        size="small"
        type="primary"
        ghost
        @click="handleDownloadAll"
        :loading="loading"
      >
        <template #icon>
          <NIcon aria-hidden="true"><i class="i-ant-design-download-outlined" /></NIcon>
        </template>
        批量下载
      </NButton>
    </div>

    <!-- 文件列表 -->
    <div v-if="files.length > 0" class="file-list">
      <div
        v-for="file in files"
        :key="file.id || file.fileName"
        class="file-item"
      >
        <div class="file-info">
          <NIcon size="32" :class="['file-icon', getFileIcon(file.fileName)]" aria-hidden="true">
            <i :class="getFileIcon(file.fileName)" />
          </NIcon>
          <div class="file-details">
            <span class="file-name" :title="file.fileName">{{ file.fileName }}</span>
            <div class="file-meta">
              <span v-if="file.fileType" class="file-type-tag">{{ getFileTypeLabel(file.fileName) }}</span>
              <span v-if="file.fileSize" class="file-size">{{ formatFileSize(file.fileSize) }}</span>
            </div>
          </div>
        </div>
        <div class="file-actions">
          <div v-if="downloadingId === (file.id || file.fileName)" class="downloading">
            <NProgress type="circle" :percentage="50" :size="24" />
          </div>
          <NButton
            v-else
            size="small"
            type="primary"
            @click="handleDownload(file)"
          >
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-ant-design-download-outlined" /></NIcon>
            </template>
            下载
          </NButton>
        </div>
      </div>
    </div>

    <!-- 空状态 -->
    <NEmpty
      v-else
      description="暂无下载资料"
      size="small"
      class="empty-state"
    />
  </div>
</template>

<style scoped>
.attachment-list {
  padding: 8px 0;
}

.attachment-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f0f0f0;
}

.file-count {
  color: #666;
  font-size: 14px;
}

.file-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.file-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: #f8f9fb;
  border-radius: 8px;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.file-item:hover {
  background: var(--surface-bg-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.file-info {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}

.file-icon {
  font-size: 32px;
  color: #667eea;
  flex-shrink: 0;
}

.file-details {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.file-name {
  color: #333;
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.file-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.file-type-tag {
  display: inline-block;
  padding: 2px 6px;
  background: #e6f7ff;
  color: #1890ff;
  font-size: 10px;
  border-radius: 2px;
  font-weight: 500;
}

.file-size {
  color: #999;
  font-size: 12px;
}

.file-actions {
  flex-shrink: 0;
  margin-left: 12px;
}

.downloading {
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-state {
  padding: 40px 0;
}
</style>
