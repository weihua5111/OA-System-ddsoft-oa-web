<script setup lang="ts">
// 20261225-chenweihua：FE-W24-05 合规沙盘模拟。
// 场景卡片（重大合同违规提前履约 / 未按规定披露等）→ 情景描述 → 选项决策 → 评分与合规提示（内存交互）；
// 模拟记录列表（参与人/场景/得分/时间，关键词 + 场景筛选 + 分页）。数据出口：regCoreApi.simulation。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import { regCoreApi } from '../api/reg-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { state as regState } from '../demo/ext/reg-core';
import type { ScenarioOption, SimulationRecord, SimulationScenario } from '../demo/ext/reg-core';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  genId,
  traceKey,
  useC02Depth
} from '../demo/ext/depth-C02';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditRegSimulation' });

const loading = ref(false);
const scenarioLoading = ref(false);
const err = ref('');
const scenarios = ref<SimulationScenario[]>([]);
const records = ref<SimulationRecord[]>([]);
const total = ref(0);

// 参训人姓名持久化到本地，作为模拟记录的真实参与人（演示态留痕）
const participant = ref(localStorage.getItem('audit-reg-sim-participant') || '');
const submitting = ref(false);

function persistParticipant(): void {
  const name = participant.value.trim();
  if (name) localStorage.setItem('audit-reg-sim-participant', name);
}

const selected = ref<SimulationScenario | null>(null);
const chosenKey = ref<string | null>(null);
const result = ref<SimulationRecord | null>(null);

