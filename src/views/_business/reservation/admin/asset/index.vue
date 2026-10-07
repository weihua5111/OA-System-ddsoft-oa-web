<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 资产页 /reservation/admin/asset：资产档案（编号/分类/位置/责任人/维保到期）。
 * 依赖：AdminCrud + assetApi。
 */
import type { DataTableColumns } from 'naive-ui';
import { assetApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'assetNo', key: 'assetNo', width: 140 },
  { title: 'name', key: 'name', width: 180 },
  { title: 'categoryPath', key: 'categoryPath', width: 180 },
  { title: 'location', key: 'location', width: 140 },
  { title: 'ownerName', key: 'ownerName', width: 100 },
  { title: 'maintExpireAt', key: 'maintExpireAt', width: 160 }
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
  />
</template>
