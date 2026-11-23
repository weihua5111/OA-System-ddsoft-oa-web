<script setup lang="tsx">
/**
 * 文件选择器列表组件
 */
import { computed } from 'vue';
import { NIcon } from 'naive-ui';
import {
  DocumentOutline,
  FilmOutline,
  FolderOutline,
  ImageOutline,
  LogoWindows,
  MusicalNotesOutline
} from '@vicons/ionicons5';
import type { FileItem } from '@/types/api/file';

const props = withDefaults(defineProps<Props>(), {
  selectedFile: null,
  fileOnly: false,
  fileTypes: () => []
});

// 事件
const emit = defineEmits<{
  (e: 'select', file: FileItem): void;
  (e: 'enter', file: FileItem): void;
}>();

defineOptions({
  name: 'FileSelectorList'
});

interface Props {
  /** 文件列表 */
  files: FileItem[];
  /** 已选文件 */
  selectedFile: FileItem | null;
  /** 是否只能选择文件 */
  fileOnly?: boolean;
  /** 文件类型过滤 */
  fileTypes?: string[];
}

// 过滤后的文件列表
const filteredFiles = computed(() => {
  if (props.fileTypes.length === 0) {
    return props.files;
  }

  return props.files.filter(file => {
    // 文件夹不过滤
    if (file.fileType === 'dir') return true;

    // 检查扩展名
    const ext = file.fileShowName.split('.').pop()?.toLowerCase() || '';
    return props.fileTypes.includes(ext);
  });
});

// 是否已选择
function isSelected(file: FileItem): boolean {
  return props.selectedFile?.id === file.id;
}

// 获取文件图标
function getFileIcon(file: FileItem): any {
  if (file.fileType === 'dir') return FolderOutline;

  const ext = file.fileShowName.split('.').pop()?.toLowerCase() || '';

  // 图片
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext)) {
    return ImageOutline;
  }

  // 视频
  if (['mp4', 'avi', 'mov', 'wmv', 'flv', 'mkv'].includes(ext)) {
    return FilmOutline;
  }

  // 音频
  if (['mp3', 'wav', 'flac', 'aac', 'ogg'].includes(ext)) {
    return MusicalNotesOutline;
  }

  // 文档
  if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'pdf', 'txt', 'md'].includes(ext)) {
    return DocumentOutline;
  }

  return LogoWindows;
}

// 获取文件图标颜色
function getFileIconColor(file: FileItem): string {
  if (file.fileType === 'dir') return '#f0a020';

  const ext = file.fileShowName.split('.').pop()?.toLowerCase() || '';

  // 图片
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext)) {
    return '#18a058';
  }

  // Word
  if (['doc', 'docx'].includes(ext)) return '#2080f0';

  // Excel
  if (['xls', 'xlsx'].includes(ext)) return '#18a058';

  // PPT
  if (['ppt', 'pptx'].includes(ext)) return '#d03050';

  // PDF
  if (ext === 'pdf') return '#d03050';

  return '#666';
}

// 点击文件
function handleClick(file: FileItem) {
  emit('select', file);
}

// 双击文件
function handleDblClick(file: FileItem) {
  if (file.fileType === 'dir') {
    emit('enter', file);
  } else {
    emit('select', file);
  }
}
</script>

<template>
  <div class="file-selector-list">
    <div
      v-for="file in filteredFiles"
      :key="file.id"
      class="file-item"
      :class="{
        'is-selected': isSelected(file),
        'is-folder': file.fileType === 'dir',
        'is-disabled': props.fileOnly && file.fileType === 'dir'
      }"
      role="button"
      tabindex="0"
      @click="handleClick(file)"
      @dblclick="handleDblClick(file)"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <div class="file-icon-wrapper">
        <NIcon :size="32" :color="getFileIconColor(file)" aria-hidden="true">
          <component :is="getFileIcon(file)" />
        </NIcon>
      </div>
      <div class="file-name" :title="file.fileShowName">
        {{ file.fileShowName }}
      </div>
      <div v-if="file.fileType === 'dir'" class="folder-hint">双击进入</div>
    </div>

    <div v-if="filteredFiles.length === 0 && files.length > 0" class="no-match">
      <span>没有匹配的文件</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.file-selector-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(80px, 1fr));
  gap: 16px;
  padding: 8px;

  .file-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 12px 8px;
    border-radius: 8px;
    cursor: pointer;
    transition:
      transform 0.2s,
      opacity 0.2s,
      background-color 0.2s,
      border-color 0.2s,
      color 0.2s,
      box-shadow 0.2s;
    border: 2px solid transparent;

    &:hover {
      background: var(--hover-bg-color);
    }

    &.is-selected {
      background: #e8f4fd;
      border-color: #2080f0;
    }

    &.is-disabled {
      opacity: 0.5;
      cursor: not-allowed;

      &:hover {
        background: transparent;
      }
    }

    .file-icon-wrapper {
      width: 48px;
      height: 48px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .file-name {
      margin-top: 8px;
      font-size: 12px;
      color: var(--text-1);
      text-align: center;
      width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .folder-hint {
      font-size: 10px;
      color: var(--text-3);
      margin-top: 2px;
    }
  }

  .no-match {
    grid-column: 1 / -1;
    text-align: center;
    padding: 24px;
    color: var(--text-3);
    font-size: 13px;
  }
}
</style>
