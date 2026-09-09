<script setup lang="ts">
/**
 * 右侧检查器（Inspector）：P1 三栏布局的第三栏，对标 Windows 11 Details Pane。
 *
 * 设计取舍：初版不把权限 / 日志 / 分享做成内嵌子面板，而是保留「快捷操作」入口，
 * 点击仍调起已有的独立弹窗——这样能在不破坏现有功能的前提下先把三栏结构立起来，
 * 后续的「检查器内联详情」作为 P3 的渐进增强。
 *
 * 文件为 null（未选中）时显示当前目录统计，使面板在空选状态下也有意义、不塌陷。
 */
import { computed } from 'vue';
import { NButton, NDivider, NIcon } from 'naive-ui';
import {
  CloseOutline,
  DocumentsOutline,
  DownloadOutline,
  FolderOpenOutline,
  KeyOutline,
  ShareSocialOutline
} from '@vicons/ionicons5';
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

interface Props {
  file: FileItem | null;
  itemCount?: number;
  totalSize?: number;
}

const props = withDefaults(defineProps<Props>(), {
  itemCount: 0,
  totalSize: 0
});

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'open'): void;
  (e: 'download'): void;
  (e: 'share'): void;
  (e: 'authority'): void;
  (e: 'log'): void;
}>();

defineOptions({
  name: 'FileInspector'
});

// 图标 key 归一化交给 FileIcons 导出的 normalizeFileIcon：目录映射 folder，
// 未知类型兜底 file，保证渲染不落到未定义分支
function getIconKey(file: FileItem): string {
  const t = file.fileType || 'file';
  return t === 'dir' ? 'folder' : t;
}

// 类型中文名：检查器里展示「图片 / 视频」比扩展名更贴近用户心智
const typeName = computed(() => {
  const map: Record<string, string> = {
    folder: '文件夹',
    image: '图片',
    video: '视频',
    audio: '音频',
    pdf: 'PDF 文档',
    word: 'Word 文档',
    excel: 'Excel 表格',
    ppt: 'PPT 演示',
    text: '文本文件',
    zip: '压缩包',
    file: '文件'
  };
  return map[props.file?.fileType || ''] || '文件';
});

function formatSize(bytes?: number): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function isImage(file: FileItem): boolean {
  return (file.fileType || '') === 'image';
}

function onImgError(e: Event) {
  (e.target as HTMLImageElement).style.display = 'none';
}
</script>

<template>
  <aside class="file-inspector">
    <header class="inspector-header">
      <span class="inspector-title">{{ file ? '文件详情' : '当前目录' }}</span>
      <NButton text size="tiny" @click="emit('close')">
        <template #icon>
          <NIcon><CloseOutline /></NIcon>
        </template>
      </NButton>
    </header>

    <!-- 未选中：展示目录统计，避免面板空荡 -->
    <div v-if="!file" class="inspector-empty">
      <FileIcons type="folder" :size="48" class="file-icon-folder" />
      <p class="inspector-empty-text">未选择文件</p>
      <ul class="inspector-stats">
        <li>
          <span>文件数</span>
          <b>{{ itemCount }}</b>
        </li>
        <li>
          <span>总大小</span>
          <b>{{ formatSize(totalSize) }}</b>
        </li>
      </ul>
    </div>

    <!-- 已选中：预览 + 属性 + 操作 -->
    <div v-else class="inspector-body">
      <div class="inspector-preview">
        <img
          v-if="isImage(file) && file.fileHref"
          :src="file.fileHref"
          class="inspector-img"
          alt=""
          @error="onImgError"
        />
        <FileIcons v-else :type="normalizeFileIcon(getIconKey(file))" :size="72" />
      </div>

      <h3 class="inspector-name" :title="file.fileName">{{ file.fileName }}</h3>
      <span class="inspector-type">{{ typeName }}</span>

      <dl class="inspector-props">
        <div class="inspector-prop">
          <dt>大小</dt>
          <dd>{{ formatSize(file.fileSize) }}</dd>
        </div>
        <div v-if="file.filePath" class="inspector-prop">
          <dt>路径</dt>
          <dd class="inspector-path" :title="file.filePath">{{ file.filePath }}</dd>
        </div>
        <div v-if="file.updateTime" class="inspector-prop">
          <dt>修改时间</dt>
          <dd>{{ file.updateTime }}</dd>
        </div>
      </dl>

      <NDivider style="margin: 12px 0" />

      <div class="inspector-actions">
        <NButton block @click="emit('open')">
          <template #icon>
            <NIcon><FolderOpenOutline /></NIcon>
          </template>
          打开
        </NButton>
        <NButton block @click="emit('download')">
          <template #icon>
            <NIcon><DownloadOutline /></NIcon>
          </template>
          下载
        </NButton>
        <NButton block @click="emit('share')">
          <template #icon>
            <NIcon><ShareSocialOutline /></NIcon>
          </template>
          分享
        </NButton>
        <NButton block @click="emit('authority')">
          <template #icon>
            <NIcon><KeyOutline /></NIcon>
          </template>
          权限
        </NButton>
        <NButton block @click="emit('log')">
          <template #icon>
            <NIcon><DocumentsOutline /></NIcon>
          </template>
          日志
        </NButton>
      </div>
    </div>
  </aside>
</template>

<style scoped lang="scss">
.file-inspector {
  width: 300px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  border-left: 1px solid var(--n-border-color, rgb(239 239 245));
  background: var(--n-color-modal, rgb(255 255 255));
  overflow-y: auto;
}

.inspector-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid var(--n-border-color, rgb(239 239 245));
  flex-shrink: 0;
}

.inspector-title {
  font-size: 13px;
  font-weight: 500;
}

.inspector-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 32px 16px;
  text-align: center;
}

.inspector-empty-text {
  margin: 0;
  font-size: 13px;
  color: var(--n-text-color-3);
}

.inspector-stats {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
  width: 100%;

  li {
    display: flex;
    justify-content: space-between;
    padding: 6px 0;
    font-size: 12px;
    border-top: 1px dashed var(--n-border-color, rgb(239 239 245));

    span {
      color: var(--n-text-color-3);
    }
  }
}

.inspector-body {
  padding: 16px;
}

.inspector-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 140px;
  margin-bottom: 12px;
  border-radius: 8px;
  background: var(--n-color-hover, rgb(247 247 250));
}

.inspector-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.inspector-name {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
  word-break: break-all;
}

.inspector-type {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.inspector-props {
  margin: 12px 0 0;
}

.inspector-prop {
  display: flex;
  gap: 12px;
  padding: 6px 0;
  font-size: 12px;

  dt {
    flex-shrink: 0;
    width: 56px;
    color: var(--n-text-color-3);
    margin: 0;
  }

  dd {
    margin: 0;
    flex: 1;
    word-break: break-all;
  }
}

.inspector-path {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.inspector-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
