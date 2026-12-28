<script setup lang="ts">
// 20261225-chenweihua：FE-W28-08 风险预警指数模型。
// 模型列表选择；维度权重配置（实时校验合计 100%，不满足则保存禁用并提示）；
// 指数趋势 SVG 折线；维度下钻表；模型发布。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import { warnOpsApi } from '../api/warn-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { type C08Trace, c08AppendTrace, c08Traces } from '../demo/ext/depth-C08';
import type { WarnIndexDimensionRow, WarnIndexModel, WarnIndexWeight } from '../demo/ext/warn-ops';

defineOptions({ name: 'AuditWarnIndex' });

const STORE = 'warn.index';

const STATUS_MAP: Record<string, string> = { DRAFT: '草稿', PUBLISHED: '已发布' };

function statusTagType(status: string): 'default' | 'success' {
  return status === 'PUBLISHED' ? 'success' : 'default';
}

const loading = ref(false);
const err = ref('');
const models = ref<WarnIndexModel[]>([]);
const selectedId = ref<string | null>(null);
const weights = ref<WarnIndexWeight[]>([]);
const saving = ref(false);
const publishing = ref(false);
const detailLoading = ref(false);
const removingId = ref('');
const detailTraces = ref<C08Trace[]>([]);
const createModal = reactive({ show: false, saving: false, form: { name: '', code: '', scope: '集团合并口径' } });

function refreshTraces(): void {
  detailTraces.value = selectedId.value ? c08Traces(STORE, selectedId.value) : [];
}

