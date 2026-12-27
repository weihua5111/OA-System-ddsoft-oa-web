<script setup lang="ts">
// 20261225-chenweihua：FE-W24-05 合规沙盘模拟。
// 场景卡片（重大合同违规提前履约 / 未按规定披露等）→ 情景描述 → 选项决策 → 评分与合规提示（内存交互）；
// 模拟记录列表（参与人/场景/得分/时间，关键词 + 场景筛选 + 分页）。数据出口：regCoreApi.simulation。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import { regCoreApi } from '../api/reg-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { SimulationRecord, SimulationScenario } from '../demo/ext/reg-core';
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
  { title: '完成时间', key: 'time', width: 160, render: (r: SimulationRecord) => h('span', { class: 'num' }, r.time) }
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
      pageSize: 9999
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
      <NButton size="small" @click="exportCsv">导出模拟记录（CSV）</NButton>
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
        <NEmpty v-if="!scenarioLoading && !scenarios.length" description="暂无模拟场景" size="small" />
        <div v-else class="scenario-grid">
          <button
            v-for="s in scenarios"
            :key="s.id"
            class="scenario-card"
            :class="{ active: selected?.id === s.id }"
            @click="chooseScenario(s)"
          >
            <div class="scenario-title">{{ s.title }}</div>
            <div class="scenario-desc">{{ s.description }}</div>
            <div class="chips">
              <NTag v-for="t in s.riskTags" :key="t" size="tiny" type="info" :bordered="false">{{ t }}</NTag>
            </div>
          </button>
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
            <NEmpty description="暂无模拟记录" size="small" />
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
  </AuditPage>
</template>

<style scoped>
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
