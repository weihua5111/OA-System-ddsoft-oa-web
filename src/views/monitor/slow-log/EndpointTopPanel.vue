<script setup lang="ts">
/**
 * 按接口聚合面板
 * 数据来源：GET /monitor/slow/top（服务端固定按 count DESC, maxMs DESC 排序）
 *
 * 回答「同一时间范围内哪个接口最常慢」；点击某一行把 uri 作为 keyword
 * 抛给父组件，带入慢请求列表下钻。
 */
import { h, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton, NDataTable, NSpace, NTag } from 'naive-ui';
import type { SlowEndpointTopItem } from '@/service/api/monitor/slow';
import { fetchSlowLogTop } from '@/service/api/monitor/slow';
import { useAppStore } from '@/store/modules/app';

const props = defineProps<{
  beginTime?: string | null;
  endTime?: string | null;
}>();

const emit = defineEmits<{
  (e: 'drill', uri: string): void;
}>();

defineOptions({ name: 'SlowLogEndpointTopPanel' });

const appStore = useAppStore();

/** 契约默认 limit 10（上限 50） */
const DEFAULT_LIMIT = 10;
/** 所有列宽总和：固定表格布局下每列都显式给宽度，避免某列独吞剩余宽度 */
const TABLE_SCROLL_X = 1310;

const loading = ref(false);
const rows = ref<SlowEndpointTopItem[]>([]);

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function displayCount(value: unknown) {
  const num = toNumber(value);
  return num === null ? '-' : String(num);
}

function displayText(value: unknown) {
  if (value === null || value === undefined) return '-';
  const text = String(value).trim();
  return text ? text.replace('T', ' ') : '-';
}

function displayMs(value: unknown) {
  const num = toNumber(value);
  if (num === null) return '-';
  return `${Number.isInteger(num) ? num : num.toFixed(1)} ms`;
}

function durationTagType(ms: number | null) {
  if (ms === null) return 'default';
  if (ms >= 5000) return 'error';
  if (ms >= 3000) return 'warning';
  return 'info';
}

const columns: DataTableColumns<SlowEndpointTopItem> = [
  {
    title: '接口(uri)',
    key: 'uri',
    width: 300,
    ellipsis: { tooltip: true },
    render: row => displayText(row.uri)
  },
  {
    title: '命中方法(handler)',
    key: 'handler',
    width: 280,
    ellipsis: { tooltip: true },
    render: row => displayText(row.handler)
  },
  {
    title: '慢次数',
    key: 'count',
    width: 100,
    align: 'right',
    render: row => displayCount(row.count)
  },
  {
    title: '最慢(ms)',
    key: 'maxMs',
    width: 110,
    align: 'right',
    render: row => {
      const num = toNumber(row.maxMs);
      return h(NTag, { type: durationTagType(num), size: 'small', bordered: false }, () =>
        num === null ? '-' : `${num} ms`
      );
    }
  },
  {
    title: '平均(ms)',
    key: 'avgMs',
    width: 110,
    align: 'right',
    render: row => displayMs(row.avgMs)
  },
  {
    title: '平均SQL(ms)',
    key: 'avgSqlMs',
    width: 120,
    align: 'right',
    render: row => displayMs(row.avgSqlMs)
  },
  {
    title: '零SQL次数',
    key: 'noSqlCount',
    width: 120,
    align: 'right',
    render: row => displayCount(row.noSqlCount)
  },
  {
    title: '最近一次',
    key: 'lastTime',
    width: 170,
    align: 'center',
    ellipsis: { tooltip: true },
    render: row => displayText(row.lastTime)
  }
];

async function load() {
  loading.value = true;
  const { data: res, error } = await fetchSlowLogTop({
    beginTime: props.beginTime ?? null,
    endTime: props.endTime ?? null,
    limit: DEFAULT_LIMIT
  });
  loading.value = false;
  if (error || !res) {
    rows.value = [];
    return;
  }
  // 契约是 R<List<...>>，但后端未就绪/返回异常结构时不要抛错
  rows.value = Array.isArray(res) ? res : [];
}

function rowProps(row: SlowEndpointTopItem) {
  return {
    style: 'cursor: pointer;',
    title: '点击查看该接口的慢请求记录',
    onClick: () => {
      const uri = (row.uri ?? '').trim();
      if (uri) emit('drill', uri);
    }
  };
}

// 时间范围由父组件统一维护，变化即重新拉取（immediate 覆盖首次挂载）
watch(() => [props.beginTime, props.endTime], load, { immediate: true });
</script>

<template>
  <div class="flex flex-col gap-8px">
    <div class="flex flex-wrap items-center justify-between gap-8px">
      <div class="flex flex-wrap items-center gap-8px">
        <span class="font-medium">按接口聚合</span>
        <span class="text-12px opacity-60">
          按慢次数倒序（同次数按最慢耗时倒序），前 {{ DEFAULT_LIMIT }} 个接口；点击行可下钻到慢请求列表
        </span>
      </div>
      <NSpace>
        <NButton size="small" :loading="loading" @click="load">
          <Icon class="mr-4px" icon="material-symbols:refresh" />
          刷新
        </NButton>
      </NSpace>
    </div>

    <NDataTable
      :columns="columns"
      :data="rows"
      :loading="loading"
      :max-height="appStore.isMobile ? 420 : 520"
      :row-props="rowProps"
      :scroll-x="TABLE_SCROLL_X"
      size="small"
    />
  </div>
</template>
