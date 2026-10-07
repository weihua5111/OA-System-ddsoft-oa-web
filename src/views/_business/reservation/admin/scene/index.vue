<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 场景配置页 /reservation/admin/scene：预约场景（服务分组）维护
 * 依赖：AdminCrud + sceneApi，页面只声明列与字段，不做业务逻辑。
 */
import type { DataTableColumns } from 'naive-ui';
import { sceneApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'name', key: 'name', width: 180 },
  { title: 'remark', key: 'remark' }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  { key: 'remark', label: 'remark', type: 'textarea' }
];
</script>

<template>
  <AdminCrud
    :fetch-page="sceneApi.page"
    :on-save="sceneApi.save"
    :on-remove="sceneApi.remove"
    :columns="columns"
    :fields="fields"
  />
</template>
