<script setup lang="ts">
// 20261225-chenweihua：FE-W28-09 预警对标管理。
// 内部 / 外部对标方案筛选；差距表（本组织值 / 标杆值 / 差距 / 排名）；红榜 TOP3 与黑榜后 3。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { warnOpsApi } from '../api/warn-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { WarnBenchmarkRow } from '../demo/ext/warn-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditWarnBenchmark' });

const MODE_MAP: Record<string, string> = { INTERNAL: '内部对标', EXTERNAL: '外部对标' };
const MODE_OPTIONS = Object.entries(MODE_MAP).map(([value, label]) => ({ label, value }));
const BADGE_MAP: Record<string, string> = { RED: '红榜', BLACK: '黑榜', NONE: '—' };

const loading = ref(false);
const err = ref('');
const rows = ref<WarnBenchmarkRow[]>([]);
const red = ref<WarnBenchmarkRow[]>([]);
const black = ref<WarnBenchmarkRow[]>([]);

const query = reactive({
  keyword: '',
  mode: null as string | null
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, rb] = await Promise.all([
      warnOpsApi.benchmark.list({
        keyword: query.keyword.trim() || undefined,
        mode: query.mode || undefined,
        pageNum: 1,
        pageSize: 50
      }),
      warnOpsApi.benchmark.redBlack()
    ]);
    rows.value = page.rows || [];
    red.value = rb.red || [];
    black.value = rb.black || [];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    red.value = [];
    black.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  load();
}

function reset(): void {
  query.keyword = '';
  query.mode = null;
  load();
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 按当前筛选导出对标差距 CSV（最多 500 条） */
async function exportRows(): Promise<void> {
  try {
    const page = await warnOpsApi.benchmark.list({
      keyword: query.keyword.trim() || undefined,
      mode: query.mode || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的对标记录');
      return;
    }
    const lines = [
      ['编号', '对标方案', '对象单位', '类型', '指标', '本组织值', '标杆值', '单位', '差距', '排名', '总样本', '榜单']
        .map(csvCell)
        .join(','),
      ...list.map(r =>
        [
          r.code,
          r.name,
          r.orgName,
          MODE_MAP[r.mode] || r.mode,
          r.metricName,
          r.selfValue,
          r.benchmarkValue,
          r.unit,
          r.gap,
          r.rank,
          r.total,
          BADGE_MAP[r.badge] || r.badge
        ]
          .map(csvCell)
          .join(',')
      )
    ];
    const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `预警对标差距-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toastOk(`已导出 ${list.length} 条对标记录`);
  } catch (e) {
    toastError(e);
  }
}

const gapText = computed(() => (row: WarnBenchmarkRow): string => {
  const sign = row.gap > 0 ? '+' : '';
  return `${sign}${row.gap} ${row.unit}`;
});

function badgeTagType(badge: string): 'success' | 'error' | 'default' {
  if (badge === 'RED') return 'success';
  if (badge === 'BLACK') return 'error';
  return 'default';
}

const columns = [
  { title: '编号', key: 'code', width: 128, render: (r: WarnBenchmarkRow) => h('span', { class: 'mono' }, r.code) },
  {
    title: '对标方案 / 对象',
    key: 'name',
    minWidth: 200,
    render: (r: WarnBenchmarkRow) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'row-name' }, r.name),
        h('div', { class: 'sub-text' }, r.orgName)
      ])
  },
  { title: '指标', key: 'metricName', minWidth: 140 },
  {
    title: '本组织值',
    key: 'selfValue',
    width: 110,
    render: (r: WarnBenchmarkRow) => h('span', { class: 'num' }, `${r.selfValue} ${r.unit}`)
  },
  {
    title: '标杆值',
    key: 'benchmarkValue',
    width: 110,
    render: (r: WarnBenchmarkRow) => h('span', { class: 'num' }, `${r.benchmarkValue} ${r.unit}`)
  },
  {
    title: '差距',
    key: 'gap',
    width: 110,
    render: (r: WarnBenchmarkRow) => h('span', { class: ['num', { neg: r.gap < 0 }] }, gapText.value(r))
  },
  {
    title: '排名',
    key: 'rank',
    width: 80,
    render: (r: WarnBenchmarkRow) => h('span', { class: 'num' }, `${r.rank} / ${r.total}`)
  },
  {
    title: '榜单',
    key: 'badge',
    width: 80,
    render: (r: WarnBenchmarkRow) =>
      h(NTag, { size: 'tiny', bordered: false, type: badgeTagType(r.badge) }, () => BADGE_MAP[r.badge])
  }
];
</script>

<template>
  <AuditPage title="预警对标管理" desc="内部 / 外部预警指标对标：本组织值与标杆值差距、排名及红黑榜">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="方案 / 对象 / 指标"
          clearable
          class="f-keyword"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.mode"
          size="small"
          placeholder="对标类型"
          clearable
          class="f-mode"
          :options="MODE_OPTIONS"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
        <NButton size="small" ghost type="primary" @click="exportRows">导出 CSV</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="layout">
      <div class="card">
        <NSpin :show="loading">
          <NDataTable
            class="dt"
            :columns="columns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: WarnBenchmarkRow) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无对标方案" size="small" />
            </template>
          </NDataTable>
        </NSpin>
      </div>

      <div class="side">
        <div class="card">
          <div class="panel-head">
            <span class="panel-title">红榜 · TOP3</span>
            <span class="panel-hint">对标表现领先</span>
          </div>
          <div class="rank-list">
            <div v-for="(b, i) in red" :key="b.id" class="rank-item">
              <span class="rank-no">{{ i + 1 }}</span>
              <div class="rank-main">
                <div class="rank-name">{{ b.metricName }}</div>
                <div class="rank-meta">{{ b.orgName }} · {{ MODE_MAP[b.mode] }}</div>
              </div>
              <span class="rank-val">{{ gapText(b) }}</span>
            </div>
            <div v-if="!red.length"><NEmpty description="暂无红榜记录" size="small" /></div>
          </div>
        </div>

        <div class="card">
          <div class="panel-head">
            <span class="panel-title">黑榜 · 后 3</span>
            <span class="panel-hint">对标差距待改进</span>
          </div>
          <div class="rank-list">
            <div v-for="(b, i) in black" :key="b.id" class="rank-item">
              <span class="rank-no is-black">{{ black.length - i }}</span>
              <div class="rank-main">
                <div class="rank-name">{{ b.metricName }}</div>
                <div class="rank-meta">{{ b.orgName }} · {{ MODE_MAP[b.mode] }}</div>
              </div>
              <span class="rank-val">{{ gapText(b) }}</span>
            </div>
            <div v-if="!black.length"><NEmpty description="暂无黑榜记录" size="small" /></div>
          </div>
        </div>
      </div>
    </div>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.f-keyword {
  width: 220px;
}
.f-mode {
  width: 120px;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.side > .card {
  flex: 1 1 0;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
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
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.neg) {
  color: var(--pv-success);
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.row-name) {
  color: var(--pv-text);
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.rank-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rank-item {
  display: flex;
  align-items: center;
  gap: 12px;
}
.rank-no {
  flex: 0 0 24px;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  color: var(--pv-text);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.rank-no.is-black {
  background: var(--pv-error);
  color: #fff;
}
.rank-main {
  flex: 1;
  min-width: 0;
}
.rank-name {
  color: var(--pv-text);
  font-size: 12px;
}
.rank-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.rank-val {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
  white-space: nowrap;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
</style>
