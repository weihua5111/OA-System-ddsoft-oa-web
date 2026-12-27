<script setup lang="ts">
// 20261226：需求追溯 FE-W36-04（需求口径闭链补录，仅注释，不改逻辑）
// 20261226：需求追溯 FE-W36-03（需求口径闭链补录，仅注释，不改逻辑）
// 20261226-chenweihua：FE-AUDIT-112 新增第 6 个 Tab「风险台账」（name="ledger"，演示数据 12 行，NDataTable + NEmpty）。
// 20261226-chenweihua：FE-AUDIT-113 新增第 7 个 Tab「督查督办」（name="supervise"，督办事项/状态/时限/催办统计，NDataTable + NEmpty）。
// 20261225-chenweihua：GRC 平台运营中心（W36-01~12，R4 运营支撑）：报告中心、管理建议书/提示函台账、巡检风险单、整改考核、全平台搜索。
// 依赖：api-grc.ts（/platform/report-center、/letter、/patrol/ticket、/appraise/eval）；被依赖：GRC 驾驶舱待办入口。
// 约束：状态一律中文映射；动作按钮只对合法前置状态可用（服务端亦校验）；发布/发函/派单/核实/关闭为写操作并留痕。
import { computed, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NSelect, NSpin, NTabPane, NTabs } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import AiAdvice from './components/AiAdvice.vue';
import { grcApi } from './api-grc';
import { errText, toastOk } from './feedback';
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
const busy = ref('');
const tab = ref('reports');
const keyword = ref('');

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [r, l, t, a] = await Promise.all([
      grcApi.platform.reports(),
      grcApi.platform.letters(),
      grcApi.platform.tickets(),
      grcApi.platform.appraises()
    ]);
    reports.value = r;
    letters.value = l;
    tickets.value = t;
    appraises.value = a;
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
  t.lastUrgeAt = '2026-12-26 10:30';
  toastOk(`已向 ${t.owner}（${t.org}）发送第 ${t.urgeCount} 次催办提醒（演示态）`);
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
        </NTabs>
      </PanelCard>
    </NSpin>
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
</style>
