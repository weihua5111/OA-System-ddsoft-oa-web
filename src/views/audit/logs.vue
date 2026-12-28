<script setup lang="ts">
// 20261225-chenweihua：操作留痕（W1 治理页）。分页查看风险/控制/矩阵/分类的关键写操作审计流水。
// 接口：GET /audit/v1/dashboard/logs?pageNum&pageSize。
import { computed, h, onMounted, reactive, ref, watch } from 'vue';
import { NAlert, NButton, NDataTable, NDatePicker, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import { auditApi } from './api';
import { errText, toastError, toastOk } from './feedback';
import { downloadCsv, fileStamp } from './demo/ext/depth-C06';
import { LOG_MODULE_OPTIONS, fmtTime } from './constants';
import type { AuditOperationLog } from './types';
import PageAiAdvice from './components/PageAiAdvice.vue';
import GapBReadonlyBadge from './components/gap/gapB-ReadonlyBadge.vue';
import AuditFilterBar from './components/AuditFilterBar.vue';

const loading = ref(false);
const err = ref('');
// C06：审计日志天然只读（不提供新增/编辑/删除）；一次拉取大页全量后本地筛选/分页/导出，
// 不修改 C03 所属 ./api 与 demo/store.ts。
const allRows = ref<AuditOperationLog[]>([]);
const pageNum = ref(1);
const pageSize = ref(15);
const pageSizeOptions = [15, 30, 50, 100].map(v => ({ label: `${v} 条/页`, value: v }));
// 单次拉取上限与 auditApi.dashboard.logs(1, 9999) 对齐；达到上限时提示可能被服务端截断。
const FETCH_LIMIT = 9999;
const capped = computed(() => allRows.value.length >= FETCH_LIMIT);

const filters = reactive({
  module: 'ALL',
  keyword: '',
  dateRange: null as [number, number] | null
});

const modMap = computed(() => Object.fromEntries(LOG_MODULE_OPTIONS.map(o => [o.value, o.label])));
const moduleOptions = [
  { label: '全部模块', value: 'ALL' },
  ...LOG_MODULE_OPTIONS.map(o => ({ label: o.label, value: o.value }))
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await auditApi.dashboard.logs(1, FETCH_LIMIT);
    allRows.value = page.rows || [];
  } catch (e) {
    err.value = errText(e);
    allRows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const filteredRows = computed(() => {
  const kw = filters.keyword.trim().toLowerCase();
  const [from, to] = filters.dateRange || [];
  return allRows.value.filter(r => {
    if (filters.module !== 'ALL' && r.module !== filters.module) return false;
    if (
      kw &&
      !`${r.action} ${r.bizCode || ''} ${r.summary || ''} ${r.operatorName || ''} ${r.operator || ''}`
        .toLowerCase()
        .includes(kw)
    )
      return false;
    if (from || to) {
      const t = new Date(r.createdAt).getTime();
      if (Number.isNaN(t)) return false;
      if (from && t < from) return false;
      if (to && t > to + 86400000 - 1) return false;
    }
    return true;
  });
});

const total = computed(() => filteredRows.value.length);
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)));
const pagedRows = computed(() => {
  const start = (pageNum.value - 1) * pageSize.value;
  return filteredRows.value.slice(start, start + pageSize.value);
});

watch(
  () => [filters.module, filters.keyword, filters.dateRange],
  () => {
    pageNum.value = 1;
  }
);

watch(pageSize, () => {
  pageNum.value = 1;
});

function resetFilters(): void {
  filters.module = 'ALL';
  filters.keyword = '';
  filters.dateRange = null;
  pageNum.value = 1;
}

function exportCsv(): void {
  if (!filteredRows.value.length) {
    toastError('当前筛选条件下无日志可导出');
    return;
  }
  downloadCsv(
    `审计操作留痕-${fileStamp()}.csv`,
    ['时间', '模块', '动作', '业务对象', '摘要', '操作人'],
    filteredRows.value.map(r => [
      fmtTime(r.createdAt),
      modMap.value[r.module] || r.module,
      r.action,
      r.bizCode || '',
      r.summary || '',
      r.operatorName || r.operator || ''
    ])
  );
  toastOk(`已按当前筛选导出 ${filteredRows.value.length} 条日志（CSV，全量非当前页）`);
}

