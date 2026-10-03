<script setup lang="tsx">
/**
 * 文件盒子视图组件
 * 以网格/盒子形式显示文件列表
 * 支持右键菜单、Ctrl+Click多选
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { NButton, NCard, NCheckbox, NEmpty, NGrid, NGridItem, NIcon, NSpace, NSpin, NText, useMessage } from 'naive-ui';
import type { FileItem } from '@/types/api/file';

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  multiple: false,
  cols: 5,
  pageSize: 20
});

const emit = defineEmits<{
  (e: 'select', file: FileItem): void;
  (e: 'open', file: FileItem): void;
  (e: 'checkedChange', checkedList: FileItem[]): void;
  (e: 'contextmenu', event: MouseEvent, file: FileItem): void;
  (e: 'rename', file: FileItem): void;
  (e: 'delete', file: FileItem): void;
  (e: 'copy', file: FileItem): void;
  (e: 'cut', file: FileItem): void;
  (e: 'paste'): void;
  (e: 'share', file: FileItem): void;
  (e: 'favorite', file: FileItem): void;
  (e: 'commonUse', file: FileItem): void;
  (e: 'download', file: FileItem): void;
  (e: 'property', file: FileItem): void;
  (e: 'dragStart', event: DragEvent, file: FileItem): void;
  (e: 'drop', event: DragEvent, targetFolder: FileItem): void;
}>();

defineOptions({
  name: 'FileBox'
});

interface Props {
  /** 文件列表 */
  files: FileItem[];
  /** 是否加载中 */
  loading?: boolean;
  /** 是否多选模式 */
  multiple?: boolean;
  /** 选中列表 */
  checkedList?: FileItem[];
  /** 网格列数 */
  cols?: number;
  /** 每页数量 */
  pageSize?: number;
}

const message = useMessage();

// 当前页
const currentPage = ref(1);

// 右键菜单状态
const contextMenuVisible = ref(false);
const contextMenuPosition = ref({ x: 0, y: 0 });
const contextMenuTarget = ref<FileItem | null>(null);

// 是否按下了Ctrl键
const isCtrlPressed = ref(false);

// 拖拽状态
const dragOverFolderId = ref<string | number | null>(null);

// 计算分页后的文件列表
const paginatedFiles = computed(() => {
  const start = (currentPage.value - 1) * props.pageSize;
  const end = start + props.pageSize;
  return props.files.slice(start, end);
});

// 计算总页数
const totalPages = computed(() => {
  return Math.ceil(props.files.length / props.pageSize);
});

// 是否选中
function isChecked(file: FileItem): boolean {
  return props.checkedList?.some(f => f.id === file.id) || false;
}

// 切换选中
function toggleCheck(file: FileItem) {
  if (!props.multiple) {
    emit('select', file);
    return;
  }

  const newList = [...(props.checkedList || [])];
  const index = newList.findIndex(f => f.id === file.id);

  if (index > -1) {
    newList.splice(index, 1);
  } else {
    newList.push(file);
  }

  emit('checkedChange', newList);
}

// 点击文件
function handleClick(e: MouseEvent, file: FileItem) {
  // Ctrl+Click 多选
  if (e.ctrlKey || isCtrlPressed.value) {
    if (props.multiple) {
      e.preventDefault();
      toggleCheck(file);
    }
  } else {
    emit('select', file);

    if (props.multiple) {
      toggleCheck(file);
    } else {
      emit('open', file);
    }
  }
}

// 双击打开
function handleDblClick(file: FileItem) {
  emit('open', file);
}

// 右键菜单
function handleContextMenu(e: MouseEvent, file: FileItem) {
  emit('contextmenu', e, file);
  contextMenuPosition.value = { x: e.clientX, y: e.clientY };
  contextMenuTarget.value = file;
  contextMenuVisible.value = true;
}

// 右键空白区域
function handleBlankContextMenu(e: MouseEvent) {
  if (!contextMenuVisible.value) {
    contextMenuPosition.value = { x: e.clientX, y: e.clientY };
    contextMenuTarget.value = null;
    contextMenuVisible.value = true;
  }
}

