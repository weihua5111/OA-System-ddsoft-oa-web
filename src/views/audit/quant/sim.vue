<script setup lang="ts">
// 20261226：需求追溯 FE-W14-04（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-W29-04 蒙特卡洛模拟。
// 参数表单（正态 / 三角 / 均匀；均值 / 标准差 / 最小 / 最大；迭代次数；置信水平）；
// 可编辑相关性矩阵与参数校验；内存抽样计算（1000 次以内）→ 分布直方图 SVG + VaR / CVaR / 均值 / P5 / P95 指标卡；导出提示。
// 数据出口：quantCoreApi（/audit/v1/quant/**）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { quantCoreApi } from '../api/quant-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c08FilterDeleted, c08MarkDeleted, c08Now } from '../demo/ext/depth-C08';
import type { DistType, SimPreset, SimResult } from '../demo/ext/quant-core';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'QuantSim' });

const loading = ref(false);
const err = ref('');
const presets = ref<SimPreset[]>([]);
const result = ref<SimResult | null>(null);
const running = ref(false);

const DIST_OPTIONS: Array<{ label: string; value: DistType }> = [
  { label: '正态分布', value: 'NORMAL' },
  { label: '三角分布', value: 'TRIANG' },
  { label: '均匀分布', value: 'UNIFORM' }
];
const CONF_OPTIONS = [
  { label: '90%', value: 90 },
  { label: '95%', value: 95 },
  { label: '99%', value: 99 }
];

const corrLabels = ['净利润', '经营现金流', '营业收入', '融资成本'];
const corrMatrix = ref<number[][]>([
  [1, 0.72, 0.58, -0.31],
  [0.72, 1, 0.64, -0.26],
  [0.58, 0.64, 1, -0.18],
  [-0.31, -0.26, -0.18, 1]
]);

const form = reactive({
  presetId: '',
  distribution: 'NORMAL' as DistType,
  mean: 8.6,
  stdDev: 1.9,
  min: 3.2,
  max: 14.0,
  iterations: 1000,
  confidence: 95
});

const corrErrors = computed(() => {
  const errs: string[] = [];
  corrMatrix.value.forEach((row, i) => {
    row.forEach((v, j) => {
      if (!Number.isFinite(v) || v < -1 || v > 1)
        errs.push(`相关性须在 -1～1 之间（${corrLabels[i]}×${corrLabels[j]}）`);
      if (i === j && Math.abs(v - 1) > 1e-9) errs.push('对角线相关性须为 1');
      if (i !== j && Math.abs(v - corrMatrix.value[j][i]) > 1e-9) errs.push('矩阵须对称');
    });
  });
  return [...new Set(errs)];
});

/** 本会话新增预设（刷新复位），与种子预设合并 */
const createdPresets = ref<SimPreset[]>([]);
const displayPresets = computed(() => [...createdPresets.value, ...c08FilterDeleted('quant.simPreset', presets.value)]);

const presetOptions = computed(() =>
  displayPresets.value.map(p => ({
    label: `${p.name}（${DIST_OPTIONS.find(d => d.value === p.distribution)?.label}）`,
    value: p.id
  }))
);

const presetModal = reactive({ show: false, name: '' });

function openSavePreset(): void {
  presetModal.name = '';
  presetModal.show = true;
}

function savePreset(): void {
  const name = presetModal.name.trim();
  if (!name) {
    toastError('请填写预设名称');
    return;
  }
  const preset: SimPreset = {
    id: `P-NEW-${Date.now()}`,
    name,
    distribution: form.distribution,
    mean: Number(form.mean),
    stdDev: Number(form.stdDev),
    min: Number(form.min),
    max: Number(form.max),
    iterations: Number(form.iterations),
    confidence: form.confidence,
    description: '本会话保存的参数预设（演示内存态，刷新复位）'
  };
  createdPresets.value.unshift(preset);
  form.presetId = preset.id;
  presetModal.show = false;
  toastOk('参数预设已保存（演示内存态）');
}

function removePreset(id: string): void {
  const created = createdPresets.value.find(p => p.id === id);
  if (created) {
    createdPresets.value = createdPresets.value.filter(p => p.id !== id);
  } else {
    c08MarkDeleted('quant.simPreset', id);
  }
  if (form.presetId === id) form.presetId = '';
  toastOk('预设已删除（演示内存态，刷新复位）');
}

