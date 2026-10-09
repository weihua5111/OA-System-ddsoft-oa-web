<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 优先级判定规则页 /reservation/admin/prio-rule：
 * 规则按「条件 → 优先级」声明（如 VIP / SLA 风险 / 停机报修置顶），保存后由后端在派单与排序时消费。
 * 无独立冻结接口，走派单规则同域路径（/reservation/prio-rule/**），字段用 JSON 承载条件表达式。
 *
 * 20261009-audit：原先本页自己 import request 直连后端，是本模块唯一绕过
 * `@/service/api/reservation` 出口的页面（违反 index.ts 的「外部只从本出口引入」约定，
 * 也让契约测试扫不到这三个路径）。改为消费 prioRuleApi。
 *
 * 依赖：AdminCrud + prioRuleApi。
 */
import type { DataTableColumns } from 'naive-ui';
import { prioRuleApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const { page, save, remove } = prioRuleApi;

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'name', key: 'name', width: 180 },
  { title: 'prio', key: 'prio', width: 120 },
  { title: 'condition', key: 'condition' }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  {
    key: 'prio',
    label: 'prio',
    type: 'select',
    options: [
      { label: 'urgent', value: 'urgent' },
      { label: 'high', value: 'high' },
      { label: 'normal', value: 'normal' },
      { label: 'low', value: 'low' }
    ]
  },
  { key: 'condition', label: 'condition (json)', type: 'textarea' }
];
</script>

<template>
  <AdminCrud :fetch-page="page" :on-save="save" :on-remove="remove" :columns="columns" :fields="fields" />
</template>
