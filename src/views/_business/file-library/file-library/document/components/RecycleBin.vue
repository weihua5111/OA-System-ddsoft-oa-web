<script setup lang="ts">
/**
 * 回收站管理组件
 * 管理已删除文件的还原和彻底删除
 */
import { ref, computed, onMounted, h } from 'vue';
import {
  NCard,
  NDataTable,
  NButton,
  NSpace,
  NTag,
  NText,
  NIcon,
  NModal,
  NEmpty,
  useMessage,
  useDialog
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { Icon } from '@iconify/vue';;
import { fetchGetRecycleList, fetchRestoreRecycle, fetchDeleteRecycle } from '@/service/api/file';
import type { RecycleFileItem } from '@/types/api/file';

defineOptions({
  name: 'RecycleBin'
});

interface Props {
  /** 是否显示 */
  visible: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'restore'): void;
  (e: 'delete'): void;
  (e: 'clear'): void;
}>();

const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const fileList = ref<RecycleFileItem[]>([]);
const selectedRowKeys = ref<(string | number)[]>([]);

// 渲染类型单元格
function renderFileType(row: RecycleFileItem) {
  return h(
    NTag,
    {
      size: 'small',
      type: row.fileType === 'dir' ? 'warning' : 'info'
    },
    () => row.fileType === 'dir' ? '文件夹' : '文件'
  );
}

// 渲染操作按钮
function renderActions(row: RecycleFileItem) {
  return h(NSpace, { justify: 'center', size: 'small' }, () => [
    h(NButton, { size: 'small', type: 'primary', onClick: () => handleRestore([row.id]) }, () => '还原'),
    h(NButton, { size: 'small', type: 'error', onClick: () => handleDelete([row.id]) }, () => '删除')
  ]);
}

// 表格列定义
const columns: DataTableColumns<RecycleFileItem> = [
  {
    title: '名称',
    key: 'fileShowName',
    width: 300,
    ellipsis: { tooltip: true }
  },
  {
    title: '类型',
    key: 'fileType',
    width: 80,
    align: 'center',
    render: renderFileType
  },
  {
    title: '删除时间',
    key: 'deleteDate',
    width: 180,
    render: row => formatDateTime(row.deleteDate)
  },
  {
    title: $t('common.action'),
    key: 'actions',
    width: 180,
    align: 'center',
    render: renderActions
  }
];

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
    const res = await fetchGetRecycleList();
    if (res.code === 0 || res.code === '0') {
      fileList.value = res.data || [];
    } else {
      message.error(res.message || res.msg || '获取回收站失败');
    }
  } catch (error) {
    console.error('获取回收站失败:', error);
    message.error('获取回收站失败');
  } finally {
    loading.value = false;
  }
}

// 还原文件
async function handleRestore(ids: (string | number)[]) {
  if (ids.length === 0) {
    message.warning('请先选择要还原的文件');
    return;
  }

  try {
    const res = await fetchRestoreRecycle({ fileId: ids });
    if (res.code === 0 || res.code === '0') {
      message.success('文件还原成功');
      emit('restore');
      loadData();
    } else {
      message.error(res.message || res.msg || '还原失败');
    }
  } catch (error) {
    console.error('还原失败:', error);
    message.error('还原失败');
  }
}

// 删除文件
async function handleDelete(ids: (string | number)[]) {
  if (ids.length === 0) {
    message.warning('请先选择要删除的文件');
    return;
  }

  dialog.warning({
    title: '确认删除',
    content: `确定要彻底删除这 ${ids.length} 个文件吗？此操作不可恢复！`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await fetchDeleteRecycle({ fileId: ids });
        if (res.code === 0 || res.code === '0') {
          message.success('文件已彻底删除');
          emit('delete');
          loadData();
        } else {
          message.error(res.message || res.msg || '删除失败');
        }
      } catch (error) {
        console.error('删除失败:', error);
        message.error('删除失败');
      }
    }
  });
}

// 清空回收站
function handleClear() {
  if (fileList.value.length === 0) {
    message.warning('回收站已经是空的');
    return;
  }

  dialog.warning({
    title: '确认清空',
    content: '确定要清空整个回收站吗？此操作不可恢复！',
    positiveText: '确认清空',
    negativeText: '取消',
    onPositiveClick: async () => {
      const ids = fileList.value.map(f => f.id);
      await handleDelete(ids);
      emit('clear');
    }
  });
}

// 刷新
function handleRefresh() {
  loadData();
}

// 关闭
function handleClose() {
  emit('update:visible', false);
}

// 还原选中
function handleRestoreSelected() {
  if (selectedRowKeys.value.length === 0) {
    message.warning('请先选择要还原的文件');
    return;
  }
  handleRestore(selectedRowKeys.value);
}

// 删除选中
function handleDeleteSelected() {
  if (selectedRowKeys.value.length === 0) {
    message.warning('请先选择要删除的文件');
    return;
  }
  handleDelete(selectedRowKeys.value);
}

// 组件挂载时加载数据
onMounted(() => {
  if (props.visible) {
    loadData();
  }
});

// 监听显示状态
watch(() => props.visible, (visible) => {
  if (visible) {
    loadData();
  }
});
</script>

<template>
  <n-modal
    :show="props.visible"
    preset="card"
    title="回收站"
    :style="{ width: '900px' }"
    :mask-closable="false"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <!-- 工具栏 -->
    <div class="toolbar">
      <NSpace>
        <NButton
          size="small"
          type="primary"
          :disabled="selectedRowKeys.length === 0"
          @click="handleRestoreSelected"
        >
          <template #icon>
            <Icon icon="ion:-undo" aria-hidden="true" />
          </template>
          还原
        </NButton>
        <NButton
          size="small"
          type="error"
          :disabled="selectedRowKeys.length === 0"
          @click="handleDeleteSelected"
        >
          <template #icon>
            <Icon icon="ion:-trash" aria-hidden="true" />
          </template>
          删除
        </NButton>
        <NDivider vertical />
        <NButton size="small" @click="handleRefresh">
          <template #icon>
            <Icon icon="ion:-refresh" aria-hidden="true" />
          </template>
          刷新
        </NButton>
        <NButton size="small" type="error" @click="handleClear">
          <template #icon>
            <Icon icon="ion:-trash" aria-hidden="true" />
          </template>
          清空回收站
        </NButton>
      </NSpace>
    </div>

    <!-- 文件列表 -->
    <n-data-table
      :columns="columns"
      :data="fileList"
      :loading="loading"
      :row-key="(row: RecycleFileItem) => row.id"
      v-model:selected-row-keys="selectedRowKeys"
      :pagination="{
        pageSize: 10
      }"
    />

    <!-- 空状态 -->
    <n-empty v-if="!loading && fileList.length === 0" description="回收站是空的" />

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">关闭</NButton>
      </NSpace>
    </template>
  </n-modal>
</template>

<style scoped lang="scss">
.toolbar {
  margin-bottom: 16px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}
</style>
