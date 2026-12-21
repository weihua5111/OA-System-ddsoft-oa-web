<script setup lang="ts">
// 20261220-chenweihua：计量读数页签（后台待批次 2 接入，演示态支持抄表录入写 db.meterLogs）。
// 依赖：demo/index、demo/source、AsTable、MeterLogModal、cell。被依赖：maintenance.vue。
// 约束：后台态不发起请求、不展示演示种子；演示态抄表按既有字段落库。
import { computed, ref } from 'vue';
import { type DataTableColumns, useMessage } from 'naive-ui';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import AsTable from './AsTable.vue';
import MeterLogModal from './MeterLogModal.vue';
import { tagCell, twoLineCell } from './cell';

defineOptions({ name: 'MeterLogPanel' });

interface MeterLogRow {
  id: string;
  assetNo: string;
  assetName: string;
  unit: string;
  value: number;
  prevValue: number;
  delta: number;
  readTime: string;
  reader: string;
  abnormal: boolean;
}

const message = useMessage();
const show = ref(false);

const rows = computed(() => (isBackendMode() ? [] : db.meterLogs));
const emptyText = computed(() =>
  isBackendMode() ? '计量读数接口待后端批次 2 接入，当前不展示模拟数据' : '暂无抄表记录，点击「抄表录入」新增'
);

const meterColumns: DataTableColumns<MeterLogRow> = [
  {
    title: '资产',
    key: 'assetNo',
    width: 220,
    render: (r: MeterLogRow) => twoLineCell(r.assetName, r.assetNo)
  },
  { title: '本次读数', key: 'value', width: 110, render: (r: MeterLogRow) => `${r.value} ${r.unit}` },
  { title: '上次读数', key: 'prevValue', width: 110, render: (r: MeterLogRow) => `${r.prevValue} ${r.unit}` },
  {
    title: '增量',
    key: 'delta',
    width: 96,
    render: (r: MeterLogRow) => tagCell(String(r.delta), r.delta < 0 ? 'error' : 'success')
  },
  { title: '抄表时间', key: 'readTime', width: 148 },
  { title: '抄表人', key: 'reader', width: 96 },
  {
    title: '异常',
    key: 'abnormal',
    width: 96,
    render: (r: MeterLogRow) => (r.abnormal ? tagCell('读数回退', 'error') : '—')
  }
];

function submit(payload: Omit<MeterLogRow, 'id'>): void {
  db.meterLogs.unshift({ id: `ML${Date.now()}`, ...payload });
  show.value = false;
  message.success('抄表记录已录入（演示数据仅存于当前会话）');
}
</script>

<template>
  <div>
    <AsTable
      :rows="rows"
      :columns="meterColumns"
      :search-keys="['assetNo', 'assetName', 'reader']"
      search-placeholder="搜索资产 / 抄表人"
      :actions="[]"
      :page-size="10"
      :empty-text="emptyText"
    >
      <template #toolbar>
        <NButton v-if="!isBackendMode()" size="small" type="primary" @click="show = true">＋ 抄表录入</NButton>
      </template>
    </AsTable>
    <MeterLogModal v-if="!isBackendMode()" v-model:show="show" @save="submit" />
  </div>
</template>
