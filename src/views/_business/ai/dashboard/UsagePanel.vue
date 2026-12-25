<script setup lang="tsx">
/**
 * AI 使用统计与费用。20261227-chenweihua：按日期/模型/智能体/部门/用户统计调用次数、Token、费用与失败分类，支持 CSV 导出。
 */
import { onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NEmpty,
  NGi,
  NGrid,
  NSpace,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { downloadUsage, fetchUsage } from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiUsage, AiUsageDateRow, AiUsageFailure, AiUsageRow } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { errText, formatCost, formatNumber, timestampToDateStr } from '../shared';

defineOptions({ name: 'AiUsagePanel' });

const message = useMessage();
const { hasAuth } = useAuth();
const loading = ref(false);
const exporting = ref(false);
const range = ref<[number, number] | null>(null);
const data = ref<AiUsage | null>(null);

const nameColumns: DataTableColumns<AiUsageRow> = [
  { title: '名称', key: 'name', ellipsis: { tooltip: true } },
  { title: '调用次数', key: 'calls', width: 110, align: 'right', render: row => formatNumber(row.calls) },
  { title: '失败', key: 'failed', width: 80, align: 'right', render: row => formatNumber(row.failed ?? 0) },
  { title: 'Token', key: 'tokens', width: 120, align: 'right', render: row => formatNumber(row.tokens) },
  { title: '估算费用', key: 'cost', width: 110, align: 'right', render: row => formatCost(row.cost) }
];

const dateColumns: DataTableColumns<AiUsageDateRow> = [
  { title: '日期', key: 'date', width: 120 },
  { title: '调用次数', key: 'calls', width: 110, align: 'right', render: row => formatNumber(row.calls) },
  { title: '失败', key: 'failed', width: 80, align: 'right', render: row => formatNumber(row.failed) },
  { title: 'Token', key: 'tokens', width: 120, align: 'right', render: row => formatNumber(row.tokens) },
  { title: '估算费用', key: 'cost', width: 110, align: 'right', render: row => formatCost(row.cost) },
  {
    title: '平均耗时',
    key: 'avgDurationMs',
    width: 110,
    align: 'right',
    render: row => (row.avgDurationMs ? `${row.avgDurationMs}ms` : '-')
  }
];

const failureColumns: DataTableColumns<AiUsageFailure> = [
  {
    title: '失败分类',
    key: 'category',
    width: 130,
    render: row => (
      <NTag size="small" type="error" round>
        {row.category}
      </NTag>
    )
  },
  { title: '次数', key: 'calls', width: 80, align: 'right' },
  { title: '样例错误摘要', key: 'sampleError', ellipsis: { tooltip: true }, render: row => row.sampleError || '-' }
];

function query(): { from?: string; to?: string } {
  if (!range.value) return {};
  return {
    from: (timestampToDateStr(range.value[0]) || '').slice(0, 10),
    to: (timestampToDateStr(range.value[1]) || '').slice(0, 10)
  };
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    data.value = await fetchUsage(query());
  } catch (e) {
    message.error(errText(e));
  } finally {
    loading.value = false;
  }
}

async function onExport(): Promise<void> {
  exporting.value = true;
  try {
    await downloadUsage(query());
    message.success('用量统计 CSV 已开始下载');
  } catch (e) {
    message.error(errText(e));
  } finally {
    exporting.value = false;
  }
}

onMounted(load);
</script>

<template>
  <NCard size="small" title="使用统计与费用">
    <template #header-extra>
      <NSpace align="center" :size="8">
        <NDatePicker
          v-model:value="range"
          type="daterange"
          size="small"
          clearable
          style="width: 240px"
          @update:value="load"
        />
        <NButton size="small" :loading="loading" @click="load">刷新</NButton>
        <NButton
          v-if="hasAuth(AI_PERMS.overviewList.code)"
          size="small"
          type="primary"
          secondary
          :loading="exporting"
          @click="onExport"
        >
          导出 CSV
        </NButton>
      </NSpace>
    </template>

    <NGrid v-if="data" :cols="6" :x-gap="12" :y-gap="12" responsive="screen" item-responsive class="usage-stats">
      <NGi span="6 s:3 m:2 l:1" class="usage-stat">
        <NStatistic label="调用次数" :value="formatNumber(data.summary.calls)" />
      </NGi>
      <NGi span="6 s:3 m:2 l:1" class="usage-stat">
        <NStatistic label="失败次数" :value="formatNumber(data.summary.failedRuns)" />
      </NGi>
      <NGi span="6 s:3 m:2 l:1" class="usage-stat">
        <NStatistic label="Token" :value="formatNumber(data.summary.tokens)" />
      </NGi>
      <NGi span="6 s:3 m:2 l:1" class="usage-stat">
        <NStatistic label="估算费用" :value="formatCost(data.summary.cost)" />
      </NGi>
      <NGi span="6 s:3 m:2 l:1" class="usage-stat">
        <NStatistic label="活跃用户" :value="formatNumber(data.summary.activeUsers)" />
      </NGi>
      <NGi span="6 s:3 m:2 l:1" class="usage-stat">
        <NStatistic label="平均耗时" :value="`${formatNumber(data.summary.avgDurationMs)}ms`" />
      </NGi>
    </NGrid>

    <NTabs type="line" animated>
      <NTabPane name="date" tab="按日期">
        <NDataTable
          :columns="dateColumns"
          :data="data?.byDate || []"
          :loading="loading"
          :bordered="false"
          size="small"
        />
      </NTabPane>
      <NTabPane name="model" tab="按模型">
        <NDataTable
          :columns="nameColumns"
          :data="data?.byModel || []"
          :loading="loading"
          :bordered="false"
          size="small"
        />
      </NTabPane>
      <NTabPane name="agent" tab="按智能体">
        <NDataTable
          :columns="nameColumns"
          :data="data?.byAgent || []"
          :loading="loading"
          :bordered="false"
          size="small"
        />
      </NTabPane>
      <NTabPane name="dept" tab="按部门">
        <NDataTable
          :columns="nameColumns"
          :data="data?.byDept || []"
          :loading="loading"
          :bordered="false"
          size="small"
        />
      </NTabPane>
      <NTabPane name="user" tab="按用户">
        <NDataTable
          :columns="nameColumns"
          :data="data?.byUser || []"
          :loading="loading"
          :bordered="false"
          size="small"
        />
      </NTabPane>
      <NTabPane name="failures" tab="失败分类">
        <NDataTable
          v-if="data?.failures.length"
          :columns="failureColumns"
          :data="data.failures"
          :loading="loading"
          :bordered="false"
          size="small"
        />
        <NEmpty v-else description="所选时间范围内没有失败记录" />
      </NTabPane>
    </NTabs>
  </NCard>
</template>

<style scoped>
.usage-stats {
  margin-bottom: 8px;
}
/* 20261229-chenweihua：每项统计做成轻量卡片，与工作台其余面板视觉统一 */
.usage-stat {
  padding: 12px 14px;
  background: rgb(var(--base-text-color) / 0.03);
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: 8px;
  transition:
    background 0.15s,
    border-color 0.15s;
}
.usage-stat:hover {
  background: rgb(var(--base-text-color) / 0.05);
  border-color: rgb(var(--base-text-color) / 0.14);
}
</style>
