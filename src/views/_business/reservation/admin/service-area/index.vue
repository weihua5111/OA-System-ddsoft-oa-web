<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 服务范围配置页 /reservation/admin/service-area：上门服务的地理围栏配置
 * 依赖：AdminCrud + serviceAreaApi，页面只声明列与字段，不做业务逻辑。
 *
 * 20261228-chenweihua：补齐经纬度/半径/状态——围栏真正生效的三项参数此前页面完全看不到。
 */
import type { DataTableColumns } from 'naive-ui';
import { serviceAreaApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const STATUS_OPTIONS = [
  { label: '启用', value: 'enabled' },
  { label: '停用', value: 'disabled' }
];

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'name', key: 'name', width: 160 },
  { title: 'lat', key: 'lat', width: 110 },
  { title: 'lng', key: 'lng', width: 110 },
  { title: 'radius', key: 'radius', width: 100 },
  { title: 'status', key: 'status', width: 90 },
  { title: 'remark', key: 'remark' }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  { key: 'lat', label: 'lat', type: 'number' },
  { key: 'lng', label: 'lng', type: 'number' },
  { key: 'radius', label: 'radius', type: 'number' },
  { key: 'status', label: 'status', type: 'select', options: STATUS_OPTIONS },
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
    title="服务区域"
    icon="pin"
    description="设置上门服务的地理围栏，维护经纬度、半径与启停状态。"
  />
</template>
