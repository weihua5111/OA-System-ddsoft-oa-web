<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 资源管理配置页 /reservation/admin/resource：人/空间/物品/名额池四种 resourceType
 * 依赖：AdminCrud + resourceApi，页面只声明列与字段，不做业务逻辑。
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
  { key: 'resourceKind', label: 'kind' },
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
