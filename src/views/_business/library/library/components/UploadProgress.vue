<template>
  <div class="upload-progress">
    <div class="upload-item" v-for="item in uploadList" :key="item.uid">
      <div class="file-info">
        <n-icon size="20" :component="getFileIcon(item.name)" aria-hidden="true" />
        <div class="file-detail">
          <span class="file-name">{{ item.name }}</span>
          <span class="file-size">{{ formatSize(item.size) }}</span>
        </div>
        <div class="file-status">
          <n-spin v-if="item.status === 'uploading'" :size="16" />
          <n-icon v-else-if="item.status === 'done'" size="18" color="#52c41a" aria-hidden="true">
            <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
          </n-icon>
          <n-icon v-else-if="item.status === 'error'" size="18" color="#ff4d4f" aria-hidden="true">
            <NIcon aria-hidden="true"><CloseCircleOutline /></NIcon>
          </n-icon>
          <n-icon v-else-if="item.status === 'removed'" size="18" color="#999" aria-hidden="true">
            <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
          </n-icon>
        </div>
      </div>
      <div class="progress-bar" v-if="item.status === 'uploading'">
        <n-progress
          type="line"
          :percentage="item.percentage || 0"
          :show-indicator="false"
          :height="4"
          :border-radius="2"
          :fill-border-radius="2"
          :color="item.percentage === 100 ? '#52c41a' : '#1890ff'"
          :rail-color="'#f0f0f0'"
        />
      </div>
      <div class="progress-text" v-if="item.status === 'uploading'">
        {{ item.percentage || 0 }}%
      </div>
      <div class="error-text" v-if="item.status === 'error'">
        {{ item.errorMessage || '上传失败' }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { NIcon, NSpin, NProgress } from 'naive-ui';

import {
  RemoveCircleOutline,
  CheckmarkCircleOutline,
  CloseCircleOutline
} from '@vicons/ionicons5';;;

interface UploadFile {
  uid: string;
  name: string;
  size?: number;
  percentage?: number;
  status: 'pending' | 'uploading' | 'done' | 'error' | 'removed';
  errorMessage?: string;
  url?: string;
  relativeUrl?: string;
}

defineProps<{
  uploadList: UploadFile[];
}>();

const getFileIcon = (fileName: string) => {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'];
  const videoExts = ['mp4', 'avi', 'mov', 'wmv', 'flv', 'mkv'];
  const audioExts = ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a'];

  if (imageExts.includes(ext)) return ImageOutline;
  if (videoExts.includes(ext)) return VideocamOutline;
  if (audioExts.includes(ext)) return MusicalNotesOutline;
  return DocumentOutline;
};

const formatSize = (bytes?: number) => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};
</script>

<style scoped>
.upload-progress {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.upload-item {
  background: var(--hover-bg-color);
  border-radius: 8px;
  padding: 12px 16px;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.upload-item:hover {
  background: #f0f0f0;
}

.file-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.file-detail {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.file-name {
  font-size: 14px;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-size {
  font-size: 12px;
  color: #999;
}

.file-status {
  width: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.progress-bar {
  margin-top: 8px;
}

.progress-text {
  font-size: 12px;
  color: #1890ff;
  text-align: right;
  margin-top: 4px;
}

.error-text {
  font-size: 12px;
  color: #ff4d4f;
  text-align: right;
  margin-top: 4px;
}
</style>
