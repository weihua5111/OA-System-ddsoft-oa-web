<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 场景配置包配置页 /reservation/admin/catalog：场景级配置聚合
 * 依赖：AdminCrud + catalogApi，页面只声明列与字段，不做业务逻辑。
 *
 * 20261228-chenweihua：补 status（启用/停用）。
 */
import type { DataTableColumns } from 'naive-ui';
import { catalogApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const STATUS_OPTIONS = [
  { label: '启用', value: 'enabled' },
  { label: '停用', value: 'disabled' }
];

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'name', key: 'name', width: 200 },
  { title: 'status', key: 'status', width: 100 },
  { title: 'remark', key: 'remark' }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  { key: 'status', label: 'status', type: 'select', options: STATUS_OPTIONS },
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
    title="目录管理"
    icon="book"
    description="维护场景配置包目录，用于归类各场景下的配置项。"
  />
</template>
