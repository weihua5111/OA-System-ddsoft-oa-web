<!--
 20261115-chenweihua：P1-01 文件历史版本对话框（列表/回滚/下载）。
     接线既有版本服务 fe/file/version/*，覆盖保存产生的历史可在此回滚。 
-->
<script setup lang="ts">
import { h, ref, watch } from 'vue';
import { NButton, NDataTable, NEmpty, NModal, NSpin, NTag, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fileVersionDownloadBlob, fileVersionList, fileVersionRestore } from '@/service/api/filemanager';
import { $t } from '@/locales';

const props = defineProps<{
  modelValue: boolean;
  fileId?: number | string | null;
  fileName?: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'restored'): void;
}>();

const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const versions = ref<any[]>([]);
const restoringId = ref<number | string | null>(null);

async function loadVersions() {
  if (!props.fileId) return;
  loading.value = true;
  try {
    const res = await fileVersionList(props.fileId, 1, 100);
    versions.value = res.data?.history ?? [];
  } catch (error: any) {
    message.error(error?.message || $t('filemanager.version.loadFailed'));
    versions.value = [];
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.modelValue,
  visible => {
    if (visible) loadVersions();
  }
);

function formatTime(value?: string) {
  if (!value) return '-';
  return String(value).replace('T', ' ').slice(0, 19);
}

function handleRestore(row: any) {
  dialog.warning({
    title: $t('filemanager.version.restoreTitle'),
    content: $t('filemanager.version.restoreConfirm', { n: row.versionNum }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      restoringId.value = row.id;
      try {
        await fileVersionRestore(row.id);
        message.success($t('filemanager.version.restoreSuccess'));
        emit('restored');
        await loadVersions();
      } catch (error: any) {
        message.error(error?.message || $t('filemanager.version.restoreFailed'));
      } finally {
        restoringId.value = null;
      }
    }
  });
}

async function handleDownload(row: any) {
  try {
    const res = await fileVersionDownloadBlob(row.id);
    const blob = res.data;
    if (!blob) {
      message.error($t('filemanager.version.downloadFailed'));
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = row.fileName || `${props.fileName || 'file'}-v${row.versionNum}`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error: any) {
    message.error(error?.message || $t('filemanager.version.downloadFailed'));
  }
}

const columns: DataTableColumns<any> = [
  {
    title: $t('filemanager.version.versionNum'),
    key: 'versionNum',
    width: 90,
    render: row => h(NTag, { size: 'small', bordered: false }, { default: () => `v${row.versionNum}` })
  },
  { title: $t('filemanager.version.changeDesc'), key: 'changeDesc', ellipsis: { tooltip: true } },
  { title: $t('filemanager.version.createBy'), key: 'createBy', width: 120, ellipsis: { tooltip: true } },
  {
    title: $t('filemanager.version.createTime'),
    key: 'createTime',
    width: 170,
    render: row => formatTime(row.createTime)
  },
  {
    title: $t('filemanager.version.actions'),
    key: 'actions',
    width: 150,
    render: row =>
      h('div', { style: 'display:flex;gap:8px;' }, [
        h(
          NButton,
          { size: 'tiny', loading: restoringId.value === row.id, onClick: () => handleRestore(row) },
          { default: () => $t('filemanager.version.restore') }
        ),
        h(
          NButton,
          { size: 'tiny', onClick: () => handleDownload(row) },
          { default: () => $t('filemanager.version.download') }
        )
      ])
  }
];

function close() {
  emit('update:modelValue', false);
}
</script>

<template>
  <NModal
    :show="modelValue"
    preset="card"
    :title="$t('filemanager.version.title', { name: fileName || '' })"
    class="fm-version-modal"
    :bordered="false"
    @update:show="close"
  >
    <NSpin :show="loading">
      <NDataTable v-if="versions.length > 0" :columns="columns" :data="versions" :bordered="false" size="small" />
      <NEmpty v-else :description="$t('filemanager.version.empty')" />
    </NSpin>
  </NModal>
</template>

<!-- NModal 传送到 body，宽度须用非 scoped 样式 -->
<style>
.fm-version-modal {
  width: 720px;
  max-width: 92vw;
}
</style>
