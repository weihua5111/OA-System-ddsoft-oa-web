<script setup lang="ts">
// 20261226：FE-AUDIT-106 滚动预测引擎页（FE-W35-01 战略滚动预测；BE-W35-02 预测服务后端契约预留，当前为前端演示数据）。
// 覆盖多模型、多期（月/季）、多情景（基准/乐观/谨慎）滚动预测点位、预测—实际对比柱状视图、
// 偏差分析（偏差率、成因、纠偏行动）与模型准确率；数据来自 demo/ext/fe-audit-101-114.ts，不接后端。
import { computed, defineOptions, h, nextTick, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { toastError, toastOk } from '../feedback';
import { C10TraceList, createPageTrail, exportTableCsv, fileStamp, requireFields } from '../demo/ext/depth-C10';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  FORECAST_MODEL_STATUS_MAP,
  FORECAST_SCENARIO_MAP,
  type ForecastDeviation,
  type ForecastModel,
  type ForecastPoint,
  type ForecastScenario,
  forecastDeviations,
  forecastModels,
  forecastPoints
} from '../demo/ext/fe-audit-101-114';

defineOptions({ name: 'AuditStrategyForecast' });

const pageTrail = createPageTrail();

/** 本地只读种子同步初始化，首帧后关闭加载态（无后端请求） */
const loading = ref(true);
onMounted(() => {
  nextTick().then(() => {
    loading.value = false;
  });
});

const models = ref<ForecastModel[]>(forecastModels.map(m => ({ ...m })));
const points = ref<ForecastPoint[]>(forecastPoints.map(p => ({ ...p })));
const deviations = ref<ForecastDeviation[]>(forecastDeviations.map(d => ({ ...d })));

const selectedModelId = ref<string>('fc-m01');
const scenario = ref<ForecastScenario>('BASE');

const scenarioOptions = (Object.entries(FORECAST_SCENARIO_MAP) as [ForecastScenario, string][]).map(
  ([value, label]) => ({ label, value })
);
const modelOptions = models.value.map(m => ({ label: `${m.code} ${m.name}`, value: m.id }));

const selectedModel = computed<ForecastModel>(
  () => models.value.find(m => m.id === selectedModelId.value) || models.value[0]
);

const modelPoints = computed(() =>
  points.value.filter(p => p.modelId === selectedModelId.value && p.scenario === scenario.value)
);

const modelDeviations = computed(() => deviations.value.filter(d => d.modelId === selectedModelId.value));

const stats = computed(() => ({
  models: models.value.length,
  active: models.value.filter(m => m.status === 'ACTIVE').length,
  avgAccuracy:
    Math.round(
      (models.value.filter(m => m.accuracyPct > 0).reduce((s, m) => s + m.accuracyPct, 0) /
        Math.max(1, models.value.filter(m => m.accuracyPct > 0).length)) *
        10
    ) / 10,
  deviations: deviations.value.length,
  pointCount: points.value.length,
  reviewing: models.value.filter(m => m.status !== 'ACTIVE').length
}));

const chartMax = computed(() => {
  const vals = modelPoints.value.flatMap(p => [p.predicted, p.actual ?? 0, p.upper]);
  return Math.max(1, ...vals);
});
function barHeight(v: number): string {
  return `${Math.max(2, Math.round((v / chartMax.value) * 100))}%`;
}

function modelStatusType(s: ForecastModel['status']): 'success' | 'warning' | 'default' {
  if (s === 'ACTIVE') return 'success';
  if (s === 'REVIEW') return 'warning';
  return 'default';
}
function scenarioTagType(s: ForecastScenario): 'info' | 'success' | 'warning' {
  if (s === 'BASE') return 'info';
  if (s === 'OPTIMISTIC') return 'success';
  return 'warning';
}
function varianceText(p: ForecastPoint): string {
  if (p.actual === null) return '待实际';
  const v = ((p.actual - p.predicted) / p.predicted) * 100;
  return `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`;
}
function varianceClass(p: ForecastPoint): string {
  if (p.actual === null) return 'var--muted';
  const v = ((p.actual - p.predicted) / p.predicted) * 100;
  if (Math.abs(v) <= 2) return 'var--ok';
  return v > 0 ? 'var--up' : 'var--down';
}
function deviationTagType(v: number): 'success' | 'warning' | 'error' {
  if (Math.abs(v) <= 2) return 'success';
  if (Math.abs(v) <= 4) return 'warning';
  return 'error';
}
function modelCode(id: string): string {
  return models.value.find(m => m.id === id)?.code || id;
}

