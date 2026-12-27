<script setup lang="ts">
// 20261225-chenweihua：FE-W16-01 保证地图。
// 风险领域 × 三道防线覆盖矩阵：色点表示覆盖 / 部分 / 缺失；顶部覆盖率统计；年度 / 单位筛选；
// 点击单元格弹出详情抽屉（承担部门、检查频次、最近检查、说明）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { assuranceCoreApi } from '../api/assurance-core-ext-api';
import { errText } from '../feedback';
import type { MapDomain, MapLine, MapStatus } from '../demo/ext/assurance-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAssuranceMap' });

const LOAD_LINES: Array<{ key: MapLine; label: string; desc: string }> = [
  { key: 'FIRST', label: '第一道防线 · 业务条线', desc: '业务部门日常自查与复核' },
  { key: 'SECOND', label: '第二道防线 · 风控合规', desc: '风控、合规与职能监督' },
  { key: 'THIRD', label: '第三道防线 · 内部审计', desc: '独立审计与专项监督' }
];

const STATUS_MAP: Record<MapStatus, string> = { COVERED: '覆盖', PARTIAL: '部分覆盖', MISSING: '缺失' };
const STATUS_TAG: Record<MapStatus, 'success' | 'warning' | 'error'> = {
  COVERED: 'success',
  PARTIAL: 'warning',
  MISSING: 'error'
};

const loading = ref(false);
const err = ref('');
const allRows = ref<MapDomain[]>([]);

// 矩阵数据无年度维度，年度筛选不做展示；责任单位筛选在前端派生
const query = reactive({ org: null as string | null });

const orgOptions = computed(() => [...new Set(allRows.value.map(r => r.ownerOrg))].map(o => ({ label: o, value: o })));

const rows = computed(() =>
  query.org ? allRows.value.filter(r => r.ownerOrg === query.org) : allRows.value
);

// KPI 与当前筛选矩阵保持一致，避免静态统计与表格脱节
const stats = computed(() => {
  let covered = 0;
  let partial = 0;
  let missing = 0;
  rows.value.forEach(d => {
    (Object.keys(d.cells) as MapLine[]).forEach(line => {
      const s = d.cells[line].status;
      if (s === 'COVERED') covered += 1;
      else if (s === 'PARTIAL') partial += 1;
      else missing += 1;
    });
  });
  const total = covered + partial + missing;
  return {
    coverageRate: total ? Math.round((covered / total) * 100) : 0,
    partialCount: partial,
    missingCount: missing,
    totalCells: total
  };
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    allRows.value = await assuranceCoreApi.map.list();
  } catch (e) {
    err.value = errText(e);
    allRows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 单元格详情 ----------------

const detail = reactive({ show: false, domain: null as MapDomain | null, line: null as MapLine | null });

function openCell(domain: MapDomain, line: MapLine): void {
  detail.domain = domain;
  detail.line = line;
  detail.show = true;
}

const currentCell = computed(() => {
  if (!detail.domain || !detail.line) return null;
  return detail.domain.cells[detail.line];
});

const currentLineLabel = computed(() => LOAD_LINES.find(l => l.key === detail.line)?.label || '');

const mapColumns = [
  {
    title: '风险领域',
    key: 'name',
    width: 180,
    render: (r: MapDomain) =>
      h('div', {}, [h('div', { class: 'domain-name' }, r.name), h('div', { class: 'sub-text' }, `归口：${r.ownerOrg}`)])
  },
  ...LOAD_LINES.map(line => ({
    title: line.label,
    key: line.key,
    minWidth: 220,
    render: (r: MapDomain) => {
      const cell = r.cells[line.key];
      return h('button', { class: 'cell', type: 'button', onClick: () => openCell(r, line.key) }, [
        h('i', { class: ['dot', `dot-${STATUS_TAG[cell.status]}`] }),
        h('span', {}, STATUS_MAP[cell.status])
      ]);
    }
  }))
];
</script>

<template>
  <AuditPage
    title="保证地图"
    desc="三道防线在各风险领域的覆盖矩阵：色点表示覆盖程度，点击单元格查看承担部门、频次与最近检查"
  >
    <PageAiAdvice page-key="assurance/map" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.org"
          size="small"
          placeholder="责任单位"
          clearable
          :options="orgOptions"
          style="width: 200px"
        />
        <div class="legend">
          <span class="legend-item">
            <i class="dot dot-success" />
            覆盖
          </span>
          <span class="legend-item">
            <i class="dot dot-warning" />
            部分覆盖
          </span>
          <span class="legend-item">
            <i class="dot dot-error" />
            缺失
          </span>
        </div>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.coverageRate }}%</span>
        <span class="kpi-label">整体覆盖率</span>
        <span class="kpi-sub">覆盖单元格 / 全部 {{ stats.totalCells }} 个</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ rows.length }}</span>
        <span class="kpi-label">风险领域</span>
        <span class="kpi-sub">纳入矩阵评估的业务领域</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.partialCount }}</span>
        <span class="kpi-label">部分覆盖</span>
        <span class="kpi-sub">需补充监督程序或样本</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.missingCount }}</span>
        <span class="kpi-label">缺失覆盖</span>
        <span class="kpi-sub">需纳入后续监督计划</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="mapColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无保证地图数据" size="small" />
          </template>
        </NDataTable>
      </NSpin>
    </div>

    <NDrawer v-model:show="detail.show" :width="520" placement="right">
      <NDrawerContent v-if="detail.domain" :title="`${detail.domain.name} · ${currentLineLabel}`" closable>
        <template v-if="currentCell">
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.domain!.cells[detail.line!].status]">
              {{ STATUS_MAP[detail.domain!.cells[detail.line!].status] }}
            </NTag>
            <span>最近检查：{{ currentCell.lastCheck }}</span>
          </div>
          <div class="d-grid">
            <div>
              <label>承担部门</label>
              {{ currentCell.dept }}
            </div>
            <div>
              <label>检查频次</label>
              {{ currentCell.frequency }}
            </div>
            <div>
              <label>所属防线</label>
              {{ currentLineLabel }}
            </div>
          </div>
          <div class="d-block">
            <label>覆盖说明</label>
            <p>{{ currentCell.note }}</p>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-text-2);
}
.kpi-sub {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.legend {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-left: auto;
  font-size: 12px;
  color: var(--pv-muted);
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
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
.dt :deep(.domain-name) {
  font-size: 13px;
  color: var(--pv-text);
  font-weight: 600;
}
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.cell) {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  cursor: pointer;
}
.dt :deep(.cell:hover) {
  border-color: var(--pv-primary);
}
.dt :deep(.dot) {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.dt :deep(.dot-success) {
  background: var(--pv-success);
}
.dt :deep(.dot-warning) {
  background: var(--pv-warning);
}
.dt :deep(.dot-error) {
  background: var(--pv-error);
}
.domain-name {
  font-size: 13px;
  color: var(--pv-text);
  font-weight: 600;
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  cursor: pointer;
}
.cell:hover {
  border-color: var(--pv-primary);
}
.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.dot-success {
  background: var(--pv-success);
}
.dot-warning {
  background: var(--pv-warning);
}
.dot-error {
  background: var(--pv-error);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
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
</style>
