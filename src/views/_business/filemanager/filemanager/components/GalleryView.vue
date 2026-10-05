<script setup lang="ts">
/**
 * 画廊视图：三视图的第三档（列表 / 网格 / 画廊）。
 *
 * 与网格视图的区别在于「以图为主」——卡片更大、缩略图区占主体，
 * 对应 Windows 11 Gallery 与 Finder 画廊的浏览心智。
 * 图片类型尝试用后端预览地址渲染真实缩略图，加载失败时回退到大图标，
 * 避免空图裂图（真实缩略图接口就绪后这里即自动生效，无需改布局）。
 */
import FileIcons from './FileIcons.vue';
import { normalizeFileIcon } from './fileIconType';

interface FileItem {
  id: number | string;
  fileName: string;
  fileType: string;
  fileSize?: number;
  fileHref?: string;
  [key: string]: any;
}

defineProps<{
  files: FileItem[];
  selectedIds: Array<number | string>;
}>();

const emit = defineEmits<{
  (e: 'open', file: FileItem): void;
  (e: 'select', file: FileItem, event: MouseEvent): void;
  (e: 'contextmenu', event: MouseEvent, file: FileItem): void;
  (e: 'container-click'): void;
}>();

defineOptions({
  name: 'FileGalleryView'
});

// 原始类型归一：目录归为 folder，其余直接返回 fileType 原始值，
// 交给 normalizeFileIcon 统一映射到合法图标 key
function getIconKey(file: FileItem): string {
  const t = file.fileType || 'file';
  return t === 'dir' ? 'folder' : t;
}

function formatFileSize(size?: number): string {
  if (!size) return '-';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(2)} MB`;
  return `${(size / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function isImage(file: FileItem): boolean {
  return (file.fileType || '') === 'image';
}

function hasThumbnail(file: FileItem): boolean {
  const officeTypes = ['docx', 'xlsx', 'pptx', 'doc', 'xls', 'ppt'];
  return isImage(file) || (officeTypes.includes(file.fileType || '') && file.fileHref);
}

// 缩略图加载失败：隐藏 img，让同级的 FileIcons 兜底显示
function onImgError(e: Event) {
  (e.target as HTMLImageElement).style.display = 'none';
}
</script>

<template>
  <div class="file-gallery" @click="emit('container-click')">
    <figure
      v-for="file in files"
      :key="file.id"
      class="gallery-card"
      :class="{ selected: selectedIds.includes(file.id) }"
      role="button"
      tabindex="0"
      @click.stop="emit('select', file, $event)"
      @dblclick="emit('open', file)"
      @contextmenu="emit('contextmenu', $event, file)"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
    >
      <div class="gallery-thumb">
        <img
          v-if="hasThumbnail(file) && (file.thumbHref || file.fileHref)"
          :src="file.thumbHref || file.fileHref"
          class="gallery-img"
          alt=""
          @error="onImgError"
        />
        <FileIcons v-else :type="normalizeFileIcon(getIconKey(file))" :size="56" />
      </div>
      <figcaption class="gallery-meta">
        <span class="gallery-name" :title="file.fileName">{{ file.fileName }}</span>
        <span class="gallery-size">{{ formatFileSize(file.fileSize) }}</span>
      </figcaption>
    </figure>
  </div>
</template>

<style scoped lang="scss">
.file-gallery {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 16px;
  padding: 8px 0;
}

.gallery-card {
  display: flex;
  flex-direction: column;
  margin: 0;
  border: 1px solid transparent;
  border-radius: 12px;
  background: var(--n-color-hover, rgb(247 247 250));
  overflow: hidden;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease,
    transform 0.12s ease;

  &:hover {
    border-color: var(--n-border-color, rgb(224 224 230));
    box-shadow: 0 2px 8px rgb(0 0 0 / 8%);
  }

  &.selected {
    border-color: var(--n-primary-color);
    box-shadow: 0 0 0 2px var(--n-primary-color, rgb(51 112 255 / 24%));
  }
}

.gallery-thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 120px;
  background: var(--n-color-modal, rgb(255 255 255));
}

.gallery-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.gallery-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
}

.gallery-name {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gallery-size {
  font-size: 12px;
  color: var(--n-text-color-3);
}
</style>