const query = reactive({
  scenarioId: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const scenarioOptions = computed(() => scenarios.value.map(s => ({ label: s.title, value: s.id })));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function scoreTagType(score: number): 'success' | 'warning' | 'error' {
  if (score >= 80) return 'success';
  if (score >= 50) return 'warning';
  return 'error';
}

// ---------------- C02 深度：场景维护 / 记录删除导出 / 轨迹 ----------------

const SCENARIO_EXPORT_COLUMNS = [
  { title: '场景名称', key: 'title' },
  { title: '场景描述', key: 'description' },
  { title: '风险标签', format: (s: SimulationScenario) => s.riskTags.join('、') },
  { title: '选项数', format: (s: SimulationScenario) => s.options.length }
];

const RECORD_EXPORT_COLUMNS = [
  { title: '参与人', key: 'participant' },
  { title: '模拟场景', key: 'scenarioTitle' },
  { title: '得分', key: 'score' },
  { title: '结果', key: 'result' },
  { title: '完成时间', key: 'time' }
];

const scenarioDepth = useC02Depth<SimulationScenario>({
  entity: 'reg-sim-scenario',
  label: '沙盘场景',
  stateList: regState.scenarios,
  baseName: '合规沙盘场景库',
  wordTitle: '合规沙盘场景库',
  columns: SCENARIO_EXPORT_COLUMNS,
  reload: loadScenarios
});

const recordDepth = useC02Depth<SimulationRecord>({
  entity: 'reg-sim-record',
  label: '模拟记录',
  stateList: regState.records,
  baseName: '合规沙盘模拟记录',
  wordTitle: '合规沙盘模拟记录（当前筛选全量）',
  columns: RECORD_EXPORT_COLUMNS,
  fetchAll: () =>
    regCoreApi.simulation.records({
      scenarioId: query.scenarioId,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    }),
  reload: loadRecords
});

const scenarioFields: DepthField[] = [
  { key: 'title', label: '场景名称', required: true, full: true },
  { key: 'description', label: '情景描述', type: 'textarea', required: true, full: true },
  { key: 'riskTagsText', label: '风险标签（逗号分隔）', full: true },
  {
    key: 'optionsText',
    label: '决策选项（每行：分值|是否正确(是/否)|选项内容|反馈说明）',
    type: 'textarea',
    required: true,
    full: true
  }
];

function optionsToText(row: SimulationScenario | null): string {
  if (!row) return '';
  return row.options.map(o => `${o.score}|${o.correct ? '是' : '否'}|${o.text}|${o.feedback}`).join('\n');
}

const scenarioEditRow = computed<Record<string, unknown> | null>(() =>
  scenarioDepth.editing.value
    ? {
        ...scenarioDepth.editing.value,
        riskTagsText: scenarioDepth.editing.value.riskTags.join('，'),
        optionsText: optionsToText(scenarioDepth.editing.value)
      }
    : null
);

function parseOptions(text: string): ScenarioOption[] {
  return text
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map((line, idx) => {
      const parts = line.split('|').map(p => p.trim());
      const score = Number(parts[0]);
      return {
        key: `OPT-${idx + 1}`,
        score: Number.isFinite(score) ? score : 0,
        correct: parts[1] === '是',
        text: parts[2] || `选项 ${idx + 1}`,
        feedback: parts[3] || ''
      };
    });
}

function saveScenario(form: Record<string, unknown>): void {
  const isEdit = Boolean(scenarioDepth.editing.value);
  const options = parseOptions(String(form.optionsText || ''));
  if (options.length < 2) {
    toastError('至少维护 2 个决策选项');
    return;
  }
  if (!options.some(o => o.correct)) {
    toastError('请至少将 1 个选项标记为正确（第二列填“是”）');
    return;
  }
  const id = scenarioDepth.editing.value?.id || genId('REG-SIM');
  const row: SimulationScenario = {
    id,
    title: String(form.title || ''),
    description: String(form.description || ''),
    riskTags: String(form.riskTagsText || '')
      .split(/[,，、]/)
      .map(s => s.trim())
      .filter(Boolean),
    options
  };
  const idx = regState.scenarios.findIndex(x => x.id === id);
  if (idx >= 0) regState.scenarios[idx] = row;
  else regState.scenarios.unshift(row);
  addTrace(traceKey('reg-sim-scenario', id), isEdit ? '编辑沙盘场景' : '新增沙盘场景', row.title);
  toastOk(isEdit ? '场景已更新（演示内存态）' : '场景已新增（演示内存态）');
  scenarioDepth.modalShow.value = false;
  loadScenarios();
}

function removeScenario(id: string, title: string): void {
  scenarioDepth.remove(id, title);
  if (selected.value?.id === id) {
    selected.value = null;
    chosenKey.value = null;
    result.value = null;
  }
}

const columns = [
  { title: '参与人', key: 'participant', width: 130 },
  { title: '模拟场景', key: 'scenarioTitle', minWidth: 200 },
  {
    title: '得分',
    key: 'score',
    width: 100,
    render: (r: SimulationRecord) =>
      h(NTag, { size: 'tiny', bordered: false, type: scoreTagType(r.score) }, () => `${r.score} 分`)
  },
  { title: '结果', key: 'result', minWidth: 140, ellipsis: { tooltip: true } },
  { title: '完成时间', key: 'time', width: 160, render: (r: SimulationRecord) => h('span', { class: 'num' }, r.time) },
  {
    title: '操作',
    key: 'ops',
    width: 140,
    fixed: 'right' as const,
    render: (r: SimulationRecord) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => recordDepth.openTraces(r.id) },
          () => '轨迹'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => recordDepth.remove(r.id, r.scenarioTitle) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => '确认删除该条模拟记录？仅影响演示内存数据。'
          }
        )
      ])
  }
];

async function loadScenarios(): Promise<void> {
  scenarioLoading.value = true;
  try {
    scenarios.value = await regCoreApi.simulation.scenarios();
  } catch (e) {
    toastError(e);
  } finally {
    scenarioLoading.value = false;
  }
}

