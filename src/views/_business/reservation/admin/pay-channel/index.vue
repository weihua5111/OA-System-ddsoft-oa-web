<script setup lang="ts">
/**
 * 20261009-audit
 * 支付渠道配置页 /reservation/admin/pay-channel：渠道增改删、启用/停用。
 *
 * 依赖：AdminCrud + payChannelApi。
 * 特别说明：pay-channel 的保存接口是 POST(新建) / PUT(更新) 双端点，
 * 而普通 admin 页面是统一 save 端点，因此 onSave 必须按 payload.id 分发：
 * 带 id 走 payChannelApi.update（敏感字段留空后端保留原值），无 id 走 create。
 */
import type { DataTableColumns } from 'naive-ui';
import { payChannelApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: 'name', key: 'name', width: 160 },
  { title: 'channel', key: 'channel', width: 90 },
  { title: 'merchantNo', key: 'merchantNo', width: 140 },
  { title: 'minAmount', key: 'minAmount', width: 100 },
  { title: 'priority', key: 'priority', width: 80 },
  { title: 'sandbox', key: 'sandbox', width: 76 },
  { title: 'enabled', key: 'enabled', width: 76 }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: 'name' },
  {
    key: 'channel',
    label: 'channel',
    type: 'select',
    options: [
      { label: 'wechat', value: 'wechat' },
      { label: 'alipay', value: 'alipay' },
      { label: 'union', value: 'union' },
      { label: 'offline', value: 'offline' },
      { label: 'transfer', value: 'transfer' }
    ]
  },
  { key: 'merchantNo', label: 'merchantNo' },
  { key: 'appId', label: 'appId' },
  { key: 'certPath', label: 'certPath (敏感，编辑留空保留原值)' },
  { key: 'privateKeyPath', label: 'privateKeyPath (敏感，编辑留空保留原值)' },
  { key: 'apiUrl', label: 'apiUrl' },
  { key: 'notifyUrl', label: 'notifyUrl' },
  { key: 'minAmount', label: 'minAmount', type: 'number' },
  { key: 'feeRate', label: 'feeRate', type: 'number' },
  { key: 'settleAccount', label: 'settleAccount' },
  {
    key: 'refundSupport',
    label: 'refundSupport',
    type: 'select',
    options: [
      { label: '1 原路退', value: '1' },
      { label: '0 仅线下退', value: '0' }
    ]
  },
  { key: 'priority', label: 'priority', type: 'number' },
  {
    key: 'sandbox',
    label: 'sandbox',
    type: 'select',
    options: [
      { label: '0 正式', value: '0' },
      { label: '1 沙箱', value: '1' }
    ]
  },
  {
    key: 'enabled',
    label: 'enabled',
    type: 'select',
    options: [
      { label: '0 启用', value: '0' },
      { label: '1 停用', value: '1' }
    ]
  },
  { key: 'remark', label: 'remark' }
];

/** 带 id → update（敏感字段留空后端保留原值）；无 id → create */
async function onSave(data: Record<string, unknown>) {
  if (data.id !== undefined && data.id !== null && data.id !== '') {
    return payChannelApi.update(data);
  }
  return payChannelApi.create(data);
}
</script>

<template>
  <AdminCrud
    :fetch-page="payChannelApi.page"
    :on-save="onSave"
    :on-remove="payChannelApi.remove"
    :columns="columns"
    :fields="fields"
  />
</template>
