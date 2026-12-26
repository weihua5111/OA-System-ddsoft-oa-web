<script setup lang="ts">
// 20261115-mavis：项目详情「标段」页签（招标项目标段明细）。
// 依赖：demo/procurement（标段/字典/汇总）、demo/procurement-metrics(lotSummary)。被依赖：project-detail/index.vue。
// 约束：只读演示数据；状态与枚举一律经字典映射中文；金额单位为万元。
import { type ComponentPublicInstance, computed, h } from 'vue';
import { type DataTableColumns, NTag } from 'naive-ui';
import { evalMethodLabel, lotsOf, projectStatusLabel, supplierName } from '../../demo/procurement';
import type { TenderLot } from '../../demo/procurement';
import { lotSummary } from '../../demo/procurement-metrics';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';

const props = defineProps<{ projectId: string }>();

const lots = computed(() => lotsOf(props.projectId));
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => lots.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function money(value: number): string {
  return value.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

function day(value: string): string {
  return new Date(value).toLocaleDateString('zh-CN');
}

function statusType(status: TenderLot['status']): 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error' {
  if (status === 'cancelled' || status === 'failed') return 'error';
  if (status === 'awarded' || status === 'closed') return 'success';
  if (status === 'draft' || status === 'planning') return 'warning';
  if (status === 'evaluating' || status === 'awarding' || status === 'publicity') return 'info';
  return 'primary';
}

const columns: DataTableColumns<TenderLot> = [
  { title: '标段号', key: 'lotNo', width: 110 },
  { title: '标段名称', key: 'title', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '标的数', key: 'itemCount', width: 90, render: l => String(l.itemCount) },
  { title: '预算(万元)', key: 'budget', width: 130, render: l => money(l.budget) },
  { title: '最高限价(万元)', key: 'cap', width: 140, render: l => money(l.cap) },
  { title: '评标办法', key: 'evalMethod', width: 180, render: l => evalMethodLabel[l.evalMethod] },
  { title: '报名截止', key: 'registerDeadline', width: 120, render: l => day(l.registerDeadline) },
  { title: '投标截止', key: 'bidDeadline', width: 120, render: l => day(l.bidDeadline) },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: l =>
      h(NTag, { size: 'small', bordered: false, type: statusType(l.status) }, () => projectStatusLabel[l.status])
  },
  {
    title: '报名 / 投标',
    key: 'participation',
    width: 120,
    render: l => {
      const summary = lotSummary(l.id);
      return `${summary.registrationCount} / ${summary.bidCount}`;
    }
  },
  {
    title: '中标供应商',
    key: 'winner',
    minWidth: 160,
    ellipsis: { tooltip: true },
    render: l => (l.winnerId ? supplierName(l.winnerId) : '—')
  }
];
</script>

<template>
  <NDataTable
    :ref="setTable"
    :columns="columns"
    :data="lots"
    :row-key="(row: TenderLot) => row.id"
    :bordered="false"
    size="small"
    :max-height="560"
    :pagination="pagination"
  />
</template>
