<script setup lang="ts">
// 20261115-mavis：项目详情「投标」页签（各标段投标文件与报价）。
// 依赖：demo/procurement（投标/字典）。被依赖：project-detail/index.vue。
// 约束：只读演示数据；状态一律经 bidStatusLabel 映射中文；报价单位为万元。
import { type ComponentPublicInstance, computed, h } from 'vue';
import { type DataTableColumns, NTag } from 'naive-ui';
import { bidStatusLabel, lotOf, pdb, supplierName } from '../../demo/procurement';
import type { Bid } from '../../demo/procurement';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';

const props = defineProps<{ projectId: string }>();

const bids = computed(() => pdb.bids.filter(b => b.projectId === props.projectId));
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => bids.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function lotNo(lotId: string): string {
  return lotOf(lotId)?.lotNo ?? lotId;
}

function money(value: number): string {
  return value.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

function timeText(value?: string): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('zh-CN', { hour12: false });
}

function bidType(status: Bid['status']): 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error' {
  if (status === 'rejected' || status === 'disqualified') return 'error';
  if (status === 'withdrawn') return 'warning';
  if (status === 'opened' || status === 'submitted') return 'success';
  return 'default';
}

const columns: DataTableColumns<Bid> = [
  { title: '标段', key: 'lotId', width: 110, render: b => lotNo(b.lotId) },
  {
    title: '供应商',
    key: 'supplier',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: b => supplierName(b.supplierId)
  },
  { title: '报价(万元)', key: 'quoteAmount', width: 130, render: b => money(b.quoteAmount) },
  { title: '版本', key: 'version', width: 80, render: b => `V${b.version}` },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: b => h(NTag, { size: 'small', bordered: false, type: bidType(b.status) }, () => bidStatusLabel[b.status])
  },
  { title: '递交时间', key: 'submittedAt', width: 160, render: b => timeText(b.submittedAt) },
  { title: '技术标', key: 'techFile', minWidth: 140, ellipsis: { tooltip: true } },
  { title: '商务标', key: 'bizFile', minWidth: 140, ellipsis: { tooltip: true } }
];
</script>

<template>
  <NDataTable
    :ref="setTable"
    :columns="columns"
    :data="bids"
    :row-key="(row: Bid) => row.id"
    :bordered="false"
    size="small"
    :max-height="560"
    :pagination="pagination"
  />
</template>
