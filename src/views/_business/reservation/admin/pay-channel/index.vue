<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 支付渠道配置页 /reservation/admin/pay-channel：渠道增改删、启用/停用与优先顺序。
 * 保存接口为 POST(新建) / PUT(更新) 双端点，onSave 按 payload.id 分发；
 * 敏感字段（证书/私钥）不回显原值，编辑留空由后端保留原值。
 */
import type { DataTableColumns } from 'naive-ui';
import { payChannelApi } from '@/service/api/reservation';
import AdminCrud from '../../components/AdminCrud.vue';

const columns: DataTableColumns<Record<string, unknown>> = [
  { title: '渠道名称', key: 'name', width: 160 },
  { title: '渠道类型', key: 'channel', width: 100 },
  {
    title: '商户号（脱敏）',
    key: 'merchantNoMask',
    width: 140,
    render: (row: Record<string, unknown>) => (row.merchantNoMask ? String(row.merchantNoMask) : '未配置')
  },
  { title: '最低金额', key: 'minAmount', width: 100 },
  { title: '费率', key: 'feeRate', width: 90 },
  { title: '优先级', key: 'priority', width: 90 },
  { title: '运行环境', key: 'sandbox', width: 100 },
  { title: '启用状态', key: 'enabled', width: 100 }
];

const fields: Api.Reservation.CrudField[] = [
  { key: 'name', label: '渠道名称' },
  {
    key: 'channel',
    label: '渠道类型',
    type: 'select',
    options: [
      { label: '微信支付', value: 'wechat' },
      { label: '支付宝', value: 'alipay' },
      { label: '银联商务', value: 'union' },
      { label: '线下收款', value: 'offline' },
      { label: '对公转账', value: 'transfer' }
    ]
  },
  { key: 'merchantNo', label: '商户号（编辑留空保留原值）' },
  { key: 'appId', label: '应用编号（编辑留空保留原值）' },
  { key: 'certPath', label: '证书路径（敏感，编辑留空保留原值）' },
  { key: 'privateKeyPath', label: '私钥路径（敏感，编辑留空保留原值）' },
  { key: 'apiUrl', label: '接口地址' },
  { key: 'notifyUrl', label: '回调地址' },
  { key: 'minAmount', label: '最低金额（元）', type: 'number' },
  { key: 'feeRate', label: '费率（如 0.006 表示 0.6%）', type: 'number' },
  { key: 'settleAccount', label: '结算账户' },
  {
    key: 'refundSupport',
    label: '退款方式',
    type: 'select',
    options: [
      { label: '原路退回', value: '1' },
      { label: '仅线下退回', value: '0' }
    ]
  },
  { key: 'priority', label: '优先级（数字越小越优先）', type: 'number' },
  {
    key: 'sandbox',
    label: '运行环境',
    type: 'select',
    options: [
      { label: '正式环境', value: '0' },
      { label: '沙箱环境', value: '1' }
    ]
  },
  {
    key: 'enabled',
    label: '启用状态',
    type: 'select',
    options: [
      { label: '启用', value: '0' },
      { label: '停用', value: '1' }
    ]
  },
  { key: 'remark', label: '备注' }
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
    title="支付渠道"
    icon="wallet"
    description="线上/线下收款渠道与优先顺序；证书、私钥等敏感配置不回显原值，编辑时留空表示保留原值"
  />
</template>
