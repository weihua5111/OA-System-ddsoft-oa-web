<script setup lang="ts">
/**
 * 文件列表视图组件
 * 以列表形式显示文件列表
 */
import { computed, h, onMounted, ref } from 'vue';
import { NButton, NCheckbox, NDataTable, NEmpty, NIcon, NPagination, NSpace, NSpin, NText, useMessage } from 'naive-ui';
import type { DataTableColumns, DataTableRowKey } from 'naive-ui';
import type { FileItem } from '@/types/api/file';
import { $t } from '@/locales';
const props = withDefaults(defineProps<Props>(), {
  loading: false,
  multiple: false,
  pageSize: 10
});

const emit = defineEmits<{
  (e: 'select', file: FileItem): void;
  (e: 'open', file: FileItem): void;
  (e: 'checkedChange', checkedList: FileItem[]): void;
  (e: 'contextmenu', event: MouseEvent, file: FileItem): void;
  (e: 'sort', key: string, order: 'ascend' | 'descend'): void;
  (e: 'log', file: FileItem): void; // 【对齐旧tr 旧tr/src/components/File/DocumentPage/FileList.vue:文件编号复制和查看日志】
}>();

// 【对齐旧tr 旧tr/src/components/File/DocumentPage/FileList.vue:文件编号复制和查看日志】

defineOptions({
  name: 'FileList'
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
  /** 每页数量 */
  pageSize?: number;
}

const message = useMessage();

// 当前页
const currentPage = ref(1);

// 排序状态
const sortState = ref<{ key: string; order: 'ascend' | 'descend' }>({
  key: '',
  order: 'ascend'
});

// 计算分页后的文件列表
const paginatedFiles = computed(() => {
  const start = (currentPage.value - 1) * props.pageSize;
  const end = start + props.pageSize;
  return props.files.slice(start, end);
});

// 计算总条数
const totalCount = computed(() => props.files.length);

// 选中行keys
const selectedRowKeys = computed(() => {
  return props.checkedList?.map(f => f.id) || [];
});

// 获取文件图标
function getFileIcon(fileType: string, fileName: string): any {
  if (fileType === 'dir') return Folder;

  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext)) return Image;
  if (['mp4', 'avi', 'mov', 'wmv', 'flv', 'mkv'].includes(ext)) return Film;
  if (['mp3', 'wav', 'flac', 'aac', 'ogg'].includes(ext)) return Music;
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

// 格式化文件大小
function formatFileSize(size?: number | string): string {
  if (!size) return '-';
  const num = typeof size === 'string' ? Number.parseInt(size) : size;
  if (num === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(num) / Math.log(k));
  return `${(num / k ** i).toFixed(2)} ${sizes[i]}`;
}

// 格式化时间
function formatDateTime(dateStr: string): string {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  } catch {
    return dateStr;
  }
}

// 复制文本到剪贴板
function copyToClipboard(text: string) {
  if (window.clipboardData && window.clipboardData.setData) {
    window.clipboardData.setData('Text', text);
    message.success($t('fileLibrary.fileList.fileNumCopied'));
    return;
  }
  if (document.queryCommandSupported && document.queryCommandSupported('copy')) {
    const textarea = document.createElement('textarea');
    textarea.textContent = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      message.success($t('fileLibrary.fileList.fileNumCopied'));
    } catch (ex) {
      console.warn('Copy to clipboard failed.', ex);
      message.warning($t('fileLibrary.fileList.copyFailed'));
    } finally {
      document.body.removeChild(textarea);
    }
  } else {
    message.warning($t('fileLibrary.fileList.copyUnsupported'));
  }
}

// 渲染文件名称单元格
function renderFileName(row: FileItem) {
  return h('div', { class: 'file-name-cell' }, [
    h(NIcon, { size: 20, color: getFileIconColor(row.fileType, row.fileShowName) }, () =>
      h(getFileIcon(row.fileType, row.fileShowName))
    ),
    h('span', { class: 'name-text', title: row.fileShowName }, row.fileShowName)
  ]);
}

// 渲染文件编号单元格
function renderFileNum(row: FileItem) {
  return h(
    'span',
    {
      class: 'file-num-cell',
      title: $t('fileLibrary.fileList.clickToCopyFileNum'),
      onClick: (e: MouseEvent) => {
        e.stopPropagation();
        if (row.fileNum) {
          copyToClipboard(row.fileNum);
        }
      }
    },
    row.fileNum || '-'
  );
}

