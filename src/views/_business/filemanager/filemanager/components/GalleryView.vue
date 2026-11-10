<script setup lang="ts">
/**
 * 画廊视图：三视图的第三档（列表 / 网格 / 画廊）。
 *
 * 与网格视图的区别在于「以图为主」——卡片更大、缩略图区占主体，
 * 对应 Windows 11 Gallery 与 Finder 画廊的浏览心智。
 * 图片类型尝试用后端预览地址渲染真实缩略图，加载失败时回退到大图标，
 * 避免空图裂图（真实缩略图接口就绪后这里即自动生效，无需改布局）。
 */
import { ref } from 'vue';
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

/**
 * 20261110-chenweihua：加载失败的文件 id 集合（与列表/网格视图同一套做法）。
 *
 * <p>原本 <code>@error</code> 只把这张 img 的 display 设成 none，注释说「让同级的 FileIcons 兜底」，
 * 可 FileIcons 其实挂在这张 img 的 <code>v-else</code> 上 —— img 一旦被隐藏而不是移除，
 * v-else 分支根本不会渲染，结果是 .gallery-thumb 里只剩一张被隐藏的 img，
 * 卡片中间变成一块空白。缩略图取不到（后端没图、地址是相对路径没走代理、无权限）时
 * 用户看到的正是这块空白。</p>
 *
 * <p>改成响应式记录失败 id：hasThumbnail() 对失败的直接返回 false，
 * 让 v-else 的类型图标真正渲染出来，与文件头注释承诺的行为一致。
 * 记 id 而不是每次重试，也避免切视图/重渲染时反复发同一个必失败的请求。</p>
 */
const thumbFailed = ref<Set<number | string>>(new Set());

function hasThumbnail(file: FileItem): boolean {
  if (thumbFailed.value.has(file.id)) return false;
  const officeTypes = ['docx', 'xlsx', 'pptx', 'doc', 'xls', 'ppt'];
  return isImage(file) || (officeTypes.includes(file.fileType || '') && Boolean(file.fileHref));
}

/** 缩略图加载失败：记下这个 id，下一次渲染即回退类型图标 */
function onImgError(file: FileItem) {
  const next = new Set(thumbFailed.value);
  next.add(file.id);
  thumbFailed.value = next;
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
          @error="onImgError(file)"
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
