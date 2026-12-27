<script setup lang="ts">
// 20261225-chenweihua：FE-W20-02 指标穿透（指标列表 + 下级单位值对比下钻 + 异常线索台账）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { penCoreApi } from '../api/pen-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { CLUE_LEVEL_MAP, METRIC_CATEGORY_MAP, TRACE_STATUS_MAP } from '../demo/ext/pen-core';
import type { ClueLevel, MetricCategory, PenClue, PenMetric, PenMetricUnit } from '../demo/ext/pen-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditPenMetric' });

const loading = ref(false);
const err = ref('');
const all = ref<PenMetric[]>([]);
const clues = ref<PenClue[]>([]);
const allClues = ref<PenClue[]>([]);
const clueTotal = ref(0);
const selectedId = ref('');
const selected = ref<PenMetric | null>(null);
const detailLoading = ref(false);
const drillLoading = ref(false);
const query = reactive({
  category: null as MetricCategory | null,
  keyword: '',
  unit: null as string | null,
  pageNum: 1,
  pageSize: 8
});

const CATEGORY_OPTIONS = (Object.keys(METRIC_CATEGORY_MAP) as MetricCategory[]).map(k => ({
  label: METRIC_CATEGORY_MAP[k],
  value: k
}));

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return all.value.filter(m => {
    if (query.category && m.category !== query.category) return false;
    if (text && !m.name.toLowerCase().includes(text) && !m.code.toLowerCase().includes(text)) return false;
    return true;
  });
});

const rows = computed(() => filtered.value.slice((query.pageNum - 1) * query.pageSize, query.pageNum * query.pageSize));

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const cluePageCount = computed(() => Math.max(1, Math.ceil(clueTotal.value / query.pageSize)));

const kpi = computed(() => {
  const abnormal = all.value.reduce((s, m) => s + m.units.filter(u => u.abnormal).length, 0);
  const high = allClues.value.filter(c => c.level === 'HIGH').length;
  return { metrics: all.value.length, abnormal, high };
});

function levelTagType(l: ClueLevel): 'error' | 'warning' | 'default' {
  if (l === 'HIGH') return 'error';
  if (l === 'MID') return 'warning';
  return 'default';
}

function statusTagType(s: PenClue['status']): 'warning' | 'info' | 'success' | 'default' {
  if (s === 'PENDING') return 'warning';
  if (s === 'CHECKING') return 'info';
  if (s === 'RECTIFIED') return 'success';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await penCoreApi.metric.page({ pageNum: 1, pageSize: 500 });
    all.value = page.rows;
    if (!selectedId.value && rows.value.length) await selectMetric(rows.value[0].id);
    await Promise.all([loadClues(), loadAllClues()]);
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

async function loadClues(): Promise<void> {
  try {
    const page = await penCoreApi.metric.cluePage({ pageNum: query.pageNum, pageSize: query.pageSize });
    clues.value = page.rows;
    clueTotal.value = page.total;
  } catch (e) {
    err.value = errText(e);
  }
}

/** KPI 与导出使用全量线索，避免仅统计当前分页 */
async function loadAllClues(): Promise<void> {
  try {
    const page = await penCoreApi.metric.cluePage({ pageNum: 1, pageSize: 500 });
    allClues.value = page.rows || [];
  } catch (e) {
    toastError(e);
  }
}

async function selectMetric(id: string): Promise<void> {
  selectedId.value = id;
  drillLoading.value = true;
  try {
    selected.value = await penCoreApi.metric.detail(id);
  } catch (e) {
    toastError(e);
  } finally {
    drillLoading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.category = null;
  query.keyword = '';
  query.unit = null;
  query.pageNum = 1;
  load();
}

const drawer = reactive({ show: false, item: null as PenMetric | null });

async function openDrawer(item: PenMetric): Promise<void> {
  detailLoading.value = true;
  try {
    drawer.item = await penCoreApi.metric.detail(item.id);
    drawer.show = true;
  } catch (e) {
    toastError(e);
  } finally {
    detailLoading.value = false;
  }
}

const unitOptions = computed(() => {
  const set = new Set<string>();
  all.value.forEach(m => m.units.forEach(u => set.add(u.orgName)));
  return [...set].map(v => ({ label: v, value: v }));
});

const drillUnits = computed<PenMetricUnit[]>(() => {
  if (!selected.value) return [];
  const list = selected.value.units;
  return query.unit ? list.filter(u => u.orgName === query.unit) : list;
});

function barWidthPct(actual: number, target: number): number {
  if (!target || target <= 0) return actual > 0 ? 100 : 0;
  return Math.min(100, Math.max(0, (actual / target) * 100));
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出当前筛选的指标穿透台账 CSV（含下级单位值） */
function exportMetrics(): void {
  const list = filtered.value;
  if (!list.length) {
    toastError('当前筛选结果为空，无可导出指标');
    return;
  }
  const lines = [
    ['指标编号', '指标名称', '类别', '口径', '目标值', '单位', '负责人', '下级单位数', '异常单位数']
      .map(csvCell)
      .join(','),
    ...list.map(m =>
      [
        m.code,
        m.name,
        METRIC_CATEGORY_MAP[m.category],
        m.caliber,
        m.targetValue,
        m.unit,
        m.ownerName,
        m.units.length,
        m.units.filter(u => u.abnormal).length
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
  a.download = `指标穿透台账-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${list.length} 项指标`);
}

/** 导出全量异常线索 CSV */
function exportClues(): void {
  if (!allClues.value.length) {
    toastError('暂无异常线索可导出');
    return;
  }
  const metricName = (id: string): string => all.value.find(m => m.id === id)?.name || id;
  const lines = [
    ['线索编号', '所属指标', '下级单位', '实际值', '阈值', '等级', '状态', '日期'].map(csvCell).join(','),
    ...allClues.value.map(c =>
      [
        c.id,
        metricName(c.metricId),
        c.orgName,
        c.actual,
        c.threshold,
        CLUE_LEVEL_MAP[c.level],
        TRACE_STATUS_MAP[c.status],
        c.at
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
  a.download = `穿透异常线索-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${allClues.value.length} 条异常线索`);
}

const metricColumns = [
  {
    title: '指标名称',
    key: 'name',
    minWidth: 200,
    render: (m: PenMetric) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => selectMetric(m.id) }, () => m.name),
        h('div', { class: 'sub-text' }, m.code)
      ])
  },
  { title: '口径', key: 'caliber', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '类别',
    key: 'category',
    width: 100,
    render: (m: PenMetric) =>
      h(NTag, { size: 'tiny', bordered: false, type: 'info' }, () => METRIC_CATEGORY_MAP[m.category])
  },
  {
    title: '目标值',
    key: 'targetValue',
    width: 110,
    align: 'right' as const,
    render: (m: PenMetric) => h('span', { class: 'num' }, `${m.targetValue}${m.unit}`)
  },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (m: PenMetric) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => selectMetric(m.id) }, () => '下钻'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDrawer(m) }, () => '详情')
      ])
  }
];