// 渲染操作单元格
function renderActions(row: FileItem) {
  return h(
    'span',
    {
      class: 'log-btn-cell',
      title: $t('fileLibrary.log.viewLog'),
      onClick: (e: MouseEvent) => {
        e.stopPropagation();
        handleLogClick(row);
      }
    },
    [
      h(NIcon, { size: 16, style: { marginRight: '4px', verticalAlign: 'middle' } }, () => h(FileText)),
      $t('fileLibrary.log.viewLog')
    ]
  );
}

// 表格列定义
const columns = computed<DataTableColumns<FileItem>>(() => [
  // 多选列
  ...(props.multiple
    ? [
        {
          type: 'selection',
          options: ['all', 'none'],
          multiple: props.multiple
        }
      ]
    : []),
  {
    title: $t('fileLibrary.fileList.name'),
    key: 'fileShowName',
    sorter: true,
    render: renderFileName
  },
  {
    title: $t('fileLibrary.fileList.size'),
    key: 'fileSize',
    width: 100,
    render: row => (row.fileType === 'dir' ? '-' : formatFileSize(row.fileSize))
  },
  {
    title: $t('fileLibrary.fileList.updateTime'),
    key: 'updateDate',
    width: 180,
    render: row => formatDateTime(row.updateDate)
  },
  {
    title: $t('fileLibrary.fileList.creator'),
    key: 'createUsername',
    width: 120,
    ellipsis: { tooltip: true }
  },
  // 【对齐旧tr 旧tr/src/components/File/DocumentPage/FileList.vue:文件编号复制和查看日志】
  {
    title: $t('fileLibrary.fileList.fileNum'),
    key: 'fileNum',
    width: 140,
    render: renderFileNum
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 100,
    render: renderActions
  }
]);

// 排序变化
function handleSorterChange(sorter: any) {
  if (!sorter) {
    sortState.value = { key: '', order: 'ascend' };
  } else if (typeof sorter === 'object') {
    sortState.value = {
      key: sorter.columnKey,
      order: sorter.order
    };
  } else {
    sortState.value = {
      key: sorter,
      order: 'ascend'
    };
  }
  emit('sort', sortState.value.key, sortState.value.order);
}

// 选中变化
function handleSelectionChange(keys: DataTableRowKey[]) {
  const newList = props.files.filter(f => keys.includes(f.id));
  emit('checkedChange', newList);
}

// 行点击
function handleRowClick(row: FileItem) {
  emit('select', row);
}

// 行双击
function handleRowDblClick(row: FileItem) {
  emit('open', row);
}

// 右键菜单
function handleRowContextmenu(e: MouseEvent, row: FileItem) {
  emit('contextmenu', e, row);
}

// 页码变化
function handlePageChange(page: number) {
  currentPage.value = page;
}

// 处理查看日志按钮点击
function handleLogClick(file: FileItem) {
  emit('log', file);
}
</script>

<template>
  <div class="file-list">
    <!-- 加载状态 -->
    <NSpin v-if="props.loading" class="loading-spin" />

    <!-- 空状态 -->
    <NEmpty v-else-if="props.files.length === 0" :description="$t('fileLibrary.fileList.noFiles')" />

    <!-- 文件列表 -->
    <NDataTable
      v-else
      :columns="columns"
      :data="paginatedFiles"
      :loading="props.loading"
      :row-key="(row: FileItem) => row.id"
      :pagination="false"
      :row-class-name="() => 'file-list-row'"
      @update:sorter="handleSorterChange"
      @update:selected-row-keys="handleSelectionChange"
      @click:row="row => handleRowClick(row)"
      @dblclick:row="row => handleRowDblClick(row)"
    />

    <!-- 分页 -->
    <div v-if="totalCount > props.pageSize" class="pagination">
      <NPagination
        v-model:page="currentPage"
        :page-size="props.pageSize"
        :item-count="totalCount"
        @update:page="handlePageChange"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.file-list {
  width: 100%;
  min-height: 300px;
  padding: 16px;

  .loading-spin {
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 300px;
  }

  .file-name-cell {
    display: flex;
    align-items: center;
    gap: 8px;

    .name-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  // 【对齐旧tr 旧tr/src/components/File/DocumentPage/FileList.vue:文件编号复制和查看日志】
  .file-num-cell {
    cursor: pointer;
    color: #2080f0;
    transition: color 0.2s;

    &:hover {
      color: #18a058;
      text-decoration: underline;
    }
  }

  .log-btn-cell {
    cursor: pointer;
    color: #18a058;
    font-size: 13px;
    transition: color 0.2s;

    &:hover {
      color: #f0a020;
    }
  }

  :deep(.file-list-row) {
    cursor: pointer;
    transition: background 0.2s;

    &:hover {
      background: var(--hover-bg-color);
    }
  }

  .pagination {
    display: flex;
    justify-content: center;
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px solid #f0f0f0;
  }
}
</style>