/** 本会话模拟运行记录 */
interface SimHistoryRow {
  at: string;
  summary: string;
  result: SimResult;
}
const history = ref<SimHistoryRow[]>([]);
function loadHistory(row: SimHistoryRow): void {
  result.value = row.result;
  toastOk('已载入该次模拟结果');
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    presets.value = await quantCoreApi.sim.presets();
  } catch (e) {
    err.value = errText(e);
    presets.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function applyPreset(id: string): void {
  const p = displayPresets.value.find(x => x.id === id);
  if (!p) return;
  form.distribution = p.distribution;
  form.mean = p.mean;
  form.stdDev = p.stdDev;
  form.min = p.min;
  form.max = p.max;
  form.iterations = p.iterations;
  form.confidence = p.confidence;
  result.value = null;
}

function validate(): string | null {
  if (corrErrors.value.length) return corrErrors.value[0];
  const it = Number(form.iterations);
  if (!Number.isFinite(it) || it < 100 || it > 1000) return '迭代次数须在 100–1000 之间';
  if (!Number.isFinite(Number(form.mean))) return '均值须为数字';
  if (form.distribution === 'NORMAL') {
    if (!(Number(form.stdDev) > 0)) return '正态分布标准差须大于 0';
  } else if (!(Number(form.max) > Number(form.min))) return '取值上限须大于下限';
  return null;
}

async function run(): Promise<void> {
  const bad = validate();
  if (bad) {
    toastError(bad);
    return;
  }
  running.value = true;
  try {
    result.value = await quantCoreApi.sim.run({
      distribution: form.distribution,
      mean: Number(form.mean),
      stdDev: Number(form.stdDev),
      min: Number(form.min),
      max: Number(form.max),
      iterations: Number(form.iterations),
      confidence: form.confidence,
      corrLabels,
      corrMatrix: corrMatrix.value.map(r => [...r])
    });
    history.value.unshift({
      at: c08Now(),
      summary: `${DIST_OPTIONS.find(d => d.value === form.distribution)?.label || form.distribution} · ${form.iterations} 次 · 置信 ${form.confidence}%`,
      result: result.value
    });
    toastOk('模拟完成，结果已写入本会话运行记录');
  } catch (e) {
    toastError(e);
  } finally {
    running.value = false;
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 真实导出模拟结果 CSV：参数 + 风险指标 + 直方图分桶 */
function exportResult(): void {
  const r = result.value;
  if (!r) {
    toastError('请先运行模拟');
    return;
  }
  const f = form;
  const lines: string[] = [];
  lines.push(['蒙特卡洛模拟结果'].map(csvCell).join(','));
  lines.push(
    ['分布类型', '置信水平(%)', '均值', '标准差', '最小值', '最大值', '迭代次数', '耗时(ms)'].map(csvCell).join(',')
  );
  lines.push(
    [
      DIST_OPTIONS.find(d => d.value === f.distribution)?.label || f.distribution,
      f.confidence,
      f.mean,
      f.stdDev,
      f.min,
      f.max,
      f.iterations,
      r.elapsedMs
    ]
      .map(csvCell)
      .join(',')
  );
  lines.push('');
  lines.push(['风险指标', '数值'].map(csvCell).join(','));
  lines.push(['VaR', r.varValue].map(csvCell).join(','));
  lines.push(['CVaR', r.cvarValue].map(csvCell).join(','));
  lines.push(['均值', r.mean].map(csvCell).join(','));
  lines.push(['P5', r.p5].map(csvCell).join(','));
  lines.push(['P50', r.p50].map(csvCell).join(','));
  lines.push(['P95', r.p95].map(csvCell).join(','));
  lines.push('');
  lines.push(['直方图分桶', '样本数'].map(csvCell).join(','));
  r.histogram.forEach(b => lines.push([b.bucket, b.count].map(csvCell).join(',')));
  const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `蒙特卡洛模拟结果-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`模拟结果已导出 CSV（${r.histogram.length} 个分桶）`);
}

const histogram = computed(() => {
  if (!result.value || !result.value.histogram.length) return null;
  const max = Math.max(...result.value.histogram.map(bucket => bucket.count), 1);
  const width = 720;
  const height = 220;
  const barW = Math.floor((width - 40) / result.value.histogram.length) - 8;
  return {
    width,
    height,
    max,
    barW,
    bars: result.value.histogram.map((bucket, i) => ({
      label: bucket.bucket,
      count: bucket.count,
      x: 24 + i * (barW + 8),
      h: (bucket.count / max) * 130,
      y: 170 - (bucket.count / max) * 130
    }))
  };
});

const corrRows = computed(() => corrMatrix.value.map((_, i) => ({ key: i })));

const corrColumns = [
  {
    title: '',
    key: 'label',
    width: 110,
    render: (_r: { key: number }, rowIndex: number) => h('span', { class: 'corr-row-head' }, corrLabels[rowIndex])
  },
  ...corrLabels.map((label, j) => ({
    title: label,
    key: `corr-${j}`,
    width: 120,
    render: (_r: { key: number }, rowIndex: number) =>
      h(NInput, {
        value: String(corrMatrix.value[rowIndex][j]),
        size: 'tiny',
        disabled: rowIndex === j,
        'onUpdate:value': (val: string) => {
          corrMatrix.value[rowIndex][j] = Number(val) || 0;
        }
      })
  }))
];
</script>

<template>
  <AuditPage title="蒙特卡洛模拟" desc="分布参数设定 · 相关性矩阵 · 抽样迭代 · VaR / CVaR 与分位数区间 · 分布直方图">
    <PageAiAdvice page-key="quant/sim" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" :disabled="!result" @click="exportResult">导出结果</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="layout">
        <PanelCard title="模拟参数" extra="演示口径：内存抽样，迭代次数上限 1000">
          <div class="form-grid">
            <div class="f-row span2">
              <label>预设方案</label>
              <NSelect
                v-model:value="form.presetId"
                size="small"
                placeholder="选择预设方案后自动填充参数"
                clearable
                :options="presetOptions"
                @update:value="applyPreset"
              />
              <div class="preset-ops">
                <NButton size="tiny" type="primary" ghost @click="openSavePreset">保存当前参数为预设</NButton>
                <NPopconfirm v-if="form.presetId" @positive-click="removePreset(form.presetId)">
                  <template #trigger>
                    <NButton size="tiny" type="error" ghost>删除当前预设</NButton>
                  </template>
                  确认删除该参数预设？演示内存态，刷新复位。
                </NPopconfirm>
              </div>
            </div>
            <div class="f-row">
              <label>分布类型</label>
              <NSelect v-model:value="form.distribution" size="small" :options="DIST_OPTIONS" />
            </div>
            <div class="f-row">
              <label>置信水平</label>
              <NSelect v-model:value="form.confidence" size="small" :options="CONF_OPTIONS" />
            </div>
            <div class="f-row">
              <label>均值</label>
              <NInput
                :value="inputText(form.mean)"
                size="small"
                :type="numberInputType"
                @update:value="(v: string) => setInputValue(form, 'mean', v)"
              />
            </div>
            <div class="f-row">
              <label>标准差</label>
              <NInput
                :value="inputText(form.stdDev)"
                size="small"
                :type="numberInputType"
                @update:value="(v: string) => setInputValue(form, 'stdDev', v)"
              />
            </div>
            <div class="f-row">
              <label>最小值</label>
              <NInput
                :value="inputText(form.min)"
                size="small"
                :type="numberInputType"
                @update:value="(v: string) => setInputValue(form, 'min', v)"
              />
            </div>
            <div class="f-row">
              <label>最大值</label>
              <NInput
                :value="inputText(form.max)"
                size="small"
                :type="numberInputType"
                @update:value="(v: string) => setInputValue(form, 'max', v)"
              />
            </div>
            <div class="f-row span2">
              <label>迭代次数</label>
              <NInput
                :value="inputText(form.iterations)"
                size="small"
                :type="numberInputType"
                placeholder="100–1000"
                @update:value="(v: string) => setInputValue(form, 'iterations', v)"
              />
            </div>
          </div>

          <div class="corr-head">
            <span>相关性矩阵</span>
            <NTag v-if="corrErrors.length" size="tiny" type="error" :bordered="false">参数待校验</NTag>
            <NTag v-else size="tiny" type="success" :bordered="false">校验通过</NTag>
          </div>
          <NDataTable
            class="dt corr-dt"
            :columns="corrColumns"
            :data="corrRows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: { key: number }) => r.key"
          >
            <template #empty>
              <NEmpty description="暂无相关性矩阵" size="small" />
            </template>
          </NDataTable>
          <div v-if="corrErrors.length" class="corr-err">
            <div v-for="e in corrErrors" :key="e">· {{ e }}</div>
          </div>

          <div class="run-bar">
            <NButton size="small" type="primary" :loading="running" @click="run">运行模拟</NButton>
            <span v-if="result" class="run-hint">
              迭代 {{ result.iterations }} 次 · 置信 {{ result.confidence }}% · 耗时 {{ result.elapsedMs }} ms
            </span>
          </div>
        </PanelCard>

        <PanelCard title="模拟结果" :extra="result ? `P50 ${result.p50} · 均值 ${result.mean}` : ''">
          <div v-if="result" class="kpi-grid">
            <div class="kpi-card">
              <span class="kpi-num danger">{{ result.varValue }}</span>
              <span class="kpi-label">VaR（{{ result.confidence }}%）</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-num danger">{{ result.cvarValue }}</span>
              <span class="kpi-label">CVaR（尾部均值）</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-num">{{ result.mean }}</span>
              <span class="kpi-label">均值</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-num">{{ result.p5 }}</span>
              <span class="kpi-label">P5</span>
            </div>
            <div class="kpi-card">
              <span class="kpi-num">{{ result.p95 }}</span>
              <span class="kpi-label">P95</span>
            </div>
          </div>

          <div v-if="histogram" class="chart-wrap">
            <svg :viewBox="`0 0 ${histogram.width} ${histogram.height}`" class="chart" role="img">
              <g v-for="b in histogram.bars" :key="b.label">
                <rect :x="b.x" :y="b.y" :width="histogram.barW" :height="b.h" class="hist-bar">
                  <title>{{ b.label }}：{{ b.count }} 次</title>
                </rect>
                <text :x="b.x + histogram.barW / 2" y="188" class="hist-label">{{ b.count }}</text>
                <text :x="b.x + histogram.barW / 2" y="204" class="hist-x-label">{{ b.label }}</text>
              </g>
            </svg>
            <div class="hist-x">分布区间（分桶），共 {{ result?.histogram.length ?? 0 }} 桶</div>
          </div>
          <NEmpty v-else description="设定参数后点击「运行模拟」，分布直方图与风险指标在此展示" size="small" />
        </PanelCard>

        <PanelCard title="本会话运行记录" extra="刷新复位，可重新载入结果">
          <NEmpty v-if="!history.length" description="暂无运行记录，运行模拟后在此留痕" size="small" />
          <div v-for="(row, i) in history" :key="`${row.at}-${i}`" class="hist-row">
            <span class="hist-time">{{ row.at }}</span>
            <span class="hist-summary">{{ row.summary }}</span>
            <span class="hist-var">VaR {{ row.result.varValue }}</span>
            <NButton size="tiny" text type="primary" @click="loadHistory(row)">载入</NButton>
            <NButton size="tiny" text type="error" @click="history.splice(i, 1)">删除</NButton>
          </div>
        </PanelCard>
      </div>
    </NSpin>

    <NModal v-model:show="presetModal.show" preset="card" class="c08-modal" title="保存参数预设">
      <div class="preset-name-row">
        <label>
          预设名称
          <i>*</i>
        </label>
        <NInput
          v-model:value="presetModal.name"
          size="small"
          placeholder="如：Q4 利率冲击基准预设"
          @keyup.enter="savePreset"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="presetModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="savePreset">保存预设</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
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
.corr-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 16px 0 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.corr-dt :deep(.n-data-table-td) {
  padding: 6px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  vertical-align: middle;
}
.corr-dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.corr-dt :deep(.corr-row-head) {
  display: block;
  font-weight: 600;
  color: var(--pv-text-2);
  text-align: center;
  white-space: nowrap;
}
.corr-err {
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.6;
  color: rgb(var(--error-color));
}
.run-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 16px;
}
.run-hint {
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  min-width: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-num.danger {
  color: rgb(var(--error-color));
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.chart-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}
.chart {
  width: 100%;
  max-width: 760px;
  height: auto;
}
.hist-bar {
  fill: rgb(var(--primary-color) / 0.6);
}
.hist-label {
  font-size: 11px;
  fill: var(--pv-muted);
  text-anchor: middle;
}
.hist-x-label {
  font-size: 12px;
  fill: var(--pv-muted);
  text-anchor: middle;
}
.hist-x {
  font-size: 12px;
  color: var(--pv-muted);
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
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
