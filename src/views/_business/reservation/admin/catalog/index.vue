<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 场景配置包配置页 /reservation/admin/catalog：场景级配置聚合
 * 依赖：AdminCrud + catalogApi，页面只声明列与字段，不做业务逻辑。
 */
import type { DataTableColumns } from 'naive-ui';
import { catalogApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'name', key: 'name', width: 200 },
  { title: 'remark', key: 'remark' }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  { key: 'remark', label: 'remark', type: 'textarea' }
];
</script>

<template>
  <AdminCrud
    :fetch-page="catalogApi.page"
    :on-save="catalogApi.save"
    :on-remove="catalogApi.remove"
    :columns="columns"
    :fields="fields"
  />
</template>
