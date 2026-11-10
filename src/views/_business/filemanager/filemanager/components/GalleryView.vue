<script setup lang="ts">
/**
 * 画廊视图：三视图的第三档（列表 / 网格 / 画廊）。
 *
 * 与网格视图的区别在于「以图为主」——卡片更大、缩略图区占主体，
 * 对应 Windows 11 Gallery 与 Finder 画廊的浏览心智。
 * 图片类型渲染后端缩略图，取不到图（非图片、后端不出图、无权限）时回退到大图标，不留空白。
 */
import FileIcons from './FileIcons.vue';
import { normalizeFileIcon } from './fileIconType';
import { useFileThumb } from './composables/useFileThumb';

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

/**
 * 20261110-chenweihua：缩略图统一交给 useFileThumb 取带鉴权的 Blob 地址。
 *
 * <p>原本这里直接挂 <code>file.thumbHref || file.fileHref</code>：接口给的是裸
 * <code>/fe/file-manager/thumbnail/{id}</code>，既没带 dev 必需的 /dev-api 前缀（Vite 只代理该前缀，
 * 裸路径会被兜成 index.html），又带不上端点要求的 Authorization 头，所以缩略图从来没画出来过；
 * 而兜底的 FileIcons 挂在 img 的 v-else 上，img 只是被 display:none 隐藏、没被移除，
 * v-else 分支不渲染，卡片中间就剩一块空白 —— 即「有时候图标不显示」。</p>
 *
 * <p>thumbSrc 为空（未就绪/取不到）时 v-if 不成立，v-else 的类型图标正常渲染，
 * 图到位后同一条目自动换成缩略图。</p>
 */
const { thumbSrc, onThumbError } = useFileThumb();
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
          v-if="thumbSrc(file)"
          :src="thumbSrc(file)"
          class="gallery-img"
          alt=""
          loading="lazy"
          @error="onThumbError(file)"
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
  background: var(--fm-hover-bg-soft);
  overflow: hidden;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease,
    transform 0.12s ease;

  &:hover {
    border-color: var(--fm-line-3);
    box-shadow: var(--fm-shadow-hover);
  }

  &.selected {
    border-color: var(--fm-primary-current);
    box-shadow: 0 0 0 2px var(--fm-primary-ring);
  }
}

.gallery-thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 120px;
  background: var(--fm-panel-bg);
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
  color: var(--fm-text-inherit-muted);
}
</style>
