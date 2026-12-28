<script setup lang="ts">
// 20261226：需求追溯 FE-W36-04（需求口径闭链补录，仅注释，不改逻辑）
// 20261226：需求追溯 FE-W36-03（需求口径闭链补录，仅注释，不改逻辑）
// 20261226-chenweihua：FE-AUDIT-112 新增第 6 个 Tab「风险台账」（name="ledger"，演示数据 12 行，NDataTable + NEmpty）。
// 20261226-chenweihua：FE-AUDIT-113 新增第 7 个 Tab「督查督办」（name="supervise"，督办事项/状态/时限/催办统计，NDataTable + NEmpty）。
// 20261225-chenweihua：GRC 平台运营中心（W36-01~12，R4 运营支撑）：报告中心、管理建议书/提示函台账、巡检风险单、整改考核、全平台搜索。
// 依赖：api-grc.ts（/platform/report-center、/letter、/patrol/ticket、/appraise/eval）；被依赖：GRC 驾驶舱待办入口。
// 约束：状态一律中文映射；动作按钮只对合法前置状态可用（服务端亦校验）；发布/发函/派单/核实/关闭为写操作并留痕。
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs
} from 'naive-ui';
import { testModel as testWorkAiModel } from '@/service/api/ai';
import AuditPage from './components/AuditPage.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import AiAdvice from './components/AiAdvice.vue';
import { grcApi } from './api-grc';
import { errText, toastError, toastOk } from './feedback';
import { downloadCsv, fileStamp, nowText } from './demo/ext/depth-C06';
import type { PlatformModel, PlatformPlugin } from './demo/grc-store';
import type { AiAdviceData, AppraiseRow, LetterRow, PatrolTicket, ReportRow } from './types-grc';
import AuditFilterBar from './components/AuditFilterBar.vue';
import {
  LEDGER_RISKS,
  type LedgerLevel,
  type LedgerRisk,
  type LedgerStatus,
  SUPERVISE_TASKS,
  type SupervisePriority,
  type SuperviseStatus,
  type SuperviseTask
} from './demo/ext/fe-audit-107-114';

const loading = ref(false);
const err = ref('');
const reports = ref<ReportRow[]>([]);
const letters = ref<LetterRow[]>([]);
const tickets = ref<PatrolTicket[]>([]);
const appraises = ref<AppraiseRow[]>([]);
const plugins = ref<PlatformPlugin[]>([]);
const models = ref<PlatformModel[]>([]);
const busy = ref('');
const tab = ref('reports');
const keyword = ref('');

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [r, l, t, a, p, m] = await Promise.all([
      grcApi.platform.reports(),
      grcApi.platform.letters(),
      grcApi.platform.tickets(),
      grcApi.platform.appraises(),
      grcApi.platform.plugins(),
      grcApi.platform.models()
    ]);
    reports.value = r;
    letters.value = l;
    tickets.value = t;
    appraises.value = a;
    plugins.value = p;
    models.value = m;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const REPORT_STATUS: Record<ReportRow['status'], { text: string; tone: 'neutral' | 'info' | 'green' }> = {
  DRAFT: { text: '草稿', tone: 'neutral' },
  REVIEW: { text: '审阅中', tone: 'info' },
  PUBLISHED: { text: '已发布', tone: 'green' }
};
const LETTER_STATUS: Record<LetterRow['status'], { text: string; tone: 'neutral' | 'info' | 'yellow' | 'green' }> = {
  DRAFT: { text: '草稿', tone: 'neutral' },
  SENT: { text: '已发出', tone: 'info' },
  SIGNED: { text: '已签收', tone: 'info' },
  FEEDBACK: { text: '已反馈', tone: 'yellow' },
  CLOSED: { text: '已关闭', tone: 'green' }
};
const TICKET_STATUS: Record<PatrolTicket['status'], { text: string; tone: 'neutral' | 'info' | 'yellow' | 'green' }> = {
  OPEN: { text: '待派单', tone: 'neutral' },
  ASSIGNED: { text: '已派单', tone: 'info' },
  HANDLING: { text: '处理中', tone: 'yellow' },
  VERIFIED: { text: '已核实', tone: 'info' },
  CLOSED: { text: '已关闭', tone: 'green' }
};
const APPRAISE_STATUS: Record<AppraiseRow['status'], { text: string; tone: 'neutral' | 'info' | 'yellow' | 'green' }> =
  {
    SELF_REVIEWING: { text: '自评中', tone: 'neutral' },
    SUPERIOR_REVIEWING: { text: '上级评价中', tone: 'info' },
    REVIEWED: { text: '已评定', tone: 'yellow' },
    PUBLISHED: { text: '已发布', tone: 'green' }
  };

const SEV_TONE: Record<PatrolTicket['severity'], 'red' | 'yellow' | 'neutral'> = {
  HIGH: 'red',
  MID: 'yellow',
  LOW: 'neutral'
};
const SEV_TEXT: Record<PatrolTicket['severity'], string> = { HIGH: '高', MID: '中', LOW: '低' };
function sevText(s: PatrolTicket['severity']): string {
  return SEV_TEXT[s];
}
function sevTone(s: PatrolTicket['severity']): 'red' | 'yellow' | 'neutral' {
  return SEV_TONE[s];
}
function letterNextLabel(s: LetterRow['status']): string {
  if (s === 'SENT') return '登记签收';
  if (s === 'SIGNED') return '登记反馈';
  return '关闭提示函';
}
function appraiseGradeTone(g: string): 'green' | 'info' | 'yellow' {
  if (g.startsWith('A')) return 'green';
  if (g.startsWith('B')) return 'info';
  return 'yellow';
}

// eslint-disable-next-line max-params -- 统一动作包装器（key、请求、成功提示、兜底文案），仅本页使用
async function act(key: string, fn: () => Promise<unknown>, okText: string, fallback: string): Promise<void> {
  if (busy.value) return;
  busy.value = key;
  try {
    await fn();
    toastOk(okText);
  } catch (e) {
    err.value = errText(e, fallback);
  } finally {
    busy.value = '';
  }
}

const reportCols = computed(() => [
  { title: '编号', key: 'no', width: 128 },
  {
    title: '报告标题',
    key: 'title',
    minWidth: 230,
    render: (r: ReportRow) =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'c-org' }, r.title),
        h('span', { class: 'c-sub' }, `${r.type} · ${r.period}`)
      ])
  },
  { title: '数据权限范围', key: 'authScope', minWidth: 150, ellipsis: { tooltip: true } },
  { title: '生成计划', key: 'schedule', minWidth: 130, ellipsis: { tooltip: true } },
  { title: '责任人', key: 'owner', width: 90 },
  { title: '更新时间', key: 'updatedAt', width: 160 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: ReportRow) => h(LightTag, { tone: REPORT_STATUS[r.status].tone, text: REPORT_STATUS[r.status].text })
  },
  {
    title: '操作',
    key: 'op',
    width: 96,
    fixed: 'right' as const,
    render: (r: ReportRow) =>
      r.status === 'PUBLISHED'
        ? h('span', { class: 'c-sub' }, '已发布')
        : h(
            NButton,
            {
              size: 'tiny',
              type: 'primary',
              loading: busy.value === `rep-${r.id}`,
              onClick: () =>
                act(
                  `rep-${r.id}`,
                  () => grcApi.platform.publishReport(r.id),
                  '报告已发布（按路由范围授权可见）',
                  '发布失败'
                )
            },
            () => '发布'
          )
  }
]);

