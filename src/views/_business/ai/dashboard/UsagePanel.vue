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
import { isUsageTab } from './assistantBridge';

defineOptions({ name: 'AiUsagePanel' });

const TAB_LABELS: Record<string, string> = {
  date: '按日期',
  model: '按模型',
  agent: '按智能体',
  dept: '按部门',
  user: '按用户',
  failures: '失败分类'
};
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

interface PanelResult {
  ok: boolean;
  message: string;
}

const message = useMessage();
const { hasAuth } = useAuth();
const loading = ref(false);
const exporting = ref(false);
const range = ref<[number, number] | null>(null);
const data = ref<AiUsage | null>(null);
// 20261230-chenweihua：受控页签，供页面助手切换统计维度
const activeTab = ref('date');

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

async function load(): Promise<boolean> {
  loading.value = true;
  try {
    data.value = await fetchUsage(query());
    return true;
  } catch (e) {
    message.error(errText(e));
    return false;
  } finally {
    loading.value = false;
  }
}

async function exportCsv(): Promise<PanelResult> {
  // 20261230-chenweihua：导出按钮与 AI 动作共用同一权限校验，避免绕过页面权限
  if (!hasAuth(AI_PERMS.overviewList.code)) {
    return { ok: false, message: '当前账号无运营概览权限，无法导出用量统计' };
  }
  exporting.value = true;
  try {
    await downloadUsage(query());
    message.success('用量统计 CSV 已开始下载');
    return { ok: true, message: '用量统计 CSV 已开始下载' };
  } catch (e) {
    const text = errText(e);
    message.error(text);
    return { ok: false, message: text };
  } finally {
    exporting.value = false;
  }
}

async function onExport(): Promise<void> {
  await exportCsv();
}

/** 20261230-chenweihua：解析单个日期字符串为时间戳，非法返回 null */
function parseDay(value: string, endOfDay: boolean): number | null {
  if (!DATE_RE.test(value)) return null;
  const ts = new Date(`${value}T${endOfDay ? '23:59:59' : '00:00:00'}`).getTime();
  return Number.isNaN(ts) ? null : ts;
}

/** 20261230-chenweihua：AI 动作按日期范围查询；from/to 同时留空表示清空日期筛选 */
async function applyDateRange(from?: string, to?: string): Promise<PanelResult> {
  const f = (from || '').trim();
  const t = (to || '').trim();
  if (!f && !t) {
    range.value = null;
    const ok = await load();
    return { ok, message: ok ? '已清空日期筛选并刷新用量统计' : '刷新用量统计失败' };
  }
  if (!f || !t) {
    return { ok: false, message: '请同时提供开始日期 from 与结束日期 to（格式 YYYY-MM-DD）' };
  }
  const start = parseDay(f, false);
  const end = parseDay(t, true);
  if (start === null || end === null) {
    return { ok: false, message: '日期格式应为 YYYY-MM-DD' };
  }
  if (start > end) {
    return { ok: false, message: '开始日期不能晚于结束日期' };
  }
  range.value = [start, end];
  const ok = await load();
  return { ok, message: ok ? `已按 ${f} 至 ${t} 查询用量统计` : '查询用量统计失败' };
}

/** 20261230-chenweihua：AI 动作切换统计维度页签 */
function switchTab(tab: string): PanelResult {
  if (!isUsageTab(tab)) {
    return { ok: false, message: 'tab 仅支持 date / model / agent / dept / user / failures' };
  }
  activeTab.value = tab;
  return { ok: true, message: `已切换到「${TAB_LABELS[tab]}」统计维度` };
}

defineExpose({ data, range, activeTab, loading, load, applyDateRange, switchTab, exportCsv });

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

    <NTabs v-model:value="activeTab" type="line" animated>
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
