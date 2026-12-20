<script setup lang="ts">
/**
 * JVM 停顿（GC pause）面板
 * 数据来源：GET /monitor/slow/jvm-pause、GET /monitor/slow/jvm-pause/summary
 *
 * 后端字段名尚未最终确定：这里按多组候选字段名防御式读取，
 * 拿不到就显示 '-'，绝不因为字段缺失而整页报错。
 */
import { computed, h, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton, NDataTable, NGrid, NGridItem, NSpace, NSpin, NStatistic, NTag } from 'naive-ui';
import type { JvmPauseRecord, JvmPauseSummary } from '@/service/api/monitor/slow';
import { fetchJvmPauseList, fetchJvmPauseSummary } from '@/service/api/monitor/slow';
import { useAppStore } from '@/store/modules/app';

const props = defineProps<{
  beginTime?: string | null;
  endTime?: string | null;
}>();

defineOptions({ name: 'SlowLogJvmPausePanel' });

const appStore = useAppStore();

/** 契约默认 limit 50（上限 200） */
const DEFAULT_LIMIT = 50;
/** 所有列宽总和：避免固定布局下无 width 的列独吞剩余宽度 */
const TABLE_SCROLL_X = 900;

type UnknownRecord = Record<string, unknown>;

const loading = ref(false);
const rows = ref<JvmPauseRecord[]>([]);
const summary = ref<JvmPauseSummary | null>(null);

function asRecord(value: unknown): UnknownRecord | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as UnknownRecord) : null;
}