async function loadRecords(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await regCoreApi.simulation.records({
      scenarioId: query.scenarioId,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    records.value = p.rows;
    total.value = p.total;
    if (!p.rows.length && p.total > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await loadRecords();
    }
  } catch (e) {
    err.value = errText(e);
    records.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  await loadScenarios();
  await loadRecords();
});

function search(): void {
  query.pageNum = 1;
  loadRecords();
}

function reset(): void {
  query.scenarioId = null;
  query.keyword = '';
  query.pageNum = 1;
  loadRecords();
}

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

function csvCell(v: unknown): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

/** 导出模拟训练记录 CSV */
async function exportCsv(): Promise<void> {
  try {
    const p = await regCoreApi.simulation.records({
      scenarioId: query.scenarioId,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!p.rows.length) {
      toastError('当前筛选无模拟记录可导出');
      return;
    }
    const header = ['参与人', '模拟场景', '得分', '结果', '完成时间'];
    const lines = p.rows.map(r => [r.participant, r.scenarioTitle, r.score, r.result, r.time].map(csvCell).join(','));
    downloadBlob(
      `合规沙盘模拟记录-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.map(csvCell).join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${p.rows.length} 条模拟记录`);
  } catch (e) {
    toastError(e);
  }
}

async function chooseScenario(scenario: SimulationScenario): Promise<void> {
  try {
    selected.value = await regCoreApi.simulation.detail(scenario.id);
    chosenKey.value = null;
    result.value = null;
  } catch (e) {
    toastError(e);
  }
}

async function chooseOption(optionKey: string): Promise<void> {
  if (!selected.value || submitting.value) return;
  const name = participant.value.trim();
  if (!name) {
    toastError('请先在上方填写参训人姓名');
    return;
  }
  persistParticipant();
  chosenKey.value = optionKey;
  submitting.value = true;
  try {
    const record = await regCoreApi.simulation.submitDecision({
      scenarioId: selected.value.id,
      optionKey,
      participant: name
    });
    result.value = record;
    addTrace(
      traceKey('reg-sim-record', record.id),
      '完成沙盘决策',
      `${name} 在「${record.scenarioTitle}」得分 ${record.score}：${record.result}`
    );
    toastOk(`沙盘评分 ${record.score} 分，记录已留痕`);
    await loadRecords();
  } catch (e) {
    toastError(e);
  } finally {
    submitting.value = false;
  }
}

function selectedOption(): { text: string; feedback: string; score: number } | null {
  if (!selected.value || !chosenKey.value) return null;
  const opt = selected.value.options.find(o => o.key === chosenKey.value);
  return opt ? { text: opt.text, feedback: opt.feedback, score: opt.score } : null;
}
</script>

<template>
  <AuditPage
    title="合规沙盘模拟"
    desc="典型合规情景决策演练：选择场景后进行选项决策，即时评分并给出合规提示，记录参训结果"
  >
    <PageAiAdvice page-key="regtech/simulation" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.scenarioId"
          size="small"
          placeholder="场景"
          clearable
          :options="scenarioOptions"
          style="width: 220px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="参与人 / 场景"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="loadRecords">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" @click="recordDepth.exportWordAll">导出 Word</NButton>
      <NButton size="small" type="primary" @click="scenarioDepth.openCreate">新增场景</NButton>
    </template>


    <div class="participant-bar">
      <label>参训人</label>
      <NInput
        v-model:value="participant"
        size="small"
        placeholder="请输入姓名，将写入模拟记录"
        maxlength="20"
        style="width: 240px"
        @blur="persistParticipant"
        @keyup.enter="persistParticipant"
      />
      <span class="bar-hint">姓名仅保存在本浏览器，用于演示记录留痕</span>
    </div>

    <div class="card">
      <NSpin :show="scenarioLoading">
        <NEmpty
          v-if="!scenarioLoading && !scenarios.length"
          description="暂无模拟场景，可新增合规决策演练场景"
          size="small"
        >
          <template #extra>
            <NButton size="small" type="primary" @click="scenarioDepth.openCreate">新增场景</NButton>
          </template>
        </NEmpty>
        <div v-else class="scenario-grid">
          <div
            v-for="s in scenarios"
            :key="s.id"
            class="scenario-card"
            :class="{ active: selected?.id === s.id }"
            role="button"
            tabindex="0"
            @click="chooseScenario(s)"
            @keyup.enter="chooseScenario(s)"
          >
            <div class="scenario-title">{{ s.title }}</div>
            <div class="scenario-desc">{{ s.description }}</div>
            <div class="chips">
              <NTag v-for="t in s.riskTags" :key="t" size="tiny" type="info" :bordered="false">{{ t }}</NTag>
            </div>
            <div class="card-ops" @click.stop>
              <NButton size="tiny" text type="primary" @click="scenarioDepth.openEdit(s)">编辑场景</NButton>
              <NPopconfirm @positive-click="removeScenario(s.id, s.title)">
                <template #trigger>
                  <NButton size="tiny" text type="error">删除</NButton>
                </template>
                确认删除场景「{{ s.title }}」？历史模拟记录保留。
              </NPopconfirm>
            </div>
          </div>
        </div>
      </NSpin>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div v-if="selected" class="card decision-card">
      <div class="d-head">
        <div class="d-name">{{ selected.title }}</div>
        <div class="chips">
          <NTag v-for="t in selected.riskTags" :key="t" size="small" type="info" :bordered="false">{{ t }}</NTag>
        </div>
      </div>
      <p class="scene-desc">{{ selected.description }}</p>

      <div class="options">
        <button
          v-for="opt in selected.options"
          :key="opt.key"
          class="option"
          :class="{ chosen: chosenKey === opt.key }"
          :disabled="submitting"
          @click="chooseOption(opt.key)"
        >
          <span class="option-key">{{ opt.key }}</span>
          <span class="option-text">{{ opt.text }}</span>
        </button>
      </div>

      <div v-if="selectedOption()" class="result">
        <div class="result-top">
          <span>本次得分</span>
          <NTag size="small" :bordered="false" :type="scoreTagType(selectedOption()!.score)">
            {{ selectedOption()!.score }} 分 · {{ result?.result || '' }}
          </NTag>
        </div>
        <p class="result-feedback">{{ selectedOption()!.feedback }}</p>
      </div>
    </div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="records"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: SimulationRecord) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无模拟记录，请在上方选择场景完成一次决策演练" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), loadRecords())">
          上一页
        </NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), loadRecords())">
          下一页
        </NButton>
      </div>
    </div>

    <DepthEditModal
      v-model:show="scenarioDepth.modalShow.value"
      :title="scenarioDepth.editing.value ? '编辑沙盘场景' : '新增沙盘场景'"
      :fields="scenarioFields"
      :row="scenarioEditRow"
      :width="760"
      @save="saveScenario"
    />
    <TraceDrawer
      v-model:show="recordDepth.traceShow.value"
      :traces="recordDepth.traceRows.value"
      title="模拟记录操作轨迹"
    />
  </AuditPage>
</template>

<style scoped>
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.card-ops {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px dashed var(--pv-border-soft);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.participant-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.bar-hint {
  color: var(--pv-muted);
  font-size: 11px;
}
.option:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
  margin-top: 12px;
}
.card:first-of-type {
  margin-top: 0;
}
.scenario-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}
.scenario-card {
  min-width: 0;
  padding: 16px;
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  text-align: left;
  cursor: pointer;
}
.scenario-card.active {
  border-color: var(--pv-primary);
}
.scenario-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.scenario-desc {
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
.decision-card {
  margin-top: 12px;
}
.d-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.scene-desc {
  margin: 0 0 16px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.options {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.option {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 16px;
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  text-align: left;
  cursor: pointer;
}
.option.chosen {
  border-color: var(--pv-primary);
}
.option-key {
  flex: 0 0 auto;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--pv-primary);
  color: #fff;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.option-text {
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.55;
}
.result {
  margin-top: 16px;
  padding: 16px;
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.result-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.result-feedback {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.6;
}
.dt {
  margin-top: 12px;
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
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
  margin-top: 12px;
}
</style>
