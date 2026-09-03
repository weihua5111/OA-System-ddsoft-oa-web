<script setup lang="ts">
/**
 * 文件列表行组件
 * 用于FilePanel中展示单个文件项
 */
import { computed, ref } from 'vue';
import { NImage, NIcon, useMessage } from 'naive-ui';
;

interface FileItem {
  id: string | number;
  fileName?: string;
  fileShowName?: string;
  fileType?: string;
  fileSize?: number;
  updateDate?: string;
  thumbnailPath?: string;
  fileHref?: string;
  fileParentPath?: string;
}

const props = defineProps<{
  file: FileItem;
}>();

const emit = defineEmits<{
  (e: 'click', file: FileItem): void;
}>();

const message = useMessage();

/**
 * 文件显示名称
 */
const fileName = computed(() => {
  return props.file.fileShowName || props.file.fileName || '未命名文件';
});

/**
 * 判断是否为文件夹
 */
const isDirectory = computed(() => {
  return props.file.fileType === 'dir';
});

/**
 * 获取文件大小显示
 */
const fileSizeDisplay = computed(() => {
  if (isDirectory.value) {
    return '-';
  }
  
  const size = props.file.fileSize || 0;
  if (size > 1024 * 1024 * 1024) {
    return (size / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  } else if (size > 1024 * 1024) {
    return (size / (1024 * 1024)).toFixed(1) + ' MB';
  } else if (size > 1024) {
    return (size / 1024).toFixed(0) + ' KB';
  } else {
    return size + ' B';
  }
});

/**
 * 获取文件图标
 */
const fileIcon = computed(() => {
  if (isDirectory.value) {
    return FolderOutline;
  }
  
  const ext = fileName.value.toLowerCase();
  
  // 图片文件
  if (ext.endsWith('.jpg') || ext.endsWith('.jpeg') || ext.endsWith('.png') || 
      ext.endsWith('.gif') || ext.endsWith('.bmp') || ext.endsWith('.webp') || ext.endsWith('.svg')) {
    return ImageOutline;
  }
  
  // 视频文件
  if (ext.endsWith('.mp4') || ext.endsWith('.avi') || ext.endsWith('.mov') || 
      ext.endsWith('.wmv') || ext.endsWith('.flv') || ext.endsWith('.mkv')) {
    return FilmOutline;
  }
  
  // 音频文件
  if (ext.endsWith('.mp3') || ext.endsWith('.wav') || ext.endsWith('.flac') || 
      ext.endsWith('.aac') || ext.endsWith('.ogg') || ext.endsWith('.wma')) {
    return MusicOutline2Outline;
  }
  
  // 压缩文件
  if (ext.endsWith('.zip') || ext.endsWith('.rar') || ext.endsWith('.7z') || 
      ext.endsWith('.tar') || ext.endsWith('.gz')) {
    return ArchiveOutline;
  }
  
  // 文档文件
  return DocumentTextOutline;
});

/**
 * 获取文件图标颜色
 */
const iconColor = computed(() => {
  if (isDirectory.value) {
    return '#f0a020';
  }
  
  const ext = fileName.value.toLowerCase();
  
  // 图片
  if (ext.endsWith('.jpg') || ext.endsWith('.jpeg') || ext.endsWith('.png') || 
      ext.endsWith('.gif') || ext.endsWith('.bmp')) {
    return '#18a058';
  }
  
  // 视频
  if (ext.endsWith('.mp4') || ext.endsWith('.avi') || ext.endsWith('.mov')) {
    return '#d03050';
  }
  
  // 文档
  if (ext.endsWith('.doc') || ext.endsWith('.docx') || ext.endsWith('.pdf') || 
      ext.endsWith('.xls') || ext.endsWith('.xlsx') || ext.endsWith('.ppt') || ext.endsWith('.pptx')) {
    return '#2080f0';
  }
  
  return '#909399';
});

/**
 * 获取缩略图URL
 */
const thumbnailUrl = computed(() => {
  if (props.file.thumbnailPath) {
    return '/api' + props.file.thumbnailPath;
  }
  return null;
});

/**
 * 处理点击事件
 */
function handleClick() {
  emit('click', props.file);
}

/**
 * 处理双击事件
 */
function handleDoubleClick() {
  if (isDirectory.value) {
    emit('click', props.file);
  } else {
    // 非文件夹文件，打开详情或预览
    openFile();
  }
}

/**
 * 打开文件
 */
function openFile() {
  const fileHref = props.file.fileHref;
  if (!fileHref) {
    message.warning('文件路径不可用');
    return;
  }
  
  const ext = fileName.value.toLowerCase();
  
  // 图片预览
  if (ext.endsWith('.jpg') || ext.endsWith('.jpeg') || ext.endsWith('.png') || 
      ext.endsWith('.gif') || ext.endsWith('.bmp') || ext.endsWith('.webp')) {
    // 触发图片预览
    window.open('/api' + fileHref, '_blank');
    return;
  }
  
  // PDF预览
  if (ext.endsWith('.pdf')) {
    window.open('/api' + fileHref, '_blank');
    return;
  }
  
  // Office文档
  if (ext.endsWith('.doc') || ext.endsWith('.docx') || ext.endsWith('.xls') || 
      ext.endsWith('.xlsx') || ext.endsWith('.ppt') || ext.endsWith('.pptx')) {
    window.open('/openoffice/' + props.file.id, '_blank');
    return;
  }
  
  // 其他文件直接下载
  window.open('/api' + fileHref, '_blank');
}
</script>

<template>
  <div class="file-list-row" @click="handleClick" @dblclick="handleDoubleClick" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
    <!-- 文件图标/缩略图 -->
    <div class="file-icon">
      <img 
        v-if="thumbnailUrl" 
        :src="thumbnailUrl" 
        :alt="fileName"
        class="file-thumbnail"
        @error="($event.target as HTMLImageElement).style.display = 'none'"
      />
      <NIcon v-else :component="fileIcon" :size="28" :style="{ color: iconColor }" aria-hidden="true" />
    </div>
    
    <!-- 文件名 -->
    <div class="file-name" :title="fileName">
      {{ fileName }}
    </div>
    
    <!-- 更新时间 -->
    <div class="file-time">
      {{ file.updateDate || '-' }}
    </div>
    
    <!-- 文件大小 -->
    <div class="file-size">
      {{ fileSizeDisplay }}
    </div>
  </div>
</template>

<style scoped>
.file-list-row {
  display: flex;
  align-items: center;
  height: 40px;
  padding: 5px 8px;
  border-bottom: 1px solid #f0f0f0;
  cursor: pointer;
  transition: background-color 0.2s;
  user-select: none;
}

.file-list-row:hover {
  background-color: var(--hover-bg-color);
}

.file-list-row:last-child {
  border-bottom: none;
}

.file-icon {
  width: 40px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.file-thumbnail {
  width: 32px;
  height: 32px;
  object-fit: cover;
  border-radius: 4px;
}

.file-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  color: #333;
  padding-left: 8px;
}

.file-time {
  width: 150px;
  text-align: center;
  font-size: 13px;
  color: #999;
  flex-shrink: 0;
}

.file-size {
  width: 70px;
  text-align: right;
  font-size: 13px;
  color: #999;
  padding-right: 8px;
  flex-shrink: 0;
}
</style>
