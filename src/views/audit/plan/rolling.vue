<script setup lang="ts">
// 20261225-chenweihua：FE-W02-08 三年滚动计划。
// 对象 × 年度（2026/2027/2028）覆盖状态热力格矩阵 + 图例；三年覆盖率 / 必审覆盖卡片；
// 单元格点击循环切换状态（未排期 → 已排期 → 已覆盖 → 超期未审）。
import { computed, defineOptions, h, onMounted, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { planningApi } from '../api/planning-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { OBJ_CATEGORY_MAP } from '../demo/ext/planning-ext';
import type { RollingCell, RollingSummary } from '../demo/ext/planning-ext';

defineOptions({ name: 'AuditPlanRolling' });

const YEARS = ['2026', '2027', '2028'];

const CELL_MAP: Record<RollingCell, { label: string; cls: string }> = {
  NONE: { label: '未排期', cls: 'cell-none' },
  PLANNED: { label: '已排期', cls: 'cell-planned' },
  COVERED: { label: '已覆盖', cls: 'cell-covered' },
  OVERDUE: { label: '超期未审', cls: 'cell-overdue' }
};

const loading = ref(false);
const err = ref('');
const rows = ref<
  Array<{
    objectId: string;
    objectName: string;
    category: keyof typeof OBJ_CATEGORY_MAP;
    required: boolean;
    riskScore: number;
    cells: Record<string, RollingCell>;
  }>
>([]);
const summary = ref<RollingSummary>({ threeYear: 0, required: 0, requiredCovered: 0, coverageRate: 0 });

const legend = computed(() => (Object.keys(CELL_MAP) as RollingCell[]).map(k => ({ key: k, ...CELL_MAP[k] })));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [r, s] = await Promise.all([planningApi.rolling.rows(), planningApi.rolling.summary()]);
    rows.value = r;
    summary.value = s;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function toggle(objectId: string, year: string): Promise<void> {
  try {
    await planningApi.rolling.toggle(objectId, year);
    toastOk('状态已切换');
    await load();
  } catch (e) {
    toastError(e);
  }
}

type RollingRow = (typeof rows)['value'][number];

const columns = [
  {
    title: '审计对象',
    key: 'objectName',
    minWidth: 200,
    render: (r: RollingRow) =>
      h('div', [
        h('div', { class: 'obj-name' }, r.objectName),
        h('div', { class: 'sub-text' }, `风险分 ${r.riskScore}`)
      ])
  },
  { title: '类别', key: 'category', width: 90, render: (r: RollingRow) => OBJ_CATEGORY_MAP[r.category] },
  {
    title: '属性',
    key: 'required',
    width: 80,
    render: (r: RollingRow) =>
      r.required
        ? h(NTag, { size: 'tiny', bordered: false, type: 'warning' }, () => '必审')
        : h('span', { class: 'empty-inline' }, '常规')
  },
  ...YEARS.map(y => ({
    title: y,
    key: `year_${y}`,
    width: 130,
    render: (r: RollingRow) => {
      const cell = r.cells[y] || 'NONE';
      const meta = CELL_MAP[cell];
      return h(
        'button',
        {
          type: 'button',
          class: ['cell', meta.cls],
          title: `点击切换：${meta.label}`,
          onClick: () => toggle(r.objectId, y)
        },
        () => meta.label
      );
    }
  }))
];
</script>

<template>
  <AuditPage
    title="三年滚动计划"
    desc="审计对象在 2026–2028 三年的排期与覆盖安排；点击单元格切换状态，支撑年度计划接续编排"
  >
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <section class="kpi-row">
        <div class="kpi">
          <div class="kpi-label">三年覆盖率</div>
          <div class="kpi-value">
            {{ summary.coverageRate }}
            <small>%</small>
          </div>
          <div class="kpi-sub">已排期 / 已覆盖 {{ summary.threeYear }} 项</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">必审对象覆盖</div>
          <div class="kpi-value">
            {{ summary.requiredCovered }}
            <small>/ {{ summary.required }}</small>
          </div>
          <div class="kpi-sub">三年内须完成必审覆盖</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">对象总数</div>
          <div class="kpi-value">{{ rows.length }}</div>
          <div class="kpi-sub">覆盖度热力格见下方矩阵</div>
        </div>
      </section>

      <PanelCard title="覆盖状态矩阵" extra="点击单元格循环切换状态">
        <div class="legend">
          <span v-for="l in legend" :key="l.key" class="legend-item">
            <span class="legend-swatch" :class="l.cls" />
            {{ l.label }}
          </span>
        </div>
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="760"
          :row-key="(r: RollingRow) => r.objectId"
        >
          <template #empty>
            <NEmpty description="暂无滚动计划对象" size="small" />
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  min-width: 0;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-value {
  margin-top: 6px;
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-value small {
  font-size: 14px;
  font-weight: 500;
  color: var(--pv-muted);
}
.kpi-sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.legend-swatch {
  width: 12px;
  height: 12px;
  border-radius: var(--pv-radius-sm);
  display: inline-block;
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
.dt :deep(.obj-name),
.obj-name {
  color: var(--pv-text);
}
.dt :deep(.sub-text),
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.empty-inline),
.empty-inline {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.cell) {
  width: 100%;
  height: 30px;
  border: 1px solid transparent;
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}
.dt :deep(.cell-none),
.cell-none {
  background: var(--pv-fill);
  color: var(--pv-muted);
}
.dt :deep(.cell-planned),
.cell-planned {
  background: rgb(var(--primary-color) / 0.16);
  color: var(--pv-primary);
}
.dt :deep(.cell-covered),
.cell-covered {
  background: rgb(var(--success-color) / 0.16);
  color: rgb(var(--success-color));
}
.dt :deep(.cell-overdue),
.cell-overdue {
  background: rgb(var(--error-color) / 0.14);
  color: var(--pv-error);
}
.dt :deep(.cell:hover) {
  border-color: var(--pv-primary);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
</style>
