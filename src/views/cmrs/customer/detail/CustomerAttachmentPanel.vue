<script setup lang="ts">
/**
 * 客户附件面板
 *
 * 20261026-chenweihua：契约里没有独立的附件表，附件挂在跟进记录的 attachments jsonb 上，
 * 所以这里是「把该客户所有跟进记录的附件汇总起来」，不是另造一个附件来源。
 */
import { computed, h } from 'vue';
import { NButton } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmFollowup } from '@/types/api/cmrs';

interface Props {
  rows: CrmFollowup[];
}

const props = defineProps<Props>();

interface AttachmentRow {
  id: string;
  name: string;
  url: string;
  followTime: string;
  creatorName: string;
}

const attachments = computed<AttachmentRow[]>(() => {
  const list: AttachmentRow[] = [];
  props.rows.forEach(row => {
    (row.attachments ?? []).forEach(file => {
      list.push({
        id: `${row.id}-${file.id}`,
        name: file.name,
        url: file.url,
        followTime: formatCrmDateTime(row.followTime),
        creatorName: formatCrmText(row.creatorName)
      });
    });
  });
  return list;
});

const columns = computed<DataTableColumns<AttachmentRow>>(() => [
  { title: '附件名称', key: 'name', minWidth: 220 },
  { title: '所属跟进时间', key: 'followTime', width: 170 },
  { title: '上传人', key: 'creatorName', width: 120 },
  {
    title: '操作',
    key: 'url',
    width: 100,
    render: (row: AttachmentRow) =>
      row.url
        ? h(
            NButton,
            { size: 'tiny', text: true, type: 'primary', tag: 'a', href: row.url, target: '_blank' },
            { default: () => '下载' }
          )
        : '—'
  }
]);

const rowKey = (row: AttachmentRow): string => row.id;
</script>

<template>
  <div>
    <NAlert v-if="!attachments.length" type="default" :bordered="false" size="small">
      该客户的跟进记录里还没有附件。
    </NAlert>
    <NDataTable v-else :columns="columns" :data="attachments" :row-key="rowKey" :pagination="false" />
  </div>
</template>