const letterCols = computed(() => [
  { title: '编号', key: 'no', width: 128 },
  { title: '收函单位', key: 'targetOrg', minWidth: 150, ellipsis: { tooltip: true } },
  { title: '事项', key: 'subject', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '来源', key: 'sourceType', width: 110 },
  { title: '反馈截止', key: 'deadline', width: 110 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: LetterRow) => h(LightTag, { tone: LETTER_STATUS[r.status].tone, text: LETTER_STATUS[r.status].text })
  },
  {
    title: '操作',
    key: 'op',
    width: 120,
    fixed: 'right' as const,
    render: (r: LetterRow) => {
      if (r.status === 'DRAFT') {
        return h(
          NButton,
          {
            size: 'tiny',
            type: 'primary',
            loading: busy.value === `let-${r.id}`,
            onClick: () => act(`let-${r.id}`, () => grcApi.platform.sendLetter(r.id), '提示函已发出', '发函失败')
          },
          () => '发出'
        );
      }
      if (r.status === 'CLOSED') return h('span', { class: 'c-sub' }, '已闭环');
      return h(
        NButton,
        {
          size: 'tiny',
          secondary: true,
          loading: busy.value === `let-${r.id}`,
          onClick: () => act(`let-${r.id}`, () => grcApi.platform.advanceLetter(r.id), '状态已推进', '推进失败')
        },
        () => letterNextLabel(r.status)
      );
    }
  }
]);

const ticketCols = computed(() => [
  { title: '单号', key: 'no', width: 128 },
  {
    title: '规则 / 命中对象',
    key: 'ruleName',
    minWidth: 220,
    render: (r: PatrolTicket) =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'c-org' }, r.ruleName),
        h('span', { class: 'c-sub' }, r.target)
      ])
  },
  {
    title: '影响',
    key: 'severity',
    width: 74,
    render: (r: PatrolTicket) => h(LightTag, { tone: sevTone(r.severity), text: sevText(r.severity) })
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: PatrolTicket) =>
      h('div', { class: 'cell-main' }, [
        h(LightTag, { tone: TICKET_STATUS[r.status].tone, text: TICKET_STATUS[r.status].text }),
        r.autoClosed ? h('span', { class: 'c-sub' }, '自动闭环') : null
      ])
  },
  { title: '处置建议', key: 'suggestion', minWidth: 210, ellipsis: { tooltip: true } },
  { title: '最近运行', key: 'runAt', width: 160 },
  {
    title: '操作',
    key: 'op',
    width: 150,
    fixed: 'right' as const,
    render: (r: PatrolTicket) => {
      if (r.status === 'OPEN') {
        return h(
          NButton,
          {
            size: 'tiny',
            type: 'primary',
            loading: busy.value === `tk-${r.id}`,
            onClick: () => act(`tk-${r.id}`, () => grcApi.platform.dispatchTicket(r.id), '已派单给责任人', '派单失败')
          },
          () => '派单'
        );
      }
      if (r.status === 'ASSIGNED' || r.status === 'HANDLING') {
        return h(
          NButton,
          {
            size: 'tiny',
            secondary: true,
            loading: busy.value === `tk-${r.id}`,
            onClick: () => act(`tk-${r.id}`, () => grcApi.platform.verifyTicket(r.id), '已核实处置结果', '核实失败')
          },
          () => '核实'
        );
      }
      if (r.status === 'VERIFIED') {
        return h(
          NButton,
          {
            size: 'tiny',
            type: 'primary',
            loading: busy.value === `tk-${r.id}`,
            onClick: () => act(`tk-${r.id}`, () => grcApi.platform.closeTicket(r.id), '风险单已关闭', '关闭失败')
          },
          () => '关闭'
        );
      }
      return h('span', { class: 'c-sub' }, r.autoClosed ? '规则自动闭环' : '已关闭');
    }
  }
]);

const appraiseCols = computed(() => [
  { title: '被考核单位', key: 'orgName', minWidth: 200 },
  {
    title: '自评 / 上级 / 最终',
    key: 'score',
    width: 180,
    render: (r: AppraiseRow) => h('span', { class: 'num' }, `${r.selfScore} / ${r.superiorScore} / ${r.finalScore}`)
  },
  {
    title: '等级',
    key: 'grade',
    width: 84,
    render: (r: AppraiseRow) =>
      h(LightTag, {
        tone: appraiseGradeTone(r.grade),
        text: r.grade
      })
  },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (r: AppraiseRow) =>
      h(LightTag, { tone: APPRAISE_STATUS[r.status].tone, text: APPRAISE_STATUS[r.status].text })
  }
]);

const searchHits = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return [];
  const hits: Array<{ type: string; title: string; sub: string }> = [];
  reports.value.forEach(r => {
    if (`${r.title} ${r.type} ${r.no}`.toLowerCase().includes(kw))
      hits.push({ type: '报告', title: r.title, sub: `${r.no} · ${REPORT_STATUS[r.status].text}` });
  });
  letters.value.forEach(l => {
    if (`${l.subject} ${l.targetOrg} ${l.no}`.toLowerCase().includes(kw))
      hits.push({
        type: '提示函',
        title: l.subject,
        sub: `${l.no} · ${l.targetOrg} · ${LETTER_STATUS[l.status].text}`
      });
  });
  tickets.value.forEach(t => {
    if (`${t.ruleName} ${t.target} ${t.no}`.toLowerCase().includes(kw))
      hits.push({ type: '巡检单', title: t.ruleName, sub: `${t.no} · ${t.target}` });
  });
  appraises.value.forEach(a => {
    if (a.orgName.toLowerCase().includes(kw))
      hits.push({ type: '考核', title: a.orgName, sub: `${a.grade} · ${APPRAISE_STATUS[a.status].text}` });
  });
  return hits;
});

const counts = computed(() => ({
  pendingPublish: reports.value.filter(r => r.status !== 'PUBLISHED').length,
  openLetters: letters.value.filter(l => l.status !== 'CLOSED' && l.status !== 'DRAFT').length,
  openTickets: tickets.value.filter(t => t.status !== 'CLOSED').length,
  autoClosed: tickets.value.filter(t => t.autoClosed).length
}));

// ---------------- FE-AUDIT-112 风险台账（演示数据，独立于 grcApi 加载） ----------------

const ledgerRows = ref<LedgerRisk[]>(LEDGER_RISKS.map(r => ({ ...r })));
const ledgerQuery = reactive({ keyword: '', level: null as LedgerLevel | null, status: null as LedgerStatus | null });
const ledgerApplied = reactive({ keyword: '', level: null as LedgerLevel | null, status: null as LedgerStatus | null });

const LEDGER_LEVEL_META: Record<LedgerLevel, { text: string; tone: 'red' | 'yellow' | 'neutral' }> = {
  MAJOR: { text: '重大', tone: 'red' },
  IMPORTANT: { text: '重要', tone: 'yellow' },
  GENERAL: { text: '一般', tone: 'neutral' }
};
const LEDGER_STATUS_META: Record<LedgerStatus, { text: string; tone: 'neutral' | 'info' | 'yellow' | 'green' }> = {
  OPEN: { text: '待处置', tone: 'neutral' },
  RESPONDING: { text: '应对中', tone: 'info' },
  MONITORING: { text: '监控中', tone: 'yellow' },
  CLOSED: { text: '已关闭', tone: 'green' }
};
const LEDGER_LEVEL_OPTIONS = (Object.keys(LEDGER_LEVEL_META) as LedgerLevel[]).map(k => ({
  label: LEDGER_LEVEL_META[k].text,
  value: k
}));
const LEDGER_STATUS_OPTIONS = (Object.keys(LEDGER_STATUS_META) as LedgerStatus[]).map(k => ({
  label: LEDGER_STATUS_META[k].text,
  value: k
}));

