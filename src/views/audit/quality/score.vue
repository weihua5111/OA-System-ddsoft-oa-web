<script setup lang="ts">
// 20261225-chenweihua：FE-W10-02 审计质量评分。
// 项目 / 部门 / 人员质量分 Tab + 五维雷达 + 排名表 + 评分细则抽屉；年度与单位筛选。
// 数据出口：qaCoreApi.score。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import { qaCoreApi } from '../api/qa-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  type C11ExportColumn,
  type C11Field,
  C11FormModal,
  type C11Trace,
  C11TraceList,
  exportRowsCsv,
  nextId,
  nowText
} from '../demo/ext/depth-C11';
import type { ScoreKind, ScoreRow } from '../demo/ext/qa-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditQualityScore' });

const SCORE_FIELDS: C11Field[] = [
  { key: 'name', label: '名称', required: true },
  { key: 'org', label: '所属部门/机构', required: true },
  { key: 'count', label: '参与项目数', type: 'number', min: 0 },
  { key: 'plan', label: '计划分', type: 'number', min: 0, max: 100 },
  { key: 'execute', label: '实施分', type: 'number', min: 0, max: 100 },
  { key: 'workpaper', label: '底稿分', type: 'number', min: 0, max: 100 },
  { key: 'report', label: '报告分', type: 'number', min: 0, max: 100 },
  { key: 'rectify', label: '整改分', type: 'number', min: 0, max: 100 }
];
const traceMap = reactive<Record<string, C11Trace[]>>({});
function pushTrace(id: string, action: string, detail: string): void {
  if (!traceMap[id]) traceMap[id] = [];
  traceMap[id].unshift({ id: nextId('TR'), at: nowText(), operator: '演示审计员', action, detail });
}

const loading = ref(false);
const err = ref('');
const activeKind = ref<ScoreKind>('PROJECT');
const year = ref(2026);
const keyword = ref('');
const rows = ref<ScoreRow[]>([]);
const selected = ref<ScoreRow | null>(null);

const DETAIL_DRAWER = ref<{ show: boolean }>({ show: false });

const DIMS = [
  { key: 'plan', label: '计划' },
  { key: 'execute', label: '实施' },
  { key: 'workpaper', label: '底稿' },
  { key: 'report', label: '报告' },
  { key: 'rectify', label: '整改' }
] as const;

const YEAR_OPTIONS = [2026, 2025].map(y => ({ label: `${y} 年度`, value: y }));

