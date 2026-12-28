<script setup lang="ts">
// 20261225-chenweihua：内控评价报告（FE-W01-09）。报告列表 + 章节汇总生成 + 数据块对账 +
// 章节编辑 + 三级复核 + 签发 + 更正版本；签发后整页只读，口径对齐契约 2.1~2.12。
import { computed, h, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C03';
import { defEvalExtApi } from '../api/def-eval-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type {
  EvaluationDetail,
  EvaluationReconcile,
  EvaluationReport,
  EvaluationReportPage,
  EvaluationSection
} from '../types/def-eval-ext';
import { c03Escape, c03HtmlReport, c03Table } from '../demo/ext/depth-C03';
import AuditTraceableMetric from '../components/AuditTraceableMetric.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const CONCLUSION_MAP: Record<string, string> = { VALID: '有效', INVALID: '无效', NA: '暂无结论' };
const CONCLUSION_TYPE: Record<string, 'success' | 'error' | 'default'> = {
  VALID: 'success',
  INVALID: 'error',
  NA: 'default'
};
const STATUS_MAP: Record<string, string> = {
  DRAFT: '草稿',
  REVIEWING: '复核中',
  REVIEWED: '复核通过',
  ISSUED: '已签发',
  REVISED: '已更正'
};

const list = ref<EvaluationReport[]>([]);
const selectedId = ref('');
const detail = ref<EvaluationDetail | null>(null);
const reconcile = ref<EvaluationReconcile | null>(null);
const loading = ref(false);
const err = ref('');

const filters = reactive({ keyword: '', evalYear: null as number | null, status: '', conclusion: '' });

const report = computed<EvaluationReport | null>(() => detail.value?.report ?? null);
const sections = computed<EvaluationSection[]>(() => detail.value?.sections ?? []);
const readonly = computed(() => report.value?.status === 'ISSUED' || report.value?.status === 'REVISED');

// 20261227-chenweihua：报告列表收进工具栏下拉，默认选中第一项
const dropOpen = ref(false);
const pickerEl = ref<HTMLElement | null>(null);
/** 下拉触发器展示的报告：优先取列表里的当前项，列表未就绪时退回详情主档 */
const selectedReport = computed<EvaluationReport | null>(
  () => list.value.find(r => r.id === selectedId.value) || report.value
);

const yearOptions = computed(() => {
  const y = new Date().getFullYear();
  return [y - 1, y, y + 1].map(v => ({ value: v, label: `${v} 年` }));
});

const periodOptions = computed(() => {
  const y = new Date().getFullYear();
  return [`${y - 1}H1`, `${y - 1}H2`, `${y}H1`, `${y}H2`].map(v => ({ value: v, label: v }));
});

async function loadList(): Promise<void> {
  try {
    const page: EvaluationReportPage = await defEvalExtApi.evaluation.page({
      keyword: filters.keyword.trim() || undefined,
      evalYear: filters.evalYear ?? undefined,
      status: filters.status || undefined,
      conclusion: filters.conclusion || undefined,
      pageNum: 1,
      pageSize: 50
    });
    list.value = page.rows || [];
    // 当前选中项仍在列表则保持；否则默认选中第一项并加载详情，列表为空时清空详情
    if (selectedId.value && list.value.some(r => r.id === selectedId.value)) return;
    selectedId.value = list.value[0]?.id || '';
    detail.value = null;
    reconcile.value = null;
    if (selectedId.value) await loadDetail(selectedId.value);
  } catch (e) {
    err.value = errText(e);
  }
}

async function loadDetail(id: string): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    detail.value = await defEvalExtApi.evaluation.detail(id);
    reconcile.value = await defEvalExtApi.evaluation.reconcile(id);
  } catch (e) {
    err.value = errText(e);
    detail.value = null;
    reconcile.value = null;
  } finally {
    loading.value = false;
  }
}

function selectReport(r: EvaluationReport | string): void {
  const id = typeof r === 'string' ? r : r.id;
  selectedId.value = id;
  loadDetail(id);
}

