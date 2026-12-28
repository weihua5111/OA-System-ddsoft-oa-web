<script setup lang="ts">
// 20261225-chenweihua：FE-W40-01 合规管理驾驶舱。
// 12 项 KPI 卡（点击跳转对应页）、5×5 风险热力、治理架构与职责、合规方针版本、SMART 目标与年度计划。
import { defineOptions, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NPopconfirm, NSpin } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import HeatmapMatrix from '../components/HeatmapMatrix.vue';
import RiskBar from '../components/RiskBar.vue';
import LightTag from '../components/LightTag.vue';
import { cm2CoreApi } from '../api/cm2-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { cm2State } from '../demo/ext/cm2-core';
import type { CompPlan, KpiItem, SmartGoal } from '../demo/ext/cm2-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  genId,
  traceKey,
  useC02Depth
} from '../demo/ext/depth-C02';

defineOptions({ name: 'Cm2Cockpit' });

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeHtml(v: unknown): string {
  return String(v ?? '').replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string
  );
}

const router = useRouter();
const loading = ref(false);
const err = ref('');
const kpis = ref<KpiItem[]>([]);
const heat = ref<Array<{ likelihood: number; impact: number; cnt: number }>>([]);
const duties = ref<string[]>([]);
const conflictWarning = ref(false);
const policy = ref({ version: '', statement: '', issueDate: '' });
const goals = ref<SmartGoal[]>([]);
const plans = ref<CompPlan[]>([]);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [k, heatData, g, p, gl, pl] = await Promise.all([
      cm2CoreApi.cockpit.kpis(),
      cm2CoreApi.cockpit.heat(),
      cm2CoreApi.cockpit.governance(),
      cm2CoreApi.cockpit.policy(),
      cm2CoreApi.cockpit.goals(),
      cm2CoreApi.cockpit.plans()
    ]);
    kpis.value = k;
    heat.value = heatData;
    duties.value = g.duties;
    conflictWarning.value = g.conflictWarning;
    policy.value = p;
    goals.value = gl;
    plans.value = pl;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

