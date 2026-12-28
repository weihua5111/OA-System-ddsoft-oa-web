<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 巡检维保计划配置页 /reservation/admin/maint-plan：资产巡检的周期计划
 * 依赖：AdminCrud + maintPlanApi，页面只声明列与字段，不做业务逻辑。
 *
 * 20261228-chenweihua：补齐 planName / assetId / cycle / nextDate / ownerName——
 * 计划页此前只能填名字和备注，关联资产、周期与下次执行日期全不可见。
 */
import type { DataTableColumns } from 'naive-ui';
import { maintPlanApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const CYCLE_OPTIONS = [
  { label: '每周', value: 'week' },
  { label: '每月', value: 'month' },
  { label: '每季度', value: 'quarter' },
  { label: '每半年', value: 'half_year' },
  { label: '每年', value: 'year' }
];
const STATUS_OPTIONS = [
  { label: '启用', value: 'enabled' },
  { label: '停用', value: 'disabled' }
];

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'planName', key: 'planName', width: 180 },
  { title: 'assetId', key: 'assetId', width: 130 },
  { title: 'cycle', key: 'cycle', width: 110 },
  { title: 'nextDate', key: 'nextDate', width: 120 },
  { title: 'ownerName', key: 'ownerName', width: 110 },
  { title: 'status', key: 'status', width: 90 }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  { key: 'planName', label: 'planName' },
  { key: 'assetId', label: 'assetId' },
  { key: 'cycle', label: 'cycle', type: 'select', options: CYCLE_OPTIONS },
  { key: 'nextDate', label: 'nextDate' },
  { key: 'ownerName', label: 'ownerName' },
  { key: 'status', label: 'status', type: 'select', options: STATUS_OPTIONS },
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
    title="保养计划"
    icon="wrench"
    description="编排巡检维保周期计划，关联资产并跟踪下次执行日期。"
  />
</template>
