<script setup lang="ts">
// 20261220-chenweihua：演示态「维修履历 / 盘点记录」列表（读演示种子，不发任何后端请求）。
// 依赖：demo/index 关联查询、demo/detail 取资产、use-asset-detail 格式化、components/cell。
// 被依赖：ledger-detail.vue（仅演示态渲染；后台态这两块表未建，仍走 DetailPlaceholder）。
// 约束：列全量写 width；金额走统一格式化，缺值显示「—」。
import { computed } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { inventoryOfAsset, workOrdersOfAsset } from '../../demo';
import { demoAsset } from '../../demo/detail';
import type { InventoryResult, WorkOrder } from '../../demo/types';
import { fmtMoneyValue, textOrDash } from '../../composables/use-asset-detail';
import { moneyCell, tagCell } from '../cell';

const props = defineProps<{ assetId: string; kind: 'workOrders' | 'inventories' }>();

const assetNo = computed(() => demoAsset(props.assetId)?.assetNo ?? '');
const workOrders = computed(() => (assetNo.value ? workOrdersOfAsset(assetNo.value) : []));
const inventories = computed(() => (assetNo.value ? inventoryOfAsset(assetNo.value) : []));

const woColumns: DataTableColumns<WorkOrder> = [
  { title: '工单号', key: 'orderNo', width: 150, render: (row: WorkOrder) => textOrDash(row.orderNo) },
  { title: '类型', key: 'type', width: 90, render: (row: WorkOrder) => tagCell(row.type, 'info') },
  { title: '来源', key: 'source', width: 90, render: (row: WorkOrder) => textOrDash(row.source) },
  {
    title: '故障',
    key: 'faultName',
    width: 200,
    ellipsis: { tooltip: true },
    render: (row: WorkOrder) => textOrDash(row.faultName)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: WorkOrder) => tagCell(row.status, row.status === '已关闭' ? 'success' : 'warning')
  },
  { title: '报修时间', key: 'reportTime', width: 150, render: (row: WorkOrder) => textOrDash(row.reportTime) },
  { title: '负责人', key: 'assignee', width: 100, render: (row: WorkOrder) => textOrDash(row.assignee) },
  {
    title: '费用合计',
    key: 'laborCost',
    width: 120,
    render: (row: WorkOrder) => moneyCell(fmtMoneyValue(row.laborCost + row.spareCost + row.outsourceCost))
  }
];

const invColumns: DataTableColumns<InventoryResult> = [
  { title: '盘点单', key: 'planNo', width: 150, render: (row: InventoryResult) => textOrDash(row.planNo) },
  {
    title: '结果',
    key: 'result',
    width: 110,
    render: (row: InventoryResult) => tagCell(row.result, row.result === '账实相符' ? 'success' : 'warning')
  },
  {
    title: '基线位置',
    key: 'baselineLocation',
    width: 170,
    render: (row: InventoryResult) => textOrDash(row.baselineLocation)
  },
  {
    title: '实际位置',
    key: 'actualLocation',
    width: 170,
    render: (row: InventoryResult) => textOrDash(row.actualLocation)
  },
  {
    title: '处理状态',
    key: 'handleStatus',
    width: 100,
    render: (row: InventoryResult) => textOrDash(row.handleStatus)
  },
  { title: '盘点人', key: 'checker', width: 100, render: (row: InventoryResult) => textOrDash(row.checker) },
  { title: '盘点时间', key: 'checkTime', width: 150, render: (row: InventoryResult) => textOrDash(row.checkTime) }
];
</script>

<template>
  <div class="demo-ops">
    <NDataTable
      v-if="props.kind === 'workOrders' && workOrders.length"
      size="small"
      :bordered="false"
      :columns="woColumns"
      :data="workOrders"
      :row-key="(row: WorkOrder) => row.id"
      :scroll-x="1060"
    />
    <NDataTable
      v-else-if="props.kind === 'inventories' && inventories.length"
      size="small"
      :bordered="false"
      :columns="invColumns"
      :data="inventories"
      :row-key="(row: InventoryResult) => row.id"
      :scroll-x="1050"
    />
    <NEmpty
      v-else
      :description="
        props.kind === 'workOrders' ? '演示数据里没有这张资产的维修工单' : '演示数据里没有这张资产的盘点记录'
      "
      size="small"
    />
  </div>
</template>

<style scoped>
.demo-ops {
  padding-top: 4px;
}
</style>
