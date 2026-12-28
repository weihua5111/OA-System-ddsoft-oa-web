<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 资产档案配置页 /reservation/admin/asset：设备资产台账（编号/分类路径/型号/位置/责任人/维保到期）。
 * 依赖：AdminCrud + assetApi，页面只声明列与字段，不做业务逻辑。
 * 字段顺序与单测 `_business-reservation-admin-crud-pages.test.ts` 的 asset 用例逐项对齐。
 */
import type { DataTableColumns } from 'naive-ui';
import { assetApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: '资产编号', key: 'assetNo', width: 140 },
  { title: '资产名称', key: 'name', width: 180 },
  { title: '分类路径', key: 'categoryPath', width: 160 },
  { title: '型号', key: 'model', width: 130 },
  { title: '安装位置', key: 'location', width: 150 },
  { title: '责任部门', key: 'deptName', width: 120 },
  { title: '责任人', key: 'ownerName', width: 100 },
  { title: '维保到期', key: 'maintExpireAt', width: 120 }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'assetNo', label: 'assetNo' },
  { key: 'name', label: 'name' },
  { key: 'categoryPath', label: 'categoryPath' },
  { key: 'model', label: 'model' },
  { key: 'location', label: 'location' },
  { key: 'deptName', label: 'deptName' },
  { key: 'ownerName', label: 'ownerName' },
  { key: 'maintExpireAt', label: 'maintExpireAt' }
];
</script>

<template>
  <AdminCrud
    :fetch-page="assetApi.page"
    :on-save="assetApi.save"
    :on-remove="assetApi.remove"
    :columns="columns"
    :fields="fields"
    title="资产档案"
    icon="tag"
    description="登记设备资产台账，维护编号、位置、责任人与维保到期。"
  />
</template>
