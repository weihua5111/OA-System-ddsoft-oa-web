<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 资源管理配置页 /reservation/admin/resource。
 *
 * 20261007（P4 审计修复）：原文件头注释写「人/空间/物品/名额池四种 resourceType」是错的——
 * resourceType 是库存语义只有3 种（person/asset/virtual），resourceKind 才是展示语义6 种。
 * 两字段正交（见 FeRsvResource 类注释与 fe_rsv_resource.resource_kind 列注释）。
 * 另：resourceKind 原先没给 type/options，AdminCrud 会落成裸 NInput 自由文本，
 * 等于任何拼写都能存进去；这里补成下拉，取值与 DDL 注释逐字一致。
 */
import type { DataTableColumns } from 'naive-ui';
import { resourceApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const STATUS_OPTIONS = [
  { label: '启用', value: 'enabled' },
  { label: '停用', value: 'disabled' }
];

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'name', key: 'name', width: 180 },
  { title: 'resourceType', key: 'resourceType', width: 120 },
  { title: 'resourceKind', key: 'resourceKind', width: 120 },
  { title: 'status', key: 'status', width: 100 }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  {
    key: 'resourceType',
    label: 'resourceType',
    type: 'select',
    options: [
      { label: '人员（按受约人库存）', value: 'person' },
      { label: '设备资产（按实物库存）', value: 'asset' },
      { label: '虚拟名额（按池容量）', value: 'virtual' }
    ]
  },
  {
    key: 'resourceKind',
    label: 'resourceKind',
    type: 'select',
    options: [
      { label: '人员', value: 'person' },
      { label: '空间/房间', value: 'room' },
      { label: '车辆', value: 'vehicle' },
      { label: '设备', value: 'equipment' },
      { label: '场地', value: 'site' },
      { label: '名额池', value: 'quota' }
    ]
  },
  { key: 'status', label: 'status', type: 'select', options: STATUS_OPTIONS },
  { key: 'summary', label: 'summary', type: 'textarea' }
];
</script>

<template>
  <AdminCrud
    :fetch-page="resourceApi.page"
    :on-save="resourceApi.save"
    :on-remove="resourceApi.remove"
    :columns="columns"
    :fields="fields"
    title="资源管理"
    icon="box"
    description="维护人员、场地设备与虚拟名额等受约资源的库存形态。"
  />
</template>