/** 按候选字段名取第一个有值的字段（兼容 camelCase / snake_case 等未定稿命名） */
function pick(record: UnknownRecord | null | undefined, keys: string[]): unknown {
  if (!record) return undefined;
  for (const key of keys) {
    const value = record[key];
    if (value !== null && value !== undefined && value !== '') return value;
  }
  return undefined;
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function displayText(value: unknown) {
  if (value === null || value === undefined) return '-';
  if (typeof value === 'string') {
    const text = value.trim();
    return text ? text.replace('T', ' ') : '-';
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '-';
}

function formatMsNumber(num: number) {
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

function formatTimestamp(timestamp: number) {
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return '-';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function displayTime(value: unknown) {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'number' && Number.isFinite(value)) {
    return formatTimestamp(value < 1e11 ? value * 1000 : value);
  }
  if (typeof value === 'string') {
    const text = value.trim();
    if (!text) return '-';
    if (/^\d{10,13}$/.test(text)) {
      const num = Number(text);
      return formatTimestamp(num < 1e11 ? num * 1000 : num);
    }
    return text.replace('T', ' ');
  }
  return '-';
}

function gcNameOf(row: JvmPauseRecord) {
  return pick(row as UnknownRecord, ['gcName', 'gc_name', 'gc', 'collectorName', 'collector', 'name', 'gcAction']);
}

function causeOf(row: JvmPauseRecord) {
  return pick(row as UnknownRecord, ['gcCause', 'gc_cause', 'cause', 'reason', 'gcReason', 'gc_reason', 'pauseReason']);
}

function pauseMsOf(row: JvmPauseRecord): number | null {
  return toNumber(
    pick(row as UnknownRecord, [
      'pauseMs',
      'pause_ms',
      'pauseMillis',
      'durationMs',
      'duration_ms',
      'stopTheWorldMs',
      'stwMs',
      'elapsedMs',
      'costMs',
      'gcPauseMs'
    ])
  );
}

function startTimeOf(row: JvmPauseRecord) {
  return pick(row as UnknownRecord, [
    'startTime',
    'start_time',
    'pauseTime',
    'pause_time',
    'occurTime',
    'occur_time',
    'createTime',
    'create_time',
    'time',
    'timestamp',
    'occurredAt',
    'at'
  ]);
}

function durationTagType(ms: number) {
  if (ms >= 1000) return 'error';
  if (ms >= 200) return 'warning';
  return 'info';
}

const columns: DataTableColumns<JvmPauseRecord> = [
  {
    title: 'GC 名称',
    key: 'gcName',
    width: 240,
    ellipsis: { tooltip: true },
    render: row => displayText(gcNameOf(row))
  },
  {
    title: '原因',
    key: 'gcCause',
    width: 320,
    ellipsis: { tooltip: true },
    render: row => displayText(causeOf(row))
  },
  {
    title: '停顿(ms)',
    key: 'pauseMs',
    width: 140,
    align: 'right',
    render: row => {
      const ms = pauseMsOf(row);
      if (ms === null) return '-';
      return h(NTag, { type: durationTagType(ms), size: 'small', bordered: false }, () => formatMsNumber(ms));
    }
  },
  {
    title: '发生时间',
    key: 'startTime',
    width: 200,
    align: 'center',
    ellipsis: { tooltip: true },
    render: row => displayTime(startTimeOf(row))
  }
];

/** 三项汇总：字段缺失一律显示 '-' */
const summaryCards = computed(() => {
  const record = asRecord(summary.value);
  const total = toNumber(pick(record, ['total', 'totalCount', 'total_count', 'count', 'size', 'pauseCount']));
  const maxMs = toNumber(
    pick(record, ['maxPauseMs', 'max_pause_ms', 'maxMs', 'max_ms', 'maxDurationMs', 'max', 'maxPause'])
  );
  const avgMs = toNumber(
    pick(record, ['avgPauseMs', 'avg_pause_ms', 'avgMs', 'avg_ms', 'averagePauseMs', 'averageMs', 'avg', 'average'])
  );
  return [
    { label: 'GC 停顿总数', value: total === null ? '-' : String(total) },
    { label: '最大停顿(ms)', value: maxMs === null ? '-' : formatMsNumber(maxMs) },
    { label: '平均停顿(ms)', value: avgMs === null ? '-' : formatMsNumber(avgMs) }
  ];
});

async function load() {
  loading.value = true;
  const range = { beginTime: props.beginTime ?? null, endTime: props.endTime ?? null };
  const [listRes, summaryRes] = await Promise.all([
    fetchJvmPauseList({ ...range, limit: DEFAULT_LIMIT }),
    fetchJvmPauseSummary(range)
  ]);
  loading.value = false;

  // 列表：契约是 R<List<...>>，同时容忍 rows/records/list/data 包一层的情况
  const listData: unknown = listRes.error ? null : listRes.data;
  if (Array.isArray(listData)) {
    rows.value = listData.filter(item => item !== null && typeof item === 'object') as JvmPauseRecord[];
  } else {
    const nested = pick(asRecord(listData), ['rows', 'records', 'list', 'data']);
    rows.value = Array.isArray(nested)
      ? (nested.filter(item => item !== null && typeof item === 'object') as JvmPauseRecord[])
      : [];
  }

  // 汇总：字段名未定稿，只保留原始对象，渲染时按候选字段读取，缺失显示 '-'
  const summaryRecord = summaryRes.error ? null : asRecord(summaryRes.data);
  summary.value = summaryRecord ? (summaryRecord as JvmPauseSummary) : null;
}

// 时间范围由父组件统一维护，变化即重新拉取（immediate 覆盖首次挂载）
watch(() => [props.beginTime, props.endTime], load, { immediate: true });
</script>

<template>
  <div class="flex flex-col gap-12px">
    <div class="flex flex-wrap items-center justify-between gap-8px">
      <div class="flex flex-wrap items-center gap-8px">
        <span class="font-medium">JVM 停顿（GC pause）</span>
        <span class="text-12px opacity-60">按时间范围统计的 STW 停顿，最多展示 {{ DEFAULT_LIMIT }} 条</span>
      </div>
      <NSpace>
        <NButton size="small" :loading="loading" @click="load">
          <Icon class="mr-4px" icon="material-symbols:refresh" />
          刷新
        </NButton>
      </NSpace>
    </div>

    <NSpin :show="loading">
      <NGrid :cols="appStore.isMobile ? 1 : 3" :x-gap="12">
        <NGridItem v-for="card in summaryCards" :key="card.label">
          <div class="summary-card">
            <NStatistic :label="card.label" :value="card.value" />
          </div>
        </NGridItem>
      </NGrid>
    </NSpin>

    <NDataTable
      :columns="columns"
      :data="rows"
      :loading="loading"
      :max-height="appStore.isMobile ? 420 : 520"
      :scroll-x="TABLE_SCROLL_X"
      size="small"
    />
  </div>
</template>

<style scoped>
.summary-card {
  padding: 8px 12px;
  border-radius: 8px;
  background-color: rgba(128, 128, 128, 0.06);
}
</style>
