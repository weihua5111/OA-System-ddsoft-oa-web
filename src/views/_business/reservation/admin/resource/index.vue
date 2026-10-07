<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 资源管理配置页 /reservation/admin/resource。
 *
 * 20261007（P4 审计修复）：原文件头注释写「人/空间/物品/名额池四种 resourceType」是错的——
 * resourceType 是**库存语义**只有3 种（person/asset/virtual），resourceKind 才是**展示语义**6 种。
 * 两字段正交（见 FeRsvResource 类注释与 fe_rsv_resource.resource_kind 列注释）。
 * 另：resourceKind 原先没给 type/options，AdminCrud 会落成裸 NInput 自由文本，
 * 等于任何拼写都能存进去；这里补成下拉，取值与 DDL 注释逐字一致。
 */
import type { DataTableColumns } from 'naive-ui';
import { resourceApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'name', key: 'name', width: 180 },
  { title: 'type', key: 'resourceType', width: 120 },
  { title: 'kind', key: 'resourceKind', width: 120 },
  { title: 'status', key: 'status', width: 100 }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  {
    key: 'resourceType',
    label: 'type',
    type: 'select',
    options: [
      { label: 'person', value: 'person' },
      { label: 'asset', value: 'asset' },
      { label: 'virtual', value: 'virtual' }
    ]
  },
  {
    key: 'resourceKind',
    label: 'kind',
    type: 'select',
    options: [
      { label: 'person', value: 'person' },
      { label: 'room', value: 'room' },
      { label: 'vehicle', value: 'vehicle' },
      { label: 'equipment', value: 'equipment' },
      { label: 'site', value: 'site' },
      { label: 'quota', value: 'quota' }
    ]
  },
  { key: 'summary', label: 'summary', type: 'textarea' }
];
</script>

<template>
  <AdminCrud
    :fetch-page="resourceApi.page"
    :on-save="resourceApi.save"
    :on-remove="resourceApi.remove"
    :columns="columns"
    :fields="fields"
  />
</template>
