<script setup lang="ts">
// 20261225-chenweihua：FE-W07-02 舞弊案例警示教育。
// 案例卡片/表格（行业/年份/密级 + 关键词筛选），详情抽屉展示案情、手法、处理结果与警示要点；
// 在线学习进度与考试入口为前端演示交互，不写后端。数据出口：fraudCoreApi.case。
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
  NRadio,
  NRadioGroup,
  NSelect,
  NTag
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import PanelCard from '../components/PanelCard.vue';
import { fraudCoreApi } from '../api/fraud-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { downloadCsv, fileStamp, removeSelectedRows } from '../demo/ext/depth-C07';
import type { CaseCreateCmd, CaseSecrecy, FraudCase } from '../demo/ext/fraud-core';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'FraudCase' });

const loading = ref(false);
const err = ref('');
const rows = ref<FraudCase[]>([]);
const total = ref(0);
const industries = ref<string[]>([]);
const stats = reactive({ total: 0, learned: 0, learners: 0, avgPass: 0 });

const query = reactive({
  industry: null as string | null,
  year: null as number | null,
  secrecy: null as CaseSecrecy | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const SECRECY_MAP: Record<CaseSecrecy, { label: string; type: 'default' | 'warning' | 'error' }> = {
  PUBLIC: { label: '公开', type: 'default' },
  INTERNAL: { label: '内部', type: 'warning' },
  SECRET: { label: '机密', type: 'error' }
};
const SECRECY_OPTIONS = (Object.keys(SECRECY_MAP) as CaseSecrecy[]).map(v => ({
  label: SECRECY_MAP[v].label,
  value: v
}));

const years = computed(() => [...new Set(rows.value.map(c => c.year))].sort((a, b) => b - a));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await fraudCoreApi.case.page({
      industry: query.industry,
      year: query.year,
      secrecy: query.secrecy,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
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

async function loadStats(): Promise<void> {
  const p = await fraudCoreApi.case.page({ pageNum: 1, pageSize: 500 });
  const list = p.rows || [];
  stats.total = list.length;
  stats.learned = list.filter(c => c.learned).length;
  stats.learners = list.reduce((s, c) => s + c.learnedCount, 0);
  stats.avgPass = list.length ? Math.round((list.reduce((s, c) => s + c.passRate, 0) / list.length) * 10) / 10 : 0;
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.industry = null;
  query.year = null;
  query.secrecy = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(async () => {
  industries.value = await fraudCoreApi.case.industries();
  await Promise.all([load(), loadStats()]);
});

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as FraudCase | null });

async function openDetail(row: FraudCase): Promise<void> {
  try {
    detail.item = await fraudCoreApi.case.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function learn(row: FraudCase): Promise<void> {
  try {
    await fraudCoreApi.case.learn(row.id);
    row.learned = true;
    row.learnedCount += 1;
    toastOk('已完成本案例学习');
    await loadStats();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- C07：案例新增 / 编辑 / 删除 / 导出 ----------------

const caseModal = reactive({
  show: false,
  saving: false,
  editingId: null as string | null,
  form: {
    title: '',
    industry: '',
    year: new Date().getFullYear(),
    secrecy: 'INTERNAL' as CaseSecrecy,
    summary: '',
    modus: '',
    result: '',
    lesson: ''
  }
});

function resetCaseForm(): void {
  caseModal.form = {
    title: '',
    industry: '',
    year: new Date().getFullYear(),
    secrecy: 'INTERNAL',
    summary: '',
    modus: '',
    result: '',
    lesson: ''
  };
}

function openCreateCase(): void {
  caseModal.editingId = null;
  resetCaseForm();
  caseModal.show = true;
}

function openEditCase(c: FraudCase): void {
  caseModal.editingId = c.id;
  caseModal.form = {
    title: c.title,
    industry: c.industry,
    year: c.year,
    secrecy: c.secrecy,
    summary: c.summary,
    modus: c.modus,
    result: c.result,
    lesson: c.lesson
  };
  caseModal.show = true;
}

async function submitCase(): Promise<void> {
  const f = caseModal.form;
  if (!f.title.trim()) {
    toastError('请填写案例标题');
    return;
  }
  if (!f.summary.trim()) {
    toastError('请填写案情摘要');
    return;
  }
  if (!f.industry.trim()) {
    toastError('请填写行业领域');
    return;
  }
  if (!f.year || f.year < 2000 || f.year > 2100) {
    toastError('年份须在 2000-2100 之间');
    return;
  }
  const cmd: CaseCreateCmd = {
    title: f.title.trim(),
    industry: f.industry.trim(),
    year: Number(f.year),
    secrecy: f.secrecy,
    summary: f.summary.trim(),
    modus: f.modus.trim(),
    result: f.result.trim(),
    lesson: f.lesson.trim()
  };
  caseModal.saving = true;
  try {
    if (caseModal.editingId) {
      await fraudCoreApi.case.update(caseModal.editingId, cmd);
      toastOk('案例已更新');
    } else {
      await fraudCoreApi.case.create(cmd);
      toastOk('案例已登记');
    }
    caseModal.show = false;
    await Promise.all([load(), loadStats(), loadIndustries()]);
    if (detail.item && detail.item.id === caseModal.editingId) {
      detail.item = await fraudCoreApi.case.detail(detail.item.id);
    }
  } catch (e) {
    toastError(e);
  } finally {
    caseModal.saving = false;
  }
}

async function loadIndustries(): Promise<void> {
  industries.value = await fraudCoreApi.case.industries();
}

async function removeDetailCase(): Promise<void> {
  if (detail.item) await removeCase(detail.item);
}

async function removeCase(c: FraudCase): Promise<void> {
  try {
    await fraudCoreApi.case.remove(c.id);
    toastOk('案例已删除（演示内存态，刷新后复位）');
    if (detail.item?.id === c.id) detail.show = false;
    await Promise.all([load(), loadStats(), loadIndustries()]);
  } catch (e) {
    toastError(e);
  }
}

const checkedRowKeys = ref<Array<string | number>>([]);
const batchRemoving = ref(false);

function onCheckChange(keys: Array<string | number>): void {
  checkedRowKeys.value = keys;
}

async function batchRemoveCases(): Promise<void> {
  if (!checkedRowKeys.value.length || batchRemoving.value) return;
  batchRemoving.value = true;
  const selectedIds = new Set(checkedRowKeys.value);
  try {
    const count = await removeSelectedRows({
      rows: rows.value,
      keys: checkedRowKeys.value,
      keyOf: c => c.id,
      remove: c => fraudCoreApi.case.remove(c.id)
    });
    checkedRowKeys.value = [];
    toastOk(`已批量删除 ${count} 条案例（演示内存态，刷新后复位）`);
    if (detail.show && detail.item && selectedIds.has(detail.item.id)) detail.show = false;
    await Promise.all([load(), loadStats(), loadIndustries()]);
  } catch (e) {
    toastError(e);
  } finally {
    batchRemoving.value = false;
  }
}

function caseCsvRows(list: FraudCase[]): Array<Array<string | number>> {
  return list.map(c => [
    c.code,
    c.title,
    c.industry,
    c.year,
    SECRECY_MAP[c.secrecy].label,
    c.summary,
    c.modus,
    c.result,
    c.lesson,
    c.learnedCount,
    c.passRate,
    c.learned ? '已学' : '未学'
  ]);
}

async function exportCases(): Promise<void> {
  try {
    const page = await fraudCoreApi.case.page({
      industry: query.industry,
      year: query.year,
      secrecy: query.secrecy,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选条件下没有可导出的案例');
      return;
    }
    downloadCsv(
      `舞弊警示案例_${fileStamp()}.csv`,
      [
        '编号',
        '标题',
        '行业',
        '年份',
        '密级',
        '案情',
        '手法',
        '处理结果',
        '警示要点',
        '学习人数',
        '通过率%',
        '学习状态'
      ],
      caseCsvRows(page.rows)
    );
    toastOk(`已导出 ${page.rows.length} 条案例（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

function exportCaseDetail(c: FraudCase): void {
  downloadCsv(
    `舞弊案例_${c.code}_${fileStamp()}.csv`,
    ['编号', '标题', '行业', '年份', '密级', '案情', '手法', '处理结果', '警示要点', '学习人数', '通过率%', '学习状态'],
    caseCsvRows([c])
  );
  toastOk('已导出该案例（CSV）');
}

// ---------------- 案例考试（真实前端交互：作答 / 评分 / 记录留痕） ----------------

interface ExamQuestion {
  key: string;
  stem: string;
  options: string[];
  answer: number;
}

interface ExamRecord {
  id: string;
  caseCode: string;
  caseTitle: string;
  score: number;
  correct: number;
  total: number;
  passed: boolean;
  at: string;
}

const MODUS_DISTRACTORS = [
  '虚构供应商并伪造验收单据套取资金',
  '通过关联交易转移定价输送利益',
  '篡改财务凭证隐瞒销售收入',
  '违规对外担保并挪用项目资金'
];
const RESULT_DISTRACTORS = [
  '仅作口头提醒，未追究任何责任',
  '案件不予立案，相关人员全部免责',
  '仅更换岗位，未追回任何损失',
  '以行政处罚替代刑事追责且未整改'
];
const LESSON_DISTRACTORS = [
  '舞弊属于个人行为，与内控建设无关',
  '只要加强事后审计即可，无需事前控制',
  '制度流程应保持不变以维持业务效率',
  '关联交易无需披露，由管理层自行决定'
];
const INDUSTRY_DISTRACTORS = ['金融保险', '教育培训', '医疗健康', '文化传媒'];
const CONTROL_OPTIONS = [
  '不相容岗位分离、供应商准入与验收复核、异常交易监测和举报核查联动',
  '完全依赖业务部门自查，审计仅在年末抽查',
  '将审批权限全部集中至主要负责人',
  '取消采购验收环节以提升效率'
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function nowText(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** 确定性洗牌，保证同一案例每次打开题目顺序稳定 */
function shuffleWith<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed % 233280;
  for (let i = a.length - 1; i > 0; i -= 1) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function optionsWithCorrect(
  correct: string,
  distractors: string[],
  seed: number
): { options: string[]; answer: number } {
  const pool = [...new Set([correct, ...distractors])].filter(v => v !== correct).slice(0, 3);
  const options = shuffleWith([correct, ...pool], seed);
  return { options, answer: options.indexOf(correct) };
}

function buildQuestions(c: FraudCase): ExamQuestion[] {
  const seedBase = c.id.split('').reduce((s, ch) => s + ch.charCodeAt(0), 0);
  const q1 = optionsWithCorrect(c.modus, MODUS_DISTRACTORS, seedBase + 1);
  const q2 = optionsWithCorrect(c.result, RESULT_DISTRACTORS, seedBase + 2);
  const q3 = optionsWithCorrect(c.lesson, LESSON_DISTRACTORS, seedBase + 3);
  const industryPool = industries.value.filter(i => i !== c.industry);
  const q4 = optionsWithCorrect(
    c.industry,
    industryPool.length >= 3 ? industryPool : INDUSTRY_DISTRACTORS,
    seedBase + 4
  );
  return [
    { key: 'modus', stem: `案例「${c.title}」披露的主要舞弊手法是？`, ...q1 },
    { key: 'result', stem: '该舞弊案件的处理结果是？', ...q2 },
    { key: 'lesson', stem: '本案例给出的核心警示要点是？', ...q3 },
    { key: 'industry', stem: '本案例发生的行业领域是？', ...q4 },
    { key: 'control', stem: '针对此类舞弊风险，下列控制措施最恰当的是？', options: CONTROL_OPTIONS, answer: 0 }
  ];
}

const examRecords = reactive<ExamRecord[]>([]);

const exam = reactive({
  show: false,
  item: null as FraudCase | null,
  questions: [] as ExamQuestion[],
  answers: {} as Record<string, number>,
  submitted: false,
  score: 0,
  correct: 0,
  passed: false
});

const detailRecords = computed(() => examRecords.filter(r => r.caseCode === detail.item?.code));

function openExam(c: FraudCase): void {
  exam.item = c;
  exam.questions = buildQuestions(c);
  exam.answers = {};
  exam.submitted = false;
  exam.score = 0;
  exam.correct = 0;
  exam.passed = false;
  exam.show = true;
}

function answeredCount(): number {
  return exam.questions.filter(q => exam.answers[q.key] !== undefined).length;
}

async function submitExam(): Promise<void> {
  if (!exam.item) return;
  if (answeredCount() < exam.questions.length) {
    toastError('请完成全部题目后再交卷');
    return;
  }
  const correct = exam.questions.filter(q => exam.answers[q.key] === q.answer).length;
  const score = Math.round((correct / exam.questions.length) * 100);
  exam.correct = correct;
  exam.score = score;
  exam.passed = score >= 60;
  exam.submitted = true;
  examRecords.unshift({
    id: `exam-${Date.now()}`,
    caseCode: exam.item.code,
    caseTitle: exam.item.title,
    score,
    correct,
    total: exam.questions.length,
    passed: exam.passed,
    at: nowText()
  });
  if (exam.passed && !exam.item.learned) {
    try {
      await fraudCoreApi.case.learn(exam.item.id);
      exam.item.learned = true;
      exam.item.learnedCount += 1;
      const row = rows.value.find(r => r.id === exam.item?.id);
      if (row) {
        row.learned = true;
        row.learnedCount += 1;
      }
      await loadStats();
    } catch (e) {
      toastError(e);
    }
  }
  toastOk(exam.passed ? `考试通过，得分 ${score} 分，记录已留存` : `未达 60 分合格线（${score} 分），可重新考试`);
}

function retryExam(): void {
  if (exam.item) openExam(exam.item);
}

// ---------------- 案例表格列 ----------------

const caseColumns: DataTableColumns<FraudCase> = [
  { type: 'selection' },
  { title: '编号', key: 'code', width: 110, render: (c: FraudCase) => h('span', { class: 'mono' }, c.code) },
  {
    title: '案例标题',
    key: 'title',
    render: (c: FraudCase) => h('div', { class: 'ellipsis', title: c.title }, c.title)
  },
  { title: '行业', key: 'industry', width: 100, render: (c: FraudCase) => c.industry },
  { title: '年份', key: 'year', width: 80, render: (c: FraudCase) => h('span', { class: 'num' }, c.year) },
  {
    title: '密级',
    key: 'secrecy',
    width: 90,
    render: (c: FraudCase) =>
      h(NTag, { size: 'tiny', bordered: false, type: SECRECY_MAP[c.secrecy].type }, () => SECRECY_MAP[c.secrecy].label)
  },
  {
    title: '学习人数',
    key: 'learnedCount',
    width: 100,
    render: (c: FraudCase) => h('span', { class: 'num' }, c.learnedCount.toLocaleString())
  },
  {
    title: '通过率',
    key: 'passRate',
    width: 90,
    render: (c: FraudCase) => h('span', { class: 'num' }, `${c.passRate}%`)
  },
  {
    title: '学习状态',
    key: 'learned',
    width: 90,
    render: (c: FraudCase) =>
      h(NTag, { size: 'tiny', bordered: false, type: c.learned ? 'success' : 'default' }, () =>
        c.learned ? '已学' : '未学'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 236,
    fixed: 'right',
    render: (c: FraudCase) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(c) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEditCase(c) }, () => '编辑'),
        !c.learned
          ? h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => learn(c) }, () => '学习')
          : null,
        h(
          NPopconfirm,
          { onPositiveClick: () => removeCase(c) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除案例「${c.title.slice(0, 18)}…」？`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="舞弊案例警示教育"
    desc="归集工程建设、供应链、制造等领域真实案例，披露案情、舞弊手法与处理结果，配套在线学习与案例考试"
  >
    <PageAiAdvice page-key="fraud/case" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.industry"
          size="small"
          placeholder="行业"
          clearable
          :options="industries.map(i => ({ label: i, value: i }))"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年份"
          clearable
          :options="years.map(y => ({ label: String(y), value: y }))"
          style="width: 110px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.secrecy"
          size="small"
          placeholder="密级"
          clearable
          :options="SECRECY_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="标题 / 案情 / 手法 / 警示要点"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCases">导出 CSV</NButton>
      <NPopconfirm @positive-click="batchRemoveCases">
        <template #trigger>
          <NButton size="small" type="error" ghost :disabled="!checkedRowKeys.length" :loading="batchRemoving">
            批量删除
            <template v-if="checkedRowKeys.length">（{{ checkedRowKeys.length }}）</template>
          </NButton>
        </template>
        确认删除选中的 {{ checkedRowKeys.length }} 条案例？删除仅影响当前演示内存数据。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreateCase">新增案例</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">案例总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.learned }}</span>
        <span class="stat-label">已学案例</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.learners.toLocaleString() }}</span>
        <span class="stat-label">累计学习人数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.avgPass }}%</span>
        <span class="stat-label">平均通过率</span>
      </div>
    </div>

    <PanelCard title="案例清单">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <NDataTable
        class="dt"
        :columns="caseColumns"
        :data="rows"
        :bordered="false"
        size="small"
        :pagination="false"
        :row-key="r => r.id"
        :checked-row-keys="checkedRowKeys"
        @update:checked-row-keys="onCheckChange"
      >
        <template #empty>
          <NEmpty description="当前筛选下暂无案例记录" size="small">
            <template #extra>
              <NButton size="small" type="primary" @click="openCreateCase">新增案例</NButton>
            </template>
          </NEmpty>
        </template>
      </NDataTable>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </PanelCard>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="SECRECY_MAP[detail.item.secrecy].type">
              {{ SECRECY_MAP[detail.item.secrecy].label }}
            </NTag>
            <span>{{ detail.item.industry }}</span>
            <span>{{ detail.item.year }} 年</span>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>案情</label>
          <p>{{ detail.item.summary }}</p>
        </div>
        <div class="d-block">
          <label>舞弊手法</label>
          <p>{{ detail.item.modus }}</p>
        </div>
        <div class="d-block">
          <label>处理结果</label>
          <p>{{ detail.item.result }}</p>
        </div>
        <div class="d-block">
          <label>警示要点</label>
          <p>{{ detail.item.lesson }}</p>
        </div>

        <div class="d-grid">
          <div>
            <label>学习人数</label>
            {{ detail.item.learnedCount.toLocaleString() }}
          </div>
          <div>
            <label>考试通过率</label>
            {{ detail.item.passRate }}%
          </div>
          <div>
            <label>学习状态</label>
            {{ detail.item.learned ? '已完成' : '未完成' }}
          </div>
        </div>

        <div class="d-block">
          <label>考试记录（{{ detailRecords.length }}）</label>
          <ul v-if="detailRecords.length" class="exam-record-list">
            <li v-for="r in detailRecords" :key="r.id" class="exam-record-item">
              <NTag size="tiny" :bordered="false" :type="r.passed ? 'success' : 'error'">
                {{ r.passed ? '通过' : '未通过' }}
              </NTag>
              <span class="num">{{ r.score }} 分（{{ r.correct }}/{{ r.total }} 题）</span>
              <span class="mono">{{ r.at }}</span>
            </li>
          </ul>
          <NEmpty v-else description="暂无本机考试记录" size="small" />
        </div>

        <div class="d-foot d-foot-wrap">
          <NButton size="small" @click="detail.show = false">关闭</NButton>
          <NButton size="small" @click="exportCaseDetail(detail.item)">导出本条</NButton>
          <NButton size="small" type="primary" ghost @click="openEditCase(detail.item)">编辑</NButton>
          <NPopconfirm @positive-click="removeDetailCase">
            <template #trigger>
              <NButton size="small" type="error" ghost>删除</NButton>
            </template>
            确认删除案例「{{ detail.item.title.slice(0, 18) }}…」？
          </NPopconfirm>
          <NButton v-if="!detail.item.learned" size="small" type="primary" @click="learn(detail.item)">
            继续在线学习
          </NButton>
          <NButton size="small" type="primary" ghost @click="openExam(detail.item)">进入案例考试</NButton>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑案例 -->
    <NModal
      v-model:show="caseModal.show"
      preset="card"
      :title="caseModal.editingId ? '编辑警示教育案例' : '新增警示教育案例'"
      style="width: 720px"
    >
      <div class="case-form">
        <div class="cf-row span2">
          <label>
            案例标题
            <i>*</i>
          </label>
          <NInput
            v-model:value="caseModal.form.title"
            size="small"
            maxlength="80"
            placeholder="如：某工程公司项目经理套取分包工程款案"
          />
        </div>
        <div class="cf-row">
          <label>
            行业领域
            <i>*</i>
          </label>
          <NInput v-model:value="caseModal.form.industry" size="small" placeholder="如：工程建设 / 供应链" />
        </div>
        <div class="cf-row">
          <label>发生年份</label>
          <NInputNumber v-model:value="caseModal.form.year" size="small" :min="2000" :max="2100" style="width: 100%" />
        </div>
        <div class="cf-row">
          <label>密级</label>
          <NSelect v-model:value="caseModal.form.secrecy" size="small" :options="SECRECY_OPTIONS" />
        </div>
        <div class="cf-row span2">
          <label>
            案情摘要
            <i>*</i>
          </label>
          <NInput v-model:value="caseModal.form.summary" type="textarea" size="small" :rows="3" maxlength="500" />
        </div>
        <div class="cf-row span2">
          <label>舞弊手法</label>
          <NInput v-model:value="caseModal.form.modus" type="textarea" size="small" :rows="2" maxlength="500" />
        </div>
        <div class="cf-row span2">
          <label>处理结果</label>
          <NInput v-model:value="caseModal.form.result" type="textarea" size="small" :rows="2" maxlength="500" />
        </div>
        <div class="cf-row span2">
          <label>警示要点</label>
          <NInput v-model:value="caseModal.form.lesson" type="textarea" size="small" :rows="2" maxlength="500" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="caseModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="caseModal.saving" @click="submitCase">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 案例考试弹层 -->
    <NModal
      v-model:show="exam.show"
      preset="card"
      :title="`案例考试 · ${exam.item?.title ?? ''}`"
      class="exam-modal"
      :mask-closable="false"
    >
      <div v-if="exam.item" class="exam-body">
        <div v-if="!exam.submitted">
          <div v-for="(q, qi) in exam.questions" :key="q.key" class="exam-q">
            <div class="exam-stem">{{ qi + 1 }}. {{ q.stem }}</div>
            <NRadioGroup v-model:value="exam.answers[q.key]" class="exam-opts">
              <NRadio v-for="(opt, oi) in q.options" :key="oi" :value="oi" class="exam-opt">
                {{ opt }}
              </NRadio>
            </NRadioGroup>
          </div>
        </div>
        <div v-else class="exam-result">
          <NTag size="large" :bordered="false" :type="exam.passed ? 'success' : 'error'">
            {{ exam.passed ? '考试通过' : '未通过' }}
          </NTag>
          <div class="exam-score">{{ exam.score }} 分</div>
          <p class="exam-result-text">
            答对 {{ exam.correct }} / {{ exam.questions.length }} 题，合格线 60
            分；成绩与考试时间已写入本机演示考试记录。
          </p>
          <div class="exam-result-actions">
            <NButton size="small" @click="retryExam">重新考试</NButton>
            <NButton size="small" type="primary" @click="exam.show = false">完成</NButton>
          </div>
        </div>
      </div>
      <template #footer>
        <div v-if="!exam.submitted" class="exam-foot">
          <span class="exam-progress">已答 {{ answeredCount() }} / {{ exam.questions.length }} 题</span>
          <NButton size="small" type="primary" @click="submitExam">交卷评分</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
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
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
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
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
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
  align-items: center;
  flex-wrap: wrap;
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
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-foot {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}
.d-foot-wrap {
  flex-wrap: wrap;
  align-items: center;
}
.case-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
}
.cf-row {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.cf-row.span2 {
  grid-column: 1 / -1;
}
.cf-row label {
  color: var(--pv-text-2);
}
.cf-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.exam-modal {
  width: 660px;
  max-width: 92vw;
}
.exam-body {
  max-height: 62vh;
  overflow-y: auto;
  padding-right: 4px;
}
.exam-q {
  margin-bottom: 18px;
}
.exam-stem {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 8px;
  line-height: 1.5;
}
.exam-opts {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.exam-opt {
  font-size: 12px;
  line-height: 1.5;
  align-items: flex-start;
}
.exam-result {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 24px 0;
  text-align: center;
}
.exam-score {
  font-size: 34px;
  font-weight: 700;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
}
.exam-result-text {
  margin: 0;
  font-size: 12px;
  color: var(--pv-muted);
  line-height: 1.6;
}
.exam-result-actions {
  display: flex;
  gap: 12px;
  margin-top: 8px;
}
.exam-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.exam-progress {
  font-size: 12px;
  color: var(--pv-muted);
}
.exam-record-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.exam-record-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.exam-record-item .mono {
  margin-left: auto;
  font-size: 11px;
  color: var(--pv-muted);
}
</style>