// 隐藏右键菜单
function hideContextMenu() {
  contextMenuVisible.value = false;
  contextMenuTarget.value = null;
}

// 右键菜单操作
function handleContextAction(key: string) {
  if (!contextMenuTarget.value && key !== 'paste' && key !== 'refresh') {
    return;
  }

  switch (key) {
    case 'open':
      if (contextMenuTarget.value) emit('open', contextMenuTarget.value);
      break;
    case 'rename':
      if (contextMenuTarget.value) emit('rename', contextMenuTarget.value);
      break;
    case 'copy':
      if (contextMenuTarget.value) emit('copy', contextMenuTarget.value);
      break;
    case 'cut':
      if (contextMenuTarget.value) emit('cut', contextMenuTarget.value);
      break;
    case 'paste':
      emit('paste');
      break;
    case 'delete':
      if (contextMenuTarget.value) emit('delete', contextMenuTarget.value);
      break;
    case 'share':
      if (contextMenuTarget.value) emit('share', contextMenuTarget.value);
      break;
    case 'favorite':
      if (contextMenuTarget.value) emit('favorite', contextMenuTarget.value);
      break;
    case 'commonUse':
      if (contextMenuTarget.value) emit('commonUse', contextMenuTarget.value);
      break;
    case 'download':
      if (contextMenuTarget.value) emit('download', contextMenuTarget.value);
      break;
    case 'property':
      if (contextMenuTarget.value) emit('property', contextMenuTarget.value);
      break;
    case 'refresh':
      emit('checkedChange', props.checkedList || []);
      break;
  }

  hideContextMenu();
}

// 监听键盘事件
function handleKeyDown(e: KeyboardEvent) {
  if (e.ctrlKey) {
    isCtrlPressed.value = true;
  }
}

function handleKeyUp(e: KeyboardEvent) {
  if (!e.ctrlKey) {
    isCtrlPressed.value = false;
  }
}

// 点击其他地方关闭菜单
function handleDocumentClick() {
  hideContextMenu();
}

// 挂载时添加事件监听
onMounted(() => {
  document.addEventListener('click', handleDocumentClick);
  document.addEventListener('keydown', handleKeyDown);
  document.addEventListener('keyup', handleKeyUp);
});

// 卸载时移除事件监听
onUnmounted(() => {
  document.removeEventListener('click', handleDocumentClick);
  document.removeEventListener('keydown', handleKeyDown);
  document.removeEventListener('keyup', handleKeyUp);
});

// 获取文件图标
function getFileIcon(fileType: string, fileName: string): any {
  if (fileType === 'dir') return Folder;

  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  // 图片
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext)) {
    return Image;
  }

  // 视频
  if (['mp4', 'avi', 'mov', 'wmv', 'flv', 'mkv'].includes(ext)) {
    return Film;
  }

  // 音频
  if (['mp3', 'wav', 'flac', 'aac', 'ogg'].includes(ext)) {
    return Music;
  }

  // 压缩包
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
    return Archive;
  }

  // 文档
  if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'pdf', 'txt'].includes(ext)) {
    return Document;
  }

  return FileTray;
}

// 获取文件图标颜色
function getFileIconColor(fileType: string, fileName: string): string {
  if (fileType === 'dir') return '#f0a020';

  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  // 图片
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext)) {
    return '#18a058';
  }

  // 视频
  if (['mp4', 'avi', 'mov', 'wmv', 'flv', 'mkv'].includes(ext)) {
    return '#d03050';
  }

  // 音频
  if (['mp3', 'wav', 'flac', 'aac', 'ogg'].includes(ext)) {
    return '#2080f0';
  }

  // 压缩包
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
    return '#f0a020';
  }

  // 文档
  if (['doc', 'docx'].includes(ext)) return '#2080f0';
  if (['xls', 'xlsx'].includes(ext)) return '#18a058';
  if (['ppt', 'pptx'].includes(ext)) return '#d03050';
  if (['pdf'].includes(ext)) return '#d03050';

  return '#666';
}