const clueColumns = [
  { title: '编号', key: 'id', width: 130, render: (c: PenClue) => h('span', { class: 'mono' }, c.id) },
  {
    title: '所属指标',
    key: 'metricId',
    minWidth: 160,
    render: (c: PenClue) => rows.value.find(m => m.id === c.metricId)?.name || c.metricId
  },
  { title: '下级单位', key: 'orgName', width: 140 },
  {
    title: '实际值',
    key: 'actual',
    width: 100,
    align: 'right' as const,
    render: (c: PenClue) => h('span', { class: ['num', { bad: c.level === 'HIGH' }] }, String(c.actual))
  },
  {
    title: '阈值',
    key: 'threshold',
    width: 90,
    align: 'right' as const,
    render: (c: PenClue) => h('span', { class: 'num' }, String(c.threshold))
  },
  {
    title: '等级',
    key: 'level',
    width: 80,
    render: (c: PenClue) =>
      h(NTag, { size: 'tiny', bordered: false, type: levelTagType(c.level) }, () => CLUE_LEVEL_MAP[c.level])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (c: PenClue) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(c.status) }, () => TRACE_STATUS_MAP[c.status])
  },
  { title: '日期', key: 'at', width: 110 }
];

function metricRowClass(m: PenMetric): string {
  return selectedId.value === m.id ? 'on' : '';
}

onMounted(load);
</script>

