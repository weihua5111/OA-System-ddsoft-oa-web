<script setup lang="ts">
// 20261220-chenweihua：资产详情「关联单据」列表（按后端申请时间倒序，金额 null 显示「—」）。
// 依赖：asset-detail 关联单据接口、use-asset-detail 映射、components/cell 渲染助手。
// 被依赖：ledger-detail.vue。约束：表格列全量写 width，状态码映射中文。
import { onBeforeUnmount, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { getAssetDetailBills } from '@/service/api/asset-detail';
import type { AssetBillVO } from '@/types/api/asset-detail';
import { demoBills } from '../../demo/detail';
import { isBackendMode } from '../../demo/source';
import { moneyCell, tagCell, twoLineCell } from '../cell';
import {
  approveLabel,
  approveTone,
  billTypeLabel,
  effectLabel,
  effectTone,
  errorText,
  fmtMoneyValue,
  lookupLabel
} from '../../composables/use-asset-detail';

const props = defineProps<{ assetId: string }>();

const rows = ref<AssetBillVO[]>([]);
const loading = ref(false);
const error = ref('');
let seq = 0;

const columns: DataTableColumns<AssetBillVO> = [
  {
    title: '单据',
    key: 'billNo',
    width: 220,
    render: (row: AssetBillVO) => twoLineCell(row.title || row.billNo || '—', row.billNo || row.id)
  },
  {
    title: '类型',
    key: 'billType',
    width: 100,
    render: (row: AssetBillVO) => tagCell(lookupLabel(billTypeLabel, row.billType), 'info')
  },
  { title: '申请人', key: 'applicantName', width: 110, render: (row: AssetBillVO) => row.applicantName || '—' },
  { title: '申请时间', key: 'applyTime', width: 150, render: (row: AssetBillVO) => row.applyTime || '—' },
  {
    title: '审批',
    key: 'approveStatus',
    width: 96,
    render: (row: AssetBillVO) =>
      tagCell(lookupLabel(approveLabel, row.approveStatus), approveTone[row.approveStatus ?? ''] ?? 'default')
  },
  {
    title: '生效',
    key: 'effectStatus',
    width: 96,
    render: (row: AssetBillVO) =>
      tagCell(lookupLabel(effectLabel, row.effectStatus), effectTone[row.effectStatus ?? ''] ?? 'default')
  },
  {
    title: '金额',
    key: 'amount',
    width: 120,
    render: (row: AssetBillVO) => moneyCell(fmtMoneyValue(row.amount))
  },
  {
    title: '备注',
    key: 'remark',
    width: 150,
    ellipsis: { tooltip: true },
    render: (row: AssetBillVO) => row.remark || '—'
  }
];

async function load(): Promise<void> {
  if (!isBackendMode()) {
    // 演示态读演示种子，不发任何后端请求
    seq += 1;
    rows.value = demoBills(props.assetId);
    loading.value = false;
    error.value = '';
    return;
  }
  const id = props.assetId;
  if (!id) {
    rows.value = [];
    error.value = '缺少资产 ID';
    return;
  }
  seq += 1;
  const current = seq;
  loading.value = true;
  error.value = '';
  try {
    const list = await getAssetDetailBills(id);
    if (current !== seq) return;
    rows.value = Array.isArray(list) ? list : [];
  } catch (e) {
    if (current !== seq) return;
    rows.value = [];
    error.value = errorText(e);
  } finally {
    if (current === seq) loading.value = false;
  }
}

watch([() => props.assetId, () => isBackendMode()], load, { immediate: true });
onBeforeUnmount(() => {
  seq += 1;
});
</script>

<template>
  <div class="bills-panel">
    <div v-if="loading" class="state-box">
      <NSpin size="small" />
      <span>正在加载关联单据…</span>
    </div>

    <div v-else-if="error" class="state-box">
      <NAlert type="error" :bordered="false">{{ error || '请求失败，请稍后重试' }}</NAlert>
      <NButton size="small" type="primary" @click="load">重试</NButton>
    </div>

    <NDataTable
      v-else-if="rows.length"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :row-key="(row: AssetBillVO) => row.id"
      :scroll-x="1042"
    />

    <NEmpty v-else description="暂无关联单据" size="small" />
  </div>
</template>

<style scoped>
.bills-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.state-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-start;
  padding: 12px 0;
  font-size: 13px;
  color: var(--text-2);
}
</style>
