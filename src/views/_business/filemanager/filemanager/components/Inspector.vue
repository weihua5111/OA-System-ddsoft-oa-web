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
import { formatSize as formatBytes } from '@/utils/format-size';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
import { $t } from '@/locales';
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
    folder: $t('filemanager.fileType.folder'),
    image: $t('filemanager.fileType.image'),
    video: $t('filemanager.fileType.video'),
    audio: $t('filemanager.fileType.audio'),
    pdf: $t('filemanager.fileType.pdf'),
    word: $t('filemanager.fileType.word'),
    excel: $t('filemanager.fileType.excel'),
    ppt: $t('filemanager.fileType.ppt'),
    text: $t('filemanager.fileType.text'),
    zip: $t('filemanager.fileType.zip'),
    file: $t('filemanager.fileType.file')
  };
  return map[props.file?.fileType || ''] || $t('filemanager.fileType.file');
});

function formatSize(bytes?: number): string {
  // 空值用破折号占位：属性面板缺失体积时展示 '—' 比 '0 B' 更贴合「无数据」语义
  return formatBytes(bytes, { empty: '—' });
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
      <span class="inspector-title">
        {{ file ? $t('filemanager.inspector.fileDetail') : $t('filemanager.inspector.currentDir') }}
      </span>
      <NButton text size="tiny" @click="emit('close')">
        <template #icon>
          <NIcon><CloseOutline /></NIcon>
        </template>
      </NButton>
    </header>

    <!-- 未选中：展示目录统计，避免面板空荡 -->
    <div v-if="!file" class="inspector-empty">
      <FileIcons type="folder" :size="48" class="file-icon-folder" />
      <p class="inspector-empty-text">{{ $t('filemanager.inspector.noFileSelected') }}</p>
      <ul class="inspector-stats">
        <li>
          <span>{{ $t('filemanager.inspector.fileCount') }}</span>
          <b>{{ itemCount }}</b>
        </li>
        <li>
          <span>{{ $t('filemanager.inspector.totalSize') }}</span>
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
          <dt>{{ $t('filemanager.column.fileSize') }}</dt>
          <dd>{{ formatSize(file.fileSize) }}</dd>
        </div>
        <div v-if="file.filePath" class="inspector-prop">
          <dt>{{ $t('filemanager.inspector.path') }}</dt>
          <dd class="inspector-path" :title="file.filePath">{{ file.filePath }}</dd>
        </div>
        <div v-if="file.updateTime" class="inspector-prop">
          <dt>{{ $t('filemanager.column.updateTime') }}</dt>
          <dd>{{ formatCellTime(file.updateTime) }}</dd>
        </div>
      </dl>

      <NDivider style="margin: 12px 0" />

      <div class="inspector-actions">
        <NButton block @click="emit('open')">
          <template #icon>
            <NIcon><FolderOpenOutline /></NIcon>
          </template>
          {{ $t('filemanager.inspector.open') }}
        </NButton>
        <NButton block @click="emit('download')">
          <template #icon>
            <NIcon><DownloadOutline /></NIcon>
          </template>
          {{ $t('common.download') }}
        </NButton>
        <NButton block @click="emit('share')">
          <template #icon>
            <NIcon><ShareSocialOutline /></NIcon>
          </template>
          {{ $t('filemanager.inspector.share') }}
        </NButton>
        <NButton block @click="emit('authority')">
          <template #icon>
            <NIcon><KeyOutline /></NIcon>
          </template>
          {{ $t('filemanager.inspector.authority') }}
        </NButton>
        <NButton block @click="emit('log')">
          <template #icon>
            <NIcon><DocumentsOutline /></NIcon>
          </template>
          {{ $t('filemanager.inspector.log') }}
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
  border-left: 1px solid var(--fm-line-1);
  background: var(--fm-panel-bg);
  overflow-y: auto;
}

.inspector-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid var(--fm-line-1);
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
  color: var(--fm-text-inherit-muted);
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
    border-top: 1px dashed var(--fm-line-1);

    span {
      color: var(--fm-text-inherit-muted);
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
  background: var(--fm-hover-bg-soft);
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
  color: var(--fm-text-inherit-muted);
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
    color: var(--fm-text-inherit-muted);
    margin: 0;
  }

  dd {
    margin: 0;
    flex: 1;
    word-break: break-all;
  }
}

.inspector-path {
  font-family: var(--font-mono);
}

.inspector-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
