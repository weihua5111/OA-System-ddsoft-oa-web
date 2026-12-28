<script setup lang="ts">
// 20261225-chenweihua：FE-W29-03 情景与压力测试。
// 情景列表（基准 / 不利 / 极端，含概率、描述）；冲击因子表格；选择情景运行压力测试 →
// SVG 分组柱状对比图 + 结果表；新增情景弹窗（因子可增删），内存操作。
// 数据出口：quantCoreApi（/audit/v1/quant/**）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { quantCoreApi } from '../api/quant-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c08FilterDeleted, c08MarkDeleted } from '../demo/ext/depth-C08';
import type { RiskScenario, ScenarioResultRow, ScenarioType } from '../demo/ext/quant-core';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'QuantScenario' });

const loading = ref(false);
const err = ref('');
const scenarios = ref<RiskScenario[]>([]);
const activeId = ref('');
const result = ref<ScenarioResultRow[]>([]);
const running = ref(false);

const TYPE_MAP: Record<ScenarioType, { text: string; tone: 'green' | 'yellow' | 'red' | 'info' }> = {
  BASE: { text: '基准', tone: 'green' },
  ADVERSE: { text: '不利', tone: 'yellow' },
  EXTREME: { text: '极端', tone: 'red' }
};

const active = computed(() => scenarios.value.find(s => s.id === activeId.value) || scenarios.value[0]);

