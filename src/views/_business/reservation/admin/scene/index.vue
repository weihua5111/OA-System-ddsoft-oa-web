<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 场景配置页 /reservation/admin/scene：预约场景（服务分组）维护
 * 依赖：AdminCrud + sceneApi，页面只声明列与字段，不做业务逻辑。
 *
 * 20261228-chenweihua：补 status（启用/停用）——种子与真实数据都有该列，此前页面看不到也改不了。
 */
import type { DataTableColumns } from 'naive-ui';
import { sceneApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const STATUS_OPTIONS = [
  { label: '启用', value: 'enabled' },
  { label: '停用', value: 'disabled' }
];

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'name', key: 'name', width: 180 },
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
    :fetch-page="sceneApi.page"
    :on-save="sceneApi.save"
    :on-remove="sceneApi.remove"
    :columns="columns"
    :fields="fields"
    title="场景管理"
    icon="grid"
    description="维护业务场景字典与服务分组，控制各场景的启停状态。"
  />
</template>