/** 下拉选中报告后收起面板并加载对应详情 */
function pickReport(r: EvaluationReport): void {
  dropOpen.value = false;
  selectReport(r);
}

/** 点下拉外部关闭面板 */
function onDocPointerDown(e: PointerEvent): void {
  if (!dropOpen.value) return;
  if (pickerEl.value && !pickerEl.value.contains(e.target as Node)) dropOpen.value = false;
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocPointerDown);
  loadList();
});
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocPointerDown));

async function refresh(): Promise<void> {
  const prevId = selectedId.value;
  await loadList();
  // loadList 已切换并加载新默认项时不再重复请求详情
  if (selectedId.value && selectedId.value === prevId) await loadDetail(selectedId.value);
}

/** 导出当前内控评价报告（HTML，可用 Word 打开另存 .doc）：主档 + 对账 + 全部章节 */
function exportReport(): void {
  const r = report.value;
  if (!r) {
    toastError('请先选择或新建评价报告');
    return;
  }
  const rc = reconcile.value;
  const body = `<h2>一、报告主档</h2>${c03Table(
    ['项目', '内容'],
    [
      ['报告编号 / 名称', `${r.reportCode} / ${r.reportName}`],
      ['组织 / 评价年度 / 期间', `${r.orgName || ''} / ${r.evalYear} / ${r.period || ''}`],
      ['评价范围', r.scopeText || ''],
      ['评价结论', `${CONCLUSION_MAP[r.conclusion as string] || r.conclusion}（版本 V${r.versionNo}）`],
      ['结论说明', r.conclusionReason || ''],
      ['缺陷：重大 / 合计', `${r.majorDeficiencyCount} / ${r.totalDeficiencyCount}`],
      ['控制测试数 / CSA 自评项数', `${r.controlTestCount} / ${r.csaItemCount}`],
      [
        '状态 / 复核阶段 / 复核人',
        `${STATUS_MAP[r.status as string] || r.status} / ${r.reviewStage} / ${r.reviewer || ''}`
      ],
      ['签发人 / 签发时间', `${r.issuedBy || ''} / ${r.issuedAt || ''}`],
      ['备注', r.remark || '']
    ]
  )}${
    rc
      ? `<h2>二、数据对账（报告数 vs 台账实际）</h2>${c03Table(
          ['指标', '报告值', '台账实际', '差异'],
          [
            ['重大缺陷', rc.report.majorDeficiencyCount, rc.actual.majorDeficiencyCount, rc.diff.major],
            ['缺陷合计', rc.report.totalDeficiencyCount, rc.actual.totalDeficiencyCount, rc.diff.total],
            ['控制测试', rc.report.controlTestCount, rc.actual.controlTestCount, rc.diff.test],
            ['CSA 自评项', rc.report.csaItemCount, rc.actual.csaItemCount, rc.diff.csa]
          ]
        )}<p>对账结果：${rc.consistent ? '一致' : '存在差异，请复核章节数据块'}</p>`
      : ''
  }<h2>三、评价章节（${sections.value.length}）</h2>${sections.value
    .map(
      s =>
        `<h3>${s.sectionNo}. ${c03Escape(s.title)}</h3><div style="white-space:pre-wrap;line-height:1.8">${c03Escape(s.content || '')}</div>`
    )
    .join('')}`;
  c03HtmlReport(`内控评价报告-${r.reportCode}`, r.reportName, body);
  toastOk('评价报告已导出（HTML，可用 Word 打开）');
}

// ---------------- 新建报告 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { reportName: '', evalYear: new Date().getFullYear(), period: '', scopeText: '', remark: '' }
});