const typeOptions = (Object.keys(TYPE_MAP) as ScenarioType[]).map(k => ({ label: TYPE_MAP[k].text, value: k }));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    scenarios.value = c08FilterDeleted('quant.scenario', await quantCoreApi.scenario.list());
    if (!activeId.value && scenarios.value.length) activeId.value = scenarios.value[0].id;
    result.value = [];
  } catch (e) {
    err.value = errText(e);
    scenarios.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function selectScenario(id: string): Promise<void> {
  activeId.value = id;
  result.value = [];
}

async function runStress(): Promise<void> {
  if (!active.value) return;
  running.value = true;
  try {
    result.value = await quantCoreApi.scenario.run(active.value.id);
    toastOk('压力测试完成');
  } catch (e) {
    toastError(e);
  } finally {
    running.value = false;
  }
}

// ---------------- 新增情景 ----------------

const emptyFactor = () => ({ name: '', shockPct: 0, impactIndicator: '', baselineValue: 0, description: '' });

const createModal = reactive({
  show: false,
  saving: false,
  form: {
    name: '',
    type: 'ADVERSE' as ScenarioType,
    probability: 10,
    description: '',
    owner: '',
    factors: [emptyFactor()] as Array<ReturnType<typeof emptyFactor>>
  }
});

function openCreate(): void {
  createModal.form = {
    name: '',
    type: 'ADVERSE',
    probability: 10,
    description: '',
    owner: '',
    factors: [emptyFactor()]
  };
  createModal.show = true;
}

function addFactor(): void {
  createModal.form.factors.push(emptyFactor());
}

function removeFactor(idx: number): void {
  createModal.form.factors.splice(idx, 1);
}

async function submitCreate(): Promise<void> {
  const f = createModal.form;
  if (!f.name.trim()) {
    toastError('请填写情景名称');
    return;
  }
  const p = Number(f.probability);
  if (!Number.isFinite(p) || p < 0 || p > 100) {
    toastError('概率须在 0–100 之间');
    return;
  }
  if (!f.factors.length || f.factors.some(x => !x.name.trim() || !x.impactIndicator.trim())) {
    toastError('请至少填写一个完整冲击因子（因子名称 / 影响指标）');
    return;
  }
  createModal.saving = true;
  try {
    await quantCoreApi.scenario.create({
      name: f.name.trim(),
      type: f.type,
      probability: p,
      description: f.description.trim(),
      owner: f.owner.trim() || '风控部',
      factors: f.factors.map(x => ({
        name: x.name.trim(),
        shockPct: Number(x.shockPct),
        impactIndicator: x.impactIndicator.trim(),
        baselineValue: Number(x.baselineValue),
        description: x.description.trim()
      }))
    });
    toastOk('情景已创建');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出压力测试结果 CSV */
function exportResult(): void {
  if (!result.value.length) {
    toastError('请先运行压力测试');
    return;
  }
  const lines = [
    ['情景', active.value?.name || ''].map(csvCell).join(','),
    ['类型', active.value ? TYPE_MAP[active.value.type].text : ''].map(csvCell).join(','),
    [],
    ['冲击因子', '影响指标', '冲击幅度(%)', '基准值', '压力值', 'P50', 'P90'].map(csvCell).join(','),
    ...result.value.map(r =>
      [r.factorName, r.indicator, r.shockPct, r.baselineValue, r.stressedValue, r.p50, r.p90].map(csvCell).join(',')
    )
  ];
  const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `压力测试结果-${active.value?.name || 'scenario'}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${result.value.length} 个因子的压力测试结果`);
}

// ---------------- 对比图 ----------------

const chart = computed(() => {
  if (!result.value.length) return null;
  const rows = result.value;
  const max = Math.max(...rows.flatMap(r => [r.baselineValue, r.stressedValue]));
  const top = max || 1;
  const barW = 22;
  const gap = 18;
  const groupW = barW * 2 + gap;
  const width = Math.max(rows.length * (groupW + 24) + 40, 320);
  const height = 240;
  const chartH = 160;
  const y = (v: number): number => 190 - (v / top) * chartH;
  const groups = rows.map((r, i) => {
    const x = 40 + i * (groupW + 24);
    return {
      r,
      x,
      baseY: y(r.baselineValue),
      stressY: y(r.stressedValue),
      baseH: 190 - y(r.baselineValue),
      stressH: 190 - y(r.stressedValue)
    };
  });
  return { width, height, groups, top };
});

type ScenarioFactor = RiskScenario['factors'][number];

// ---------------- 情景删除 / 既有情景因子维护（演示内存态） ----------------

function removeScenario(s: RiskScenario): void {
  c08MarkDeleted('quant.scenario', s.id);
  scenarios.value = scenarios.value.filter(x => x.id !== s.id);
  if (activeId.value === s.id) activeId.value = scenarios.value[0]?.id || '';
  result.value = [];
  toastOk(`情景「${s.name}」已删除（演示内存态，刷新复位）`);
}

const factorModal = reactive({
  show: false,
  form: { name: '', shockPct: 0, impactIndicator: '', baselineValue: 0, description: '' }
});

function openFactorCreate(): void {
  if (!active.value) {
    toastError('请先选择情景');
    return;
  }
  factorModal.form = { name: '', shockPct: 0, impactIndicator: '', baselineValue: 0, description: '' };
  factorModal.show = true;
}

function submitFactor(): void {
  const s = active.value;
  if (!s) return;
  const f = factorModal.form;
  if (!f.name.trim() || !f.impactIndicator.trim()) {
    toastError('请填写因子名称与影响指标');
    return;
  }
  if (!Number.isFinite(f.shockPct) || !Number.isFinite(f.baselineValue)) {
    toastError('冲击幅度与基准值须为数字');
    return;
  }
  s.factors.push({
    id: `F-NEW-${Date.now()}`,
    name: f.name.trim(),
    shockPct: f.shockPct,
    impactIndicator: f.impactIndicator.trim(),
    baselineValue: f.baselineValue,
    description: f.description.trim()
  } as ScenarioFactor);
  factorModal.show = false;
  toastOk('冲击因子已追加（演示内存态）');
}

function removeFactorRow(index: number): void {
  const s = active.value;
  if (!s) return;
  s.factors.splice(index, 1);
  toastOk('冲击因子已删除（演示内存态）');
}

const factorColumns = [
  { title: '冲击因子', key: 'name', minWidth: 140 },
  {
    title: '冲击幅度',
    key: 'shockPct',
    width: 120,
    render: (f: ScenarioFactor) => h('span', { class: ['num', f.shockPct < 0 ? 'neg' : 'pos'] }, `${f.shockPct}%`)
  },
  { title: '影响指标', key: 'impactIndicator', width: 140 },
  {
    title: '基准值',
    key: 'baselineValue',
    width: 120,
    render: (f: ScenarioFactor) => h('span', { class: 'num' }, String(f.baselineValue))
  },
  {
    title: '说明',
    key: 'description',
    minWidth: 160,
    render: (f: ScenarioFactor) => h('div', { class: 'ellipsis' }, f.description)
  },
  {
    title: '操作',
    key: 'ops',
    width: 70,
    render: (_f: ScenarioFactor, index: number) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => removeFactorRow(index) },
        {
          trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
          default: () => '确认删除该冲击因子？演示内存态，刷新复位。'
        }
      )
  }
];

const resultColumns = [
  { title: '冲击因子', key: 'factorName', minWidth: 140 },
  { title: '影响指标', key: 'indicator', minWidth: 140 },
  {
    title: '冲击幅度',
    key: 'shockPct',
    width: 110,
    render: (r: ScenarioResultRow) => h('span', { class: ['num', r.shockPct < 0 ? 'neg' : 'pos'] }, `${r.shockPct}%`)
  },
  {
    title: '基准值',
    key: 'baselineValue',
    width: 110,
    render: (r: ScenarioResultRow) => h('span', { class: 'num' }, r.baselineValue.toFixed(2))
  },
  {
    title: '压力值',
    key: 'stressedValue',
    width: 110,
    render: (r: ScenarioResultRow) => h('span', { class: 'num' }, r.stressedValue.toFixed(2))
  },
  {
    title: 'P50',
    key: 'p50',
    width: 110,
    render: (r: ScenarioResultRow) => h('span', { class: 'num' }, r.p50.toFixed(2))
  },
  {
    title: 'P90',
    key: 'p90',
    width: 110,
    render: (r: ScenarioResultRow) => h('span', { class: 'num' }, r.p90.toFixed(2))
  }
];
</script>