<template>
  <AuditPage title="指标穿透" desc="穿透指标口径、目标值与下级单位实际值对比，异常值标红并联动异常线索台账">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.category"
          size="small"
          clearable
          class="f-category"
          placeholder="指标类别"
          :options="CATEGORY_OPTIONS"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          class="f-keyword"
          placeholder="指标名称 / 编号"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <NSpin :show="loading">
      <div class="kpi">
        <div class="stat-card">
          <span class="stat-num">{{ kpi.metrics }}</span>
          <span class="stat-label">穿透指标</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.abnormal }}</span>
          <span class="stat-label">异常单位值</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.high }}</span>
          <span class="stat-label">高等级线索</span>
        </div>
      </div>

      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div class="layout">
        <PanelCard title="穿透指标列表">
          <template #extra>
            <span class="pc-note">共 {{ filtered.length }} 条</span>
            <NButton size="tiny" ghost type="primary" @click="exportMetrics">导出 CSV</NButton>
          </template>
          <NDataTable
            class="dt"
            :columns="metricColumns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: PenMetric) => r.id"
            :row-class-name="metricRowClass"
          >
            <template #empty>
              <NEmpty description="暂无穿透指标" size="small" />
            </template>
          </NDataTable>
          <div class="pager">
            <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页 · 共 {{ filtered.length }} 条</span>
            <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
            <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
          </div>
        </PanelCard>

        <PanelCard v-if="selected" :title="`下钻：${selected.name}`">
          <template #extra>
            <span class="pc-note">目标值 {{ selected.targetValue }}{{ selected.unit }}</span>
          </template>
          <NSpin :show="drillLoading">
            <AuditFilterBar>
              <NSelect
                v-model:value="query.unit"
                size="small"
                clearable
                class="f-unit"
                placeholder="下级单位"
                :options="unitOptions"
              />
            </AuditFilterBar>
            <div v-for="u in drillUnits" :key="u.orgName" class="bar-item">
              <div class="bar-line">
                <span class="bar-org">{{ u.orgName }}</span>
                <span class="bar-val" :class="{ bad: u.abnormal }">{{ u.actual }}{{ selected.unit }}</span>
              </div>
              <div class="bar-track">
                <div
                  class="bar-fill"
                  :class="{ bad: u.abnormal }"
                  :style="{ width: `${barWidthPct(u.actual, selected.targetValue)}%` }"
                />
              </div>
              <div class="bar-note">目标值 {{ selected.targetValue }}{{ selected.unit }}</div>
            </div>
            <NEmpty v-if="!drillUnits.length" description="该指标暂无下级单位数据" size="small" />
          </NSpin>
        </PanelCard>
      </div>

      <PanelCard title="异常线索台账">
        <template #extra>
          <span class="pc-note">共 {{ clueTotal }} 条</span>
          <NButton size="tiny" ghost type="primary" @click="exportClues">导出线索 CSV</NButton>
        </template>
        <NDataTable
          class="dt"
          :columns="clueColumns"
          :data="clues"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: PenClue) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无异常线索" size="small" />
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">第 {{ query.pageNum }} / {{ cluePageCount }} 页 · 共 {{ clueTotal }} 条</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), loadClues())">
            上一页
          </NButton>
          <NButton size="tiny" :disabled="query.pageNum >= cluePageCount" @click="((query.pageNum += 1), loadClues())">
            下一页
          </NButton>
        </div>
      </PanelCard>

      <NDrawer v-model:show="drawer.show" :width="560" placement="right">
        <NDrawerContent v-if="drawer.item" :title="drawer.item.name" closable>
          <NSpin :show="detailLoading">
            <div class="d-grid">
              <div>
                <label>编号</label>
                {{ drawer.item.code }}
              </div>
              <div>
                <label>类别</label>
                {{ METRIC_CATEGORY_MAP[drawer.item.category] }}
              </div>
              <div>
                <label>目标值</label>
                {{ drawer.item.targetValue }}{{ drawer.item.unit }}
              </div>
              <div>
                <label>负责人</label>
                {{ drawer.item.ownerName }}
              </div>
              <div>
                <label>更新时间</label>
                {{ drawer.item.updatedAt }}
              </div>
            </div>
            <div class="d-block">
              <label>指标口径</label>
              <p>{{ drawer.item.caliber }}</p>
            </div>
            <div class="d-block">
              <label>下级单位实际值</label>
              <div v-if="drawer.item.units.length">
                <div v-for="u in drawer.item.units" :key="u.orgName" class="clue-row">
                  <span>{{ u.orgName }}</span>
                  <span class="num" :class="{ bad: u.abnormal }">{{ u.actual }}{{ drawer.item.unit }}</span>
                </div>
              </div>
              <NEmpty v-else description="暂无下级单位数据" size="small" />
            </div>
          </NSpin>
        </NDrawerContent>
      </NDrawer>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.kpi {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.f-category {
  width: 150px;
}
.f-keyword {
  width: 200px;
}
.f-unit {
  width: 180px;
}
.pc-note {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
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
.dt :deep(.n-data-table-tr.on .n-data-table-td) {
  background: var(--pv-primary-soft);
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
.bad {
  color: var(--pv-error);
  font-weight: 600;
}
.dt :deep(.bad) {
  color: var(--pv-error);
  font-weight: 600;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.bar-item {
  margin-bottom: 12px;
}
.bar-line {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  margin-bottom: 4px;
}
.bar-org {
  color: var(--pv-text);
}
.bar-val {
  font-variant-numeric: tabular-nums;
}
.bar-track {
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color));
}
.bar-fill.bad {
  background: var(--pv-error);
}
.bar-note {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 4px 0 12px;
  font-size: 12px;
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.clue-row {
  display: flex;
  justify-content: space-between;
  padding: 6px 0;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-text-2);
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
