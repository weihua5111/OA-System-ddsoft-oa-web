<script setup lang="tsx">
/**
 * 迷你文件组件
 * 用于文件选择器等场景的紧凑型文件展示
 */
import { computed, ref } from 'vue';
import { NIcon, NText, NTooltip, useMessage } from 'naive-ui';
import { Archive, Document, FileTray, Film, Folder, Image, MusicalNote } from '@vicons/ionicons5';
import type { FileItem } from '@/types/api/file';

const props = withDefaults(defineProps<Props>(), {
  checked: false,
  disabled: false
});

const emit = defineEmits<{
  (e: 'click', file: FileItem): void;
  (e: 'dblclick', file: FileItem): void;
  (e: 'enter', file: FileItem): void;
}>();

defineOptions({
  name: 'FileMini'
});

interface Props {
  /** 文件数据 */
  file: FileItem;
  /** 是否选中 */
  checked?: boolean;
  /** 是否禁用 */
  disabled?: boolean;
}

const message = useMessage();

// 获取文件图标
function getFileIcon(fileType: string, fileName: string): any {
  if (fileType === 'dir') return Folder;

  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext)) return Image;
  if (['mp4', 'avi', 'mov', 'wmv', 'flv', 'mkv'].includes(ext)) return Film;
  if (['mp3', 'wav', 'flac', 'aac', 'ogg'].includes(ext)) return MusicalNote;
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return Archive;
  if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'pdf', 'txt'].includes(ext)) return Document;

  return FileTray;
}

// 获取文件图标颜色
function getFileIconColor(fileType: string, fileName: string): string {
  if (fileType === 'dir') return '#f0a020';

  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext)) return '#18a058';
  if (['mp4', 'avi', 'mov', 'wmv', 'flv', 'mkv'].includes(ext)) return '#d03050';
  if (['mp3', 'wav', 'flac', 'aac', 'ogg'].includes(ext)) return '#2080f0';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return '#f0a020';
  if (['doc', 'docx'].includes(ext)) return '#2080f0';
  if (['xls', 'xlsx'].includes(ext)) return '#18a058';
  if (['ppt', 'pptx', 'pdf'].includes(ext)) return '#d03050';

  return '#666';
}

// 处理点击
function handleClick() {
  if (props.disabled) return;
  emit('click', props.file);
}

// 处理双击
function handleDblClick() {
  if (props.disabled) return;
  emit('dblclick', props.file);
}

// 处理进入文件夹
function handleEnter() {
  if (props.disabled) return;
  if (props.file.fileType === 'dir') {
    emit('enter', props.file);
  }
}
</script>

<template>
  <div
    class="file-mini"
    :class="{
      'is-checked': props.checked,
      'is-disabled': props.disabled,
      'is-folder': props.file.fileType === 'dir'
    }"
    role="button"
    tabindex="0"
    @click="handleClick"
    @dblclick="handleDblClick"
    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
  >
    <!-- 文件图标 -->
    <div class="file-icon">
      <NIcon :size="24" :color="getFileIconColor(props.file.fileType, props.file.fileShowName)" aria-hidden="true">
        <component :is="getFileIcon(props.file.fileType, props.file.fileShowName)" />
      </NIcon>
    </div>

    <!-- 文件名称 -->
    <NTooltip :trigger="props.file.fileShowName.length > 12 ? 'hover' : undefined">
      <template #trigger>
        <div class="file-name">{{ props.file.fileShowName }}</div>
      </template>
      {{ props.file.fileShowName }}
    </NTooltip>
  </div>
</template>

<style scoped lang="scss">
.file-mini {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8px;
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
  min-width: 80px;

  &:hover {
    background: var(--hover-bg-color);
  }

  &.is-checked {
    background: #e8f4fd;
    border-color: #2080f0;
  }

  &.is-disabled {
    opacity: 0.5;
    cursor: not-allowed;
    pointer-events: none;
  }

  &.is-folder {
    .file-icon {
      background: #fff7e6;
      border-radius: 8px;
    }
  }

  .file-icon {
    width: 48px;
    height: 48px;
    display: flex;
    justify-content: center;
    align-items: center;
    background: var(--hover-bg-color);
    border-radius: 8px;
    margin-bottom: 4px;
  }

  .file-name {
    font-size: 12px;
    color: var(--text-1);
    text-align: center;
    max-width: 80px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
