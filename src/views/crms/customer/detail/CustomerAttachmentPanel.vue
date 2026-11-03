<script setup lang="ts">
/**
 * 客户详情 · 相关附件页签
 *
 * 20261029-chenweihua：原型的列是
 * 附件名称 / 附件格式 / 文件大小 / 上传时间 / 上传人员 / 备注 / 操作（预览 · 下载 · 删除），
 * 工具栏是 添加 / 下载 / 删除。
 *
 * <p>契约里没有独立的附件表，附件挂在跟进记录的 attachments jsonb 上，
 * 所以这里是「把该客户所有跟进记录的附件汇总起来」，不是另造一个附件来源。
 * 「附件格式」由文件名后缀得出（文件名是真实数据），「文件大小」后端没存 —— 显示「—」。
 */
import { computed, h, ref } from 'vue';
import { NButton, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmFollowup } from '@/types/api/crms';
import CustomerDetailTablePanel from './CustomerDetailTablePanel.vue';
import CustomerUploadModal from './CustomerUploadModal.vue';

interface Props {
  /** 该客户的跟进记录（附件挂在跟进记录上） */
  rows: CrmFollowup[];
}

const props = defineProps<Props>();

const message = useMessage();

const checkedRowKeys = ref<string[]>([]);
const uploadShow = ref(false);

interface AttachmentRow {
  id: string;
  name: string;
  format: string;
  size: string;
  uploadTime: string;
  uploader: string;
  remark: string;
  url: string;
}

/** 文件名后缀 → 附件格式 */
function formatOf(name: string): string {
  const index = name.lastIndexOf('.');
  if (index < 0 || index === name.length - 1) return '—';
  return name.slice(index + 1).toUpperCase();
}

const attachments = computed<AttachmentRow[]>(() => {
  const list: AttachmentRow[] = [];
  props.rows.forEach(row => {
    (row.attachments ?? []).forEach(file => {
      list.push({
        id: `${row.id}-${file.id}`,
        name: file.name,
        format: formatOf(file.name),
        // 20261029-chenweihua：后端只存了文件名与地址，没有文件大小
        size: '—',
        uploadTime: formatCrmDateTime(row.followTime),
        uploader: formatCrmText(row.creatorName),
        remark: '—',
        url: file.url
      });
    });
  });
  return list;
});

const columns = computed<DataTableColumns<AttachmentRow>>(() => [
  { title: '附件名称', key: 'name', minWidth: 220 },
  { title: '附件格式', key: 'format', width: 100 },
  { title: '文件大小', key: 'size', width: 100 },
  { title: '上传时间', key: 'uploadTime', width: 170 },
  { title: '上传人员', key: 'uploader', width: 120 },
  { title: '备注', key: 'remark', width: 120 },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: (row: AttachmentRow) => [previewButton(row), downloadButton(row), removeButton()]
  }
]);

function previewButton(row: AttachmentRow) {
  return h(
    NButton,
    { size: 'tiny', text: true, type: 'primary', disabled: !row.url, onClick: () => openFile(row.url) },
    { default: () => '预览' }
  );
}

function downloadButton(row: AttachmentRow) {
  return h(
    NButton,
    { size: 'tiny', text: true, type: 'primary', disabled: !row.url, onClick: () => openFile(row.url) },
    { default: () => '下载' }
  );
}

/**
 * 删除单条附件。
 *
 * 20261029-chenweihua：附件没有独立的表，删不了单条 ——
 * 如实说明并指路到「跟进记录」页签，而不是给一个点了没反应的死按钮。
 */
function removeButton() {
  return h(
    NButton,
    { size: 'tiny', text: true, type: 'primary', onClick: () => handleRemoveOne() },
    { default: () => '删除' }
  );
}

function handleRemoveOne(): void {
  message.warning('附件随跟进记录保存，暂不支持单独删除；请到「跟进记录」页签删除对应跟进');
}

/** 打开附件 */
function openFile(url: string): void {
  if (!url) {
    message.warning('该附件没有可访问的地址');
    return;
  }
  window.open(url, '_blank');
}

/** 工具栏「下载」：下载勾选的附件 */
function handleDownloadSelected(): void {
  const targets = attachments.value.filter(item => checkedRowKeys.value.includes(item.id));
  if (!targets.length) {
    message.warning('请先勾选要下载的附件');
    return;
  }
  targets.forEach(item => openFile(item.url));
}

/** 工具栏「删除」：附件没有独立的表，删不了单条 —— 如实说明并指路 */
function handleBatchRemove(): void {
  if (!checkedRowKeys.value.length) {
    message.warning('请先勾选要删除的附件');
    return;
  }
  message.warning('附件随跟进记录保存，暂不支持单独删除；请到「跟进记录」页签删除对应跟进');
}
</script>

<template>
  <div>
    <CustomerDetailTablePanel
      title="相关附件"
      :columns="columns"
      :data="attachments"
      :page="1"
      :page-size="10"
      :total="attachments.length"
      :checked-row-keys="checkedRowKeys"
      :scroll-x="1080"
      @update:checked-row-keys="v => (checkedRowKeys = v)"
    >
      <template #toolbar>
        <NButton type="primary" @click="uploadShow = true">添加</NButton>
        <NButton type="primary" @click="handleDownloadSelected">下载</NButton>
        <NButton type="primary" @click="handleBatchRemove">删除</NButton>
      </template>
    </CustomerDetailTablePanel>

    <NAlert
      v-if="!attachments.length"
      type="default"
      :bordered="false"
      size="small"
      class="crm-customer-attachment__note"
    >
      该客户的跟进记录里还没有附件。
    </NAlert>

    <CustomerUploadModal :show="uploadShow" @update:show="v => (uploadShow = v)" />
  </div>
</template>

<style scoped>
.crm-customer-attachment__note {
  margin-top: 8px;
}
</style>