<template>
  <AuditPage
    title="情景与压力测试"
    desc="基准 / 不利 / 极端情景设定 · 冲击因子影响测算 · 基准与压力情景对比 · 尾部风险识别"
  >
    <PageAiAdvice page-key="quant/scenario" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增情景</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <PanelCard title="情景清单" :extra="`共 ${scenarios.length} 个情景`">
        <div class="scn-list">
          <div
            v-for="s in scenarios"
            :key="s.id"
            class="scn-item"
            :class="{ active: s.id === activeId }"
            @click="selectScenario(s.id)"
          >
            <div class="scn-head">
              <span class="scn-name">{{ s.name }}</span>
              <LightTag :tone="TYPE_MAP[s.type].tone" :text="TYPE_MAP[s.type].text" />
              <span class="scn-prob">概率 {{ s.probability }}%</span>
              <NPopconfirm @positive-click.stop="removeScenario(s)">
                <template #trigger>
                  <NButton text type="error" size="tiny" class="scn-del" @click.stop>删除</NButton>
                </template>
                确认删除情景「{{ s.name }}」及其因子？演示内存态，刷新复位。
              </NPopconfirm>
            </div>
            <div class="scn-desc">{{ s.description }}</div>
            <div class="scn-meta">
              <span>责任人：{{ s.owner }}</span>
              <span>更新：{{ s.updatedAt }}</span>
              <span>{{ s.factors.length }} 个冲击因子</span>
            </div>
          </div>
          <NEmpty v-if="!scenarios.length" description="暂无情景，可新增压力测试情景" size="small">
            <NButton size="small" type="primary" @click="openCreate">新增情景</NButton>
          </NEmpty>
        </div>
      </PanelCard>

      <PanelCard title="冲击因子" :extra="active ? `情景：${active.name}` : ''">
        <div v-if="active" class="factor-toolbar">
          <NButton size="small" type="primary" ghost @click="openFactorCreate">新增冲击因子</NButton>
        </div>
        <NDataTable
          v-if="active"
          class="dt"
          :columns="factorColumns"
          :data="active.factors"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ScenarioFactor) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无冲击因子，可新增" size="small">
              <NButton size="small" type="primary" @click="openFactorCreate">新增冲击因子</NButton>
            </NEmpty>
          </template>
        </NDataTable>
        <NEmpty v-else description="暂无情景，请先新增或选择情景" size="small">
          <NButton size="small" type="primary" @click="openCreate">新增情景</NButton>
        </NEmpty>
      </PanelCard>

      <PanelCard title="压力测试结果" extra="基准值与压力情景值分组对比，区间为弹性调整后的 P50 / P90 估计">
        <div class="run-bar">
          <NButton size="small" type="primary" :disabled="!active" :loading="running" @click="runStress">
            运行压力测试
          </NButton>
          <NButton size="small" ghost type="primary" :disabled="!result.length" @click="exportResult">
            导出结果 CSV
          </NButton>
          <span v-if="active" class="run-hint">当前情景：{{ active.name }}（{{ TYPE_MAP[active.type].text }}）</span>
        </div>

        <div v-if="chart" class="chart-wrap">
          <svg :viewBox="`0 0 ${chart.width} ${chart.height}`" class="chart" role="img">
            <g v-for="g in chart.groups" :key="g.r.factorId">
              <rect :x="g.x" :y="g.baseY" width="22" :height="g.baseH" class="bar-base" />
              <rect :x="g.x + 26" :y="g.stressY" width="22" :height="g.stressH" class="bar-stress" />
              <text :x="g.x + 24" y="210" class="chart-label">{{ g.r.indicator }}</text>
            </g>
            <text x="8" y="24" class="legend">
              <tspan class="legend-dot base" />
              基准值
              <tspan class="legend-dot stress" dx="12" />
              压力情景
            </text>
          </svg>
        </div>
        <NDataTable
          class="dt"
          :columns="resultColumns"
          :data="result"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ScenarioResultRow) => r.factorId"
        >
          <template #empty>
            <NEmpty description="选择情景后点击「运行压力测试」，对比图与结果表在此展示" size="small" />
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>

    <!-- 新增情景弹窗 -->
    <NModal v-model:show="createModal.show" preset="card" class="scn-modal" title="新增压力测试情景">
      <div class="form-grid">
        <div class="f-row">
          <label>情景名称</label>
          <NInput v-model:value="createModal.form.name" size="small" placeholder="如：原材料涨价不利情景" />
        </div>
        <div class="f-row">
          <label>情景类型</label>
          <NSelect v-model:value="createModal.form.type" size="small" :options="typeOptions" />
        </div>
        <div class="f-row">
          <label>概率（%）</label>
          <NInput
            :value="inputText(createModal.form.probability)"
            size="small"
            :type="numberInputType"
            @update:value="(v: string) => setInputValue(createModal.form, 'probability', v)"
          />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="createModal.form.owner" size="small" placeholder="默认：风控部" />
        </div>
        <div class="f-row span2">
          <label>情景描述</label>
          <NInput v-model:value="createModal.form.description" type="textarea" :rows="2" size="small" />
        </div>
      </div>

      <div class="factor-head">
        <span>冲击因子</span>
        <NButton size="tiny" type="primary" @click="addFactor">添加因子</NButton>
      </div>
      <div v-for="(f, idx) in createModal.form.factors" :key="idx" class="factor-row">
        <NInput v-model:value="f.name" size="small" placeholder="因子名称" />
        <NInput
          :value="inputText(f.shockPct)"
          size="small"
          :type="numberInputType"
          placeholder="冲击幅度 %"
          @update:value="(v: string) => setInputValue(f, 'shockPct', v)"
        />
        <NInput v-model:value="f.impactIndicator" size="small" placeholder="影响指标" />
        <NInput
          :value="inputText(f.baselineValue)"
          size="small"
          :type="numberInputType"
          placeholder="基准值"
          @update:value="(v: string) => setInputValue(f, 'baselineValue', v)"
        />
        <NInput v-model:value="f.description" size="small" placeholder="说明" />
        <NButton text type="error" size="tiny" @click="removeFactor(idx)">移除</NButton>
      </div>

      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存情景</NButton>
        </div>
      </template>
    </NModal>

    <!-- 既有情景追加冲击因子 -->
    <NModal v-model:show="factorModal.show" preset="card" class="c08-modal" title="新增冲击因子">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            因子名称
            <i>*</i>
          </label>
          <NInput v-model:value="factorModal.form.name" size="small" placeholder="如：贷款利率上行" />
        </div>
        <div class="f-row">
          <label>冲击幅度（%）</label>
          <NInputNumber
            v-model:value="factorModal.form.shockPct"
            size="small"
            :show-button="false"
            class="full-width"
          />
        </div>
        <div class="f-row">
          <label>基准值</label>
          <NInputNumber
            v-model:value="factorModal.form.baselineValue"
            size="small"
            :show-button="false"
            class="full-width"
          />
        </div>
        <div class="f-row span2">
          <label>
            影响指标
            <i>*</i>
          </label>
          <NInput v-model:value="factorModal.form.impactIndicator" size="small" placeholder="如：利息支出 / 不良率" />
        </div>
        <div class="f-row span2">
          <label>说明</label>
          <NInput v-model:value="factorModal.form.description" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="factorModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitFactor">保存因子</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.scn-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.scn-modal {
  width: 640px;
  max-width: calc(100vw - 32px);
}
.scn-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease;
}
.scn-item:hover {
  border-color: var(--pv-primary);
}
.scn-item.active {
  border-color: rgb(var(--primary-color) / 0.6);
  background: var(--pv-primary-soft);
}
.scn-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.scn-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.scn-prob {
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.scn-desc {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.scn-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
  white-space: nowrap;
}
.dt :deep(.num.neg) {
  color: rgb(var(--error-color));
}
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 260px;
}
.run-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
}
.run-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.chart-wrap {
  display: flex;
  justify-content: center;
  margin-bottom: 12px;
}
.chart {
  width: 100%;
  max-width: 760px;
  height: auto;
}
.bar-base {
  fill: rgb(var(--primary-color) / 0.5);
}
.bar-stress {
  fill: rgb(var(--warning-color) / 0.7);
}
.chart-label {
  font-size: 11px;
  fill: var(--pv-muted);
  text-anchor: middle;
}
.legend {
  font-size: 12px;
  fill: var(--pv-text-2);
}
.legend-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 2px;
}
.legend-dot.base {
  background: rgb(var(--primary-color) / 0.5);
}
.legend-dot.stress {
  background: rgb(var(--warning-color) / 0.7);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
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
.factor-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 12px 0 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.factor-row {
  display: grid;
  grid-template-columns: 1.4fr 1fr 1.4fr 1fr 1.4fr 40px;
  gap: 8px;
  margin-bottom: 8px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
</style>
