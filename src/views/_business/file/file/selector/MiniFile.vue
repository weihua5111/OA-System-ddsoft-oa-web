<script setup lang="tsx">
/**
 * 迷你文件组件
 */
import { computed } from 'vue';
import { NIcon, NTag } from 'naive-ui';
import {
  DocumentOutline,
  FilmOutline,
  FolderOutline,
  ImageOutline,
  LogoWindows,
  MusicalNoteOutline
} from '@vicons/ionicons5';
import type { FileItem } from '@/types/api/file';

const props = withDefaults(defineProps<Props>(), {
  showCheckbox: false,
  checked: false
});

const emit = defineEmits<{
  (e: 'click', file: FileItem): void;
  (e: 'dblclick', file: FileItem): void;
  (e: 'checkboxChange', checked: boolean): void;
}>();

defineOptions({
  name: 'MiniFile'
});

interface Props {
  /** 文件数据 */
  file: FileItem;
  /** 是否显示复选框 */
  showCheckbox?: boolean;
  /** 是否选中 */
  checked?: boolean;
}

// 获取文件图标
function getFileIcon(): any {
  if (props.file.fileType === 'dir') return FolderOutline;

  const ext = props.file.fileShowName.split('.').pop()?.toLowerCase() || '';

  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext)) return ImageOutline;
  if (['mp4', 'avi', 'mov', 'wmv', 'flv', 'mkv'].includes(ext)) return FilmOutline;
  if (['mp3', 'wav', 'flac', 'aac', 'ogg'].includes(ext)) return MusicalNoteOutline;
  if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'pdf', 'txt', 'md'].includes(ext)) return DocumentOutline;

  return LogoWindows;
}

// 获取文件图标颜色
function getFileIconColor(): string {
  if (props.file.fileType === 'dir') return '#f0a020';

  const ext = props.file.fileShowName.split('.').pop()?.toLowerCase() || '';

  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext)) return '#18a058';
  if (['doc', 'docx'].includes(ext)) return '#2080f0';
  if (['xls', 'xlsx'].includes(ext)) return '#18a058';
  if (['ppt', 'pptx'].includes(ext)) return '#d03050';
  if (ext === 'pdf') return '#d03050';

  return '#666';
}

// 获取文件类型标签
function getFileTypeLabel(): string {
  if (props.file.fileType === 'dir') return '文件夹';

  const ext = props.file.fileShowName.split('.').pop()?.toLowerCase() || '';
  const typeMap: Record<string, string> = {
    doc: 'Word',
    docx: 'Word',
    xls: 'Excel',
    xlsx: 'Excel',
    ppt: 'PPT',
    pptx: 'PPT',
    pdf: 'PDF',
    jpg: '图片',
    jpeg: '图片',
    png: '图片',
    gif: '图片',
    txt: '文本',
    md: 'Markdown',
    zip: '压缩包',
    rar: '压缩包'
  };

  return typeMap[ext] || ext.toUpperCase();
}

// 格式化文件大小
function formatFileSize(size: number): string {
  if (size >= 1024 * 1024 * 1024) {
    return `${(size / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (size >= 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (size >= 1024) {
    return `${(size / 1024).toFixed(0)} KB`;
  }
  return `${size} B`;
}

// 点击事件
function handleClick() {
  emit('click', props.file);
}

// 双击事件
function handleDblClick() {
  emit('dblclick', props.file);
}

// 复选框变化
function handleCheckboxChange(e: Event) {
  const target = e.target as HTMLInputElement;
  emit('checkboxChange', target.checked);
}
</script>

<template>
  <div
    class="mini-file"
    :class="{ 'is-folder': file.fileType === 'dir' }"
    role="button"
    tabindex="0"
    @click="handleClick"
    @dblclick="handleDblClick"
    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
  >
    <div class="file-icon">
      <NIcon :size="24" :color="getFileIconColor()" aria-hidden="true">
        <component :is="getFileIcon()" />
      </NIcon>
    </div>
    <div class="file-info">
      <div class="file-name" :title="file.fileShowName">
        {{ file.fileShowName }}
      </div>
      <div class="file-meta">
        <NTag v-if="file.fileType !== 'dir'" size="tiny" type="info">
          {{ getFileTypeLabel() }}
        </NTag>
        <span v-if="file.fileType !== 'dir'" class="file-size">
          {{ formatFileSize(file.fileSize) }}
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.mini-file {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.2s;
  border: 1px solid transparent;

  &:hover {
    background: var(--hover-bg-color);
  }

  &.is-folder {
    .file-icon {
      color: #f0a020;
    }
  }

  .file-icon {
    flex-shrink: 0;
  }

  .file-info {
    flex: 1;
    min-width: 0;

    .file-name {
      font-size: 14px;
      color: var(--text-1);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .file-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 2px;

      .file-size {
        font-size: 12px;
        color: var(--text-3);
      }
    }
  }
}
</style>
