<script setup lang="ts">
/**
 * 客户跟进记录面板
 *
 * 20261026-chenweihua：数据由详情页统一取一次后传进来 ——
 * 跟进记录同时要喂给「附件」页签，父子各自请求会拿到两份时间点不一致的数据。
 */
import { computed } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { CRM_BIZ_TYPE_LABEL, CRM_FOLLOW_TYPE_LABEL } from '@/types/api/cmrs';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmFollowup } from '@/types/api/cmrs';

interface Props {
  rows: CrmFollowup[];
  loading?: boolean;
}

const props = defineProps<Props>();

const columns = computed<DataTableColumns<CrmFollowup>>(() => [
  {
    title: '跟进方式',
    key: 'followType',
    width: 100,
    render: (row: CrmFollowup) => CRM_FOLLOW_TYPE_LABEL[row.followType]
  },
  { title: '跟进内容', key: 'content', minWidth: 260, ellipsis: { tooltip: true } },
  {
    title: '跟进时间',
    key: 'followTime',
    width: 170,
    render: (row: CrmFollowup) => formatCrmDateTime(row.followTime)
  },
  {
    title: '记录人',
    key: 'creatorName',
    width: 110,
    render: (row: CrmFollowup) => formatCrmText(row.creatorName)
  },
  {
    title: '下次跟进',
    key: 'nextFollowupTime',
    width: 170,
    render: (row: CrmFollowup) => formatCrmDateTime(row.nextFollowupTime)
  },
  {
    title: '下次计划',
    key: 'nextContent',
    width: 200,
    ellipsis: { tooltip: true },
    render: (row: CrmFollowup) => formatCrmText(row.nextContent)
  },
  {
    title: '附件',
    key: 'attachments',
    width: 80,
    render: (row: CrmFollowup) => `${(row.attachments ?? []).length} 个`
  },
  {
    title: '业务对象',
    key: 'bizType',
    width: 100,
    render: (row: CrmFollowup) => CRM_BIZ_TYPE_LABEL[row.bizType]
  }
]);

const rowKey = (row: CrmFollowup): string => row.id;
</script>

<template>
  <NDataTable
    :columns="columns"
    :data="props.rows"
    :loading="props.loading"
    :row-key="rowKey"
    :scroll-x="1300"
    :pagination="false"
  />
</template>