function selectModel(id: string): void {
  selectedModelId.value = id;
}

// ---------------- C10 深度补齐：模型 / 点位 / 偏差纠偏维护（组件演示内存态，刷新复位） ----------------

function c10Id(prefix: string): string {
  return `${prefix}-c10-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
}

// 模型新增 / 状态流转
const modelModal = reactive({
  show: false,
  saving: false,
  form: { code: '', name: '', org: '', horizon: '12 个月', frequency: '月度', owner: '', accuracyPct: 0 }
});

function openModelCreate(): void {
  modelModal.form = { code: '', name: '', org: '', horizon: '12 个月', frequency: '月度', owner: '', accuracyPct: 0 };
  modelModal.show = true;
}

function submitModel(): void {
  const f = modelModal.form;
  const msg = requireFields([
    { label: '模型编号', value: f.code },
    { label: '模型名称', value: f.name },
    { label: '所属组织', value: f.org },
    { label: '负责人', value: f.owner }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  const id = c10Id('fc-m');
  models.value.unshift({
    id,
    code: f.code.trim(),
    name: f.name.trim(),
    metric: f.name.trim(),
    org: f.org.trim(),
    horizon: f.horizon,
    frequency: f.frequency,
    status: 'REVIEW' as const,
    accuracyPct: Number(f.accuracyPct) || 0,
    owner: f.owner.trim(),
    updatedAt: new Date().toISOString().slice(0, 10),
    unit: '万元'
  });
  selectedModelId.value = id;
  modelModal.show = false;
  pageTrail.push('新增预测模型', f.name);
  toastOk('预测模型已新增（复核状态），仅作用于演示内存态');
}

function toggleModelStatus(m: ForecastModel): void {
  m.status = m.status === 'ACTIVE' ? 'REVIEW' : 'ACTIVE';
  m.updatedAt = new Date().toISOString().slice(0, 10);
  pageTrail.push(m.status === 'ACTIVE' ? '发布预测模型' : '模型转复核', m.code);
  toastOk(`模型 ${m.code} 已${m.status === 'ACTIVE' ? '发布运行' : '转为复核'}`);
}

// 预测点位新增 / 编辑 / 删除
const pointModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: { period: '', batch: '', predicted: 0, actual: null as number | null, lower: 0, upper: 0 }
});

function openPointCreate(): void {
  pointModal.editingId = '';
  pointModal.form = {
    period: '',
    batch: `C10-${new Date().toISOString().slice(0, 7)}`,
    predicted: 0,
    actual: null,
    lower: 0,
    upper: 0
  };
  pointModal.show = true;
}

function openPointEdit(p: ForecastPoint): void {
  pointModal.editingId = p.id;
  pointModal.form = {
    period: p.period,
    batch: p.batch,
    predicted: p.predicted,
    actual: p.actual,
    lower: p.lower,
    upper: p.upper
  };
  pointModal.show = true;
}

function submitPoint(): void {
  const f = pointModal.form;
  if (!f.period.trim()) {
    toastError('请填写预测期间');
    return;
  }
  if (!Number.isFinite(Number(f.predicted)) || Number(f.predicted) <= 0) {
    toastError('预测值必须为正数');
    return;
  }
  if (Number(f.lower) > Number(f.predicted) || Number(f.upper) < Number(f.predicted)) {
    toastError('置信区间应满足 下限 ≤ 预测值 ≤ 上限');
    return;
  }
  if (pointModal.editingId) {
    const p = points.value.find(x => x.id === pointModal.editingId);
    if (p) {
      Object.assign(p, {
        period: f.period.trim(),
        batch: f.batch.trim(),
        predicted: Number(f.predicted),
        actual: f.actual === null || f.actual === undefined || Number.isNaN(f.actual) ? null : Number(f.actual),
        lower: Number(f.lower),
        upper: Number(f.upper)
      });
    }
    pageTrail.push('编辑预测点位', `${f.period} ${f.batch}`);
    toastOk('预测点位已更新');
  } else {
    points.value.push({
      id: c10Id('fc-p'),
      modelId: selectedModelId.value,
      period: f.period.trim(),
      batch: f.batch.trim() || 'C10 滚动批次',
      scenario: scenario.value,
      predicted: Number(f.predicted),
      actual: f.actual === null || f.actual === undefined || Number.isNaN(f.actual) ? null : Number(f.actual),
      lower: Number(f.lower),
      upper: Number(f.upper)
    });
    pageTrail.push('新增预测点位', `${f.period} ${f.batch}`);
    toastOk('预测点位已新增');
  }
  pointModal.show = false;
}

function removePoint(p: ForecastPoint): void {
  const idx = points.value.findIndex(x => x.id === p.id);
  if (idx >= 0) points.value.splice(idx, 1);
  pageTrail.push('删除预测点位', `${p.period} ${p.batch}`);
  toastOk('预测点位已删除');
}

// 偏差纠偏维护
const devModal = reactive({ show: false, saving: false, id: '', form: { reason: '', action: '', owner: '' } });

function openDevEdit(d: ForecastDeviation): void {
  devModal.id = d.id;
  devModal.form = { reason: d.reason, action: d.action, owner: d.owner };
  devModal.show = true;
}

function submitDev(): void {
  if (!devModal.form.action.trim()) {
    toastError('请填写纠偏行动');
    return;
  }
  const d = deviations.value.find(x => x.id === devModal.id);
  if (d) {
    d.reason = devModal.form.reason.trim();
    d.action = devModal.form.action.trim();
    d.owner = devModal.form.owner.trim() || d.owner;
  }
  devModal.show = false;
  pageTrail.push('更新偏差纠偏行动', devModal.form.action);
  toastOk('偏差成因与纠偏行动已更新');
}

function exportPointsCsv(): void {
  if (!modelPoints.value.length) {
    toastError('当前模型/情景下无可导出点位');
    return;
  }
  exportTableCsv(
    `滚动预测点位-${selectedModel.value.code}-${fileStamp()}.csv`,
    [
      { title: '期间', key: 'period' },
      { title: '批次', key: 'batch' },
      { title: '情景', render: (r: ForecastPoint) => FORECAST_SCENARIO_MAP[r.scenario] },
      { title: '预测值', key: 'predicted' },
      { title: '实际值', render: (r: ForecastPoint) => (r.actual === null ? '未到期' : r.actual) },
      { title: '下限', key: 'lower' },
      { title: '上限', key: 'upper' },
      { title: '偏差', render: (r: ForecastPoint) => varianceText(r) }
    ],
    modelPoints.value
  );
  toastOk(`已导出 ${modelPoints.value.length} 条预测点位（CSV）`);
}

function exportDeviationsCsv(): void {
  if (!modelDeviations.value.length) {
    toastError('当前模型下无可导出偏差记录');
    return;
  }
  exportTableCsv(
    `预测偏差分析-${selectedModel.value.code}-${fileStamp()}.csv`,
    [
      { title: '模型', render: (r: ForecastDeviation) => modelCode(r.modelId) },
      { title: '期间', key: 'period' },
      { title: '预测', key: 'predicted' },
      { title: '实际', key: 'actual' },
      { title: '偏差率(%)', key: 'variancePct' },
      { title: '成因', key: 'reason' },
      { title: '纠偏行动', key: 'action' },
      { title: '责任人', key: 'owner' }
    ],
    modelDeviations.value
  );
  toastOk(`已导出 ${modelDeviations.value.length} 条偏差记录（CSV）`);
}

const pointColumns = [
  { title: '期间', key: 'period', width: 96, render: (r: ForecastPoint) => h('span', { class: 'mono' }, r.period) },
  {
    title: '滚动批次',
    key: 'batch',
    width: 150,
    render: (r: ForecastPoint) => h('span', { class: 'sub-text' }, r.batch)
  },
  {
    title: '情景',
    key: 'scenario',
    width: 92,
    render: (r: ForecastPoint) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: scenarioTagType(r.scenario) },
        () => FORECAST_SCENARIO_MAP[r.scenario]
      )
  },
  {
    title: '预测值',
    key: 'predicted',
    width: 100,
    render: (r: ForecastPoint) => h('span', { class: 'num strong' }, r.predicted.toLocaleString('zh-CN'))
  },
  {
    title: '实际值',
    key: 'actual',
    width: 100,
    render: (r: ForecastPoint) =>
      r.actual === null
        ? h(NTag, { size: 'tiny', bordered: false, type: 'default' }, () => '未到期')
        : h('span', { class: 'num strong' }, r.actual.toLocaleString('zh-CN'))
  },
  {
    title: '预测区间（下 ~ 上）',
    key: 'range',
    width: 160,
    render: (r: ForecastPoint) =>
      h('span', { class: 'num sub-text' }, `${r.lower.toLocaleString('zh-CN')} ~ ${r.upper.toLocaleString('zh-CN')}`)
  },
  {
    title: '预测偏差',
    key: 'variance',
    width: 100,
    render: (r: ForecastPoint) => h('span', { class: ['num', varianceClass(r)] }, varianceText(r))
  },
  {
    title: '操作',
    key: 'ops',
    width: 130,
    render: (r: ForecastPoint) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openPointEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removePoint(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => '确认删除该预测点位？仅作用于演示内存态。'
          }
        )
      ])
  }
];

const deviationColumns = [
  {
    title: '模型编号',
    key: 'modelId',
    width: 120,
    render: (r: ForecastDeviation) => h('span', { class: 'mono' }, modelCode(r.modelId))
  },
  { title: '期间', key: 'period', width: 96, render: (r: ForecastDeviation) => h('span', { class: 'mono' }, r.period) },
  {
    title: '预测',
    key: 'predicted',
    width: 90,
    render: (r: ForecastDeviation) => h('span', { class: 'num' }, r.predicted)
  },
  { title: '实际', key: 'actual', width: 90, render: (r: ForecastDeviation) => h('span', { class: 'num' }, r.actual) },
  {
    title: '偏差率',
    key: 'variancePct',
    width: 96,
    render: (r: ForecastDeviation) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: deviationTagType(r.variancePct) },
        () => `${r.variancePct >= 0 ? '+' : ''}${r.variancePct.toFixed(1)}%`
      )
  },
  {
    title: '偏差成因',
    key: 'reason',
    minWidth: 240,
    render: (r: ForecastDeviation) => h('span', { class: 'cell-text' }, r.reason)
  },
  {
    title: '纠偏行动',
    key: 'action',
    minWidth: 240,
    render: (r: ForecastDeviation) => h('span', { class: 'cell-text' }, r.action)
  },
  { title: '责任人', key: 'owner', width: 90 },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: ForecastDeviation) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDevEdit(r) }, () => '纠偏维护')
  }
];
</script>

<template>
  <AuditPage
    title="滚动预测引擎"
    desc="FE-W35-01 战略滚动预测 · BE-W35-02 预测服务契约预留：多模型、多期、多情景滚动预测，预测—实际偏差分析与模型准确率管理，支撑经营预警与审计选样"
  >
    <PageAiAdvice page-key="strategy/forecast" />
    <template #actions>
      <AuditFilterBar>
        <NSelect v-model:value="selectedModelId" size="small" :options="modelOptions" class="w-320" />
        <NSelect v-model:value="scenario" size="small" :options="scenarioOptions" class="w-120" />
      </AuditFilterBar>
      <NButton size="small" @click="exportPointsCsv">导出点位 CSV</NButton>
      <NButton size="small" @click="exportDeviationsCsv">导出偏差 CSV</NButton>
      <NButton size="small" type="primary" @click="openModelCreate">新增模型</NButton>
    </template>

    <NSpin :show="loading">
      <div class="stats">
        <div class="stat-card">
          <span class="stat-num">{{ stats.models }}</span>
          <span class="stat-label">预测模型（个）</span>
        </div>
        <div class="stat-card">
          <span class="stat-num stat-ok">{{ stats.active }}</span>
          <span class="stat-label">运行中模型</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.avgAccuracy }}%</span>
          <span class="stat-label">平均回测准确率</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.pointCount }}</span>
          <span class="stat-label">预测点位（条）</span>
        </div>
        <div class="stat-card">
          <span class="stat-num stat-warn">{{ stats.deviations }}</span>
          <span class="stat-label">偏差分析记录（条）</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.reviewing }}</span>
          <span class="stat-label">复核 / 草稿模型</span>
        </div>
      </div>

      <!-- 模型选择卡片 -->
      <div class="model-grid">
        <button
          v-for="m in models"
          :key="m.id"
          type="button"
          class="model-card"
          :class="{ active: m.id === selectedModelId }"
          @click="selectModel(m.id)"
        >
          <div class="mc-head">
            <span class="mono">{{ m.code }}</span>
            <span class="mc-head-right">
              <NTag size="tiny" :bordered="false" :type="modelStatusType(m.status)">
                {{ FORECAST_MODEL_STATUS_MAP[m.status] }}
              </NTag>
              <NPopconfirm @positive-click="toggleModelStatus(m)">
                <template #trigger>
                  <NButton size="tiny" text type="primary" @click.stop>
                    {{ m.status === 'ACTIVE' ? '转复核' : '发布' }}
                  </NButton>
                </template>
                确认调整模型 {{ m.code }} 的发布状态？
              </NPopconfirm>
            </span>
          </div>
          <div class="mc-name">{{ m.name }}</div>
          <div class="mc-meta">{{ m.org }} · {{ m.horizon }} · {{ m.frequency }}</div>
          <div class="mc-foot">
            <span>
              准确率
              <b :class="m.accuracyPct >= 90 ? 'var--ok' : m.accuracyPct > 0 ? 'var--warn' : 'var--muted'">
                {{ m.accuracyPct ? `${m.accuracyPct}%` : '待回测' }}
              </b>
            </span>
            <span class="mc-owner">{{ m.owner }} · {{ m.updatedAt.slice(5, 10) }}</span>
          </div>
        </button>
      </div>

      <div class="card">
        <div class="panel-head">
          <span class="panel-title">
            {{ selectedModel.name }}（{{ selectedModel.unit }}）· {{ FORECAST_SCENARIO_MAP[scenario] }} · 滚动批次
          </span>
          <span class="panel-extra">
            <NButton size="tiny" type="primary" ghost @click="openPointCreate">新增点位</NButton>
            <span class="legend">
              <i class="lg-pred" />
              预测值
            </span>
            <span class="legend">
              <i class="lg-act" />
              实际值
            </span>
            <span class="hint">区间为 80% 置信区间（演示口径）</span>
          </span>
        </div>

        <NEmpty v-if="!modelPoints.length" description="该模型在当前情景下暂无预测点位（草稿模型待发布）" size="small">
          <NButton size="small" type="primary" @click="openPointCreate">新增点位</NButton>
        </NEmpty>
        <template v-else>
          <div class="chart">
            <div v-for="p in modelPoints" :key="p.id" class="bar-col">
              <div class="bar-group">
                <div
                  class="bar bar-pred"
                  :style="{ height: barHeight(p.predicted) }"
                  :title="`${p.period} 预测 ${p.predicted}`"
                />
                <div
                  v-if="p.actual !== null"
                  class="bar bar-act"
                  :style="{ height: barHeight(p.actual) }"
                  :title="`${p.period} 实际 ${p.actual}`"
                />
              </div>
              <span class="bar-label">{{ p.period.length > 7 ? p.period.slice(5) : p.period }}</span>
            </div>
          </div>

          <NDataTable
            class="dt"
            :columns="pointColumns"
            :data="modelPoints"
            :bordered="false"
            size="small"
            :pagination="false"
            :scroll-x="980"
            :row-key="(r: ForecastPoint) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无预测点位，可新增" size="small">
                <NButton size="small" type="primary" @click="openPointCreate">新增点位</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </template>
      </div>

      <div class="card">
        <div class="panel-head">
          <span class="panel-title">
            偏差分析与纠偏行动（{{ selectedModel.code }}，{{ modelDeviations.length }} 条）
          </span>
          <span class="panel-extra">
            <NButton size="tiny" @click="exportDeviationsCsv">导出偏差 CSV</NButton>
            <span class="hint">偏差率 =（实际 − 预测）/ 预测；|偏差| ≤2% 视为模型稳定</span>
          </span>
        </div>
        <NDataTable
          class="dt"
          :columns="deviationColumns"
          :data="modelDeviations"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1360"
          :row-key="(r: ForecastDeviation) => r.id"
        >
          <template #empty>
            <NEmpty description="该模型暂无已到期期间的偏差记录" size="small" />
          </template>
        </NDataTable>
      </div>

      <div class="card">
        <div class="panel-head">
          <span class="panel-title">操作轨迹（演示内存态，刷新复位）</span>
        </div>
        <C10TraceList :items="pageTrail.items" />
      </div>
    </NSpin>

    <NModal v-model:show="modelModal.show" preset="card" title="新增预测模型" style="width: 560px">
      <div class="form-grid">
        <div class="f-row">
          <label>
            模型编号
            <i>*</i>
          </label>
          <NInput v-model:value="modelModal.form.code" size="small" placeholder="如 FC-M07" />
        </div>
        <div class="f-row">
          <label>
            模型名称
            <i>*</i>
          </label>
          <NInput v-model:value="modelModal.form.name" size="small" />
        </div>
        <div class="f-row">
          <label>
            所属组织
            <i>*</i>
          </label>
          <NInput v-model:value="modelModal.form.org" size="small" />
        </div>
        <div class="f-row">
          <label>
            负责人
            <i>*</i>
          </label>
          <NInput v-model:value="modelModal.form.owner" size="small" />
        </div>
        <div class="f-row">
          <label>预测跨度</label>
          <NInput v-model:value="modelModal.form.horizon" size="small" />
        </div>
        <div class="f-row">
          <label>频率</label>
          <NSelect
            v-model:value="modelModal.form.frequency"
            size="small"
            :options="['月度', '季度', '年度'].map(v => ({ label: v, value: v }))"
          />
        </div>
        <div class="f-row span2">
          <label>回测准确率(%)</label>
          <NInput v-model:number="modelModal.form.accuracyPct" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modelModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitModel">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="pointModal.show"
      preset="card"
      :title="pointModal.editingId ? '编辑预测点位' : '新增预测点位'"
      style="width: 560px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>
            期间
            <i>*</i>
          </label>
          <NInput v-model:value="pointModal.form.period" size="small" placeholder="如 2027-03" />
        </div>
        <div class="f-row">
          <label>滚动批次</label>
          <NInput v-model:value="pointModal.form.batch" size="small" />
        </div>
        <div class="f-row">
          <label>
            预测值
            <i>*</i>
          </label>
          <NInput v-model:number="pointModal.form.predicted" size="small" />
        </div>
        <div class="f-row">
          <label>实际值</label>
          <NInput v-model:number="pointModal.form.actual" size="small" placeholder="未到期留空" />
        </div>
        <div class="f-row">
          <label>区间下限</label>
          <NInput v-model:number="pointModal.form.lower" size="small" />
        </div>
        <div class="f-row">
          <label>区间上限</label>
          <NInput v-model:number="pointModal.form.upper" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="pointModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitPoint">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="devModal.show" preset="card" title="偏差成因与纠偏行动维护" style="width: 560px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>偏差成因</label>
          <NInput v-model:value="devModal.form.reason" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row span2">
          <label>
            纠偏行动
            <i>*</i>
          </label>
          <NInput v-model:value="devModal.form.action" type="textarea" size="small" :rows="3" />
        </div>
        <div class="f-row span2">
          <label>责任人</label>
          <NInput v-model:value="devModal.form.owner" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="devModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitDev">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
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
.stat-ok {
  color: var(--pv-success);
}
.stat-warn {
  color: var(--pv-warning);
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.w-120 {
  width: 120px;
}
.w-320 {
  width: 320px;
}
.mc-head-right {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.ops {
  display: flex;
  align-items: center;
  gap: 8px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.model-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
}
.model-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  text-align: left;
  cursor: pointer;
  min-width: 0;
  transition: border-color 0.15s ease;
}
.model-card:hover {
  border-color: var(--pv-primary);
}
.model-card.active {
  border-color: var(--pv-primary);
  box-shadow: inset 0 0 0 1px var(--pv-primary);
}
.mc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.mc-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.5;
}
.mc-meta {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.mc-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: var(--pv-muted);
}
.mc-owner {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-extra {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.hint {
  font-size: 11px;
  color: var(--pv-muted);
}
.legend {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--pv-muted);
}
.legend i {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  display: inline-block;
}
.lg-pred {
  background: var(--pv-primary);
}
.lg-act {
  background: var(--pv-success);
}
.chart {
  display: flex;
  align-items: stretch;
  gap: 8px;
  padding: 12px 8px 4px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  overflow-x: auto;
}
.bar-col {
  flex: 1 1 0;
  min-width: 56px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.bar-group {
  height: 180px;
  width: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 4px;
}
.bar {
  width: 14px;
  min-height: 2px;
  border-radius: 3px 3px 0 0;
}
.bar-pred {
  background: var(--pv-primary);
  opacity: 0.85;
}
.bar-act {
  background: var(--pv-success);
}
.bar-label {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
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
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num),
.num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.strong {
  color: var(--pv-text);
  font-weight: 600;
}
.dt :deep(.cell-text) {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.55;
}
.var--ok {
  color: var(--pv-success);
}
.var--up {
  color: var(--pv-error);
}
.var--down {
  color: var(--pv-warning);
}
.var--warn {
  color: var(--pv-warning);
}
.var--muted {
  color: var(--pv-muted);
}
</style>