/** 导出驾驶舱快照（Word 兼容 HTML，数据全部来自当前已加载数据源） */
function exportSnapshot(): void {
  const kpiRows = kpis.value
    .map(k => `<tr><td>${escapeHtml(k.label)}</td><td>${escapeHtml(k.value)} ${escapeHtml(k.unit)}</td></tr>`)
    .join('');
  const goalRows = goals.value
    .map(
      g =>
        `<tr><td>${escapeHtml(g.indicator)}</td><td>${escapeHtml(g.target)}</td><td>${g.progress}%</td><td>${escapeHtml(g.deadline)}</td><td>${escapeHtml(g.status)}</td></tr>`
    )
    .join('');
  const planRows = plans.value
    .map(
      p =>
        `<tr><td>${escapeHtml(p.type)}</td><td>${escapeHtml(p.title)}</td><td>${escapeHtml(p.owner)}</td><td>${escapeHtml(p.deadline)}</td><td>${p.progress}%</td></tr>`
    )
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>合规管理驾驶舱快照</title>
<style>body{font-family:"SimSun",serif;font-size:11pt;}h1{font-size:17pt;text-align:center;}table{border-collapse:collapse;width:100%;margin-bottom:12px;}th,td{border:1px solid #333;padding:5px;}th{background:#f0f0f0;}h3{margin:14px 0 6px;}</style></head>
<body>
<h1>合规管理驾驶舱快照</h1>
<p>方针版本：${escapeHtml(policy.value.version)}&emsp;发布日期：${escapeHtml(policy.value.issueDate)}&emsp;导出时间：${dayjs().format('YYYY-MM-DD HH:mm:ss')}</p>
<h3>一、核心指标</h3><table><thead><tr><th>指标</th><th>数值</th></tr></thead><tbody>${kpiRows || '<tr><td colspan="2">暂无数据</td></tr>'}</tbody></table>
<h3>二、SMART 目标</h3><table><thead><tr><th>指标</th><th>目标值</th><th>进度</th><th>期限</th><th>状态</th></tr></thead><tbody>${goalRows || '<tr><td colspan="5">暂无数据</td></tr>'}</tbody></table>
<h3>三、年度合规计划</h3><table><thead><tr><th>类型</th><th>计划</th><th>责任人</th><th>期限</th><th>进度</th></tr></thead><tbody>${planRows || '<tr><td colspan="5">暂无数据</td></tr>'}</tbody></table>
<h3>四、合规方针</h3><p>${escapeHtml(policy.value.statement)}</p>
</body></html>`;
  downloadBlob(
    `合规管理驾驶舱快照-${dayjs().format('YYYYMMDD-HHmm')}.doc`,
    `\uFEFF${html}`,
    'application/msword;charset=utf-8'
  );
  toastOk('驾驶舱快照 Word 文档已开始下载');
}

function toneClass(tone: string): string {
  return `tone-${tone}`;
}

const goalStatusMap: Record<string, { tone: 'green' | 'yellow' | 'neutral' | 'red'; text: string }> = {
  按期: { tone: 'green', text: '按期' },
  进行中: { tone: 'yellow', text: '进行中' },
  滞后: { tone: 'red', text: '滞后' }
};

// ---------------- C02 深度：目标 / 计划 / 职责维护 ----------------

const GOAL_EXPORT_COLUMNS = [
  { title: '指标', key: 'indicator' },
  { title: '目标值', key: 'target' },
  { title: '进度(%)', key: 'progress' },
  { title: '期限', key: 'deadline' },
  { title: '状态', key: 'status' }
];

const PLAN_EXPORT_COLUMNS = [
  { title: '类型', key: 'type' },
  { title: '计划', key: 'title' },
  { title: '责任人', key: 'owner' },
  { title: '期限', key: 'deadline' },
  { title: '进度(%)', key: 'progress' }
];

const {
  traceShow: goalTraceShow,
  traceRows: goalTraceRows,
  openTraces: openGoalTraces,
  remove: removeGoal,
  exportCsvAll: exportGoalsCsv,
  modalShow: goalModalShow,
  editing: goalEditing,
  openCreate: openGoalCreate,
  openEdit: openGoalEdit
} = useC02Depth<SmartGoal>({
  entity: 'cm2-goal',
  label: 'SMART 目标',
  stateList: cm2State.goals,
  baseName: '合规SMART目标台账',
  wordTitle: '合规 SMART 目标台账',
  columns: GOAL_EXPORT_COLUMNS,
  reload: load
});

const {
  traceShow: planTraceShow,
  traceRows: planTraceRows,
  openTraces: openPlanTraces,
  remove: removePlan,
  exportCsvAll: exportPlansCsv,
  modalShow: planModalShow,
  editing: planEditing,
  openCreate: openPlanCreate,
  openEdit: openPlanEdit
} = useC02Depth<CompPlan>({
  entity: 'cm2-plan',
  label: '年度合规计划',
  stateList: cm2State.plans,
  baseName: '年度合规计划台账',
  wordTitle: '年度合规计划台账',
  columns: PLAN_EXPORT_COLUMNS,
  reload: load
});

const goalFields: DepthField[] = [
  { key: 'indicator', label: '目标指标', required: true, full: true },
  { key: 'target', label: '目标值', required: true },
  { key: 'progress', label: '进度(%)', type: 'number', min: 0, max: 100 },
  { key: 'deadline', label: '完成期限', type: 'date', required: true },
  {
    key: 'status',
    label: '状态',
    type: 'select',
    options: [
      { label: '按期', value: '按期' },
      { label: '进行中', value: '进行中' },
      { label: '滞后', value: '滞后' }
    ]
  }
];

const planFields: DepthField[] = [
  { key: 'type', label: '计划类型', required: true, placeholder: '如：合规审查 / 培训 / 检查' },
  { key: 'title', label: '计划名称', required: true, full: true },
  { key: 'owner', label: '责任人', required: true },
  { key: 'deadline', label: '完成期限', type: 'date', required: true },
  { key: 'progress', label: '进度(%)', type: 'number', min: 0, max: 100 }
];

function saveGoal(form: Record<string, unknown>): void {
  const isEdit = Boolean(goalEditing.value);
  const row: SmartGoal = {
    id: goalEditing.value?.id || genId('CM2-GL'),
    indicator: String(form.indicator || ''),
    target: String(form.target || ''),
    progress: Number(form.progress ?? 0) || 0,
    deadline: String(form.deadline || dayjs().format('YYYY-MM-DD')),
    status: (form.status as SmartGoal['status']) || '进行中'
  };
  const idx = cm2State.goals.findIndex(x => x.id === row.id);
  if (idx >= 0) cm2State.goals[idx] = row;
  else cm2State.goals.unshift(row);
  addTrace(traceKey('cm2-goal', row.id), isEdit ? '编辑目标' : '新增目标', `${row.indicator}（${row.target}）`);
  toastOk(isEdit ? '目标已更新（演示内存态）' : '目标已新增（演示内存态）');
  goalModalShow.value = false;
  load();
}

function savePlan(form: Record<string, unknown>): void {
  const isEdit = Boolean(planEditing.value);
  const row: CompPlan = {
    id: planEditing.value?.id || genId('CM2-PL'),
    type: String(form.type || '年度计划'),
    title: String(form.title || ''),
    owner: String(form.owner || '合规管理部'),
    deadline: String(form.deadline || dayjs().format('YYYY-MM-DD')),
    progress: Number(form.progress ?? 0) || 0
  };
  const idx = cm2State.plans.findIndex(x => x.id === row.id);
  if (idx >= 0) cm2State.plans[idx] = row;
  else cm2State.plans.unshift(row);
  addTrace(traceKey('cm2-plan', row.id), isEdit ? '编辑计划' : '新增计划', `${row.type} · ${row.title}`);
  toastOk(isEdit ? '计划已更新（演示内存态）' : '计划已新增（演示内存态）');
  planModalShow.value = false;
  load();
}

// 治理职责清单维护
const dutyInput = ref('');

function addDuty(): void {
  const text = dutyInput.value.trim();
  if (!text) {
    toastError('请输入职责内容');
    return;
  }
  cm2State.duties.push(text);
  duties.value = [...cm2State.duties];
  addTrace(traceKey('cm2-duty', 'governance'), '新增合规职责', text);
  dutyInput.value = '';
}

function removeDuty(index: number): void {
  const [removed] = cm2State.duties.splice(index, 1);
  duties.value = [...cm2State.duties];
  addTrace(traceKey('cm2-duty', 'governance'), '删除合规职责', removed);
}

const goalColumns = [
  { title: '指标', key: 'indicator', minWidth: 180 },
  { title: '目标值', key: 'target', width: 140, render: (r: SmartGoal) => h('span', { class: 'nowrap' }, r.target) },
  { title: '进度', key: 'progress', width: 180, render: (r: SmartGoal) => h(RiskBar, { value: r.progress, max: 100 }) },
  { title: '期限', key: 'deadline', width: 130, render: (r: SmartGoal) => h('span', { class: 'mono' }, r.deadline) },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: SmartGoal) => h(LightTag, { tone: goalStatusMap[r.status].tone, text: goalStatusMap[r.status].text })
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    fixed: 'right' as const,
    render: (r: SmartGoal) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openGoalEdit(r) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openGoalTraces(r.id) }, () => '轨迹'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeGoal(r.id, r.indicator) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除目标「${r.indicator}」？仅影响演示内存数据。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="合规管理驾驶舱" desc="合规方针目标、风险热力、治理职责与年度计划总览">
    <PageAiAdvice page-key="cm2/cockpit" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportSnapshot">导出驾驶舱快照（Word）</NButton>
    </template>
    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <NEmpty v-if="!loading && !kpis.length" description="暂无 KPI 数据" size="small" class="kpi-empty" />
      <div v-else class="kpi-grid">
        <button
          v-for="k in kpis"
          :key="k.key"
          type="button"
          class="kpi-card"
          :class="toneClass(k.tone)"
          @click="router.push(k.route)"
        >
          <span class="kpi-label">{{ k.label }}</span>
          <span class="kpi-value">
            {{ k.value }}
            <small>{{ k.unit }}</small>
          </span>
        </button>
      </div>

      <div class="two-col">
        <PanelCard title="合规风险热力（可能性 × 影响）">
          <HeatmapMatrix :cells="heat" />
        </PanelCard>

        <PanelCard title="治理架构与合规管理部门职责">
          <template #extra>
            <span class="panel-hint">职责清单可维护</span>
          </template>
          <div v-if="conflictWarning" class="warn-strip">
            不相容岗位分离提示：合规审查、举报受理与调查岗位须相互独立，不得由同一人兼任。
          </div>
          <div class="gov-tree">
            <div class="gov-node">合规委员会（议事决策与资源保障）</div>
            <div class="gov-node">合规负责人（牵头统筹与向主要负责人报告）</div>
            <div class="gov-node">合规管理部门（下列职责）</div>
            <ul class="duty-list">
              <li v-for="(d, i) in duties" :key="i" class="duty-item">
                <span>{{ i + 1 }}. {{ d }}</span>
                <NButton size="tiny" text type="error" @click="removeDuty(i)">删除</NButton>
              </li>
            </ul>
            <NEmpty v-if="!duties.length" description="暂无职责条目" size="small" />
            <div class="duty-add">
              <NInput
                v-model:value="dutyInput"
                size="small"
                placeholder="新增合规管理职责，回车添加"
                @keyup.enter="addDuty"
              />
              <NButton size="small" type="primary" @click="addDuty">添加职责</NButton>
            </div>
            <div class="gov-node">业务部门（首道合规责任与联络岗）</div>
            <div class="gov-node">境外分支机构（属地合规联络人与月度报送）</div>
          </div>
        </PanelCard>
      </div>

      <PanelCard title="合规方针" :extra="`版本 ${policy.version} · 发布 ${policy.issueDate}`">
        <p class="policy-text">{{ policy.statement }}</p>
      </PanelCard>

      <div class="two-col">
        <PanelCard title="SMART 合规目标">
          <template #extra>
            <NButton size="tiny" @click="exportGoalsCsv">导出 CSV</NButton>
            <NButton size="tiny" type="primary" @click="openGoalCreate">新增目标</NButton>
          </template>
          <NDataTable
            class="dt"
            :columns="goalColumns"
            :data="goals"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: SmartGoal) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无 SMART 目标，可新增并跟踪进度" size="small">
                <template #extra>
                  <NButton size="small" type="primary" @click="openGoalCreate">新增目标</NButton>
                </template>
              </NEmpty>
            </template>
          </NDataTable>
        </PanelCard>

        <PanelCard title="年度合规计划">
          <template #extra>
            <NButton size="tiny" @click="exportPlansCsv">导出 CSV</NButton>
            <NButton size="tiny" type="primary" @click="openPlanCreate">新增计划</NButton>
          </template>
          <NEmpty v-if="!plans.length" description="暂无年度计划，可新增年度合规工作计划" size="small">
            <template #extra>
              <NButton size="small" type="primary" @click="openPlanCreate">新增计划</NButton>
            </template>
          </NEmpty>
          <div v-for="p in plans" :key="p.id" class="plan-row">
            <div class="plan-head">
              <LightTag tone="neutral" :text="p.type" />
              <span class="plan-title">{{ p.title }}</span>
              <span class="plan-ops">
                <NButton size="tiny" text type="primary" @click="openPlanEdit(p)">编辑</NButton>
                <NButton size="tiny" text type="primary" @click="openPlanTraces(p.id)">轨迹</NButton>
                <NPopconfirm @positive-click="removePlan(p.id, p.title)">
                  <template #trigger>
                    <NButton size="tiny" text type="error">删除</NButton>
                  </template>
                  确认删除计划「{{ p.title }}」？仅影响演示内存数据。
                </NPopconfirm>
              </span>
            </div>
            <div class="plan-meta">责任人：{{ p.owner }} · 期限 {{ p.deadline }}</div>
            <RiskBar :value="p.progress" :max="100" />
          </div>
        </PanelCard>
      </div>
    </NSpin>

    <DepthEditModal
      v-model:show="goalModalShow"
      :title="goalEditing ? '编辑 SMART 目标' : '新增 SMART 目标'"
      :fields="goalFields"
      :row="goalEditing"
      @save="saveGoal"
    />
    <DepthEditModal
      v-model:show="planModalShow"
      :title="planEditing ? '编辑年度计划' : '新增年度计划'"
      :fields="planFields"
      :row="planEditing"
      @save="savePlan"
    />
    <TraceDrawer v-model:show="goalTraceShow" :traces="goalTraceRows" title="SMART 目标操作轨迹" />
    <TraceDrawer v-model:show="planTraceShow" :traces="planTraceRows" title="年度计划操作轨迹" />
  </AuditPage>
</template>

<style scoped>
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.panel-hint {
  font-size: 11px;
  color: var(--pv-muted);
}
.duty-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.duty-add {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}
.plan-head {
  justify-content: flex-start;
}
.plan-ops {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
.kpi-empty {
  padding: 24px 0;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease;
}
.kpi-card:hover {
  border-color: var(--pv-primary);
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.kpi-value {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-value small {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
  margin-left: 4px;
}
.kpi-card.tone-error .kpi-value {
  color: rgb(var(--error-color));
}
.kpi-card.tone-warning .kpi-value {
  color: rgb(var(--warning-color));
}
.kpi-card.tone-success .kpi-value {
  color: rgb(var(--success-color));
}
.two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
.warn-strip {
  padding: 10px 12px;
  border: 1px solid rgb(var(--warning-color) / 0.4);
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--warning-color) / 0.08);
  color: var(--pv-text-2);
  font-size: 12px;
  margin-bottom: 12px;
  line-height: 1.6;
}
.gov-tree {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.gov-node {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text);
  background: var(--pv-fill);
}
.duty-list {
  margin: -4px 0 0;
  padding-left: 20px;
  font-size: 12px;
  line-height: 1.8;
  color: var(--pv-text-2);
}
.policy-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.8;
  color: var(--pv-text-2);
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
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.plan-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.plan-row:last-child {
  border-bottom: 0;
}
.plan-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.plan-title {
  font-size: 12px;
  color: var(--pv-text);
}
.plan-meta {
  font-size: 11px;
  color: var(--pv-muted);
  margin: 4px 0 6px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
@media (max-width: 1280px) {
  .kpi-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .two-col {
    grid-template-columns: 1fr;
  }
}
</style>