function searchLedger(): void {
  ledgerApplied.keyword = ledgerQuery.keyword;
  ledgerApplied.level = ledgerQuery.level;
  ledgerApplied.status = ledgerQuery.status;
}
function resetLedger(): void {
  ledgerQuery.keyword = '';
  ledgerQuery.level = null;
  ledgerQuery.status = null;
  searchLedger();
}

const ledgerFiltered = computed(() => {
  const kw = ledgerApplied.keyword.trim().toLowerCase();
  return ledgerRows.value.filter(r => {
    if (ledgerApplied.level && r.level !== ledgerApplied.level) return false;
    if (ledgerApplied.status && r.status !== ledgerApplied.status) return false;
    if (
      kw &&
      !`${r.riskNo} ${r.name} ${r.categoryL1} ${r.categoryL2} ${r.categoryL3} ${r.org} ${r.owner}`
        .toLowerCase()
        .includes(kw)
    )
      return false;
    return true;
  });
});

const ledgerStats = computed(() => ({
  total: ledgerRows.value.length,
  majorOpen: ledgerRows.value.filter(r => r.level === 'MAJOR' && r.status !== 'CLOSED').length,
  responding: ledgerRows.value.filter(r => r.status === 'RESPONDING').length,
  exposure: ledgerRows.value.reduce((s, r) => s + r.exposureWan, 0)
}));

const ledgerCols = [
  { title: '风险编号', key: 'riskNo', width: 120, render: (r: LedgerRisk) => h('span', { class: 'mono' }, r.riskNo) },
  {
    title: '风险名称 / 三级分类',
    key: 'name',
    minWidth: 250,
    render: (r: LedgerRisk) =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'c-org' }, r.name),
        h('span', { class: 'c-sub' }, `${r.categoryL1} / ${r.categoryL2} / ${r.categoryL3}`)
      ])
  },
  { title: '所属组织', key: 'org', minWidth: 190, ellipsis: { tooltip: true } },
  {
    title: '等级',
    key: 'level',
    width: 76,
    render: (r: LedgerRisk) =>
      h(LightTag, { tone: LEDGER_LEVEL_META[r.level].tone, text: LEDGER_LEVEL_META[r.level].text })
  },
  { title: '来源', key: 'source', width: 96 },
  {
    title: '敞口(万元)',
    key: 'exposureWan',
    width: 104,
    render: (r: LedgerRisk) => h('span', { class: 'num' }, r.exposureWan ? r.exposureWan.toLocaleString() : '—')
  },
  { title: '责任人', key: 'owner', width: 90 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: LedgerRisk) =>
      h(LightTag, { tone: LEDGER_STATUS_META[r.status].tone, text: LEDGER_STATUS_META[r.status].text })
  },
  { title: '应对措施', key: 'response', minWidth: 230, ellipsis: { tooltip: true } },
  {
    title: '更新时间',
    key: 'updatedAt',
    width: 140,
    render: (r: LedgerRisk) => h('span', { class: 'num' }, r.updatedAt)
  }
];

// ---------------- FE-AUDIT-113 督查督办（演示数据，独立于 grcApi 加载） ----------------

const superviseRows = ref<SuperviseTask[]>(SUPERVISE_TASKS.map(t => ({ ...t })));
const superviseQuery = reactive({
  keyword: '',
  status: null as SuperviseStatus | null,
  priority: null as SupervisePriority | null
});
const superviseApplied = reactive({
  keyword: '',
  status: null as SuperviseStatus | null,
  priority: null as SupervisePriority | null
});

const SUPERVISE_STATUS_META: Record<
  SuperviseStatus,
  { text: string; tone: 'neutral' | 'info' | 'yellow' | 'red' | 'green' }
> = {
  NOT_STARTED: { text: '未启动', tone: 'neutral' },
  DOING: { text: '推进中', tone: 'info' },
  NEAR_OVERDUE: { text: '临期', tone: 'yellow' },
  OVERDUE: { text: '已逾期', tone: 'red' },
  DONE: { text: '已办结', tone: 'green' }
};
const PRIORITY_META: Record<SupervisePriority, { text: string; tone: 'red' | 'yellow' | 'neutral' }> = {
  HIGH: { text: '高', tone: 'red' },
  MID: { text: '中', tone: 'yellow' },
  LOW: { text: '低', tone: 'neutral' }
};
const SUPERVISE_STATUS_OPTIONS = (Object.keys(SUPERVISE_STATUS_META) as SuperviseStatus[]).map(k => ({
  label: SUPERVISE_STATUS_META[k].text,
  value: k
}));
const PRIORITY_OPTIONS = (Object.keys(PRIORITY_META) as SupervisePriority[]).map(k => ({
  label: `优先级·${PRIORITY_META[k].text}`,
  value: k
}));

function searchSupervise(): void {
  superviseApplied.keyword = superviseQuery.keyword;
  superviseApplied.status = superviseQuery.status;
  superviseApplied.priority = superviseQuery.priority;
}
function resetSupervise(): void {
  superviseQuery.keyword = '';
  superviseQuery.status = null;
  superviseQuery.priority = null;
  searchSupervise();
}

const superviseFiltered = computed(() => {
  const kw = superviseApplied.keyword.trim().toLowerCase();
  return superviseRows.value.filter(t => {
    if (superviseApplied.status && t.status !== superviseApplied.status) return false;
    if (superviseApplied.priority && t.priority !== superviseApplied.priority) return false;
    if (kw && !`${t.taskNo} ${t.title} ${t.source} ${t.org} ${t.owner} ${t.requirement}`.toLowerCase().includes(kw))
      return false;
    return true;
  });
});

const superviseStats = computed(() => ({
  total: superviseRows.value.length,
  doing: superviseRows.value.filter(t => t.status === 'DOING' || t.status === 'NOT_STARTED').length,
  nearOrOverdue: superviseRows.value.filter(t => t.status === 'NEAR_OVERDUE' || t.status === 'OVERDUE').length,
  done: superviseRows.value.filter(t => t.status === 'DONE').length,
  urgeTotal: superviseRows.value.reduce((s, t) => s + t.urgeCount, 0),
  overdue: superviseRows.value.filter(t => t.status === 'OVERDUE').length
}));

function urgeTask(t: SuperviseTask): void {
  t.urgeCount += 1;
  t.lastUrgeAt = nowText();
  toastOk(`已向 ${t.owner}（${t.org}）发送第 ${t.urgeCount} 次催办提醒（演示内存态，刷新复位）`);
}

// ---------------- C06：报告/提示函/巡检单新增、插件与模型配置、当前页签导出 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  kind: 'report' as 'report' | 'letter' | 'ticket',
  form: {
    title: '',
    type: '审计报告',
    period: '2026 年度',
    owner: '',
    authScope: '集团及下属二级单位',
    schedule: '年度',
    targetOrg: '',
    subject: '',
    sourceType: '审计发现',
    deadline: '',
    ruleName: '',
    target: '',
    severity: 'MID' as PatrolTicket['severity'],
    suggestion: ''
  }
});

const CREATE_TITLE: Record<typeof createModal.kind, string> = {
  report: '新增报告任务（草稿）',
  letter: '新增管理建议书/提示函（草稿）',
  ticket: '新增巡检风险单（待派单）'
};

