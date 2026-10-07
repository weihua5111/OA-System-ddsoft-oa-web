<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 派单规则配置页 /reservation/admin/dispatch-rule：自动派单的匹配与负载策略
 * 依赖：AdminCrud + dispatchRuleApi，页面只声明列与字段，不做业务逻辑。
 */
import type { DataTableColumns } from 'naive-ui';
import { dispatchRuleApi } from '@/service/api/reservation';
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
    :fetch-page="dispatchRuleApi.page"
    :on-save="dispatchRuleApi.save"
    :on-remove="dispatchRuleApi.remove"
    :columns="columns"
    :fields="fields"
  />
</template>
