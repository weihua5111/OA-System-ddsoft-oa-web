<script setup lang="ts">
// 20261220-chenweihua：资产详情「折旧明细」（按期间倒序，金额无权限为 null 显示「—」）。
// 依赖：asset-detail 折旧接口、use-asset-detail 映射、components/cell。
// 被依赖：ledger-detail.vue。约束：列全量写 width；列字段名与后端 DepreciationVO 严格一致。
import { onBeforeUnmount, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { getAssetDetailDepreciations } from '@/service/api/asset-detail';
import type { AssetDepreciationVO } from '@/types/api/asset-detail';
import { demoDepreciations } from '../../demo/detail';
import { isBackendMode } from '../../demo/source';
import { moneyCell, numCell, tagCell } from '../cell';
import {
  depMethodLabel,
  depPostStatusLabel,
  depPostStatusTone,
  errorText,
  fmtMoneyValue,
  fmtNumberValue,
  lookupLabel,
  textOrDash
} from '../../composables/use-asset-detail';

const props = defineProps<{ assetId: string }>();

const rows = ref<AssetDepreciationVO[]>([]);
const loading = ref(false);
const error = ref('');
let seq = 0;

const columns: DataTableColumns<AssetDepreciationVO> = [
  { title: '期间', key: 'period', width: 92, render: (row: AssetDepreciationVO) => textOrDash(row.period) },
  {
    title: '折旧方法',
    key: 'method',
    width: 110,
    render: (row: AssetDepreciationVO) => lookupLabel(depMethodLabel, row.method)
  },
  {
    title: '原值',
    key: 'originalValue',
    width: 120,
    render: (row: AssetDepreciationVO) => moneyCell(fmtMoneyValue(row.originalValue))
  },
  {
    title: '本期折旧',
    key: 'periodAmount',
    width: 120,
    render: (row: AssetDepreciationVO) => moneyCell(fmtMoneyValue(row.periodAmount))
  },
  {
    title: '累计折旧（期初）',
    key: 'accumulatedBefore',
    width: 140,
    render: (row: AssetDepreciationVO) => moneyCell(fmtMoneyValue(row.accumulatedBefore))
  },
  {
    title: '累计折旧（期末）',
    key: 'accumulatedAfter',
    width: 140,
    render: (row: AssetDepreciationVO) => moneyCell(fmtMoneyValue(row.accumulatedAfter))
  },
  {
    title: '期末净值',
    key: 'netValue',
    width: 120,
    render: (row: AssetDepreciationVO) => moneyCell(fmtMoneyValue(row.netValue))
  },
  {
    title: '尾差调整',
    key: 'tailAdjust',
    width: 110,
    render: (row: AssetDepreciationVO) => moneyCell(fmtMoneyValue(row.tailAdjust))
  },
  {
    title: '已提月数',
    key: 'usedMonths',
    width: 96,
    render: (row: AssetDepreciationVO) => numCell(fmtNumberValue(row.usedMonths))
  },
  {
    title: '状态',
    key: 'postStatus',
    width: 96,
    render: (row: AssetDepreciationVO) =>
      tagCell(lookupLabel(depPostStatusLabel, row.postStatus), depPostStatusTone[row.postStatus ?? ''] ?? 'default')
  },
  { title: '凭证号', key: 'voucherNo', width: 140, render: (row: AssetDepreciationVO) => textOrDash(row.voucherNo) }
];

async function load(): Promise<void> {
  if (!isBackendMode()) {
    // 演示态读演示种子，不发任何后端请求
    seq += 1;
    rows.value = demoDepreciations(props.assetId);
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
    const list = await getAssetDetailDepreciations(id);
    if (current !== seq) return;
    const safeList = Array.isArray(list) ? list : [];
    rows.value = [...safeList].sort((a, b) => String(b.period ?? '').localeCompare(String(a.period ?? '')));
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

function rowKey(row: AssetDepreciationVO): string {
  if (row.id) return row.id;
  return `dep-${row.period ?? ''}-${row.postStatus ?? ''}`;
}
</script>

<template>
  <div class="dep-panel">
    <div v-if="loading" class="state-box">
      <NSpin size="small" />
      <span>正在加载折旧明细…</span>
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
      :row-key="rowKey"
      :scroll-x="1284"
    />

    <NEmpty v-else description="暂无折旧记录（非固定资产或未开始计提）" size="small" />
  </div>
</template>

<style scoped>
.dep-panel {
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