function openCreate(kind: 'report' | 'letter' | 'ticket'): void {
  createModal.kind = kind;
  createModal.form = {
    title: '',
    type: '审计报告',
    period: '2026 年度',
    owner: '',
    authScope: '集团及下属二级单位',
    schedule: '年度',
    targetOrg: '',
    subject: '',
    sourceType: '审计发现',
    deadline: '',
    ruleName: '',
    target: '',
    severity: 'MID',
    suggestion: ''
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = createModal.form;
  createModal.saving = true;
  try {
    if (createModal.kind === 'report') {
      if (!f.title.trim()) throw new Error('报告标题必填');
      await grcApi.platform.createReport({
        title: f.title.trim(),
        type: f.type,
        period: f.period,
        owner: f.owner.trim() || '审计部',
        authScope: f.authScope,
        schedule: f.schedule,
        status: 'DRAFT'
      });
      toastOk('报告草稿已创建，可在列表中发布（演示内存态）');
    } else if (createModal.kind === 'letter') {
      if (!f.targetOrg.trim() || !f.subject.trim()) throw new Error('收函单位与事项必填');
      await grcApi.platform.createLetter({
        targetOrg: f.targetOrg.trim(),
        subject: f.subject.trim(),
        sourceType: f.sourceType,
        deadline: f.deadline || '2027-01-31',
        status: 'DRAFT'
      });
      toastOk('提示函草稿已创建，可在列表中发出（演示内存态）');
    } else {
      if (!f.ruleName.trim() || !f.target.trim()) throw new Error('巡检规则与命中对象必填');
      await grcApi.platform.createTicket({
        ruleName: f.ruleName.trim(),
        target: f.target.trim(),
        severity: f.severity,
        status: 'OPEN',
        autoClosed: false,
        suggestion: f.suggestion.trim() || '按巡检规则处置并反馈'
      });
      toastOk('巡检风险单已创建（待派单，演示内存态）');
    }
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

const pluginModal = reactive({
  show: false,
  saving: false,
  editId: null as string | null,
  form: { name: '', category: '审计作业', version: '1.0.0', vendor: 'DDSOFT', desc: '', enabled: true }
});

function openPluginCreate(): void {
  pluginModal.editId = null;
  pluginModal.form = { name: '', category: '审计作业', version: '1.0.0', vendor: 'DDSOFT', desc: '', enabled: true };
  pluginModal.show = true;
}
function openPluginEdit(p: PlatformPlugin): void {
  pluginModal.editId = p.id;
  pluginModal.form = {
    name: p.name,
    category: p.category,
    version: p.version,
    vendor: p.vendor,
    desc: p.desc,
    enabled: p.enabled
  };
  pluginModal.show = true;
}
async function submitPlugin(): Promise<void> {
  if (!pluginModal.form.name.trim()) {
    toastError('插件名称必填');
    return;
  }
  pluginModal.saving = true;
  try {
    await grcApi.platform.savePlugin({
      id: pluginModal.editId ?? undefined,
      ...pluginModal.form,
      name: pluginModal.form.name.trim()
    });
    toastOk('插件配置已保存（演示内存态）');
    pluginModal.show = false;
    plugins.value = await grcApi.platform.plugins();
  } catch (e) {
    toastError(e);
  } finally {
    pluginModal.saving = false;
  }
}
async function togglePlugin(p: PlatformPlugin, enabled: boolean): Promise<void> {
  try {
    await grcApi.platform.togglePlugin(p.id, enabled);
    p.enabled = enabled;
    toastOk(`插件「${p.name}」已${enabled ? '启用' : '停用'}`);
  } catch (e) {
    toastError(e);
  }
}
async function removePlugin(id: string): Promise<void> {
  try {
    await grcApi.platform.removePlugin(id);
    plugins.value = await grcApi.platform.plugins();
    toastOk('插件已删除（演示内存态）');
  } catch (e) {
    toastError(e);
  }
}

const modelModal = reactive({
  show: false,
  saving: false,
  editId: null as string | null,
  form: { name: '', provider: 'OpenAI 兼容', model: '', remoteId: '', scene: '审计 Copilot', enabled: true }
});
// 正在执行真实连通性测试的模型行（按钮 loading 粒度）
const testingId = ref<string | null>(null);
const REAL_TEST_TIMEOUT_MS = 12000;

function openModelCreate(): void {
  modelModal.editId = null;
  modelModal.form = {
    name: '',
    provider: 'OpenAI 兼容',
    model: '',
    remoteId: '',
    scene: '审计 Copilot',
    enabled: true
  };
  modelModal.show = true;
}
function openModelEdit(m: PlatformModel): void {
  modelModal.editId = m.id;
  modelModal.form = {
    name: m.name,
    provider: m.provider,
    model: m.model,
    remoteId: m.remoteId || '',
    scene: m.scene,
    enabled: m.enabled
  };
  modelModal.show = true;
}
async function submitModel(): Promise<void> {
  if (!modelModal.form.name.trim() || !modelModal.form.model.trim()) {
    toastError('模型显示名称与模型标识必填');
    return;
  }
  modelModal.saving = true;
  try {
    await grcApi.platform.saveModel({ id: modelModal.editId ?? undefined, ...modelModal.form });
    toastOk('模型配置已保存（演示内存态，刷新后恢复种子；填写 WorkAI 模型 ID 后可真实测试）');
    modelModal.show = false;
    models.value = await grcApi.platform.models();
  } catch (e) {
    toastError(e);
  } finally {
    modelModal.saving = false;
  }
}
async function toggleModel(m: PlatformModel, enabled: boolean): Promise<void> {
  try {
    await grcApi.platform.toggleModel(m.id, enabled);
    m.enabled = enabled;
    toastOk(`模型「${m.name}」已${enabled ? '启用' : '停用'}`);
  } catch (e) {
    toastError(e);
  }
}
async function removeModel(id: string): Promise<void> {
  try {
    await grcApi.platform.removeModel(id);
    models.value = await grcApi.platform.models();
    toastOk('模型配置已删除（演示内存态）');
  } catch (e) {
    toastError(e);
  }
}
function modelStatusText(m: PlatformModel): string {
  if (m.status === 'ERROR') return '异常';
  if (m.status === 'UNTESTED') return '未测试';
  return m.remoteId && m.remoteId.trim() ? '已连通（真实测试）' : '配置完整（未联网验证）';
}

async function testModel(m: PlatformModel): Promise<void> {
  const remoteId = m.remoteId?.trim();
  // 已配置 WorkAI 后台模型 ID：调用真实连通性测试接口（POST /workai/admin/model/models/{id}/test）
  if (remoteId) {
    testingId.value = m.id;
    try {
      const result = await Promise.race([
        testWorkAiModel(remoteId),
        new Promise<never>((_, reject) => {
          window.setTimeout(
            () => reject(new Error(`真实连通性测试超时（${REAL_TEST_TIMEOUT_MS / 1000}s）`)),
            REAL_TEST_TIMEOUT_MS
          );
        })
      ]);
      if (result?.ok) {
        m.status = 'CONNECTED';
        m.lastTestAt = nowText();
        toastOk(`真实连通性测试成功：${result.reply || '模型响应正常'}（${result.durationMs ?? '-'}ms）`);
      } else {
        m.status = 'ERROR';
        toastError(`真实连通性测试未通过：${result?.reply || '服务端返回失败'}`);
      }
    } catch (e) {
      m.status = 'ERROR';
      toastError(`真实连通性测试失败：${errText(e)}`);
    } finally {
      testingId.value = null;
    }
    return;
  }
  // 无 remoteId：仅做演示配置完整性校验，明确不发起网络请求，不伪称连通性
  try {
    const at = await grcApi.platform.testModel(m.id);
    m.status = 'CONNECTED';
    m.lastTestAt = at || nowText();
    toastOk('配置完整性校验通过（演示，未发起网络请求）；填写 WorkAI 模型 ID 后可进行真实连通性测试');
  } catch (e) {
    m.status = 'ERROR';
    toastError(e);
  }
}

// 仅台账类页签提供导出；搜索/插件模型配置页签按钮禁用（配置在各自卡片内维护）
const EXPORT_TABS = ['reports', 'letters', 'tickets', 'appraise', 'ledger', 'supervise'];
const exportSupported = computed(() => EXPORT_TABS.includes(tab.value));

function exportActiveCsv(): void {
  if (!exportSupported.value) {
    toastError('当前页签为搜索或配置页，无台账数据可导出');
    return;
  }
  const stamp = fileStamp();
  if (tab.value === 'reports') {
    if (!reports.value.length) {
      toastError('暂无报告可导出');
      return;
    }
    downloadCsv(
      `平台-报告中心-${stamp}.csv`,
      ['编号', '标题', '类型', '期间', '责任人', '权限范围', '计划', '状态', '更新时间'],
      reports.value.map(r => [
        r.no,
        r.title,
        r.type,
        r.period,
        r.owner,
        r.authScope,
        r.schedule,
        REPORT_STATUS[r.status].text,
        r.updatedAt
      ])
    );
  } else if (tab.value === 'letters') {
    if (!letters.value.length) {
      toastError('暂无提示函可导出');
      return;
    }
    downloadCsv(
      `平台-提示函台账-${stamp}.csv`,
      ['编号', '收函单位', '事项', '来源', '截止', '状态'],
      letters.value.map(l => [l.no, l.targetOrg, l.subject, l.sourceType, l.deadline, LETTER_STATUS[l.status].text])
    );
  } else if (tab.value === 'tickets') {
    if (!tickets.value.length) {
      toastError('暂无巡检单可导出');
      return;
    }
    downloadCsv(
      `平台-巡检风险单-${stamp}.csv`,
      ['单号', '规则', '对象', '等级', '状态', '建议', '最近运行', '自动闭环'],
      tickets.value.map(t => [
        t.no,
        t.ruleName,
        t.target,
        sevText(t.severity),
        TICKET_STATUS[t.status].text,
        t.suggestion,
        t.runAt,
        t.autoClosed ? '是' : '否'
      ])
    );
  } else if (tab.value === 'appraise') {
    if (!appraises.value.length) {
      toastError('暂无考核记录可导出');
      return;
    }
    downloadCsv(
      `平台-整改考核-${stamp}.csv`,
      ['被考核单位', '自评', '上级评', '最终分', '等级', '状态'],
      appraises.value.map(a => [
        a.orgName,
        a.selfScore,
        a.superiorScore,
        a.finalScore,
        a.grade,
        APPRAISE_STATUS[a.status].text
      ])
    );
  } else if (tab.value === 'ledger') {
    if (!ledgerFiltered.value.length) {
      toastError('当前筛选无台账可导出');
      return;
    }
    downloadCsv(
      `平台-风险台账-${stamp}.csv`,
      ['风险编号', '风险名称', '等级', '状态', '组织', '责任人'],
      ledgerFiltered.value.map(r => [
        r.riskNo,
        r.name,
        LEDGER_LEVEL_META[r.level].text,
        LEDGER_STATUS_META[r.status].text,
        r.org,
        r.owner
      ])
    );
  } else if (tab.value === 'supervise') {
    if (!superviseFiltered.value.length) {
      toastError('当前筛选无督办事项可导出');
      return;
    }
    downloadCsv(
      `平台-督查督办-${stamp}.csv`,
      ['编号', '事项', '来源', '责任单位', '责任人', '时限', '进度(%)', '状态', '优先级', '催办次数', '最近催办'],
      superviseFiltered.value.map(t => [
        t.taskNo,
        t.title,
        t.source,
        t.org,
        t.owner,
        t.deadline,
        t.progress,
        SUPERVISE_STATUS_META[t.status].text,
        PRIORITY_META[t.priority].text,
        t.urgeCount,
        t.lastUrgeAt ?? ''
      ])
    );
  } else {
    toastError('当前页签无导出数据集');
    return;
  }
  toastOk('已按当前页签数据导出 CSV（带 BOM，Excel 可直接打开）');
}

const superviseCols = [
  {
    title: '督办编号',
    key: 'taskNo',
    width: 120,
    render: (t: SuperviseTask) => h('span', { class: 'mono' }, t.taskNo)
  },
  {
    title: '督办事项 / 要求',
    key: 'title',
    minWidth: 250,
    render: (t: SuperviseTask) =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'c-org' }, t.title),
        h('span', { class: 'c-sub' }, t.requirement)
      ])
  },
  { title: '来源', key: 'source', width: 130, ellipsis: { tooltip: true } },
  { title: '责任单位', key: 'org', minWidth: 170, ellipsis: { tooltip: true } },
  { title: '责任人', key: 'owner', width: 90 },
  {
    title: '办理时限',
    key: 'deadline',
    width: 104,
    render: (t: SuperviseTask) => h('span', { class: 'num' }, t.deadline)
  },
  {
    title: '进度',
    key: 'progress',
    width: 130,
    render: (t: SuperviseTask) =>
      h('div', { class: 'prog' }, [
        h('div', { class: 'prog-track' }, [
          h('div', {
            class: ['prog-bar', t.status === 'OVERDUE' ? 'prog-danger' : ''],
            style: { width: `${t.progress}%` }
          })
        ]),
        h('span', { class: 'prog-num num' }, `${t.progress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (t: SuperviseTask) =>
      h(LightTag, { tone: SUPERVISE_STATUS_META[t.status].tone, text: SUPERVISE_STATUS_META[t.status].text })
  },
  {
    title: '优先级',
    key: 'priority',
    width: 76,
    render: (t: SuperviseTask) =>
      h(LightTag, { tone: PRIORITY_META[t.priority].tone, text: PRIORITY_META[t.priority].text })
  },
  {
    title: '催办统计',
    key: 'urgeCount',
    width: 130,
    render: (t: SuperviseTask) =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'num' }, `催办 ${t.urgeCount} 次`),
        h('span', { class: 'c-sub num' }, t.lastUrgeAt ? `最近 ${t.lastUrgeAt.slice(5, 16)}` : '尚未催办')
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    fixed: 'right' as const,
    render: (t: SuperviseTask) =>
      t.status === 'DONE'
        ? h('span', { class: 'c-sub' }, '已办结')
        : h(NButton, { size: 'tiny', type: 'warning', secondary: true, onClick: () => urgeTask(t) }, () => '催办')
  }
];

const advice = computed<AiAdviceData>(() => ({
  title: '平台运营解读',
  text:
    `报告中心 ${reports.value.length} 份（待发布 ${counts.value.pendingPublish} 份）；提示函 ${letters.value.length} 封（在办 ${counts.value.openLetters} 封）；` +
    `巡检风险单 ${tickets.value.length} 张（在办 ${counts.value.openTickets} 张，其中规则自动闭环 ${counts.value.autoClosed} 张）；整改考核 ${appraises.value.length} 家。` +
    `建议按"提示函反馈截止日"排序推进签收与反馈，再处理待派单的巡检风险单（建议，需人工确认）。`,
  basis: [
    '报告可见范围按组织路由 + 数据权限计算（authScope）',
    '提示函/风险单状态机：草稿→发出→签收→反馈→关闭；待派单→已派单→处理中→已核实→已关闭',
    '巡检规则自动闭环标记由规则执行器写回'
  ],
  confidence: 0.88,
  mode: '规则取数 + 模板生成 · 演示口径'
}));
</script>

<template>
  <AuditPage
    title="平台运营中心"
    desc="管理报告与建议书 · 提示函台账 · 巡检风险单 · 整改考核 · 全平台搜索（v1 范围：报告/提示函/巡检/考核）"
  >
    <!-- 20261227-chenweihua：AI 解读统一放在页面内容最上方，与其它审计页位置一致 -->
    <AiAdvice :advice="advice" />
    <template #actions>
      <NButton
        size="small"
        :disabled="!exportSupported"
        :title="exportSupported ? '导出当前页签全量数据（CSV）' : '搜索/配置页签无台账导出，请切换到业务台账页签'"
        @click="exportActiveCsv"
      >
        导出当前页签（CSV）
      </NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !reports.length">
      <PanelCard title="运营总览" extra="各对象状态统计与驾驶舱同源">
        <div class="kpis">
          <div class="kpi">
            <span class="kpi-k">报告待发布</span>
            <b class="kpi-v">{{ counts.pendingPublish }}</b>
            <span class="kpi-s">共 {{ reports.length }} 份</span>
          </div>
          <div class="kpi">
            <span class="kpi-k">提示函在办</span>
            <b class="kpi-v">{{ counts.openLetters }}</b>
            <span class="kpi-s">共 {{ letters.length }} 封</span>
          </div>
          <div class="kpi">
            <span class="kpi-k">巡检单在办</span>
            <b class="kpi-v">{{ counts.openTickets }}</b>
            <span class="kpi-s">自动闭环 {{ counts.autoClosed }} 张</span>
          </div>
          <div class="kpi">
            <span class="kpi-k">整改考核单位</span>
            <b class="kpi-v">{{ appraises.length }}</b>
            <span class="kpi-s">自评→上级→评定→发布</span>
          </div>
        </div>
      </PanelCard>

      <PanelCard title="运营作业台">
        <NTabs v-model:value="tab" type="line" size="small" animated>
          <NTabPane name="reports" :tab="`报告中心（${reports.length}）`">
            <div class="tab-toolbar">
              <NButton size="small" type="primary" @click="openCreate('report')">新增报告任务</NButton>
              <span class="toolbar-hint">新建为草稿，发布按数据权限范围授权可见</span>
            </div>
            <NDataTable
              :columns="reportCols"
              :data="reports"
              :bordered="false"
              size="small"
              :max-height="560"
              :row-key="(r: ReportRow) => r.id"
              :scroll-x="1180"
            >
              <template #empty>
                <NEmpty description="暂无数据" size="small" />
              </template>
            </NDataTable>
          </NTabPane>
          <NTabPane name="letters" :tab="`提示函台账（${letters.length}）`">
            <div class="tab-toolbar">
              <NButton size="small" type="primary" @click="openCreate('letter')">新增提示函</NButton>
              <span class="toolbar-hint">草稿 → 发出 → 签收 → 反馈 → 关闭，状态流转见操作列</span>
            </div>
            <NDataTable
              :columns="letterCols"
              :data="letters"
              :bordered="false"
              size="small"
              :max-height="560"
              :row-key="(r: LetterRow) => r.id"
              :scroll-x="1040"
            >
              <template #empty>
                <NEmpty description="暂无数据" size="small" />
              </template>
            </NDataTable>
          </NTabPane>
          <NTabPane name="tickets" :tab="`巡检风险单（${tickets.length}）`">
            <div class="tab-toolbar">
              <NButton size="small" type="primary" @click="openCreate('ticket')">新增巡检风险单</NButton>
              <span class="toolbar-hint">待派单 → 已派单 → 处理中 → 已核实 → 已关闭</span>
            </div>
            <NDataTable
              :columns="ticketCols"
              :data="tickets"
              :bordered="false"
              size="small"
              :max-height="560"
              :row-key="(r: PatrolTicket) => r.id"
              :scroll-x="1120"
            >
              <template #empty>
                <NEmpty description="暂无数据" size="small" />
              </template>
            </NDataTable>
          </NTabPane>
          <NTabPane name="appraise" :tab="`整改考核（${appraises.length}）`">
            <NDataTable
              :columns="appraiseCols"
              :data="appraises"
              :bordered="false"
              size="small"
              :max-height="560"
              :row-key="(r: AppraiseRow) => r.id"
              :scroll-x="640"
            >
              <template #empty>
                <NEmpty description="暂无数据" size="small" />
              </template>
            </NDataTable>
          </NTabPane>
          <NTabPane name="search" tab="全平台搜索">
            <div class="search">
              <NInput
                v-model:value="keyword"
                size="small"
                clearable
                placeholder="输入关键词：报告标题 / 提示函事项 / 巡检规则 / 被考核单位"
              />
              <div class="search-hint">
                v1 搜索范围：报告中心、提示函、巡检风险单、整改考核；返回 {{ searchHits.length }} 条（按当前权限过滤）
              </div>
              <div class="hits">
                <div v-for="(hit, i) in searchHits" :key="i" class="hit">
                  <LightTag tone="info" :text="hit.type" />
                  <span class="hit-main">
                    <b class="hit-title">{{ hit.title }}</b>
                    <span class="hit-sub">{{ hit.sub }}</span>
                  </span>
                </div>
                <div v-if="keyword && !searchHits.length" class="empty">
                  未找到匹配项（请更换关键词或切换到演示数据）
                </div>
              </div>
            </div>
          </NTabPane>
          <!-- FE-AUDIT-112 风险台账（演示数据，12 行） -->
          <NTabPane name="ledger" :tab="`风险台账（${ledgerRows.length}）`">
            <div class="mini-kpis">
              <div class="mini-kpi">
                <span>台账风险</span>
                <b>{{ ledgerStats.total }}</b>
              </div>
              <div class="mini-kpi">
                <span>重大未闭环</span>
                <b class="num-danger">{{ ledgerStats.majorOpen }}</b>
              </div>
              <div class="mini-kpi">
                <span>应对中</span>
                <b>{{ ledgerStats.responding }}</b>
              </div>
              <div class="mini-kpi">
                <span>风险敞口合计(万元)</span>
                <b class="num">{{ ledgerStats.exposure.toLocaleString() }}</b>
              </div>
            </div>
            <AuditFilterBar class="sub-filters">
              <NInput
                v-model:value="ledgerQuery.keyword"
                size="small"
                placeholder="风险编号 / 名称 / 三级分类 / 组织 / 责任人"
                clearable
                class="sf-keyword"
                @keyup.enter="searchLedger"
              />
              <NSelect
                v-model:value="ledgerQuery.level"
                size="small"
                placeholder="风险等级"
                clearable
                :options="LEDGER_LEVEL_OPTIONS"
                class="sf-select"
                @update:value="searchLedger"
              />
              <NSelect
                v-model:value="ledgerQuery.status"
                size="small"
                placeholder="处置状态"
                clearable
                :options="LEDGER_STATUS_OPTIONS"
                class="sf-select"
                @update:value="searchLedger"
              />
              <NButton size="small" type="primary" @click="searchLedger">查询</NButton>
              <NButton size="small" @click="resetLedger">重置</NButton>
            </AuditFilterBar>
            <NDataTable
              :columns="ledgerCols"
              :data="ledgerFiltered"
              :bordered="false"
              size="small"
              :max-height="560"
              :row-key="(r: LedgerRisk) => r.id"
              :scroll-x="1560"
            >
              <template #empty>
                <NEmpty description="暂无符合条件的风险台账记录" size="small" />
              </template>
            </NDataTable>
          </NTabPane>
          <!-- FE-AUDIT-113 督查督办（演示数据，12 行） -->
          <NTabPane name="supervise" :tab="`督查督办（${superviseRows.length}）`">
            <div class="mini-kpis">
              <div class="mini-kpi">
                <span>督办事项</span>
                <b>{{ superviseStats.total }}</b>
              </div>
              <div class="mini-kpi">
                <span>推进 / 未启动</span>
                <b>{{ superviseStats.doing }}</b>
              </div>
              <div class="mini-kpi">
                <span>临期 / 逾期</span>
                <b class="num-danger">{{ superviseStats.nearOrOverdue }}</b>
              </div>
              <div class="mini-kpi">
                <span>已办结</span>
                <b class="num-good">{{ superviseStats.done }}</b>
              </div>
              <div class="mini-kpi">
                <span>累计催办(次)</span>
                <b>{{ superviseStats.urgeTotal }}</b>
              </div>
            </div>
            <AuditFilterBar class="sub-filters">
              <NInput
                v-model:value="superviseQuery.keyword"
                size="small"
                placeholder="督办编号 / 事项 / 来源 / 责任单位 / 责任人"
                clearable
                class="sf-keyword"
                @keyup.enter="searchSupervise"
              />
              <NSelect
                v-model:value="superviseQuery.status"
                size="small"
                placeholder="办理状态"
                clearable
                :options="SUPERVISE_STATUS_OPTIONS"
                class="sf-select"
                @update:value="searchSupervise"
              />
              <NSelect
                v-model:value="superviseQuery.priority"
                size="small"
                placeholder="优先级"
                clearable
                :options="PRIORITY_OPTIONS"
                class="sf-select"
                @update:value="searchSupervise"
              />
              <NButton size="small" type="primary" @click="searchSupervise">查询</NButton>
              <NButton size="small" @click="resetSupervise">重置</NButton>
            </AuditFilterBar>
            <NDataTable
              :columns="superviseCols"
              :data="superviseFiltered"
              :bordered="false"
              size="small"
              :max-height="560"
              :row-key="(t: SuperviseTask) => t.id"
              :scroll-x="1620"
            >
              <template #empty>
                <NEmpty description="暂无符合条件的督查督办事项" size="small" />
              </template>
            </NDataTable>
          </NTabPane>
          <NTabPane name="config" tab="插件与模型配置">
            <div class="config-grid">
              <PanelCard title="平台插件" :extra="`${plugins.filter(p => p.enabled).length}/${plugins.length} 启用`">
                <template #extra>
                  <NButton size="tiny" type="primary" secondary @click="openPluginCreate">新增插件</NButton>
                </template>
                <div class="cfg-list">
                  <div v-for="p in plugins" :key="p.id" class="cfg-item" :class="{ off: !p.enabled }">
                    <div class="cfg-main">
                      <b>{{ p.name }}</b>
                      <span class="cfg-sub">{{ p.category }} · {{ p.version }} · {{ p.vendor }}</span>
                      <span class="cfg-desc">{{ p.desc }}</span>
                    </div>
                    <div class="cfg-ops">
                      <NSwitch :value="p.enabled" size="small" @update:value="(v: boolean) => togglePlugin(p, v)" />
                      <NButton size="tiny" text type="primary" @click="openPluginEdit(p)">编辑</NButton>
                      <NPopconfirm @positive-click="removePlugin(p.id)">
                        <template #trigger>
                          <NButton size="tiny" text type="error">删除</NButton>
                        </template>
                        确认删除插件「{{ p.name }}」？（演示内存态）
                      </NPopconfirm>
                    </div>
                  </div>
                  <NEmpty v-if="!plugins.length" description="暂无插件，点击「新增插件」" size="small" />
                </div>
              </PanelCard>

              <PanelCard
                title="AI 模型配置"
                :extra="`${models.filter(m => m.enabled).length}/${models.length} 启用 · 演示内存配置，填 WorkAI 模型 ID 可真实测试`"
              >
                <template #extra>
                  <NButton size="tiny" type="primary" secondary @click="openModelCreate">新增模型</NButton>
                </template>
                <div class="cfg-list">
                  <div v-for="m in models" :key="m.id" class="cfg-item" :class="{ off: !m.enabled }">
                    <div class="cfg-main">
                      <b>{{ m.name }}</b>
                      <span class="cfg-sub">{{ m.provider }} · {{ m.model }} · {{ m.scene }}</span>
                      <span class="cfg-desc">
                        状态：{{ modelStatusText(m) }}
                        <template v-if="m.lastTestAt">· 最近校验 {{ m.lastTestAt }}</template>
                      </span>
                    </div>
                    <div class="cfg-ops">
                      <NSwitch :value="m.enabled" size="small" @update:value="(v: boolean) => toggleModel(m, v)" />
                      <NButton size="tiny" secondary :loading="testingId === m.id" @click="testModel(m)">
                        {{ m.remoteId && m.remoteId.trim() ? '测试连接（真实）' : '配置完整性校验（演示）' }}
                      </NButton>
                      <NButton size="tiny" text type="primary" @click="openModelEdit(m)">编辑</NButton>
                      <NPopconfirm @positive-click="removeModel(m.id)">
                        <template #trigger>
                          <NButton size="tiny" text type="error">删除</NButton>
                        </template>
                        确认删除模型配置「{{ m.name }}」？（演示内存态）
                      </NPopconfirm>
                    </div>
                  </div>
                  <NEmpty v-if="!models.length" description="暂无模型配置，点击「新增模型」" size="small" />
                </div>
              </PanelCard>
            </div>
          </NTabPane>
        </NTabs>
      </PanelCard>
    </NSpin>

    <!-- 报告 / 提示函 / 巡检单 新增 -->
    <NModal v-model:show="createModal.show" preset="card" :title="CREATE_TITLE[createModal.kind]" style="width: 620px">
      <div class="c06-grid">
        <template v-if="createModal.kind === 'report'">
          <div class="f-row span2">
            <label>
              报告标题
              <i>*</i>
            </label>
            <NInput v-model:value="createModal.form.title" size="small" />
          </div>
          <div class="f-row">
            <label>报告类型</label>
            <NInput v-model:value="createModal.form.type" size="small" />
          </div>
          <div class="f-row">
            <label>期间</label>
            <NInput v-model:value="createModal.form.period" size="small" />
          </div>
          <div class="f-row">
            <label>责任人</label>
            <NInput v-model:value="createModal.form.owner" size="small" placeholder="默认审计部" />
          </div>
          <div class="f-row">
            <label>生成计划</label>
            <NInput v-model:value="createModal.form.schedule" size="small" />
          </div>
          <div class="f-row span2">
            <label>数据权限范围</label>
            <NInput v-model:value="createModal.form.authScope" size="small" />
          </div>
        </template>
        <template v-else-if="createModal.kind === 'letter'">
          <div class="f-row">
            <label>
              收函单位
              <i>*</i>
            </label>
            <NInput v-model:value="createModal.form.targetOrg" size="small" />
          </div>
          <div class="f-row">
            <label>来源</label>
            <NInput v-model:value="createModal.form.sourceType" size="small" />
          </div>
          <div class="f-row span2">
            <label>
              事项
              <i>*</i>
            </label>
            <NInput v-model:value="createModal.form.subject" size="small" type="textarea" :rows="2" />
          </div>
          <div class="f-row">
            <label>反馈截止</label>
            <NInput v-model:value="createModal.form.deadline" size="small" placeholder="YYYY-MM-DD" />
          </div>
        </template>
        <template v-else>
          <div class="f-row">
            <label>
              巡检规则名称
              <i>*</i>
            </label>
            <NInput v-model:value="createModal.form.ruleName" size="small" />
          </div>
          <div class="f-row">
            <label>
              命中对象
              <i>*</i>
            </label>
            <NInput v-model:value="createModal.form.target" size="small" />
          </div>
          <div class="f-row">
            <label>风险等级</label>
            <NSelect
              v-model:value="createModal.form.severity"
              size="small"
              :options="[
                { label: '高', value: 'HIGH' },
                { label: '中', value: 'MID' },
                { label: '低', value: 'LOW' }
              ]"
            />
          </div>
          <div class="f-row span2">
            <label>处置建议</label>
            <NInput v-model:value="createModal.form.suggestion" size="small" type="textarea" :rows="2" />
          </div>
        </template>
      </div>
      <template #footer>
        <div class="c06-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 插件配置 -->
    <NModal
      v-model:show="pluginModal.show"
      preset="card"
      :title="pluginModal.editId ? '编辑插件' : '新增插件'"
      style="width: 520px"
    >
      <div class="c06-grid">
        <div class="f-row span2">
          <label>
            插件名称
            <i>*</i>
          </label>
          <NInput v-model:value="pluginModal.form.name" size="small" />
        </div>
        <div class="f-row">
          <label>分类</label>
          <NInput v-model:value="pluginModal.form.category" size="small" />
        </div>
        <div class="f-row">
          <label>版本</label>
          <NInput v-model:value="pluginModal.form.version" size="small" />
        </div>
        <div class="f-row">
          <label>厂商</label>
          <NInput v-model:value="pluginModal.form.vendor" size="small" />
        </div>
        <div class="f-row row-inline">
          <label>启用</label>
          <NSwitch v-model:value="pluginModal.form.enabled" size="small" />
        </div>
        <div class="f-row span2">
          <label>功能说明</label>
          <NInput v-model:value="pluginModal.form.desc" size="small" type="textarea" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="c06-foot">
          <NButton size="small" @click="pluginModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="pluginModal.saving" @click="submitPlugin">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 模型配置 -->
    <NModal
      v-model:show="modelModal.show"
      preset="card"
      :title="modelModal.editId ? '编辑模型配置' : '新增模型配置'"
      style="width: 520px"
    >
      <div class="c06-grid">
        <div class="f-row span2">
          <label>
            显示名称
            <i>*</i>
          </label>
          <NInput v-model:value="modelModal.form.name" size="small" />
        </div>
        <div class="f-row">
          <label>供应商</label>
          <NInput v-model:value="modelModal.form.provider" size="small" />
        </div>
        <div class="f-row">
          <label>
            模型标识
            <i>*</i>
          </label>
          <NInput v-model:value="modelModal.form.model" size="small" placeholder="如 gpt-4o / deepseek-chat" />
        </div>
        <div class="f-row span2">
          <label>WorkAI 模型 ID（可选）</label>
          <NInput
            v-model:value="modelModal.form.remoteId"
            size="small"
            placeholder="WorkAI 后台已持久化模型 ID；填写后测试按钮调用真实接口，留空仅做配置完整性校验"
          />
        </div>
        <div class="f-row span2">
          <label>适用场景</label>
          <NInput v-model:value="modelModal.form.scene" size="small" />
        </div>
        <div class="f-row row-inline span2">
          <label>启用</label>
          <NSwitch v-model:value="modelModal.form.enabled" size="small" />
        </div>
      </div>
      <div class="c06-tip">
        未填写 WorkAI 模型 ID 时仅做配置完整性校验，不发起网络请求，也不代表模型真实可用；填写并保存后，可通过 POST
        /workai/admin/model/models/{id}/test 进行真实连通性测试（含 loading、失败提示与 12s
        超时）。演示配置刷新后恢复种子。
      </div>
      <template #footer>
        <div class="c06-foot">
          <NButton size="small" @click="modelModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modelModal.saving" @click="submitModel">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.kpi-k {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-v {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.25;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-s {
  font-size: 12px;
  color: var(--pv-muted);
}
.search {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.search-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.hits {
  display: flex;
  flex-direction: column;
}
.hit {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.hit:last-child {
  border-bottom: 0;
}
.hit-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.hit-title {
  font-size: 13px;
  color: var(--pv-text);
}
.hit-sub {
  font-size: 12px;
  color: var(--pv-muted);
}
.empty {
  padding: 20px 12px;
  text-align: center;
  font-size: 12px;
  color: var(--pv-muted);
}
:deep(.n-data-table) {
  background: var(--pv-surface);
  border-radius: var(--pv-radius);
  overflow: hidden;
}
:deep(.n-data-table__pagination) {
  padding: 12px 16px;
  border-top: 1px solid var(--pv-border-soft);
}
:deep(.cell-main) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}
:deep(.c-org) {
  overflow: hidden;
  max-width: 100%;
  font-size: 13px;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
:deep(.c-sub) {
  overflow: hidden;
  max-width: 100%;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
/* FE-AUDIT-112 / FE-AUDIT-113 新增 Tab 样式（间距与字号遵循页面规范白名单） */
.mini-kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}
.mini-kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}
.mini-kpi span {
  font-size: 12px;
  color: var(--pv-muted);
}
.mini-kpi b {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.mini-kpi b.num-danger {
  color: rgb(var(--error-color));
}
.mini-kpi b.num-good {
  color: rgb(var(--success-color));
}
.sub-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.sf-keyword {
  width: 260px;
}
.sf-select {
  width: 130px;
}
:deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
:deep(.prog) {
  display: flex;
  align-items: center;
  gap: 8px;
}
:deep(.prog-track) {
  flex: 1 1 auto;
  min-width: 60px;
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  overflow: hidden;
}
:deep(.prog-bar) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
:deep(.prog-bar.prog-danger) {
  background: rgb(var(--error-color));
}
:deep(.prog-num) {
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.tab-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.toolbar-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.config-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.cfg-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cfg-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.cfg-item.off {
  opacity: 0.6;
}
.cfg-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.cfg-main b {
  font-size: 13px;
  color: var(--pv-text);
}
.cfg-sub {
  font-size: 12px;
  color: var(--pv-muted);
}
.cfg-desc {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.cfg-ops {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 6px;
}
.c06-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}
.c06-grid .f-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.c06-grid .f-row.span2 {
  grid-column: span 2;
}
.c06-grid .f-row.row-inline {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}
.c06-grid label {
  font-size: 12px;
  color: var(--pv-muted);
}
.c06-grid label i {
  color: rgb(var(--error-color));
  font-style: normal;
  margin-left: 2px;
}
.c06-tip {
  margin-top: 10px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.c06-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
@media (max-width: 1100px) {
  .config-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
