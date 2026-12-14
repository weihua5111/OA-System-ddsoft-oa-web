<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import { NButton, NCard, NDataTable, NPagination, NSelect, NTab, NTabs, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { getInvoiceLedger } from '../demo/api/payment';
import { INVOICE_STATUS_MAP } from '../demo/constants';
import { formatDate, formatMoney } from '../demo/utils/format';
import PageHeader from '../demo/components/page-header.vue';
import type { Invoice, PayDirection } from '../demo/types';

const directionOptions = [
  { label: '全部方向', value: 'all' },
  { label: '收款（销项）', value: 'receive' },
  { label: '付款（进项）', value: 'pay' }
];

const typeOptions = [
  { label: '增值税专用发票', value: 'vat_special' },
  { label: '增值税普通发票', value: 'vat_normal' },
  { label: '电子发票', value: 'electronic' },
  { label: '其他', value: 'other' }
];

const query = reactive<{
  direction: PayDirection | 'all';
  status: string;
  keyword: string;
  page: number;
  pageSize: number;
}>({ direction: 'all', status: '', keyword: '', page: 1, pageSize: 10 });

const directionKey = computed({
  get: () => query.direction,
  set: v => {
    query.direction = v as PayDirection | 'all';
    query.page = 1;
    load();
  }
});
const statusKey = computed({
  get: () => query.status,
  set: v => {
    query.status = v;
    query.page = 1;
    load();
  }
});

/* ------------------------------ 数据加载 ------------------------------ */
const loading = ref(false);
const list = ref<(Invoice & { contractNo?: string; contractName?: string })[]>([]);
const total = ref(0);
const stats = ref<{ issued: number; toIssue: number; verified: number; redFlush: number; total: number }>({
  issued: 0,
  toIssue: 0,
  verified: 0,
  redFlush: 0,
  total: 0
});

async function load() {
  loading.value = true;
  try {
    const r = await getInvoiceLedger({
      page: query.page,
      pageSize: query.pageSize,
      direction: query.direction === 'all' ? undefined : query.direction,
      status: query.status || undefined,
      keyword: query.keyword || undefined
    });
    list.value = r.list;
    total.value = r.total;
  } finally {
    loading.value = false;
  }
}

async function loadStats() {
  const all = await getInvoiceLedger({ page: 1, pageSize: 500 });
  const l = all.list;
  stats.value = {
    total: l.length,
    issued: l.filter(v => v.status === 'issued').length,
    toIssue: l.filter(v => v.status === 'to_issue').length,
    verified: l.filter(v => v.status === 'verified').length,
    redFlush: l.filter(v => v.status === 'red_flush').length
  };
}

function search() {
  query.page = 1;
  load();
}
onMounted(() => {
  load();
  loadStats();
});

/* ------------------------------ 列配置 ------------------------------ */
const columns: DataTableColumns<Invoice & { contractNo?: string; contractName?: string }> = [
  {
    title: '发票号码',
    key: 'invoiceNo',
    width: 140,
    render: row =>
      h('div', [
        h('div', { class: 'text-13px font-medium' }, row.invoiceNo),
        h('div', { class: 'text-12px text-gray-400' }, typeOptions.find(t => t.value === row.type)?.label)
      ])
  },
  {
    title: '合同',
    key: 'contract',
    width: 210,
    ellipsis: { tooltip: true },
    render: row =>
      h('div', [
        h('div', { class: 'text-13px' }, row.contractName || '-'),
        h('div', { class: 'text-12px text-gray-400' }, row.contractNo)
      ])
  },
  {
    title: '方向',
    key: 'direction',
    width: 80,
    render: row =>
      h(
        NTag,
        { size: 'small', type: row.direction === 'receive' ? 'success' : 'info', bordered: false },
        { default: () => (row.direction === 'receive' ? '销项' : '进项') }
      )
  },
  {
    title: '不含税金额',
    key: 'amount',
    width: 110,
    align: 'right',
    render: row => h('span', { class: 'text-13px' }, formatMoney(row.amount, 2))
  },
  {
    title: '税率',
    key: 'taxRate',
    width: 70,
    align: 'right',
    render: row => h('span', { class: 'text-13px text-gray-500' }, `${Math.round(row.taxRate * 100)}%`)
  },
  {
    title: '税额',
    key: 'taxAmount',
    width: 100,
    align: 'right',
    render: row => h('span', { class: 'text-13px' }, formatMoney(row.taxAmount, 2))
  },
  {
    title: '价税合计',
    key: 'total',
    width: 120,
    align: 'right',
    render: row => h('span', { class: 'text-13px font-semibold' }, formatMoney(row.total, 2))
  },
  {
    title: '开票日期',
    key: 'issueDate',
    width: 100,
    render: row => h('span', { class: 'text-13px' }, formatDate(row.issueDate))
  },
  {
    title: '购销双方',
    key: 'parties',
    minWidth: 160,
    ellipsis: { tooltip: true },
    render: row =>
      h('div', [
        row.seller ? h('div', { class: 'text-12px text-gray-500' }, `销方 ${row.seller}`) : null,
        row.buyer ? h('div', { class: 'text-12px text-gray-500' }, `购方 ${row.buyer}`) : null
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row =>
      h(
        NTag,
        { size: 'small', type: INVOICE_STATUS_MAP[row.status].tag, bordered: false },
        { default: () => INVOICE_STATUS_MAP[row.status].label }
      )
  }
];

// 20261204-chenweihua：补 extra 副文本（占比按发票总数算），与其他页指标卡对齐
const summaryCards = computed(() => {
  const s = stats.value;
  const pct = (n: number) => (s.total > 0 ? `${Math.round((n / s.total) * 100)}% 占比` : '暂无数据');
  return [
    { label: '发票总数', value: s.total, color: '#2563eb', extra: '销项与进项合计' },
    { label: '已开具', value: s.issued, color: '#0891b2', extra: pct(s.issued) },
    { label: '已认证', value: s.verified, color: '#16a34a', extra: pct(s.verified) },
    { label: '待开具', value: s.toIssue, color: '#d97706', extra: '已到开票节点未开' },
    { label: '已红冲', value: s.redFlush, color: '#dc2626', extra: '冲销作废的发票' }
  ];
});
</script>

<template>
  <div class="ct-demo-page">
    <PageHeader
      kicker="INVOICE LEDGER"
      title="发票管理"
      subtitle="销项/进项发票全生命周期台账：开具、认证、红冲状态追踪"
      :actions="[{ label: '刷新', key: 'refresh' }]"
      @action="
        () => {
          load();
          loadStats();
        }
      "
    />

    <div class="stat-strip">
      <div v-for="c in summaryCards" :key="c.label" class="stat-tile">
        <span class="stat-label">{{ c.label }}</span>
        <strong class="stat-value" :style="{ color: c.color }">{{ c.value }}</strong>
        <span class="stat-extra">{{ c.extra }}</span>
      </div>
    </div>

    <NCard :bordered="false" class="!shadow-sm">
      <div class="mb-3 flex flex-wrap items-center gap-2">
        <NSelect
          v-model:value="directionKey"
          :options="directionOptions"
          size="small"
          class="!w-36"
          @update:value="load"
        />
        <NTabs v-model:value="statusKey" type="segment" size="small" class="shrink-0">
          <NTab name="">全部状态</NTab>
          <NTab v-for="(m, k) in INVOICE_STATUS_MAP" :key="k" :name="k">{{ m.label }}</NTab>
        </NTabs>
        <NButton size="small" type="primary" secondary @click="search">查询</NButton>
        <span class="ml-auto text-13px text-gray-400">共 {{ total }} 张发票</span>
      </div>

      <NDataTable
        :columns="columns"
        :data="list"
        :loading="loading"
        :row-key="r => (r as Invoice).id"
        size="small"
        :scroll-x="1280"
      />
      <div class="mt-3 flex justify-end">
        <NPagination
          v-model:page="query.page"
          :page-size="query.pageSize"
          :item-count="total"
          size="small"
          @update:page="load"
        />
      </div>
    </NCard>
  </div>
</template>
