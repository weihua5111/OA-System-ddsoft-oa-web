<script setup lang="ts">
/**
 * 我的收藏组件
 * 显示用户收藏的文件列表
 */
import { ref, computed, onMounted, h } from 'vue';
import {
  NCard,
  NDataTable,
  NButton,
  NSpace,
  NTag,
  NIcon,
  NEmpty,
  NText,
  NPagination,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { Icon } from '@iconify/vue';;
import { fetchGetFileInCollect, fetchAddFileInCollect } from '@/service/api/file';
import type { FileItem } from '@/types/api/file';
import { useRouter } from 'vue-router';

defineOptions({
  name: 'FavoriteFiles'
});

interface Props {
  /** 每页数量 */
  pageSize?: number;
  /** 是否显示表头 */
  showHeader?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  pageSize: 10,
  showHeader: true
});

const emit = defineEmits<{
  (e: 'view', file: FileItem): void;
  (e: 'unfavorite', file: FileItem): void;
  (e: 'refresh'): void;
}>();

const router = useRouter();
const message = useMessage();

// 状态
const loading = ref(false);
const fileList = ref<FileItem[]>([]);
const currentPage = ref(1);

// 分页计算
const totalCount = computed(() => fileList.value.length);

const paginatedList = computed(() => {
  const start = (currentPage.value - 1) * props.pageSize;
  const end = start + props.pageSize;
  return fileList.value.slice(start, end);
});

// 获取文件图标
function getFileIcon(fileType: string): string {
  if (fileType === 'dir') return '/png/filesystem/wenjianjia.svg';
  return '/png/filesystem/Unknow.png';
}

// 渲染文件名称单元格
function renderFileName(row: FileItem) {
  return h('div', { class: 'file-name-cell' }, [
    h('img', { src: getFileIcon(row.fileType), class: 'file-icon', alt: '' }),
    h('span', {}, row.fileShowName)
  ]);
}

// 渲染类型单元格
function renderFileType(row: FileItem) {
  return h(
    NTag,
    {
      size: 'small',
      type: row.fileType === 'dir' ? 'warning' : 'info'
    },
    () => row.fileType === 'dir' ? '文件夹' : getFileTypeLabel(row.fileShowName)
  );
}

// 渲染操作按钮
function renderActions(row: FileItem) {
  return h(NSpace, { justify: 'center', size: 'small' }, () => [
    h(NButton, { size: 'small', onClick: () => handleView(row) }, () => '查看'),
    h(NButton, { size: 'small', type: 'warning', onClick: () => handleUnfavorite(row) }, () => '取消收藏')
  ]);
}

// 表格列定义
const columns: DataTableColumns<FileItem> = [
  {
    title: '名称',
    key: 'fileShowName',
    ellipsis: { tooltip: true },
    render: renderFileName
  },
  {
    title: '类型',
    key: 'fileType',
    width: 100,
    align: 'center',
    render: renderFileType
  },
  {
    title: '收藏时间',
    key: 'updateDate',
    width: 180,
    render: row => formatDateTime(row.updateDate)
  },
  {
    title: $t('common.action'),
    key: 'actions',
    width: 150,
    align: 'center',
    render: renderActions
  }
];

// 获取文件类型标签
function getFileTypeLabel(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const typeMap: Record<string, string> = {
    'doc': 'Word', 'docx': 'Word',
    'xls': 'Excel', 'xlsx': 'Excel', 'et': 'Excel',
    'ppt': 'PPT', 'pptx': 'PPT',
    'pdf': 'PDF',
    'jpg': '图片', 'jpeg': '图片', 'png': '图片', 'gif': '图片',
    'txt': '文本', 'md': 'Markdown',
    'zip': '压缩包', 'rar': '压缩包'
  };
  return typeMap[ext] || ext.toUpperCase();
}

// 格式化时间
function formatDateTime(dateStr: string): string {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  } catch {
    return dateStr;
  }
}

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const res = await fetchGetFileInCollect();
    if (res.code === 0 || res.code === '0') {
      fileList.value = res.data || [];
    } else {
      message.error(res.message || res.msg || '获取收藏文件失败');
    }
  } catch (error) {
    console.error('获取收藏文件失败:', error);
    message.error('获取收藏文件失败');
  } finally {
    loading.value = false;
  }
}

// 查看文件
function handleView(file: FileItem) {
  emit('view', file);
  
  if (file.fileType === 'dir') {
    router.push(`/file-library?fileId=${file.id}`);
  } else {
    window.open(`/file-library/preview?fileId=${file.id}`, '_blank');
  }
}

// 取消收藏
async function handleUnfavorite(file: FileItem) {
  try {
    const res = await fetchAddFileInCollect({ fileId: file.id, type: 2 });
    if (res.code === 0 || res.code === '0') {
      message.success('已取消收藏');
      emit('unfavorite', file);
      loadData();
    } else {
      message.error(res.message || res.msg || '取消收藏失败');
    }
  } catch (error) {
    console.error('取消收藏失败:', error);
    message.error('取消收藏失败');
  }
}

// 刷新
function handleRefresh() {
  loadData();
  emit('refresh');
}

// 页码变化
function handlePageChange(page: number) {
  currentPage.value = page;
}

// 组件挂载时加载数据
onMounted(() => {
  loadData();
});
</script>

<template>
  <n-card class="favorite-files-card" :bordered="false" size="small">
    <template #header v-if="props.showHeader">
      <div class="card-header">
        <n-icon size="18" color="#faad14" aria-hidden="true"><Icon icon="ion:-star" aria-hidden="true" /></n-icon>
        <span>我的收藏</span>
      </div>
    </template>

    <!-- 工具栏 -->
    <div class="toolbar">
      <n-button size="tiny" @click="handleRefresh" :loading="loading">
        <template #icon>
          <n-icon aria-hidden="true"><Icon icon="ion:-refresh" aria-hidden="true" /></n-icon>
        </template>
        刷新
      </n-button>
    </div>

    <!-- 文件列表 -->
    <n-data-table
      v-if="fileList.length > 0"
      :columns="columns"
      :data="paginatedList"
      :loading="loading"
      :pagination="false"
      size="small"
      :row-key="(row: FileItem) => row.id"
    />

    <!-- 分页 -->
    <div v-if="totalCount > props.pageSize" class="pagination">
      <n-pagination
        v-model:page="currentPage"
        :page-size="props.pageSize"
        :item-count="totalCount"
        size="small"
        @update:page="handlePageChange"
      />
    </div>

    <!-- 空状态 -->
    <n-empty v-if="!loading && fileList.length === 0" description="暂无收藏文件">
      <template #extra>
        <n-button size="small" type="primary" @click="() => { router.push('/file-library') }">
          去文件库看看
        </n-button>
      </template>
    </n-empty>
  </n-card>
</template>

<style scoped lang="scss">
.favorite-files-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}

.toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 12px;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #f0f0f0;
}

.file-name-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.file-icon {
  width: 20px;
  height: 20px;
  object-fit: contain;
}
</style>
