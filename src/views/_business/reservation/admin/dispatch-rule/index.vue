<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 派单规则配置页 /reservation/admin/dispatch-rule：自动派单的匹配与负载策略
 * 依赖：AdminCrud + dispatchRuleApi，页面只声明列与字段，不做业务逻辑。
 *
 * 20261228-chenweihua：补齐 strategy / condition / prio——自动派单真正消费的三列此前全缺，
 * 只能改名字和启停，规则等于不可配置。
 */
import type { DataTableColumns } from 'naive-ui';
import { dispatchRuleApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const STRATEGY_OPTIONS = [
  { label: '技能优先', value: 'skill' },
  { label: '负载均衡', value: 'load' },
  { label: '距离最近', value: 'distance' },
  { label: '紧急单直达抢单池', value: 'pool' }
];
const PRIO_OPTIONS = [
  { label: '紧急', value: 'urgent' },
  { label: '高', value: 'high' },
  { label: '普通', value: 'normal' },
  { label: '低', value: 'low' }
];
const STATUS_OPTIONS = [
  { label: '启用', value: 'enabled' },
  { label: '停用', value: 'disabled' }
];

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'name', key: 'name', width: 180 },
  { title: 'strategy', key: 'strategy', width: 140 },
  { title: 'prio', key: 'prio', width: 90 },
  { title: 'status', key: 'status', width: 90 },
  { title: 'remark', key: 'remark' }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  { key: 'strategy', label: 'strategy', type: 'select', options: STRATEGY_OPTIONS },
  { key: 'condition', label: 'condition', type: 'textarea' },
  { key: 'prio', label: 'prio', type: 'select', options: PRIO_OPTIONS },
  { key: 'status', label: 'status', type: 'select', options: STATUS_OPTIONS },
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
    title="派单规则"
    icon="route"
    description="配置自动派单的匹配策略、触发条件与优先级。"
  />
</template>
