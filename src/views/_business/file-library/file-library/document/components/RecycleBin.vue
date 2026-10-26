<script setup lang="ts">
/**
 * 回收站管理组件
 * 管理已删除文件的还原和彻底删除
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NIcon,
  NModal,
  NSpace,
  NTag,
  NText,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { fetchDeleteRecycle, fetchGetRecycleList, fetchRestoreRecycle } from '@/service/api/file';
import type { RecycleFileItem } from '@/types/api/file';
import { $t } from '@/locales';

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'restore'): void;
  (e: 'delete'): void;
  (e: 'clear'): void;
}>();

defineOptions({
  name: 'RecycleBin'
});

interface Props {
  /** 是否显示 */
  visible: boolean;
}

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
    () => (row.fileType === 'dir' ? $t('fileLibrary.fileType.folder') : $t('fileLibrary.fileType.file'))
  );
}

// 渲染操作按钮
function renderActions(row: RecycleFileItem) {
  return h(NSpace, { justify: 'center', size: 'small' }, () => [
    h(NButton, { size: 'small', type: 'primary', onClick: () => handleRestore([row.id]) }, () =>
      $t('fileLibrary.contextMenu.restore')
    ),
    h(NButton, { size: 'small', type: 'error', onClick: () => handleDelete([row.id]) }, () => $t('common.delete'))
  ]);
}

// 表格列定义
const columns = computed<DataTableColumns<RecycleFileItem>>(() => [
  {
    title: $t('fileLibrary.fileList.name'),
    key: 'fileShowName',
    width: 300,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('fileLibrary.fileList.type'),
    key: 'fileType',
    width: 80,
    align: 'center',
    render: renderFileType
  },
  {
    title: $t('fileLibrary.recycle.deleteTime'),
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
]);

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
      message.error(res.message || res.msg || $t('fileLibrary.recycle.loadFailed'));
    }
  } catch (error) {
    console.error('获取回收站失败:', error);
    message.error($t('fileLibrary.recycle.loadFailed'));
  } finally {
    loading.value = false;
  }
}

// 还原文件
async function handleRestore(ids: (string | number)[]) {
  if (ids.length === 0) {
    message.warning($t('fileLibrary.recycle.selectFilesToRestore'));
    return;
  }

  try {
    const res = await fetchRestoreRecycle({ fileId: ids });
    if (res.code === 0 || res.code === '0') {
      message.success($t('fileLibrary.recycle.restored'));
      emit('restore');
      loadData();
    } else {
      message.error(res.message || res.msg || $t('fileLibrary.recycle.restoreFailed'));
    }
  } catch (error) {
    console.error('还原失败:', error);
    message.error($t('fileLibrary.recycle.restoreFailed'));
  }
}

// 删除文件
async function handleDelete(ids: (string | number)[]) {
  if (ids.length === 0) {
    message.warning($t('fileLibrary.recycle.selectFilesToDelete'));
    return;
  }

  dialog.warning({
    title: $t('fileLibrary.recycle.confirmDeleteTitle'),
    content: $t('fileLibrary.recycle.confirmDeleteContent', { n: ids.length }),
    positiveText: $t('fileLibrary.recycle.confirmDelete'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      try {
        const res = await fetchDeleteRecycle({ fileId: ids });
        if (res.code === 0 || res.code === '0') {
          message.success($t('fileLibrary.recycle.permanentlyDeleted'));
          emit('delete');
          loadData();
        } else {
          message.error(res.message || res.msg || $t('common.deleteFailed'));
        }
      } catch (error) {
        console.error('删除失败:', error);
        message.error($t('common.deleteFailed'));
      }
    }
  });
}

// 清空回收站
function handleClear() {
  if (fileList.value.length === 0) {
    message.warning($t('fileLibrary.recycle.alreadyEmpty'));
    return;
  }

  dialog.warning({
    title: $t('fileLibrary.recycle.confirmClearTitle'),
    content: $t('fileLibrary.recycle.confirmClearContent'),
    positiveText: $t('fileLibrary.recycle.confirmClear'),
    negativeText: $t('common.cancel'),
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
    message.warning($t('fileLibrary.recycle.selectFilesToRestore'));
    return;
  }
  handleRestore(selectedRowKeys.value);
}

// 删除选中
function handleDeleteSelected() {
  if (selectedRowKeys.value.length === 0) {
    message.warning($t('fileLibrary.recycle.selectFilesToDelete'));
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
watch(
  () => props.visible,
  visible => {
    if (visible) {
      loadData();
    }
  }
);
</script>

<template>
  <NModal
    :show="props.visible"
    preset="card"
    :title="$t('fileLibrary.nav.recycleBin')"
    :style="{ width: '900px' }"
    :mask-closable="false"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <!-- 工具栏 -->
    <div class="toolbar">
      <NSpace>
        <NButton size="small" type="primary" :disabled="selectedRowKeys.length === 0" @click="handleRestoreSelected">
          <template #icon>
            <Icon icon="ion:-undo" aria-hidden="true" />
          </template>
          {{ $t('fileLibrary.contextMenu.restore') }}
        </NButton>
        <NButton size="small" type="error" :disabled="selectedRowKeys.length === 0" @click="handleDeleteSelected">
          <template #icon>
            <Icon icon="ion:-trash" aria-hidden="true" />
          </template>
          {{ $t('common.delete') }}
        </NButton>
        <NDivider vertical />
        <NButton size="small" @click="handleRefresh">
          <template #icon>
            <Icon icon="ion:-refresh" aria-hidden="true" />
          </template>
          {{ $t('common.refresh') }}
        </NButton>
        <NButton size="small" type="error" @click="handleClear">
          <template #icon>
            <Icon icon="ion:-trash" aria-hidden="true" />
          </template>
          {{ $t('fileLibrary.nav.clearRecycleBin') }}
        </NButton>
      </NSpace>
    </div>

    <!-- 文件列表 -->
    <NDataTable
      v-model:selected-row-keys="selectedRowKeys"
      :columns="columns"
      :data="fileList"
      :loading="loading"
      :row-key="(row: RecycleFileItem) => row.id"
      :pagination="{
        pageSize: 10
      }"
    />

    <!-- 空状态 -->
    <NEmpty v-if="!loading && fileList.length === 0" :description="$t('fileLibrary.recycle.empty')" />

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">{{ $t('common.close') }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.toolbar {
  margin-bottom: 16px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}
</style>
