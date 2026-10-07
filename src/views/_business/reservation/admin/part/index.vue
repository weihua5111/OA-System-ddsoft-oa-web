<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 配件耗材配置页 /reservation/admin/part：维修场景的配件档案
 * 依赖：AdminCrud + partApi，页面只声明列与字段，不做业务逻辑。
 */
import type { DataTableColumns } from 'naive-ui';
import { partApi } from '@/service/api/reservation';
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
    :fetch-page="partApi.page"
    :on-save="partApi.save"
    :on-remove="partApi.remove"
    :columns="columns"
    :fields="fields"
  />
</template>
