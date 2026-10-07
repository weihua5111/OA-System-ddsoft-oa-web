<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 服务管理页 /reservation/admin/service：
 * 基础字段 + 九项 need_* 环节开关 + slotMode/hostCanModify/qrMode + 表单/SLA 绑定 + bizForm。
 * 开关组合就是流程编排本身，页面上不解释每个开关的含义（语义由运行时消费）。
 *
 * 依赖：AdminCrud + serviceApi。
 */
import type { DataTableColumns } from 'naive-ui';
import { serviceApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'name', key: 'name', width: 180 },
  { title: 'bizForm', key: 'bizForm', width: 100 },
  { title: 'slotMode', key: 'slotMode', width: 100 },
  { title: 'summary', key: 'summary' }
];

type Opt = { label: string; value: string };
const BIZ: Opt[] = ['booking', 'signup', 'workorder', 'repair', 'onsite'].map(v => ({ label: v, value: v }));
const SLOT: Opt[] = ['interval', 'session', 'quota'].map(v => ({ label: v, value: v }));
const QRM: Opt[] = ['dynamic', 'static_inline'].map(v => ({ label: v, value: v }));

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  { key: 'bizForm', label: 'bizForm', type: 'select', options: BIZ },
  { key: 'sceneId', label: 'sceneId' },
  { key: 'slotMode', label: 'slotMode', type: 'select', options: SLOT },
  { key: 'resourceType', label: 'resourceType' },
  { key: 'needAccept', label: 'needAccept', type: 'switch' },
  { key: 'needDispatch', label: 'needDispatch', type: 'switch' },
  { key: 'needDoubleConfirm', label: 'needDoubleConfirm', type: 'switch' },
  { key: 'needApproval', label: 'needApproval', type: 'switch' },
  { key: 'needServiceForm', label: 'needServiceForm', type: 'switch' },
  { key: 'needStart', label: 'needStart', type: 'switch' },
  { key: 'needFinish', label: 'needFinish', type: 'switch' },
  { key: 'needResultConfirm', label: 'needResultConfirm', type: 'switch' },
  { key: 'needReview', label: 'needReview', type: 'switch' },
  { key: 'needPay', label: 'needPay', type: 'switch' },
  { key: 'hostCanModify', label: 'hostCanModify', type: 'switch' },
  { key: 'qrMode', label: 'qrMode', type: 'select', options: QRM },
  { key: 'dynamicRefreshSec', label: 'dynamicRefreshSec', type: 'number' },
  { key: 'applyFormId', label: 'applyFormId' },
  { key: 'serviceFormId', label: 'serviceFormId' },
  { key: 'reviewFormId', label: 'reviewFormId' },
  { key: 'slaId', label: 'slaId' },
  { key: 'description', label: 'description', type: 'textarea' }
];
</script>

<template>
  <AdminCrud
    :fetch-page="serviceApi.page"
    :on-save="serviceApi.save"
    :on-remove="serviceApi.remove"
    :columns="columns"
    :fields="fields"
  />
</template>
