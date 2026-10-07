<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 服务范围配置页 /reservation/admin/service-area：上门服务的地理围栏配置
 * 依赖：AdminCrud + serviceAreaApi，页面只声明列与字段，不做业务逻辑。
 */
import type { DataTableColumns } from 'naive-ui';
import { serviceAreaApi } from '@/service/api/reservation';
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
    :fetch-page="serviceAreaApi.page"
    :on-save="serviceAreaApi.save"
    :on-remove="serviceAreaApi.remove"
    :columns="columns"
    :fields="fields"
  />
</template>