function openCreate(): void {
  createModal.form = { reportName: '', evalYear: new Date().getFullYear(), period: '', scopeText: '', remark: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.reportName.trim()) {
    toastError('请填写报告名称');
    return;
  }
  createModal.saving = true;
  try {
    const r = await defEvalExtApi.evaluation.create({
      ...createModal.form,
      reportName: createModal.form.reportName.trim()
    });
    toastOk('报告草稿已创建');
    createModal.show = false;
    await loadList();
    selectReport(r.id);
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 生成 / 对账 ----------------

async function generate(): Promise<void> {
  if (!report.value) return;
  try {
    const r = await defEvalExtApi.evaluation.generate(report.value.id);
    toastOk(
      `章节已汇总生成：重大 ${r.majorDeficiencyCount} / 合计 ${r.totalDeficiencyCount}，结论 ${CONCLUSION_MAP[r.conclusion] || r.conclusion}`
    );
    await loadDetail(r.id);
    await loadList();
  } catch (e) {
    toastError(e);
  }
}

async function refreshReconcile(): Promise<void> {
  if (!report.value) return;
  try {
    reconcile.value = await defEvalExtApi.evaluation.reconcile(report.value.id);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 章节编辑 ----------------

const sectionModal = reactive({ show: false, id: '', title: '', content: '', saving: false });

function openSection(s: EvaluationSection): void {
  sectionModal.id = s.id;
  sectionModal.title = s.title;
  sectionModal.content = s.content;
  sectionModal.show = true;
}

async function submitSection(): Promise<void> {
  if (!report.value) return;
  if (!sectionModal.title.trim()) {
    toastError('请填写章节标题');
    return;
  }
  sectionModal.saving = true;
  try {
    await defEvalExtApi.evaluation.sectionSave({
      id: sectionModal.id || undefined,
      reportId: report.value.id,
      title: sectionModal.title.trim(),
      content: sectionModal.content
    });
    toastOk('章节已保存');
    sectionModal.show = false;
    await loadDetail(report.value.id);
  } catch (e) {
    toastError(e);
  } finally {
    sectionModal.saving = false;
  }
}

// ---------------- 复核 ----------------

const reviewModal = reactive({ show: false, stage: 0, opinion: '', saving: false });

function openReview(): void {
  if (!report.value) return;
  reviewModal.stage = report.value.reviewStage + 1;
  reviewModal.opinion = '';
  reviewModal.show = true;
}

async function submitReview(): Promise<void> {
  if (!report.value) return;
  if (!reviewModal.opinion.trim()) {
    toastError('请填写复核意见');
    return;
  }
  reviewModal.saving = true;
  try {
    const r = await defEvalExtApi.evaluation.review(report.value.id, {
      stage: reviewModal.stage,
      opinion: reviewModal.opinion.trim()
    });
    toastOk(`第 ${r.reviewStage} 级复核已通过`);
    reviewModal.show = false;
    await loadDetail(r.id);
    await loadList();
  } catch (e) {
    toastError(e);
  } finally {
    reviewModal.saving = false;
  }
}

// ---------------- 签发 / 更正 / 删除 ----------------

const issueModal = reactive({ show: false, saving: false });

async function submitIssue(): Promise<void> {
  if (!report.value) return;
  issueModal.saving = true;
  try {
    const r = await defEvalExtApi.evaluation.issue(report.value.id);
    toastOk(`报告 ${r.reportCode} 已签发，整页转为只读`);
    issueModal.show = false;
    await loadDetail(r.id);
    await loadList();
  } catch (e) {
    toastError(e);
  } finally {
    issueModal.saving = false;
  }
}

async function revise(): Promise<void> {
  if (!report.value) return;
  try {
    const r = await defEvalExtApi.evaluation.revise(report.value.id);
    toastOk(`已生成更正版本 V${r.versionNo}（草稿）`);
    await loadList();
    selectReport(r.id);
  } catch (e) {
    toastError(e);
  }
}

async function remove(): Promise<void> {
  if (!report.value) return;
  try {
    await defEvalExtApi.evaluation.remove(report.value.id);
    toastOk('草稿已删除');
    selectedId.value = '';
    detail.value = null;
    reconcile.value = null;
    await loadList();
  } catch (e) {
    toastError(e);
  }
}

const reviewStageLabel = computed(() => {
  const s = report.value?.reviewStage ?? 0;
  if (s >= 3) return '三级复核已完成';
  return `第 ${s + 1} 级复核待推进`;
});

interface ReconcileRow {
  key: string;
  label: string;
  report: number;
  actual: number;
  diff: number;
}

const reconcileRows = computed<ReconcileRow[]>(() => {
  const rc = reconcile.value;
  if (!rc) return [];
  return [
    {
      key: 'major',
      label: '重大缺陷',
      report: rc.report.majorDeficiencyCount,
      actual: rc.actual.majorDeficiencyCount,
      diff: rc.diff.major
    },
    {
      key: 'total',
      label: '缺陷合计',
      report: rc.report.totalDeficiencyCount,
      actual: rc.actual.totalDeficiencyCount,
      diff: rc.diff.total
    },
    {
      key: 'test',
      label: '控制测试',
      report: rc.report.controlTestCount,
      actual: rc.actual.controlTestCount,
      diff: rc.diff.test
    },
    { key: 'csa', label: 'CSA 明细', report: rc.report.csaItemCount, actual: rc.actual.csaItemCount, diff: rc.diff.csa }
  ];
});

const reconcileColumns = [
  { title: '维度', key: 'label' },
  { title: '报告留存', key: 'report', render: (r: ReconcileRow) => h('span', { class: 'num' }, r.report) },
  { title: '台账实时', key: 'actual', render: (r: ReconcileRow) => h('span', { class: 'num' }, r.actual) },
  {
    title: '差异',
    key: 'diff',
    render: (r: ReconcileRow) => h('span', { class: r.diff !== 0 ? 'num bad' : 'num' }, r.diff)
  }
];
</script>

<template>
  <AuditPage title="内控评价报告" desc="缺陷汇总、章节生成、三级复核与签发；签发后整页只读，更正以版本留痕">
    <PageAiAdvice page-key="evaluation/report" />
    <template #actions>
      <NButton size="small" @click="refresh">刷新</NButton>
      <NButton size="small" :disabled="!report" @click="exportReport">导出报告</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建报告</NButton>
    </template>

    <!-- 20261227-chenweihua：报告下拉＋筛选条放到页头同一行左侧工具栏，下拉面板复用原列表富样式 -->
    <template #side>
      <aside class="list-side">
        <div ref="pickerEl" class="report-picker" @keydown.esc="dropOpen = false">
          <button
            type="button"
            class="picker-trigger"
            :aria-expanded="dropOpen"
            aria-haspopup="listbox"
            @click="dropOpen = !dropOpen"
          >
            <span class="picker-name">{{ selectedReport?.reportName || '暂无报告' }}</span>
            <NTag
              v-if="selectedReport"
              size="tiny"
              :bordered="false"
              :type="CONCLUSION_TYPE[selectedReport.conclusion] || 'default'"
            >
              {{ CONCLUSION_MAP[selectedReport.conclusion] || selectedReport.conclusion }}
            </NTag>
            <svg
              class="picker-arrow"
              :class="{ open: dropOpen }"
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
          <div v-if="dropOpen" class="picker-panel">
            <ul v-if="list.length" class="report-list" role="listbox">
              <li
                v-for="r in list"
                :key="r.id"
                class="report-item"
                :class="{ on: r.id === selectedId }"
                role="option"
                :aria-selected="r.id === selectedId"
                @click="pickReport(r)"
              >
                <div class="r-top">
                  <span class="r-name">{{ r.reportName }}</span>
                  <NTag size="tiny" :bordered="false" :type="CONCLUSION_TYPE[r.conclusion] || 'default'">
                    {{ CONCLUSION_MAP[r.conclusion] || r.conclusion }}
                  </NTag>
                </div>
                <div class="r-meta">
                  <span class="mono">{{ r.reportCode }}</span>
                  <span>{{ r.evalYear }}</span>
                  <span>V{{ r.versionNo }}</span>
                  <NTag size="tiny" :bordered="false" :type="r.status === 'ISSUED' ? 'success' : 'default'">
                    {{ STATUS_MAP[r.status] || r.status }}
                  </NTag>
                </div>
              </li>
            </ul>
            <div v-else class="list-empty">
              <NEmpty description="暂无报告" size="small" />
            </div>
          </div>
        </div>
        <AuditFilterBar class="list-filters">
          <NInput
            v-model:value="filters.keyword"
            size="small"
            placeholder="编号 / 名称"
            clearable
            style="width: 130px"
            @keyup.enter="loadList"
          />
          <NSelect
            v-model:value="filters.evalYear"
            size="small"
            clearable
            placeholder="年度"
            :options="yearOptions"
            style="width: 90px"
          />
          <NSelect
            v-model:value="filters.status"
            size="small"
            clearable
            placeholder="状态"
            :options="Object.keys(STATUS_MAP).map(v => ({ value: v, label: STATUS_MAP[v] }))"
            style="width: 100px"
          />
          <NButton size="small" type="primary" @click="loadList">查询</NButton>
        </AuditFilterBar>
      </aside>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <!-- 主区：报告详情 -->
    <section class="card main">
        <NSpin :show="loading">
          <div v-if="!report" class="empty big">
            <NEmpty description="请选择左侧报告，或新建报告草稿" size="small" />
          </div>

          <template v-else>
            <div v-if="readonly" class="issued-banner">
              报告已签发，整页只读；对外公告以签发版本为准，更正请生成新版本。
            </div>

            <div class="main-head">
              <div>
                <div class="r-title">{{ report.reportName }}</div>
                <div class="r-meta">
                  <span class="mono">{{ report.reportCode }}</span>
                  <span>{{ report.evalYear }} 年度</span>
                  <span v-if="report.period">期间：{{ report.period }}</span>
                  <span>V{{ report.versionNo }}</span>
                  <span v-if="report.issuedAt">签发于 {{ report.issuedAt }}</span>
                </div>
              </div>
              <div class="head-actions">
                <NButton size="small" :disabled="readonly" @click="generate">汇总生成章节</NButton>
                <NButton size="small" @click="refreshReconcile">对账</NButton>
                <NButton size="small" :disabled="readonly || report.reviewStage >= 3" @click="openReview">
                  推进复核
                </NButton>
                <NButton v-if="!readonly" size="small" type="primary" @click="issueModal.show = true">签发</NButton>
                <NButton v-if="readonly" size="small" @click="revise">更正版本</NButton>
                <NPopconfirm v-if="report.status === 'DRAFT'" @positive-click="remove">
                  <template #trigger><NButton size="small" type="error">删除草稿</NButton></template>
                  确认删除该草稿？已签发报告不可删除。
                </NPopconfirm>
              </div>
            </div>

            <!-- 结论与计数 -->
            <div class="counts">
              <AuditTraceableMetric
                label="重大缺陷"
                :value="report.majorDeficiencyCount"
                unit="项"
                :scope="`当前报告 ${report.reportCode} 留存的重大缺陷数，台账实时计数见下方数据块对账`"
                source-to="/audit/deficiency/list"
                :owner="`复核人：${report.reviewer || '待复核'}（reviewer 字段）`"
                note="源字段 majorDeficiencyCount，可在缺陷台账按等级筛选核对"
              />
              <AuditTraceableMetric
                label="缺陷合计"
                :value="report.totalDeficiencyCount"
                unit="项"
                :scope="`当前报告 ${report.reportCode} 留存的缺陷总数，台账实时计数见下方数据块对账`"
                source-to="/audit/deficiency/list"
                :owner="`复核人：${report.reviewer || '待复核'}（reviewer 字段）`"
                note="源字段 totalDeficiencyCount，覆盖重大及一般缺陷"
              />
              <AuditTraceableMetric
                label="控制测试"
                :value="report.controlTestCount"
                unit="项"
                :scope="`当前报告 ${report.reportCode} 关联的控制测试条目数，按测试台账实时计数对账`"
                source-to="/audit/test/execute"
                :owner="`复核人：${report.reviewer || '待复核'}（reviewer 字段）`"
                note="源字段 controlTestCount，控制测试执行记录按状态筛选"
              />
              <AuditTraceableMetric
                label="CSA 明细"
                :value="report.csaItemCount"
                unit="项"
                :scope="`当前报告 ${report.reportCode} 汇总的 CSA 自评明细数，按 CSA 任务台账对账`"
                source-to="/audit/csa/task"
                :owner="`复核人：${report.reviewer || '待复核'}（reviewer 字段）`"
                note="源字段 csaItemCount，CSA 任务明细按评价期间筛选"
              />
              <div class="count conclusion">
                <NTag size="small" :bordered="false" :type="CONCLUSION_TYPE[report.conclusion] || 'default'">
                  {{ CONCLUSION_MAP[report.conclusion] || report.conclusion }}
                </NTag>
                <div class="c-label">评价结论</div>
              </div>
            </div>
            <div v-if="report.conclusionReason" class="reason">{{ report.conclusionReason }}</div>
            <div class="stage">{{ reviewStageLabel }}</div>

            <!-- 对账结果 -->
            <div v-if="reconcile" class="reconcile" :class="{ bad: !reconcile.consistent }">
              <div class="rec-head">
                <span>数据块对账（报告留存值 vs 台账实时计数）</span>
                <NTag size="tiny" :bordered="false" :type="reconcile.consistent ? 'success' : 'error'">
                  {{ reconcile.consistent ? '差异为 0' : '存在差异' }}
                </NTag>
              </div>
              <NDataTable
                class="dt rec-dt"
                :columns="reconcileColumns"
                :data="reconcileRows"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(r: ReconcileRow) => r.key"
              >
                <template #empty>
                  <NEmpty description="暂无对账数据" size="small" />
                </template>
              </NDataTable>
            </div>

            <!-- 章节 -->
            <div class="sections">
              <div class="sec-head">
                <span class="card-title">报告章节（{{ sections.length }}）</span>
              </div>
              <div v-for="s in sections" :key="s.id" class="section">
                <div class="sec-top">
                  <span class="sec-no">第 {{ s.sectionNo }} 章</span>
                  <span class="sec-title">{{ s.title }}</span>
                  <NButton v-if="!readonly" text type="primary" size="tiny" @click="openSection(s)">编辑</NButton>
                </div>
                <div class="sec-content">{{ s.content }}</div>
              </div>
              <div v-if="!sections.length" class="sections-empty">
                <NEmpty
                  description="尚未生成章节，点击「汇总生成章节」按缺陷台账与测试 / CSA 结果生成数据块。"
                  size="small"
                />
              </div>
            </div>
          </template>
        </NSpin>
      </section>

    <!-- 新建报告 -->
    <NModal v-model:show="createModal.show" preset="card" title="新建报告草稿" style="width: 560px">
      <div class="form-stack">
        <div class="f-row">
          <label>
            报告名称
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.reportName" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>
            评价年度
            <i>*</i>
          </label>
          <NInputNumber
            v-model:value="createModal.form.evalYear"
            size="small"
            :min="2000"
            :max="2100"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>评价期间</label>
          <NSelect
            v-model:value="createModal.form.period"
            size="small"
            clearable
            placeholder="选择评价期间"
            :options="periodOptions"
          />
        </div>
        <div class="f-row">
          <label>评价范围</label>
          <NInput v-model:value="createModal.form.scopeText" type="textarea" :rows="3" maxlength="500" />
        </div>
        <div class="f-row">
          <label>备注</label>
          <NInput v-model:value="createModal.form.remark" size="small" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 章节编辑 -->
    <NModal v-model:show="sectionModal.show" preset="card" title="章节编辑" style="width: 640px">
      <div class="form-stack">
        <div class="f-row">
          <label>
            章节标题
            <i>*</i>
          </label>
          <NInput v-model:value="sectionModal.title" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>正文</label>
          <NInput v-model:value="sectionModal.content" type="textarea" :rows="8" maxlength="5000" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="sectionModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="sectionModal.saving" @click="submitSection">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 复核 -->
    <NModal
      v-model:show="reviewModal.show"
      preset="card"
      :title="`第 ${reviewModal.stage} 级复核`"
      style="width: 520px"
    >
      <div class="form-stack">
        <div class="f-row">
          <label>
            复核意见
            <i>*</i>
          </label>
          <NInput v-model:value="reviewModal.opinion" type="textarea" :rows="4" maxlength="500" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="reviewModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="reviewModal.saving" @click="submitReview">提交复核</NButton>
        </div>
      </template>
    </NModal>

    <!-- 签发确认 -->
    <NModal v-model:show="issueModal.show" preset="card" title="签发确认" style="width: 460px">
      <div class="form-stack">
        <div>签发后报告整页只读，不可再编辑章节与数据块；更正须生成新版本。确认签发？</div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="issueModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="issueModal.saving" @click="submitIssue">确认签发</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
/* 顶部工具栏左侧：报告下拉 + 筛选条，与页头同行 */
.list-side {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}
.list-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
/* 报告下拉：触发器高度对齐 small 控件，面板复用原列表富样式 */
.report-picker {
  position: relative;
  flex: 0 1 auto;
  min-width: 0;
  max-width: 100%;
}
.picker-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 30px;
  max-width: 100%;
  padding: 0 8px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text);
  font-size: 13px;
  cursor: pointer;
}
.picker-trigger:hover {
  border-color: var(--pv-primary);
}
.picker-name {
  min-width: 0;
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-weight: 600;
}
.picker-arrow {
  flex: 0 0 auto;
  color: var(--pv-muted);
  transition: transform 0.15s ease;
}
.picker-arrow.open {
  transform: rotate(180deg);
}
.picker-panel {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 20;
  width: 380px;
  max-width: min(380px, 90vw);
  max-height: 320px;
  overflow-y: auto;
  padding: 6px 8px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  
}
.report-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}
.report-item {
  padding: 12px 8px;
  border: 1px solid transparent;
  border-radius: var(--pv-radius);
  cursor: pointer;
}
.report-item + .report-item {
  border-top: 1px solid var(--pv-border-soft);
}
.report-item:hover {
  background: var(--pv-fill);
}
.report-item.on {
  border-color: var(--pv-primary);
  background: var(--pv-primary-softer);
}
.r-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.r-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.r-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
}
.main-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.r-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.head-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.counts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
  margin: 16px 0;
}
.c-label {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-muted);
}
.count.conclusion {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  padding: 12px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  min-width: 0;
}
.reason {
  font-size: 12px;
  color: var(--pv-text-2);
  margin-bottom: 12px;
}
.stage {
  font-size: 12px;
  color: var(--pv-muted);
  margin-bottom: 16px;
}
.reconcile {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  margin-bottom: 16px;
}
.reconcile.bad {
  border-color: var(--pv-error);
}
.rec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.rec-dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.rec-dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.rec-dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.rec-dt :deep(.bad) {
  color: var(--pv-error);
  font-weight: 600;
}
.bad {
  color: var(--pv-error);
  font-weight: 600;
}
.sections {
  display: flex;
  flex-direction: column;
}
.sec-head {
  margin-bottom: 12px;
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.section {
  padding: 12px 0;
  border-top: 1px solid var(--pv-border-soft);
}
.sec-top {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}
.sec-no {
  font-size: 12px;
  color: var(--pv-muted);
}
.sec-title {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.sec-content {
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.7;
}
.issued-banner {
  padding: 10px 12px;
  margin-bottom: 16px;
  border: 1px solid var(--pv-info);
  border-radius: var(--pv-radius);
  color: var(--pv-info);
  font-size: 12px;
}
.list-empty {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}
.sections-empty {
  display: flex;
  justify-content: center;
  padding: 20px 0;
}
.empty.big {
  display: flex;
  justify-content: center;
  padding: 32px 20px;
}
.form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: start;
  gap: 12px;
  font-size: 12px;
}
.f-row label {
  color: var(--pv-text-2);
  padding-top: 6px;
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
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: 6px;
  color: var(--pv-error);
  font-size: 12px;
}
</style>
