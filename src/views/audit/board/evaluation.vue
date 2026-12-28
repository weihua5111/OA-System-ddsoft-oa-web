<script setup lang="ts">
// 20261225-chenweihua：FE-W23-08 董事会评价。
// 评价指标得分卡（治理结构 / 决策质量 / 监督有效性 / 信息披露，纯 CSS 得分条）+ 评价列表（年度/评价主体/
// 综合得分/等级，筛选 + 分页）；详情抽屉；发起评价弹窗。数据出口：boardCoreApi.evaluation。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { boardCoreApi } from '../api/board-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { EVAL_LEVEL_MAP } from '../demo/ext/board-core';
import type { BoardEvaluation, EvalDimension, EvaluationLevel } from '../demo/ext/board-core';
import { downloadWord, fileStamp } from '../demo/ext/depth-C06';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditBoardEvaluation' });

const DIMENSION_KEYS = ['治理结构', '决策质量', '监督有效性', '信息披露'];
const currentYear = dayjs().year();

const query = reactive({
  year: null as number | null,
  evaluator: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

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

/** 导出评价台账 CSV */
async function exportCsv(): Promise<void> {
  try {
    const p = await boardCoreApi.evaluation.page({
      year: query.year,
      evaluator: query.evaluator,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!p.rows.length) {
      toastError('当前筛选无评价记录可导出');
      return;
    }
    const header = ['年度', '评价主体', '综合得分', '等级', '评价结论', '评价日期'];
    const lines = p.rows.map(e =>
      [e.year, e.evaluator, e.overallScore, EVAL_LEVEL_MAP[e.level], e.conclusions, e.date].map(csvCell).join(',')
    );
    downloadBlob(
      `董事会评价台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.map(csvCell).join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${p.rows.length} 条评价记录`);
  } catch (e) {
    toastError(e);
  }
}

const loading = ref(false);
const err = ref('');
const rows = ref<BoardEvaluation[]>([]);
const total = ref(0);

const yearOptions = computed(() =>
  [currentYear, currentYear - 1, currentYear - 2, currentYear - 3].map(y => ({ label: `${y} 年度`, value: y }))
);

const evaluatorOptions = [
  { label: '股东评价', value: '股东评价' },
  { label: '董事会自评', value: '董事会自评' },
  { label: '独立董事评价', value: '独立董事评价' },
  { label: '外部评价', value: '外部评价' },
  { label: '审计与风险委员会评价', value: '审计与风险委员会评价' }
];

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

// 顶部维度得分卡独立取最新一期评价，避免受列表筛选/分页影响
const latest = ref<BoardEvaluation | null>(null);
const latestLoading = ref(false);

async function loadLatest(): Promise<void> {
  latestLoading.value = true;
  try {
    const p = await boardCoreApi.evaluation.page({ pageNum: 1, pageSize: 1 });
    latest.value = p.rows[0] || null;
  } catch {
    latest.value = null;
  } finally {
    latestLoading.value = false;
  }
}

function levelTagType(level: EvaluationLevel): 'success' | 'info' | 'warning' | 'error' {
  if (level === 'EXCELLENT') return 'success';
  if (level === 'GOOD') return 'info';
  if (level === 'FAIR') return 'warning';
  return 'error';
}

function scoreColor(score: number): string {
  if (score >= 90) return 'var(--pv-success)';
  if (score >= 80) return 'var(--pv-primary)';
  return 'var(--pv-warning)';
}

const columns = [
  {
    title: '年度',
    key: 'year',
    width: 100,
    render: (r: BoardEvaluation) => h('span', { class: 'num' }, String(r.year))
  },
  { title: '评价主体', key: 'evaluator', minWidth: 140 },
  {
    title: '综合得分',
    key: 'overallScore',
    width: 120,
    render: (r: BoardEvaluation) => h('span', { class: 'score-num' }, String(r.overallScore))
  },
  {
    title: '等级',
    key: 'level',
    width: 100,
    render: (r: BoardEvaluation) =>
      h(NTag, { size: 'tiny', bordered: false, type: levelTagType(r.level) }, () => EVAL_LEVEL_MAP[r.level])
  },
  { title: '评价结论', key: 'conclusions', minWidth: 240, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    fixed: 'right' as const,
    render: (r: BoardEvaluation) =>
      h('div', { class: 'row-ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeEval(r.id) },
          {
            default: () => `确认删除「${r.evaluator} · ${r.year}」评价记录？删除后不可恢复（演示内存态）。`,
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除')
          }
        )
      ])
  }
];

function dimScore(key: string): number {
  return latest.value?.dimensions.find(d => d.key === key)?.score ?? 0;
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await boardCoreApi.evaluation.page({
      year: query.year,
      evaluator: query.evaluator,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = p.rows;
    total.value = p.total;
    if (!p.rows.length && p.total > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  load();
  loadLatest();
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.year = null;
  query.evaluator = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as BoardEvaluation | null });

async function openDetail(item: BoardEvaluation): Promise<void> {
  try {
    detail.item = await boardCoreApi.evaluation.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 发起评价 ----------------

const modal = reactive({
  show: false,
  saving: false,
  editId: null as string | null,
  form: {
    year: currentYear,
    evaluator: null as string | null,
    conclusions: '',
    scores: { 治理结构: 80, 决策质量: 80, 监督有效性: 80, 信息披露: 80 } as Record<string, number>
  }
});

function blankScores(): Record<string, number> {
  return { 治理结构: 80, 决策质量: 80, 监督有效性: 80, 信息披露: 80 };
}

function openCreate(): void {
  modal.editId = null;
  modal.form = { year: currentYear, evaluator: null, conclusions: '', scores: blankScores() };
  modal.show = true;
}

function openEdit(item: BoardEvaluation): void {
  modal.editId = item.id;
  const scores = blankScores();
  item.dimensions.forEach(d => {
    if (DIMENSION_KEYS.includes(d.key)) scores[d.key] = d.score;
  });
  modal.form = { year: item.year, evaluator: item.evaluator, conclusions: item.conclusions, scores };
  modal.show = true;
}

async function submit(): Promise<void> {
  const evaluator = modal.form.evaluator;
  if (!evaluator) {
    toastError('请选择评价主体');
    return;
  }
  if (!modal.form.conclusions.trim()) {
    toastError('请填写评价结论');
    return;
  }
  if (DIMENSION_KEYS.some(k => modal.form.scores[k] === null || modal.form.scores[k] === undefined)) {
    toastError('请完整填写四个维度的评分（0-100）');
    return;
  }
  const dimensions: EvalDimension[] = DIMENSION_KEYS.map(key => ({
    key,
    score: Number(modal.form.scores[key]) || 0,
    weight: 25
  }));
  const payload = {
    year: modal.form.year,
    evaluator,
    conclusions: modal.form.conclusions.trim(),
    dimensions
  };
  modal.saving = true;
  try {
    if (modal.editId) {
      await boardCoreApi.evaluation.update(modal.editId, payload);
      toastOk('评价已更新，综合得分与等级已重算（演示内存态）');
    } else {
      await boardCoreApi.evaluation.create(payload);
      toastOk('评价已发起，综合得分与等级已由系统计算');
    }
    modal.show = false;
    await Promise.all([load(), loadLatest()]);
    if (detail.item?.id === modal.editId) await openDetailById(modal.editId);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function removeEval(id: string): Promise<void> {
  try {
    await boardCoreApi.evaluation.remove(id);
    toastOk('评价记录已删除（演示内存态）');
    if (detail.item?.id === id) detail.show = false;
    await Promise.all([load(), loadLatest()]);
  } catch (e) {
    toastError(e);
  }
}

async function openDetailById(id: string): Promise<void> {
  try {
    detail.item = await boardCoreApi.evaluation.detail(id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

function exportEvalWord(e: BoardEvaluation): void {
  const dims = e.dimensions.map(d => `<tr><td>${d.key}</td><td>${d.score}</td><td>${d.weight}%</td></tr>`).join('');
  downloadWord(
    `董事会评价-${e.evaluator}-${e.year}-${fileStamp()}.doc`,
    `董事会运作评价 · ${e.evaluator}（${e.year}）`,
    `<p>综合得分：<b>${e.overallScore}</b>\u3000等级：${EVAL_LEVEL_MAP[e.level]}\u3000评价日期：${e.date}</p>
     <h2>分维度得分</h2>
     <table><thead><tr><th>维度</th><th>得分</th><th>权重</th></tr></thead><tbody>${dims}</tbody></table>
     <h2>评价结论</h2><p>${e.conclusions || '—'}</p>`
  );
  toastOk('评价单 Word 已开始下载');
}
</script>

<template>
  <AuditPage title="董事会评价" desc="治理结构、决策质量、监督有效性与信息披露维度的董事会运作评价与等级跟踪">
    <PageAiAdvice page-key="board/evaluation" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.evaluator"
          size="small"
          placeholder="评价主体"
          clearable
          :options="evaluatorOptions"
          style="width: 200px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="评价主体 / 结论"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出评价台账（CSV）</NButton>
      <NButton size="small" type="primary" @click="openCreate">发起评价</NButton>
    </template>

    <div class="card">
      <NSpin :show="latestLoading">
        <NEmpty
          v-if="!latest"
          description="暂无评价数据，发起评价后展示最新一期维度得分"
          size="small"
          class="dim-empty"
        />
        <div v-else class="dim-grid">
          <div v-for="key in DIMENSION_KEYS" :key="key" class="dim-card">
            <div class="dim-top">
              <span class="dim-key">{{ key }}</span>
              <span class="dim-score">{{ dimScore(key) }}</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" :style="{ width: `${dimScore(key)}%`, background: scoreColor(dimScore(key)) }" />
            </div>
          </div>
        </div>
      </NSpin>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: BoardEvaluation) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无评价记录" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.evaluator }} · {{ detail.item.year }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="levelTagType(detail.item.level)">
              {{ EVAL_LEVEL_MAP[detail.item.level] }}
            </NTag>
            <span>综合得分 {{ detail.item.overallScore }}</span>
            <span>评价日期：{{ detail.item.date }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>分维度得分</label>
          <div v-for="d in detail.item.dimensions" :key="d.key" class="dim-row">
            <div class="dim-row-top">
              <span>{{ d.key }}</span>
              <span class="num">{{ d.score }} 分（权重 {{ d.weight }}%）</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" :style="{ width: `${d.score}%`, background: scoreColor(d.score) }" />
            </div>
          </div>
        </div>

        <div class="d-block">
          <label>评价结论</label>
          <p>{{ detail.item.conclusions || '-' }}</p>
        </div>
        <template #footer>
          <div class="drawer-foot">
            <template v-if="detail.item">
              <NButton size="small" secondary @click="exportEvalWord(detail.item)">导出评价单（Word）</NButton>
              <NButton size="small" secondary @click="openEdit(detail.item)">编辑评价</NButton>
              <NButton size="small" type="error" ghost @click="removeEval(detail.item.id)">删除</NButton>
            </template>
            <NButton size="small" type="primary" @click="detail.show = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 发起 / 编辑评价 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editId ? '编辑董事会评价' : '发起董事会评价'"
      :style="{ width: '600px' }"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>评价年度</label>
          <NInputNumber v-model:value="modal.form.year" :min="currentYear - 3" :max="currentYear + 1" size="small" />
        </div>
        <div class="f-row">
          <label>评价主体</label>
          <NSelect v-model:value="modal.form.evaluator" size="small" :options="evaluatorOptions" />
        </div>
        <div v-for="key in DIMENSION_KEYS" :key="key" class="f-row">
          <label>{{ key }}</label>
          <NInputNumber v-model:value="modal.form.scores[key]" :min="0" :max="100" :step="5" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            评价结论
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.conclusions"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="总体评价、主要优势与改进要求"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">
            {{ modal.editId ? '保存修改' : '保存评价' }}
          </NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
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
.dim-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}
.dim-empty {
  padding: 24px 0;
}
.dim-card {
  min-width: 0;
  padding: 16px;
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.dim-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.dim-key {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.dim-score {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.bar-track {
  width: 100%;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
}
.dt {
  margin-top: 12px;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
  white-space: nowrap;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.score-num) {
  font-weight: 600;
  color: var(--pv-text);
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.dim-row {
  padding: 10px 0;
}
.dim-row-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--pv-text);
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.row-ops {
  display: flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}
</style>
