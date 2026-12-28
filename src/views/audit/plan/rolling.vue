<script setup lang="ts">
// 20261225-chenweihua：FE-W02-08 三年滚动计划。
// 对象 × 年度（2026/2027/2028）覆盖状态热力格矩阵 + 图例；三年覆盖率 / 必审覆盖卡片；
// 单元格点击循环切换状态（未排期 → 已排期 → 已覆盖 → 超期未审）。
import { computed, defineOptions, h, onMounted, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NPopconfirm, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { planningApi } from '../api/planning-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { OBJ_CATEGORY_MAP } from '../demo/ext/planning-ext';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import GapAFormModal from '../components/gap/GapAFormModal.vue';
import { gapAId, useGapAForm } from '../components/gap/gapA-kit';
import type { ObjCategory, RollingCell, RollingSummary } from '../demo/ext/planning-ext';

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
    // 类型适配：后台态声明 category 为 string，视图层按 ObjCategory 收口；cells 缺失时兜底为空表，运行时数据不变。
    rows.value = r.map(item => ({
      objectId: item.objectId,
      objectName: item.objectName,
      category: item.category as ObjCategory,
      required: item.required,
      riskScore: item.riskScore,
      cells: item.cells || {}
    }));
    summary.value = s;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// 演示态会话级流转留痕（后端 rolling 仅切换状态，无轨迹字段）
interface RollingTrail {
  time: string;
  objectName: string;
  year: string;
  from: string;
  to: string;
  actor: string;
}
const trail = ref<RollingTrail[]>([]);
const trailShow = ref(false);
const busyKeys = ref<Set<string>>(new Set());

function nowText(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function nextCell(cell: RollingCell): RollingCell {
  const cycle: RollingCell[] = ['NONE', 'PLANNED', 'COVERED', 'OVERDUE'];
  return cycle[(cycle.indexOf(cell) + 1) % cycle.length];
}

async function toggle(row: RollingRow, year: string, from: RollingCell): Promise<void> {
  const key = `${row.objectId}-${year}`;
  if (busyKeys.value.has(key)) return;
  busyKeys.value.add(key);
  try {
    await planningApi.rolling.toggle(row.objectId, year);
    const to = nextCell(from);
    trail.value.unshift({
      time: nowText(),
      objectName: row.objectName,
      year,
      from: CELL_MAP[from].label,
      to: CELL_MAP[to].label,
      actor: '当前审计人员'
    });
    toastOk(`「${row.objectName}」${year} 年状态已更新为${CELL_MAP[to].label}，并记录流转轨迹`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    busyKeys.value.delete(key);
  }
}

type RollingRow = (typeof rows)['value'][number];

// 20261227 L2-A：滚动计划对象行的新增/编辑/删除演示内存态（单元格流转与后端 toggle 逻辑不变，刷新复位）
const rollingCategoryOptions = (Object.keys(OBJ_CATEGORY_MAP) as ObjCategory[]).map(k => ({
  label: OBJ_CATEGORY_MAP[k],
  value: k
}));
const {
  selectedId: gapASelectedId,
  show: gapAShow,
  editingId: gapAEditingId,
  model: gapAModel,
  fields: gapAFields,
  rowOptions: gapAOptions,
  openCreate: openGapACreate,
  openEdit: openGapAEdit,
  submit: submitGapA,
  removeSelected: removeGapA
} = useGapAForm<RollingRow>(rows, {
  label: '滚动计划对象',
  idPrefix: 'PLAN-OBJ',
  fields: [
    { key: 'objectName', label: '审计对象名称', required: true, span: true, placeholder: '请输入被审计对象名称' },
    { key: 'category', label: '对象类别', type: 'select', options: rollingCategoryOptions },
    {
      key: 'required',
      label: '是否必审',
      type: 'select',
      options: [
        { label: '必审', value: 'true' },
        { label: '非必审', value: 'false' }
      ]
    },
    { key: 'riskScore', label: '风险评分（0-100）', type: 'number', min: 0, max: 100 }
  ],
  optionLabel: row => row.objectName,
  toForm: row => ({
    objectName: row.objectName,
    category: row.category,
    required: row.required ? 'true' : 'false',
    riskScore: row.riskScore
  }),
  build: values =>
    ({
      objectId: gapAId('PLAN-OBJ'),
      objectName: String(values.objectName ?? ''),
      category: (values.category as ObjCategory) || 'UNIT',
      required: values.required === 'true',
      riskScore: Number(values.riskScore ?? 0),
      cells: {}
    }) as RollingRow,
  toPatch: values => ({
    objectName: String(values.objectName ?? ''),
    category: (values.category as ObjCategory) || 'UNIT',
    required: values.required === 'true',
    riskScore: Number(values.riskScore ?? 0)
  })
});

function exportCsv(): void {
  if (!rows.value.length) {
    toastError('暂无滚动计划数据可导出');
    return;
  }
  downloadCsv(
    '三年滚动计划矩阵.csv',
    ['审计对象', '类别', '是否必审', '风险分', ...YEARS.map(y => `${y} 年状态`)],
    rows.value.map(r => [
      r.objectName,
      OBJ_CATEGORY_MAP[r.category],
      r.required ? '是' : '否',
      r.riskScore,
      ...YEARS.map(y => CELL_MAP[r.cells[y] || 'NONE'].label)
    ])
  );
  toastOk(`已导出 ${rows.value.length} 个对象的三年覆盖矩阵（CSV）`);
}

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
      const next = CELL_MAP[nextCell(cell)];
      const key = `${r.objectId}-${y}`;
      const btn = h(
        'button',
        {
          type: 'button',
          class: ['cell', meta.cls],
          title: `点击切换：${meta.label} → ${next.label}`,
          disabled: busyKeys.value.has(key)
        },
        () => (busyKeys.value.has(key) ? '更新中…' : meta.label)
      );
      return h(
        NPopconfirm,
        { onPositiveClick: () => toggle(r, y, cell) },
        {
          trigger: () => btn,
          default: () => `确认将「${r.objectName}」${y} 年状态由「${meta.label}」切换为「${next.label}」？`
        }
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
    <AiAdvice :advice="c04Advice('plan/rolling')" page-key="plan/rolling" />
    <template #actions>
      <NButton size="small" @click="trailShow = true">流转记录（{{ trail.length }}）</NButton>
      <NButton size="small" :disabled="!rows.length" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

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

    <NDrawer v-model:show="trailShow" :width="460">
      <NDrawerContent title="滚动计划流转记录" closable>
        <NEmpty v-if="!trail.length" description="本次会话暂无状态切换记录" size="small" />
        <ul v-else class="trail-list">
          <li v-for="(t, i) in trail" :key="i">
            <div class="trail-head">
              <span class="mono">{{ t.time }}</span>
              <span>{{ t.objectName }} · {{ t.year }}</span>
            </div>
            <div class="trail-body">
              <NTag size="tiny" :bordered="false">{{ t.from }}</NTag>
              <span class="arrow">→</span>
              <NTag size="tiny" type="info" :bordered="false">{{ t.to }}</NTag>
              <span class="sub-text">{{ t.actor }}</span>
            </div>
          </li>
        </ul>
      </NDrawerContent>
    </NDrawer>
    <!-- 20261227 L2-A：计划对象台账维护（演示内存态，刷新复位；矩阵单元格点击流转保持原逻辑） -->
    <GapAToolbar
      v-model:selected-id="gapASelectedId"
      label="滚动计划对象"
      :options="gapAOptions"
      create-text="新增计划对象"
      edit-text="编辑对象"
      delete-text="删除对象"
      confirm-text="确认删除选中的滚动计划对象行？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有计划数据与流转轨迹。"
      @create="openGapACreate"
      @edit="openGapAEdit"
      @delete="removeGapA"
    />
    <GapAFormModal
      v-model:show="gapAShow"
      :title="gapAEditingId ? '编辑滚动计划对象' : '新增滚动计划对象'"
      :fields="gapAFields"
      :model="gapAModel"
      :submit-text="gapAEditingId ? '保存修改' : '新增对象'"
      @submit="submitGapA"
    />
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
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.trail-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.trail-list li {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  padding: 8px 10px;
}
.trail-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  margin-bottom: 6px;
  flex-wrap: wrap;
}
.trail-body {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  flex-wrap: wrap;
}
.arrow {
  color: var(--pv-muted);
}
</style>
