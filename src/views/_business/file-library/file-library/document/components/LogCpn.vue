<script setup lang="ts">
/**
 * 文件操作日志组件
 * 显示文件的操作历史记录
 */
import { computed, h, onMounted, ref } from 'vue';
import { NAvatar, NButton, NCard, NDataTable, NEmpty, NIcon, NSpace, NTag, NText, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { fetchGetFileLog } from '@/service/api/file';
import type { FileLogItem } from '@/types/api/file';
import { $t } from '@/locales';

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'close'): void;
}>();

defineOptions({
  name: 'LogCpn'
});

interface Props {
  /** 文件ID */
  fileId?: string | number;
  /** 是否显示 */
  visible: boolean;
}

const message = useMessage();

// 状态
const loading = ref(false);
const logList = ref<FileLogItem[]>([]);

// 渲染操作用户单元格
function renderUserName(row: FileLogItem) {
  return h('div', { class: 'user-cell' }, [
    h(
      NAvatar,
      {
        size: 'small',
        round: true,
        src: row.avatar || undefined
      },
      () => row.userName?.charAt(0) || 'U'
    ),
    h('span', {}, row.userName || '-')
  ]);
}

// 渲染操作类型单元格
function renderAction(row: FileLogItem) {
  const actionMap = {
    view: { label: $t('fileLibrary.log.action.view'), type: 'info' as const },
    download: { label: $t('fileLibrary.log.action.download'), type: 'success' as const },
    edit: { label: $t('fileLibrary.log.action.edit'), type: 'warning' as const },
    delete: { label: $t('fileLibrary.log.action.delete'), type: 'error' as const },
    share: { label: $t('fileLibrary.log.action.share'), type: 'default' as const },
    upload: { label: $t('fileLibrary.log.action.upload'), type: 'info' as const },
    rename: { label: $t('fileLibrary.log.action.rename'), type: 'warning' as const }
  };
  const action = actionMap[row.action as keyof typeof actionMap] || { label: row.action, type: 'default' as const };
  return h(NTag, { size: 'small', type: action.type }, () => action.label);
}

// 表格列定义
const columns = computed<DataTableColumns<FileLogItem>>(() => [
  {
    title: $t('fileLibrary.log.operator'),
    key: 'userName',
    width: 150,
    render: renderUserName
  },
  {
    title: $t('fileLibrary.log.operationType'),
    key: 'action',
    width: 100,
    render: renderAction
  },
  {
    title: $t('fileLibrary.log.operationTime'),
    key: 'createDate',
    width: 180,
    render: row => formatDateTime(row.createDate)
  },
  {
    title: $t('fileLibrary.log.ipAddress'),
    key: 'ipAddress',
    width: 130,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('fileLibrary.log.remark'),
    key: 'remark',
    ellipsis: { tooltip: true }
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

// 加载日志数据
async function loadLogData() {
  if (!props.fileId) {
    message.warning($t('fileLibrary.log.invalidFileId'));
    return;
  }

  loading.value = true;
  try {
    const res = await fetchGetFileLog({ fileId: props.fileId });
    if (res.code === 0 || res.code === '0') {
      logList.value = res.data || [];
    } else {
      message.error(res.message || res.msg || $t('fileLibrary.log.loadFailed'));
    }
  } catch (error) {
    console.error('获取日志失败:', error);
    message.error($t('fileLibrary.log.loadFailed'));
  } finally {
    loading.value = false;
  }
}

// 刷新
function handleRefresh() {
  loadLogData();
}

// 导出日志
function handleExport() {
  message.info($t('fileLibrary.log.exportInDevelopment'));
}

// 关闭
function handleClose() {
  emit('update:visible', false);
}

// 监听显示状态
watch(
  () => props.visible,
  visible => {
    if (visible) {
      loadLogData();
    }
  }
);
</script>

<template>
  <NModal
    :show="props.visible"
    preset="card"
    :title="$t('fileLibrary.log.title')"
    :style="{ width: '900px' }"
    :mask-closable="false"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <!-- 工具栏 -->
    <div class="toolbar">
      <NSpace>
        <NButton size="small" :loading="loading" @click="handleRefresh">
          <template #icon>
            <Icon icon="ion:-refresh" aria-hidden="true" />
          </template>
          {{ $t('common.refresh') }}
        </NButton>
        <NButton size="small" type="info" @click="handleExport">
          <template #icon>
            <Icon icon="ion:-download" aria-hidden="true" />
          </template>
          {{ $t('fileLibrary.log.export') }}
        </NButton>
      </NSpace>
    </div>

    <!-- 日志列表 -->
    <NDataTable
      v-if="logList.length > 0"
      :columns="columns"
      :data="logList"
      :loading="loading"
      :row-key="(row: FileLogItem) => row.id"
    />

    <!-- 空状态 -->
    <NEmpty v-if="!loading && logList.length === 0" :description="$t('fileLibrary.log.noOperationLogs')" />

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

.user-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
