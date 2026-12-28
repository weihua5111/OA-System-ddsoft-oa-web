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
  { title: 'slotMode', key: 'slotMode', width: 200 },
  { title: 'summary', key: 'summary' }
];

type Opt = { label: string; value: string };
const BIZ: Opt[] = [
  { label: '预约', value: 'booking' },
  { label: '报名', value: 'signup' },
  { label: '工单', value: 'workorder' },
  { label: '报修', value: 'repair' },
  { label: '上门服务', value: 'onsite' }
];
const SLOT: Opt[] = [
  { label: '间隔预约（按时段切分）', value: 'interval' },
  { label: '场次预约（整场起止）', value: 'session' },
  { label: '名额预约（按名额池）', value: 'quota' }
];
const QRM: Opt[] = [
  { label: '动态二维码（定时刷新）', value: 'dynamic' },
  { label: '内联静态票（凭证直达）', value: 'static_inline' }
];
// 20261228-chenweihua：sceneId / resourceType 改为下拉，此前是自由文本（拼错即无法归档）
const SCENE: Opt[] = [
  { label: '会议室预约', value: 'scene-meeting' },
  { label: '行政服务', value: 'scene-admin' },
  { label: '培训活动', value: 'scene-training' },
  { label: '技术运维', value: 'scene-it' },
  { label: '设施报修', value: 'scene-facility' },
  { label: '上门服务', value: 'scene-onsite' },
  { label: '访客接待', value: 'scene-visit' }
];
const RESOURCE_TYPE: Opt[] = [
  { label: '人员（按受约人库存）', value: 'person' },
  { label: '设备资产（按实物库存）', value: 'asset' },
  { label: '虚拟名额（按池容量）', value: 'virtual' }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  { key: 'bizForm', label: 'bizForm', type: 'select', options: BIZ },
  { key: 'sceneId', label: 'sceneId', type: 'select', options: SCENE },
  { key: 'slotMode', label: 'slotMode', type: 'select', options: SLOT },
  { key: 'resourceType', label: 'resourceType', type: 'select', options: RESOURCE_TYPE },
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
    title="服务目录"
    icon="layers"
    description="配置可预约服务的业务形态、流程环节、表单与 SLA 绑定。"
  />
</template>
