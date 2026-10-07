<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 巡检维保计划配置页 /reservation/admin/maint-plan：资产巡检的周期计划
 * 依赖：AdminCrud + maintPlanApi，页面只声明列与字段，不做业务逻辑。
 */
import type { DataTableColumns } from 'naive-ui';
import { maintPlanApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'name', key: 'name', width: 200 },
  { title: 'status', key: 'status', width: 100 }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  { key: 'status', label: 'status' },
  { key: 'remark', label: 'remark', type: 'textarea' }
];
</script>

<template>
  <AdminCrud
    :fetch-page="maintPlanApi.page"
    :on-save="maintPlanApi.save"
    :on-remove="maintPlanApi.remove"
    :columns="columns"
    :fields="fields"
  />
</template>
