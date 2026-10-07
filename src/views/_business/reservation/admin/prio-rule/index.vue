<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 优先级判定规则页 /reservation/admin/prio-rule：
 * 规则按「条件 → 优先级」声明（如 VIP / SLA 风险 / 停机报修置顶），保存后由后端在派单与排序时消费。
 * 无独立冻结接口，走派单规则同域路径（/reservation/prio-rule/**），字段用 JSON 承载条件表达式。
 *
 * 依赖：AdminCrud + request（域内通用 CRUD 外壳）。
 */
import type { DataTableColumns } from 'naive-ui';
import { request } from '@/service/request';
import AdminCrud from '../../components/AdminCrud.vue';

function page(params: Record<string, unknown>) {
  return request<Api.Reservation.PageListResult<Record<string, unknown>>>({
    url: '/reservation/prio-rule/page',
    method: 'get',
    params
  });
}
function save(data: Record<string, unknown>) {
  return request<null>({ url: '/reservation/prio-rule/save', method: 'post', data });
}
function remove(id: string) {
  return request<null>({ url: '/reservation/prio-rule/remove', method: 'post', data: { id } });
}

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