const filtered = computed(() => {
  const text = keyword.value.trim().toLowerCase();
  if (!text) return rows.value;
  return rows.value.filter(r => r.name.toLowerCase().includes(text) || r.org.toLowerCase().includes(text));
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    rows.value = await qaCoreApi.score.rows(activeKind.value, year.value);
    selected.value = rows.value[0] || null;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

function switchKind(kind: ScoreKind): void {
  activeKind.value = kind;
  load();
}

function openDetail(r: ScoreRow): void {
  selected.value = r;
  DETAIL_DRAWER.value.show = true;
}

// ---------------- 评分录入 / 编辑 / 删除 / 导出（演示内存态） ----------------

const modal = reactive({
  show: false,
  saving: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  form: {} as Record<string, unknown>
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = { name: '', org: '', count: 0, plan: 80, execute: 80, workpaper: 80, report: 80, rectify: 80 };
  modal.show = true;
}
function openEdit(r: ScoreRow): void {
  modal.mode = 'edit';
  modal.id = r.id;
  modal.form = {
    name: r.name,
    org: r.org,
    count: r.count,
    plan: r.plan,
    execute: r.execute,
    workpaper: r.workpaper,
    report: r.report,
    rectify: r.rectify
  };
  modal.show = true;
}
async function submitForm(): Promise<void> {
  const f = modal.form;
  if (!String(f.name || '').trim() || !String(f.org || '').trim()) {
    toastError('名称与所属必填');
    return;
  }
  modal.saving = true;
  try {
    const dims = ['plan', 'execute', 'workpaper', 'report', 'rectify'] as const;
    const total = Math.round(dims.reduce((s, k) => s + (Number(f[k]) || 0), 0) / dims.length);
    if (modal.mode === 'create') {
      const row: ScoreRow = {
        id: nextId('SCORE'),
        name: String(f.name).trim(),
        org: String(f.org).trim(),
        count: Number(f.count) || 0,
        plan: Number(f.plan),
        execute: Number(f.execute),
        workpaper: Number(f.workpaper),
        report: Number(f.report),
        rectify: Number(f.rectify),
        total,
        year: year.value
      };
      rows.value = [...rows.value, row];
      pushTrace(row.id, '新增质量评分', `${row.name} 综合 ${total} 分`);
      toastOk('评分对象已新增（演示内存态，刷新还原）');
    } else {
      const idx = rows.value.findIndex(r => r.id === modal.id);
      if (idx >= 0) {
        const old = rows.value[idx];
        const updated: ScoreRow = {
          ...old,
          name: String(f.name).trim(),
          org: String(f.org).trim(),
          count: Number(f.count) || 0,
          plan: Number(f.plan),
          execute: Number(f.execute),
          workpaper: Number(f.workpaper),
          report: Number(f.report),
          rectify: Number(f.rectify),
          total
        };
        rows.value[idx] = updated;
        if (selected.value?.id === updated.id) selected.value = updated;
        pushTrace(updated.id, '调整五维评分', `${old.total} → ${total} 分`);
      }
      toastOk('评分已保存（演示内存态）');
    }
    modal.show = false;
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}
function removeRow(r: ScoreRow): void {
  rows.value = rows.value.filter(x => x.id !== r.id);
  traceMap[r.id] = [];
  if (selected.value?.id === r.id) DETAIL_DRAWER.value.show = false;
  toastOk('已删除（演示内存态）');
}
function exportCsv(): void {
  const data = filtered.value;
  const columns: C11ExportColumn<ScoreRow>[] = [
    { title: '名称', key: 'name' },
    { title: '所属', key: 'org' },
    { title: '年度', key: 'year' },
    { title: '计划', key: 'plan' },
    { title: '实施', key: 'execute' },
    { title: '底稿', key: 'workpaper' },
    { title: '报告', key: 'report' },
    { title: '整改', key: 'rectify' },
    { title: '综合', key: 'total' },
    { title: '项目数', key: 'count' }
  ];
  exportRowsCsv({
    fileBase: `审计质量评分-${activeKind.value}`,
    title: '审计质量评分（当前筛选全量）',
    columns,
    rows: data
  });
  toastOk(`已导出 ${data.length} 条评分（CSV）`);
}
function exportDetail(): void {
  if (!selected.value) return;
  exportRowsCsv({
    fileBase: `质量评分-${selected.value.name}`,
    title: `质量评分 ${selected.value.name}`,
    columns: [
      { title: '名称', key: 'name' },
      { title: '综合', key: 'total' },
      { title: '计划', key: 'plan' },
      { title: '实施', key: 'execute' },
      { title: '底稿', key: 'workpaper' },
      { title: '报告', key: 'report' },
      { title: '整改', key: 'rectify' }
    ],
    rows: [selected.value]
  });
}

// ---------------- 雷达图 ----------------

const RADAR_CX = 90;
const RADAR_CY = 84;
const RADAR_R = 56;
const AXIS = DIMS.length;

function axisAngle(idx: number): number {
  return -Math.PI / 2 + (idx * 2 * Math.PI) / AXIS;
}

function radarPoint(value: number, idx: number): { x: number; y: number } {
  const r = (Math.max(0, Math.min(100, value)) / 100) * RADAR_R;
  return { x: RADAR_CX + r * Math.cos(axisAngle(idx)), y: RADAR_CY + r * Math.sin(axisAngle(idx)) };
}

function radarPolygon(p: ScoreRow): string {
  return DIMS.map((d, i) => {
    const pt = radarPoint(p[d.key], i);
    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }).join(' ');
}

const ringLevels = [0.25, 0.5, 0.75, 1];

function ringPolygon(level: number): string {
  return DIMS.map((_, i) => {
    const r = RADAR_R * level;
    return `${(RADAR_CX + r * Math.cos(axisAngle(i))).toFixed(1)},${(RADAR_CY + r * Math.sin(axisAngle(i))).toFixed(1)}`;
  }).join(' ');
}

function totalType(total: number): 'success' | 'warning' | 'default' {
  if (total >= 85) return 'success';
  if (total >= 75) return 'default';
  return 'warning';
}

const scoreColumns = [
  {
    title: '排名',
    key: 'rank',
    width: 60,
    render: (_row: ScoreRow, idx: number) => h('span', { class: 'num' }, `第 ${idx + 1} 名`)
  },
  { title: '名称', key: 'name', minWidth: 140, render: (r: ScoreRow) => h('span', { class: 'cell-main' }, r.name) },
  { title: '所属', key: 'org', width: 150 },
  ...DIMS.map(d => ({
    title: d.label,
    key: d.key,
    width: 64,
    render: (r: ScoreRow) => h('span', { class: 'num' }, String(r[d.key]))
  })),
  {
    title: '综合',
    key: 'total',
    width: 80,
    render: (r: ScoreRow) => h(NTag, { size: 'tiny', bordered: false, type: totalType(r.total) }, () => String(r.total))
  },
  { title: '项目数', key: 'count', width: 90, render: (r: ScoreRow) => h('span', { class: 'num' }, String(r.count)) },
  {
    title: '操作',
    key: 'ops',
    width: 120,
    render: (r: ScoreRow) =>
      h('div', { class: 'ops', onClick: (e: Event) => e.stopPropagation() }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '评分'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRow(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除「${r.name}」评分记录？演示态刷新后还原。`
          }
        )
      ])
  }
];

const RULES = [
  { dim: '计划', rule: '方案目标明确、范围与样本安排合理，风险导向充分。' },
  { dim: '实施', rule: '现场程序到位、取证充分、沟通记录完整。' },
  { dim: '底稿', rule: '底稿索引清晰、证据链完整、复核留痕齐全。' },
  { dim: '报告', rule: '问题定性准确、依据规范、建议可落地。' },
  { dim: '整改', rule: '整改跟踪闭环及时、成效可核验。' }
];

onMounted(load);
</script>

<template>
  <AuditPage title="审计质量评分" desc="项目、部门与人员质量五维评分、排名对比与评分细则">
    <PageAiAdvice page-key="quality/score" />
    <template #actions>
      <AuditFilterBar>
        <NInput
          v-model:value="keyword"
          size="small"
          clearable
          placeholder="名称 / 部门"
          style="width: 180px"
          @keyup.enter="load"
        />
        <NSelect v-model:value="year" size="small" :options="YEAR_OPTIONS" style="width: 130px" @update:value="load" />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增评分</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin class="score-spin" :show="loading">
      <NTabs :value="activeKind" type="line" @update:value="(v: ScoreKind) => switchKind(v)">
        <NTabPane name="PROJECT" tab="项目质量分" />
        <NTabPane name="DEPT" tab="部门质量分" />
        <NTabPane name="PERSON" tab="人员质量分" />
      </NTabs>

      <section class="grid-2">
        <div class="panel">
          <div class="panel-head">
            <span class="panel-title">五维评分雷达</span>
            <span class="panel-hint">单位：分（满分 100）</span>
          </div>
          <div v-if="selected" class="radar-grid">
            <svg viewBox="0 0 180 168" class="radar">
              <polygon
                v-for="lv in ringLevels"
                :key="lv"
                :points="ringPolygon(lv)"
                fill="none"
                stroke="var(--pv-border-soft)"
                stroke-width="1"
              />
              <line
                v-for="(d, i) in DIMS"
                :key="d.key"
                :x1="RADAR_CX"
                :y1="RADAR_CY"
                :x2="RADAR_CX + RADAR_R * Math.cos(axisAngle(i))"
                :y2="RADAR_CY + RADAR_R * Math.sin(axisAngle(i))"
                class="grid-line"
              />
              <text
                v-for="(d, i) in DIMS"
                :key="`l-${d.key}`"
                :x="RADAR_CX + (RADAR_R + 16) * Math.cos(axisAngle(i))"
                :y="RADAR_CY + (RADAR_R + 16) * Math.sin(axisAngle(i))"
                class="axis-text"
                text-anchor="middle"
              >
                {{ d.label }}
              </text>
              <polygon
                :points="radarPolygon(selected)"
                fill="rgb(var(--base-text-color) / 0.08)"
                stroke="var(--pv-primary)"
                stroke-width="1.6"
              />
              <circle
                v-for="(d, i) in DIMS"
                :key="`c-${d.key}`"
                :cx="radarPoint(selected[d.key], i).x"
                :cy="radarPoint(selected[d.key], i).y"
                r="2.4"
                fill="var(--pv-primary)"
              />
            </svg>
            <div class="score-bars">
              <div v-for="d in DIMS" :key="d.key" class="bar-row">
                <span class="bar-label">{{ d.label }}</span>
                <div class="hbar-track"><div class="hbar-fill" :style="{ width: selected[d.key] + '%' }" /></div>
                <span class="bar-val">{{ selected[d.key] }}</span>
              </div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无评分对象" size="small" /></div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <span class="panel-title">质量排名</span>
            <span class="panel-hint">按综合得分排序</span>
          </div>
          <NDataTable
            class="dt"
            :columns="scoreColumns"
            :data="filtered"
            :bordered="false"
            size="small"
            :pagination="false"
            :scroll-x="860"
            :row-key="(r: ScoreRow) => r.id"
            :row-props="
              (row: ScoreRow) => ({
                class: selected?.id === row.id ? 'row-active' : '',
                onClick: () => openDetail(row)
              })
            "
          >
            <template #empty>
              <NEmpty description="暂无匹配的评分对象" size="small" />
            </template>
          </NDataTable>
        </div>
      </section>
    </NSpin>

    <NDrawer v-model:show="DETAIL_DRAWER.show" :width="520" placement="right">
      <NDrawerContent v-if="selected" :title="`质量评分 · ${selected.name}`" closable>
        <div class="d-meta">
          {{ selected.org }} · 综合得分 {{ selected.total }} 分 · 参与项目 {{ selected.count }} 个
        </div>
        <div class="d-block">
          <label>五维得分</label>
          <div class="score-bars">
            <div v-for="d in DIMS" :key="d.key" class="bar-row">
              <span class="bar-label">{{ d.label }}</span>
              <div class="hbar-track"><div class="hbar-fill" :style="{ width: selected[d.key] + '%' }" /></div>
              <span class="bar-val">{{ selected[d.key] }}</span>
            </div>
          </div>
        </div>
        <div class="d-block">
          <label>评分细则</label>
          <div v-for="rule in RULES" :key="rule.dim" class="rule-row">
            <span class="rule-dim">{{ rule.dim }}</span>
            <span class="rule-text">{{ rule.rule }}</span>
          </div>
        </div>
        <div class="d-block">
          <label>评分调整轨迹（{{ traceMap[selected.id]?.length || 0 }}）</label>
          <C11TraceList :traces="traceMap[selected.id] || []" />
        </div>
        <template #footer>
          <div style="display: flex; justify-content: flex-end; gap: 8px">
            <NButton size="small" @click="DETAIL_DRAWER.show = false">关闭</NButton>
            <NButton size="small" @click="exportDetail">导出本条</NButton>
            <NButton size="small" type="primary" @click="openEdit(selected!)">调整评分</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <C11FormModal
      v-model:show="modal.show"
      :title="modal.mode === 'create' ? '新增质量评分对象' : '调整质量评分'"
      :fields="SCORE_FIELDS"
      :model="modal.form"
      :saving="modal.saving"
      @save="submitForm"
    />
  </AuditPage>
</template>

<style scoped>
/* 20261227-chenweihua：收紧页签与评分卡片之间的纵向留白，避免 AI 解读下方出现大块空白 */
.score-spin > :deep(.n-spin-content) {
  gap: 6px !important;
}
.score-spin :deep(.n-tabs .n-tabs-nav-scroll-content) {
  line-height: 0;
  padding-bottom: 2px;
}
.grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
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
.radar-grid {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  gap: 20px;
  align-items: center;
}
.radar {
  width: 180px;
}
.grid-line {
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.axis-text {
  font-size: 11px;
  fill: var(--pv-muted);
}
.score-bars {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.bar-row {
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr) 36px;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.bar-label {
  color: var(--pv-text-2);
}
.bar-val {
  text-align: right;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.hbar-track {
  height: 8px;
  border-radius: 2px;
  background: var(--pv-fill);
  overflow: hidden;
}
.hbar-fill {
  height: 100%;
  background: var(--pv-primary);
  border-radius: 2px;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
  cursor: pointer;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.n-data-table-tr.row-active .n-data-table-td) {
  background: var(--pv-fill);
}
.dt :deep(.cell-main) {
  color: var(--pv-text);
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.d-meta {
  font-size: 12px;
  color: var(--pv-muted);
  margin-bottom: 16px;
}
.d-block {
  margin-top: 16px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.rule-row {
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr);
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.rule-dim {
  color: var(--pv-text-2);
}
.rule-text {
  color: var(--pv-text);
  line-height: 1.5;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
@media (max-width: 1280px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
  .radar-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
