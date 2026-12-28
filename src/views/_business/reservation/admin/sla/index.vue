<script setup lang="ts">
/**
 * 20261007-chenweihua
 * SLA 策略页 /reservation/admin/sla：双钟/单钟时钟、响应与解决时限、预警比例与升级对象。
 * 依赖：AdminCrud + slaApi。
 */
import type { DataTableColumns } from 'naive-ui';
import { slaApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'name', key: 'name', width: 180 },
  { title: 'clockType', key: 'clockType', width: 100 },
  { title: 'firstResponseMin', key: 'firstResponseMin', width: 140 },
  { title: 'resolveMin', key: 'resolveMin', width: 120 },
  { title: 'warnRatio', key: 'warnRatio', width: 100 }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  { key: 'serviceId', label: 'serviceId' },
  {
    key: 'clockType',
    label: 'clockType',
    type: 'select',
    options: [
      { label: '双钟（响应+解决分别计时）', value: 'dual' },
      { label: '单钟（仅解决时限）', value: 'single' }
    ]
  },
  { key: 'firstResponseMin', label: 'firstResponseMin', type: 'number' },
  { key: 'resolveMin', label: 'resolveMin', type: 'number' },
  { key: 'businessHourOnly', label: 'businessHourOnly', type: 'switch' },
  { key: 'warnRatio', label: 'warnRatio', type: 'number' },
  { key: 'escalateTo', label: 'escalateTo' }
];
</script>

<template>
  <AdminCrud
    :fetch-page="slaApi.page"
    :on-save="slaApi.save"
    :on-remove="slaApi.remove"
    :columns="columns"
    :fields="fields"
    title="SLA 策略"
    icon="clock"
    description="配置响应与解决时限、预警比例与超时升级对象。"
  />
</template>