// 拖拽开始
function handleDragStart(e: DragEvent, file: FileItem) {
  if (file.fileType === 'dir') return; // 文件夹不能被拖拽
  e.dataTransfer?.setData(
    'text/plain',
    JSON.stringify({
      id: file.id,
      name: file.fileShowName,
      path: file.fileHref
    })
  );
  e.dataTransfer!.effectAllowed = 'move';
  emit('dragStart', e, file);
}

// 拖拽进入文件夹
function handleDragEnter(e: DragEvent, file: FileItem) {
  if (file.fileType !== 'dir') return;
  e.preventDefault();
  dragOverFolderId.value = file.id;
}

// 拖拽悬停
function handleDragOver(e: DragEvent, file: FileItem) {
  if (file.fileType !== 'dir') return;
  e.preventDefault();
  e.dataTransfer!.dropEffect = 'move';
}

// 拖拽离开
function handleDragLeave(e: DragEvent, file: FileItem) {
  if (dragOverFolderId.value === file.id) {
    dragOverFolderId.value = null;
  }
}

// 释放到文件夹
function handleDrop(e: DragEvent, file: FileItem) {
  e.preventDefault();
  dragOverFolderId.value = null;

  if (file.fileType !== 'dir') return;

  emit('drop', e, file);
}

// 上一页
function handlePrev() {
  if (currentPage.value > 1) {
    currentPage.value--;
  }
}

// 下一页
function handleNext() {
  if (currentPage.value < totalPages.value) {
    currentPage.value++;
  }
}
</script>

<template>
  <div class="file-box" @contextmenu.prevent="handleBlankContextMenu">
    <!-- 加载状态 -->
    <NSpin v-if="props.loading" class="loading-spin" />

    <!-- 空状态 -->
    <NEmpty v-else-if="props.files.length === 0" description="暂无文件" />

    <!-- 文件列表 -->
    <div v-else class="file-grid">
      <div
        v-for="file in paginatedFiles"
        :key="file.id"
        class="file-item"
        :class="{
          'is-selected': isChecked(file),
          'is-folder': file.fileType === 'dir',
          'is-drag-over': dragOverFolderId === file.id && file.fileType === 'dir'
        }"
        :draggable="true"
        @click="e => handleClick(e, file)"
        @dblclick="handleDblClick(file)"
        @contextmenu.prevent="handleContextMenu($event, file)"
        @dragstart="e => handleDragStart(e, file)"
        @dragenter="e => handleDragEnter(e, file)"
        @dragover="e => handleDragOver(e, file)"
        @dragleave="e => handleDragLeave(e, file)"
        @drop="e => handleDrop(e, file)"
      >
        <!-- 选中标识 -->
        <div v-if="props.multiple" class="check-box">
          <NCheckbox :checked="isChecked(file)" @click.stop />
        </div>

        <!-- 文件图标 -->
        <div class="file-icon-wrapper">
          <NIcon :color="getFileIconColor(file.fileType, file.fileShowName)" size="48" aria-hidden="true">
            <component :is="getFileIcon(file.fileType, file.fileShowName)" />
          </NIcon>
        </div>

        <!-- 文件名称 -->
        <div class="file-name" :title="file.fileShowName">
          {{ file.fileShowName }}
        </div>

        <!-- 文件大小 -->
        <div v-if="file.fileType !== 'dir'" class="file-size">
          {{ formatFileSize(file.fileSize) }}
        </div>
      </div>
    </div>

    <!-- 右键菜单 -->
    <Teleport to="body">
      <div
        v-if="contextMenuVisible"
        class="file-context-menu"
        :style="{
          position: 'fixed',
          left: contextMenuPosition.x + 'px',
          top: contextMenuPosition.y + 'px',
          zIndex: 9999
        }"
        @click.stop
      >
        <div class="context-menu-content">
          <template v-if="contextMenuTarget">
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('open')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              打开
            </div>
            <div class="menu-divider"></div>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('rename')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              重命名
            </div>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('copy')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              复制
            </div>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('cut')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              剪切
            </div>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('paste')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              粘贴
            </div>
            <div class="menu-divider"></div>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('delete')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              删除
            </div>
            <div class="menu-divider"></div>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('share')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              分享
            </div>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('favorite')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              添加到收藏
            </div>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('commonUse')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              添加到常用
            </div>
            <div class="menu-divider"></div>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('download')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              下载
            </div>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('property')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              属性
            </div>
          </template>
          <template v-else>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('newFolder')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              新建文件夹
            </div>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('newDoc')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              新建文字处理
            </div>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('newExcel')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              新建电子表格
            </div>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('newPpt')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              新建演示文档
            </div>
            <div class="menu-divider"></div>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('paste')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              粘贴
            </div>
            <div
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleContextAction('refresh')"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              刷新
            </div>
          </template>
        </div>
      </div>
    </Teleport>

    <!-- 分页 -->
    <div v-if="totalPages > 1" class="pagination">
      <NButton size="small" :disabled="currentPage <= 1" @click="handlePrev">上一页</NButton>
      <span class="page-info">{{ currentPage }} / {{ totalPages }}</span>
      <NButton size="small" :disabled="currentPage >= totalPages" @click="handleNext">下一页</NButton>
    </div>
  </div>