function openCreate(): void {
  createModal.form = { name: '', code: '', scope: '集团合并口径' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.name.trim()) {
    toastError('请填写模型名称');
    return;
  }
  createModal.saving = true;
  try {
    const id = await warnOpsApi.index.create({ ...createModal.form });
    c08AppendTrace(STORE, id, { action: '新建指数模型', note: createModal.form.name.trim() });
    toastOk('模型草稿已创建，可配置权重后发布（演示内存态）');
    createModal.show = false;
    await load();
    selectedId.value = id;
    await pickModel({ id } as WarnIndexModel);
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

async function removeModel(m: WarnIndexModel): Promise<void> {
  removingId.value = m.id;
  try {
    await warnOpsApi.index.remove(m.id);
    toastOk(`模型「${m.name}」已删除（已发布模型受保护）`);
    if (selectedId.value === m.id) selectedId.value = null;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    removingId.value = '';
  }
}

const selected = computed(() => models.value.find(m => m.id === selectedId.value) || null);

const weightSum = computed(() => weights.value.reduce((acc, w) => acc + (Number(w.weight) || 0), 0));
const weightValid = computed(() => Math.abs(weightSum.value - 100) <= 0.01);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const list = await warnOpsApi.index.list();
    models.value = list || [];
    if (!selectedId.value && models.value.length) selectedId.value = models.value[0].id;
    if (selected.value) weights.value = selected.value.weights.map(w => ({ ...w }));
  } catch (e) {
    err.value = errText(e);
    models.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function pickModel(m: WarnIndexModel): Promise<void> {
  selectedId.value = m.id;
  detailLoading.value = true;
  try {
    const detail = await warnOpsApi.index.detail(m.id);
    weights.value = detail.weights.map(w => ({ ...w }));
    refreshTraces();
  } catch (e) {
    toastError(e);
  } finally {
    detailLoading.value = false;
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出当前模型维度下钻 CSV */
function exportDimensions(): void {
  const rows = selected.value?.dimensionRows || [];
  if (!rows.length) {
    toastError('当前模型暂无维度数据可导出');
    return;
  }
  const lines = [
    ['维度', '得分', '权重(%)', '状态'].map(csvCell).join(','),
    ...rows.map(r => [r.dimension, r.score, r.weight, r.status].map(csvCell).join(','))
  ];
  const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `预警指数维度-${selected.value?.code || 'model'}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${rows.length} 个维度数据`);
}

const trend = computed(() => {
  const trendList = selected.value?.trend || [];
  if (trendList.length < 2) return { points: '', labels: [] as string[], max: 0, min: 0 };
  const scores = trendList.map(t => t.score);
  const max = Math.max(...scores);
  const min = Math.min(...scores);
  const span = max - min || 1;
  const w = 320;
  const chartH = 90;
  const pad = 10;
  const points = trendList
    .map((t, i) => {
      const x = pad + (i * (w - pad * 2)) / (trendList.length - 1);
      const y = chartH - pad - ((t.score - min) / span) * (chartH - pad * 2);
      return `${x},${y}`;
    })
    .join(' ');
  return { points, labels: trendList.map(t => t.period), max, min };
});

async function saveWeights(): Promise<void> {
  if (!selected.value) return;
  if (!weightValid.value) {
    toastError(`权重合计必须为 100%，当前为 ${weightSum.value}%`);
    return;
  }
  saving.value = true;
  try {
    const res = await warnOpsApi.index.saveWeights(selected.value.id, weights.value);
    c08AppendTrace(STORE, selected.value.id, {
      action: '保存权重配置',
      note: `权重合计 ${weightSum.value}%，共 ${weights.value.length} 个维度`
    });
    toastOk('权重已保存并留痕');
    const idx = models.value.findIndex(m => m.id === res.id);
    if (idx >= 0) models.value[idx] = res;
    weights.value = res.weights.map(w => ({ ...w }));
    refreshTraces();
  } catch (e) {
    toastError(e);
  } finally {
    saving.value = false;
  }
}

async function publish(): Promise<void> {
  if (!selected.value) return;
  publishing.value = true;
  try {
    const res = await warnOpsApi.index.publish(selected.value.id);
    c08AppendTrace(STORE, selected.value.id, { action: '发布指数模型', note: selected.value.name });
    toastOk('指数模型已发布，预警规则可引用该模型');
    refreshTraces();
    const idx = models.value.findIndex(m => m.id === res.id);
    if (idx >= 0) models.value[idx] = res;
  } catch (e) {
    toastError(e);
  } finally {
    publishing.value = false;
  }
}

function dimStatusType(status: string): 'error' | 'warning' | 'success' {
  if (status === '重点关注') return 'error';
  if (status === '关注') return 'warning';
  return 'success';
}

const dimensionColumns = [
  { title: '维度', key: 'dimension' },
  {
    title: '得分',
    key: 'score',
    width: 90,
    render: (r: WarnIndexDimensionRow) => h('span', { class: 'num' }, String(r.score))
  },
  {
    title: '权重',
    key: 'weight',
    width: 90,
    render: (r: WarnIndexDimensionRow) => h('span', { class: 'num' }, `${r.weight}%`)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: WarnIndexDimensionRow) =>
      h(NTag, { size: 'tiny', bordered: false, type: dimStatusType(r.status) }, () => r.status)
  }
];
</script>

<template>
  <AuditPage title="风险预警指数" desc="多维度风险预警指数模型：权重配置、趋势走势与维度下钻">
    <PageAiAdvice page-key="warn/index" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建模型</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="layout">
        <div class="card">
          <div class="panel-head">
            <span class="panel-title">指数模型</span>
          </div>
          <div class="model-list">
            <button
              v-for="m in models"
              :key="m.id"
              class="model-item"
              :class="{ active: selectedId === m.id }"
              @click="pickModel(m)"
            >
              <div class="model-main">
                <div class="model-name">{{ m.name }}</div>
                <div class="model-meta">{{ m.code }} · {{ m.scope }}</div>
              </div>
              <div class="model-side">
                <span class="model-score">{{ m.score }}</span>
                <NTag size="tiny" :bordered="false" :type="statusTagType(m.status)">
                  {{ STATUS_MAP[m.status] }}
                </NTag>
                <NPopconfirm @positive-click.stop="removeModel(m)">
                  <template #trigger>
                    <NButton text size="tiny" type="error" :loading="removingId === m.id" @click.stop>删除</NButton>
                  </template>
                  确认删除草稿模型「{{ m.name }}」？已发布模型受保护。
                </NPopconfirm>
              </div>
            </button>
            <div v-if="!models.length">
              <NEmpty description="暂无指数模型，可新建草稿模型" size="small">
                <NButton size="small" type="primary" @click="openCreate">新建模型</NButton>
              </NEmpty>
            </div>
          </div>
        </div>

        <div class="side">
          <div v-if="selected" class="card">
            <div class="panel-head">
              <span class="panel-title">{{ selected.name }}</span>
              <NTag size="small" :bordered="false" :type="statusTagType(selected.status)">
                {{ STATUS_MAP[selected.status] }}
              </NTag>
            </div>

            <div class="kpi-row">
              <div class="kpi">
                <div class="kpi-label">当前指数</div>
                <div class="kpi-value">{{ selected.score }}</div>
              </div>
              <div class="kpi">
                <div class="kpi-label">权重合计</div>
                <div class="kpi-value" :class="{ invalid: !weightValid }">{{ weightSum }}%</div>
              </div>
            </div>

            <div class="block">
              <label>指数趋势</label>
              <svg viewBox="0 0 320 90" class="trend">
                <polyline :points="trend.points" class="trend-line" />
                <circle
                  v-for="(lab, i) in trend.labels"
                  :key="lab"
                  :cx="20 + (i * 280) / Math.max(1, trend.labels.length - 1)"
                  :cy="80 - ((selected.trend[i].score - trend.min) / Math.max(1, trend.max - trend.min)) * 64"
                  r="3"
                  class="trend-dot"
                />
                <text
                  v-for="(lab, i) in trend.labels"
                  :key="'t' + lab"
                  :x="20 + (i * 280) / Math.max(1, trend.labels.length - 1)"
                  y="88"
                  text-anchor="middle"
                  class="trend-label"
                >
                  {{ lab.slice(5) }}
                </text>
              </svg>
            </div>

            <div class="block">
              <label>维度权重配置</label>
              <div class="weight-list">
                <div v-for="w in weights" :key="w.dimension" class="weight-row">
                  <span class="weight-name">{{ w.dimension }}</span>
                  <NInputNumber
                    v-model:value="w.weight"
                    size="small"
                    :min="0"
                    :max="100"
                    :step="1"
                    class="weight-input"
                  />
                  <span class="weight-unit">%</span>
                </div>
                <NEmpty v-if="!weights.length" description="暂无权重配置" size="small" />
              </div>
              <div v-if="!weightValid" class="weight-error">权重合计须为 100%，当前 {{ weightSum }}%，请调整后保存</div>
            </div>

            <NSpin :show="detailLoading">
              <NDataTable
                class="dt"
                :columns="dimensionColumns"
                :data="selected.dimensionRows"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(r: WarnIndexDimensionRow) => r.dimension"
              >
                <template #empty>
                  <NEmpty description="暂无维度下钻数据" size="small" />
                </template>
              </NDataTable>
            </NSpin>

            <div class="d-links">
              <NButton size="small" type="primary" :disabled="!weightValid" :loading="saving" @click="saveWeights">
                保存权重
              </NButton>
              <NPopconfirm v-if="selected.status !== 'PUBLISHED'" @positive-click="publish">
                <template #trigger>
                  <NButton size="small" :loading="publishing">发布模型</NButton>
                </template>
                确认发布指数模型「{{ selected.name }}」？发布后权重口径将对预警计算生效。
              </NPopconfirm>
              <NButton v-else size="small" disabled title="模型已发布">已发布</NButton>
              <NButton size="small" ghost type="primary" @click="exportDimensions">导出维度 CSV</NButton>
              <NPopconfirm @positive-click="removeModel(selected)">
                <template #trigger>
                  <NButton size="small" type="error" ghost :loading="removingId === selected.id">删除模型</NButton>
                </template>
                确认删除该草稿模型？已发布模型受保护。
              </NPopconfirm>
            </div>

            <div class="block">
              <label>操作留痕（演示内存态）</label>
              <div v-for="(t, i) in detailTraces" :key="i" class="trace-row">
                <span class="trace-time">{{ t.at }}</span>
                <NTag size="tiny" :bordered="false" type="success">{{ t.action }}</NTag>
                <span class="trace-by">{{ t.operator }}</span>
                <span v-if="t.note" class="trace-note">{{ t.note }}</span>
              </div>
              <NEmpty v-if="!detailTraces.length" description="本次会话暂无写操作留痕" size="small" />
            </div>
          </div>
          <div v-else>
            <NEmpty description="暂无模型详情，请选择或新建模型" size="small">
              <NButton size="small" type="primary" @click="openCreate">新建模型</NButton>
            </NEmpty>
          </div>
        </div>
      </div>
    </NSpin>

    <NModal v-model:show="createModal.show" preset="card" class="create-modal" title="新建风险预警指数模型">
      <div class="form-block">
        <label>
          模型名称
          <i>*</i>
        </label>
        <NInput
          v-model:value="createModal.form.name"
          size="small"
          maxlength="60"
          placeholder="如：集团资金风险预警指数"
        />
        <label>模型编号</label>
        <NInput v-model:value="createModal.form.code" size="small" maxlength="40" placeholder="留空自动生成" />
        <label>适用范围</label>
        <NInput v-model:value="createModal.form.scope" size="small" maxlength="60" placeholder="如：集团合并口径" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">创建草稿</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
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
/* 20261227-chenweihua：列内卡片撑满整列，避免底部留空 */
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
.model-list {
  display: flex;
  flex-direction: column;
}
.model-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 12px 0;
  border: 0;
  border-bottom: 1px solid var(--pv-border-soft);
  background: transparent;
  cursor: pointer;
  text-align: left;
}
.model-item:last-child {
  border-bottom: 0;
}
.model-item.active .model-name {
  color: var(--pv-primary);
}
.model-main {
  min-width: 0;
}
.model-name {
  color: var(--pv-text);
  font-size: 13px;
}
.model-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.model-side {
  display: flex;
  align-items: center;
  gap: 8px;
}
.model-score {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 12px;
}
.kpi {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.kpi-value {
  margin-top: 4px;
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-value.invalid {
  color: var(--pv-error);
}
.block {
  margin-bottom: 12px;
}
.block label {
  display: block;
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.trend {
  width: 100%;
  display: block;
}
.trend-line {
  fill: none;
  stroke: rgb(var(--primary-color));
  stroke-width: 1.5;
}
.trend-dot {
  fill: rgb(var(--primary-color));
}
.trend-label {
  font-size: 11px;
  fill: var(--pv-muted);
}
.weight-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 8px;
}
.weight-row {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr) 24px;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.weight-name {
  color: var(--pv-text-2);
}
.weight-input {
  width: 120px;
}
.weight-unit {
  color: var(--pv-muted);
}
.weight-error {
  font-size: 12px;
  color: var(--pv-error);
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.d-links {
  display: flex;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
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
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
.trace-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--pv-border-soft);
  font-size: 12px;
}
.trace-time {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.trace-by {
  color: var(--pv-text-2);
}
.trace-note {
  flex-basis: 100%;
  color: var(--pv-text);
}
.create-modal {
  width: 520px;
  max-width: calc(100vw - 32px);
}
.form-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.form-block label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.form-block label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.model-side {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