function modType(m: string): 'error' | 'success' | 'info' | 'warning' | 'default' {
  if (m === 'RISK') return 'error';
  if (m === 'CONTROL') return 'success';
  if (m === 'RCM') return 'info';
  if (m === 'CATEGORY') return 'warning';
  return 'default';
}

const columns = [
  {
    title: '时间',
    key: 'createdAt',
    width: 150,
    render: (r: AuditOperationLog) => h('span', { class: 'mono' }, fmtTime(r.createdAt))
  },
  {
    title: '模块',
    key: 'module',
    width: 90,
    render: (r: AuditOperationLog) =>
      h(NTag, { size: 'small', bordered: false, type: modType(r.module) }, () => modMap.value[r.module] || r.module)
  },
  { title: '动作', key: 'action', width: 110 },
  {
    title: '业务对象',
    key: 'bizCode',
    width: 150,
    render: (r: AuditOperationLog) => h('span', { class: 'mono' }, r.bizCode || '-')
  },
  {
    title: '摘要',
    key: 'summary',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: (r: AuditOperationLog) => r.summary || '-'
  },
  {
    title: '操作人',
    key: 'operatorName',
    width: 110,
    render: (r: AuditOperationLog) => r.operatorName || r.operator || '-'
  }
];
</script>

<template>
  <AuditPage
    title="操作留痕"
    desc="风险 / 评估 / 控制 / 矩阵 / 分类的写操作流水，按时间倒序；演示态一次加载最多 9999 条后本地筛选分页"
  >
    <PageAiAdvice page-key="logs" />
    <template #actions>
      <GapBReadonlyBadge
        reason="操作留痕为系统审计流水，本页仅支持检索、筛选、分页与导出，不提供新增、编辑、删除；页面无提交、关闭、作废等状态变更动作，因此无二次确认场景。"
      />
      <NButton size="small" @click="exportCsv">导出当前筛选（CSV）</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NAlert v-if="capped && !err" type="warning" :show-icon="true" class="cap-alert" :bordered="false">
      已加载 {{ FETCH_LIMIT }} 条上限数据，当前本地筛选/分页/导出仅覆盖已加载范围；若后端日志总数超过 9999
      条，需待审计日志查询接口上线后改为服务端分页与筛选，导出才能覆盖全量。
    </NAlert>

    <div class="card">
      <AuditFilterBar>
        <NSelect v-model:value="filters.module" size="small" :options="moduleOptions" class="f-module" />
        <NInput
          v-model:value="filters.keyword"
          size="small"
          clearable
          class="f-kw"
          placeholder="动作 / 业务对象 / 摘要 / 操作人"
        />
        <NDatePicker
          v-model:value="filters.dateRange"
          type="daterange"
          size="small"
          clearable
          class="f-date"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
        />
        <NButton size="small" @click="resetFilters">重置</NButton>
        <span class="f-hint">审计日志为只读流水，不提供新增/编辑/删除；筛选与导出基于已加载全量（最多 9999 条）</span>
      </AuditFilterBar>
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="pagedRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: AuditOperationLog) => r.id"
        >
          <template #empty>
            <NEmpty :description="allRows.length ? '当前筛选条件下暂无日志' : '暂无操作记录'" size="small" />
          </template>
        </NDataTable>
      </NSpin>
      <div class="pager">
        <span class="pager-text">筛选结果 {{ total }} 条（已加载 {{ allRows.length }} 条）</span>
        <NSelect v-model:value="pageSize" size="tiny" :options="pageSizeOptions" class="pager-size" />
        <NButton size="tiny" :disabled="pageNum <= 1" @click="pageNum -= 1">上一页</NButton>
        <span class="pager-cur">{{ pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="pageNum >= pageCount" @click="pageNum += 1">下一页</NButton>
      </div>
    </div>
  </AuditPage>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.pager-size {
  width: 104px;
}
.cap-alert {
  margin-bottom: 2px;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.filters {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.f-module {
  width: 132px;
}
.f-kw {
  width: 240px;
}
.f-date {
  width: 260px;
}
.f-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
</style>