</template>

<style scoped lang="scss">
.file-box {
  width: 100%;
  min-height: 300px;
  padding: 16px;

  .loading-spin {
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 300px;
  }

  .file-grid {
    display: grid;
    grid-template-columns: repeat(v-bind(cols), 1fr);
    gap: 16px;
  }

  .file-item {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 16px;
    border-radius: 12px;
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

    &.is-drag-over {
      background: #e6f7ff;
      border-color: #1890ff;
      border-style: dashed;
    }

    .check-box {
      position: absolute;
      top: 8px;
      left: 8px;
      z-index: 1;
    }

    .file-icon-wrapper {
      width: 64px;
      height: 64px;
      display: flex;
      justify-content: center;
      align-items: center;
      margin-bottom: 8px;
    }

    .file-name {
      width: 100%;
      text-align: center;
      font-size: 14px;
      color: #333;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .file-size {
      font-size: 12px;
      color: #999;
      margin-top: 4px;
    }
  }

  .pagination {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 16px;
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px solid #f0f0f0;

    .page-info {
      font-size: 14px;
      color: #666;
    }
  }
}

/* 右键菜单样式 */
.file-context-menu {
  user-select: none;
  overflow: hidden;
  border-radius: 10px;
  box-shadow:
    0 10px 40px rgba(0, 0, 0, 0.15),
    0 0 0 0.5px rgba(0, 0, 0, 0.1);
  background-color: rgba(255, 255, 255, 0.95);
  backdrop-filter: saturate(180%) blur(20px);
  -webkit-backdrop-filter: saturate(180%) blur(20px);
  padding: 5px;
  color: #1d1d1f;
  min-width: 180px;

  .context-menu-content {
    .menu-item {
      display: flex;
      align-items: center;
      width: 100%;
      line-height: 18px;
      padding: 6px 12px;
      border-radius: 6px;
      transition: background-color 0.1s ease;
      font-size: 13px;
      font-weight: 400;
      box-sizing: border-box;
      letter-spacing: -0.01em;

      &:hover {
        cursor: pointer;
        background-color: #007aff;
        color: #fff;
      }

      &.is-disabled {
        color: rgba(0, 0, 0, 0.3);
        cursor: not-allowed;

        &:hover {
          background-color: transparent;
          color: rgba(0, 0, 0, 0.3);
        }
      }
    }

    .menu-divider {
      height: 1px;
      background-color: rgba(0, 0, 0, 0.1);
      margin: 4px 8px;
    }
  }
}
</style>
