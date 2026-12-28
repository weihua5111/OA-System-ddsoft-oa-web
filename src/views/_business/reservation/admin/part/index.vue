<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 配件耗材配置页 /reservation/admin/part：维修场景的配件档案
 * 依赖：AdminCrud + partApi，页面只声明列与字段，不做业务逻辑。
 *
 * 20261228-chenweihua：补齐 code / unit / stock / price / status——配件库存与单价此前不可见不可改。
 */
import type { DataTableColumns } from 'naive-ui';
import { partApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const STATUS_OPTIONS = [
  { label: '启用', value: 'enabled' },
  { label: '停用', value: 'disabled' }
];

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'name', key: 'name', width: 160 },
  { title: 'code', key: 'code', width: 120 },
  { title: 'unit', key: 'unit', width: 80 },
  { title: 'stock', key: 'stock', width: 80 },
  { title: 'price', key: 'price', width: 90 },
  { title: 'status', key: 'status', width: 90 },
  { title: 'remark', key: 'remark' }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  { key: 'code', label: 'code' },
  { key: 'unit', label: 'unit' },
  { key: 'stock', label: 'stock', type: 'number' },
  { key: 'price', label: 'price', type: 'number' },
  { key: 'status', label: 'status', type: 'select', options: STATUS_OPTIONS },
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
    title="配件管理"
    icon="box"
    description="维护维修备件与耗材档案，包含库存、单价与启停状态。"
  />
</template>
