<script setup lang="ts">
// 20261226：FE-AUDIT-101 ERM 风险应对方案页（应对方案列表 + 行动项跟踪 + remediation 整改联动视图）。
// 演示数据来自 demo/ext/fe-audit-101-114.ts；支持筛选、统计、分页、详情抽屉与本地新增方案（内存态）。
import { computed, defineOptions, h, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { errText, toastError, toastOk } from '../feedback';
import { remediationApi } from '../api/remediation-ext-api';
import { ISSUE_STATUS_MAP, type Issue } from '../demo/ext/remediation-ext';
import {
  ACTION_STATUS_MAP,
  type ActionStatus,
  PLAN_PRIORITY_MAP,
  PLAN_STATUS_MAP,
  PLAN_STATUS_OPTIONS,
  type PlanPriority,
  type PlanStatus,
  RESPONSE_STRATEGY_MAP,
  RESPONSE_STRATEGY_OPTIONS,
  type RemediationLink,
  type ResponseAction,
  type ResponsePlan,
  type ResponseStrategy,
  responsePlans
} from '../demo/ext/fe-audit-101-114';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditErmResponse' });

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
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function escapeHtml(v: unknown): string {
  return String(v ?? '').replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string
  );
}

interface TrailEntry {
  at: string;
  action: string;
  operator: string;
  note?: string;
}

/** 演示态方案流转轨迹（组件内存，不改动 FE-AUDIT-100 演示数据文件） */
const trailMap = reactive(new Map<string, TrailEntry[]>());

const NEXT_STATUS: Partial<Record<PlanStatus, { next: PlanStatus; label: string; confirm: string; action: string }>> = {
  DRAFT: {
    next: 'APPROVED',
    label: '提交并审批通过',
    confirm: '确认提交该应对方案并在演示态审批通过？通过后进入待执行状态。',
    action: '提交并审批通过'
  },
  APPROVED: {
    next: 'EXECUTING',
    label: '启动执行',
    confirm: '确认启动该方案执行？执行后可在行动项中跟踪进度。',
    action: '启动执行'
  },
  EXECUTING: { next: 'MONITORING', label: '转入监控', confirm: '确认方案已进入持续监控阶段？', action: '转入监控' },
  MONITORING: {
    next: 'CLOSED',
    label: '闭环关闭',
    confirm: '确认方案目标已达成并闭环关闭？关闭后转入只读台账。',
    action: '闭环关闭'
  }
};

function ensureTrail(plan: ResponsePlan): TrailEntry[] {
  let trail = trailMap.get(plan.id);
  if (!trail) {
    trail = [
      {
        at: plan.startAt || dayjs().format('YYYY-MM-DD HH:mm'),
        action: '方案登记',
        operator: plan.ownerName || '经办人'
      }
    ];
    const order: PlanStatus[] = ['DRAFT', 'APPROVED', 'EXECUTING', 'MONITORING', 'CLOSED'];
    const idx = order.indexOf(plan.status);
    for (let i = 1; i <= idx; i += 1) {
      trail.push({
        at: plan.startAt || dayjs().format('YYYY-MM-DD'),
        action: `状态更新为「${PLAN_STATUS_MAP[order[i]]}」`,
        operator: plan.ownerName || '经办人'
      });
    }
    trailMap.set(plan.id, trail);
  }
  return trail;
}

function transitionPlan(plan: ResponsePlan): void {
  const cfg = NEXT_STATUS[plan.status];
  if (!cfg) return;
  plan.status = cfg.next;
  if (cfg.next === 'EXECUTING') {
    if (plan.actions.length) syncPlanProgress(plan);
    else if (plan.progress === 0) plan.progress = 10;
  }
  if (cfg.next === 'CLOSED') plan.progress = 100;
  ensureTrail(plan).push({
    at: dayjs().format('YYYY-MM-DD HH:mm'),
    action: cfg.action,
    operator: '内控管理员（演示态）',
    note: `当前状态：${PLAN_STATUS_MAP[cfg.next]}`
  });
  toastOk(`方案 ${plan.code} 已更新为「${PLAN_STATUS_MAP[cfg.next]}」`);
}

/** 追加方案操作留痕（行动项 / 联动问题维护与状态流转共用同一时间线） */
function pushLog(plan: ResponsePlan, action: string, note?: string): void {
  ensureTrail(plan).push({
    at: dayjs().format('YYYY-MM-DD HH:mm'),
    action,
    operator: '内控管理员（演示态）',
    note
  });
}

function clampProgress(v: unknown): number {
  const n = Number(v);
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

/** 方案整体进度：存在行动项时按行动项进度算术平均自动汇总；无行动项时保留方案原值（兼容种子数据） */
function effectiveProgress(plan: ResponsePlan): number {
  // 闭环关闭为显式状态流转，整体进度按 100% 展示
  if (plan.status === 'CLOSED') return 100;
  if (!plan.actions.length) return clampProgress(plan.progress);
  const sum = plan.actions.reduce((s, a) => s + clampProgress(a.progress), 0);
  return Math.round(sum / plan.actions.length);
}

function syncPlanProgress(plan: ResponsePlan): void {
  plan.progress = effectiveProgress(plan);
}

/** 已闭环方案为只读台账，禁止再维护行动项 / 联动关系 */
function isPlanReadonly(plan: ResponsePlan | null): boolean {
  return !plan || plan.status === 'CLOSED';
}

const rows = ref<ResponsePlan[]>(responsePlans.map(r => ({ ...r, actions: [...r.actions], links: [...r.links] })));

const query = reactive({
  keyword: '',
  strategy: null as ResponseStrategy | null,
  status: null as PlanStatus | null,
  priority: null as PlanPriority | null,
  pageNum: 1,
  pageSize: 8
});

const filtered = computed(() =>
  rows.value.filter(r => {
    if (query.strategy && r.strategy !== query.strategy) return false;
    if (query.status && r.status !== query.status) return false;
    if (query.priority && r.priority !== query.priority) return false;
    const kw = query.keyword.trim().toLowerCase();
    if (
      kw &&
      ![r.code, r.riskCode, r.riskName, r.category, r.ownerOrg, r.ownerName, r.appetiteCode].some(v =>
        v.toLowerCase().includes(kw)
      )
    ) {
      return false;
    }
    return true;
  })
);

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const paged = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return filtered.value.slice(start, start + query.pageSize);
});
const rangeText = computed(() => {
  if (!filtered.value.length) return '共 0 条';
  const s = (query.pageNum - 1) * query.pageSize + 1;
  const e = Math.min(filtered.value.length, query.pageNum * query.pageSize);
  return `第 ${s}-${e} 条 / 共 ${filtered.value.length} 条`;
});

const stats = computed(() => ({
  total: rows.value.length,
  running: rows.value.filter(r => r.status === 'EXECUTING' || r.status === 'MONITORING').length,
  high: rows.value.filter(r => r.priority === 'HIGH').length,
  avgProgress: Math.round(rows.value.reduce((s, r) => s + effectiveProgress(r), 0) / Math.max(1, rows.value.length)),
  links: rows.value.reduce((s, r) => s + r.links.length, 0),
  overdueActions: rows.value.reduce((s, r) => s + r.actions.filter(a => a.status === 'OVERDUE').length, 0)
}));

const priorityOptions = (Object.entries(PLAN_PRIORITY_MAP) as [PlanPriority, string][]).map(([value, label]) => ({
  label,
  value
}));

function strategyTagType(s: ResponseStrategy): 'info' | 'warning' | 'success' | 'default' | 'error' {
  if (s === 'AVOID') return 'error';
  if (s === 'REDUCE') return 'warning';
  if (s === 'TRANSFER') return 'info';
  return 'default';
}
function statusTagType(s: PlanStatus): 'default' | 'info' | 'warning' | 'success' {
  if (s === 'APPROVED') return 'info';
  if (s === 'EXECUTING') return 'warning';
  if (s === 'MONITORING') return 'info';
  if (s === 'CLOSED') return 'success';
  return 'default';
}
function priorityTagType(p: PlanPriority): 'error' | 'warning' | 'default' {
  if (p === 'HIGH') return 'error';
  if (p === 'MEDIUM') return 'warning';
  return 'default';
}
function actionTagType(s: ActionStatus): 'default' | 'info' | 'success' | 'error' {
  if (s === 'DOING') return 'info';
  if (s === 'DONE') return 'success';
  if (s === 'OVERDUE') return 'error';
  return 'default';
}

function search(): void {
  query.pageNum = 1;
}
function reset(): void {
  query.keyword = '';
  query.strategy = null;
  query.status = null;
  query.priority = null;
  query.pageNum = 1;
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, plan: null as ResponsePlan | null });
function openDetail(r: ResponsePlan): void {
  ensureTrail(r);
  detail.plan = r;
  detail.show = true;
}
const samplePlan = computed<ResponsePlan | null>(() => rows.value[0] || null);

const actionColumns = [
  {
    title: '行动项',
    key: 'content',
    minWidth: 260,
    render: (r: ResponseAction) =>
      h('div', { class: 'cell-stack' }, [
        h('div', {}, r.content),
        h('div', { class: 'sub-text' }, `${r.ownerOrg} · ${r.ownerName} · 截止 ${r.dueAt}`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: ResponseAction) =>
      h(NTag, { size: 'tiny', bordered: false, type: actionTagType(r.status) }, () => ACTION_STATUS_MAP[r.status])
  },
  {
    title: '进度',
    key: 'progress',
    width: 150,
    render: (r: ResponseAction) =>
      h('div', { class: 'prog' }, [
        h('div', { class: 'prog-track' }, h('div', { class: 'prog-bar', style: { width: `${r.progress}%` } })),
        h('span', { class: 'prog-txt' }, `${r.progress}%`)
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 112,
    fixed: 'right' as const,
    render: (r: ResponseAction) => {
      const plan = detail.plan;
      if (!plan || isPlanReadonly(plan)) return h('span', { class: 'sub-text' }, '只读');
      return h('div', { class: 'ops' }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => openActionModal(plan, r) },
          () => '编辑'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeAction(plan, r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除行动项「${r.content}」？删除后方案整体进度将重新汇总。`
          }
        )
      ]);
    }
  }
];

const linkColumns = [
  {
    title: '整改问题编号',
    key: 'issueCode',
    width: 120,
    render: (r: RemediationLink) => h('span', { class: 'mono' }, r.issueCode)
  },
  { title: '问题标题', key: 'title', minWidth: 240 },
  {
    title: '整改状态',
    key: 'status',
    width: 100,
    render: (r: RemediationLink) =>
      h(NTag, { size: 'tiny', bordered: false, type: r.progress >= 100 ? 'success' : 'warning' }, () => r.status)
  },
  {
    title: '整改进度',
    key: 'progress',
    width: 150,
    render: (r: RemediationLink) =>
      h('div', { class: 'prog' }, [
        h('div', { class: 'prog-track' }, h('div', { class: 'prog-bar', style: { width: `${r.progress}%` } })),
        h('span', { class: 'prog-txt' }, `${r.progress}%`)
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 96,
    fixed: 'right' as const,
    render: (r: RemediationLink) => {
      const plan = detail.plan;
      if (!plan || isPlanReadonly(plan)) return h('span', { class: 'sub-text' }, '只读');
      return h(
        NPopconfirm,
        { onPositiveClick: () => unlinkIssue(plan, r) },
        {
          trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '解除关联'),
          default: () => `确认解除方案与整改问题「${r.issueCode} ${r.title}」的关联？联动总表将同步移除。`
        }
      );
    }
  }
];

// ---------------- 整改联动总视图 ----------------

interface FlatLink extends RemediationLink {
  planCode: string;
  riskName: string;
  ownerOrg: string;
}
const allLinks = computed<FlatLink[]>(() =>
  rows.value.flatMap(p => p.links.map(l => ({ ...l, planCode: p.code, riskName: p.riskName, ownerOrg: p.ownerOrg })))
);

const linkTableColumns = [
  {
    title: '问题编号',
    key: 'issueCode',
    width: 120,
    render: (r: FlatLink) => h('span', { class: 'mono' }, r.issueCode)
  },
  { title: '整改问题', key: 'title', minWidth: 260 },
  {
    title: '关联应对方案',
    key: 'planCode',
    width: 130,
    render: (r: FlatLink) => h('span', { class: 'mono' }, r.planCode)
  },
  {
    title: '关联风险',
    key: 'riskName',
    minWidth: 220,
    render: (r: FlatLink) => h('span', { class: 'ellipsis' }, r.riskName)
  },
  { title: '责任单位', key: 'ownerOrg', width: 180 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: FlatLink) =>
      h(NTag, { size: 'tiny', bordered: false, type: r.progress >= 100 ? 'success' : 'warning' }, () => r.status)
  },
  {
    title: '进度',
    key: 'progress',
    width: 150,
    render: (r: FlatLink) =>
      h('div', { class: 'prog' }, [
        h('div', { class: 'prog-track' }, h('div', { class: 'prog-bar', style: { width: `${r.progress}%` } })),
        h('span', { class: 'prog-txt' }, `${r.progress}%`)
      ])
  }
];

// ---------------- 行动项维护（新增 / 编辑 / 进度状态 / 删除） ----------------

const actionStatusOptions = (Object.entries(ACTION_STATUS_MAP) as [ActionStatus, string][]).map(([value, label]) => ({
  label,
  value
}));

const actionModal = reactive({
  show: false,
  saving: false,
  planId: '',
  editId: '',
  form: {
    content: '',
    ownerOrg: '',
    ownerName: '',
    dueAt: null as string | null,
    status: 'TODO' as ActionStatus,
    progress: 0
  }
});

function findPlan(planId: string): ResponsePlan | undefined {
  return rows.value.find(p => p.id === planId);
}

/** 状态-进度一致性归一化：未开始=0、已完成=100；进行中/逾期夹取到 1-99（兼容历史种子的不一致值） */
function normalizeActionProgress(status: ActionStatus, progress: number): number {
  const p = clampProgress(progress);
  if (status === 'TODO') return 0;
  if (status === 'DONE') return 100;
  if (p <= 0) return status === 'OVERDUE' ? 80 : 10;
  if (p >= 100) return 99;
  return p;
}

function openActionModal(plan: ResponsePlan, action?: ResponseAction): void {
  actionModal.planId = plan.id;
  actionModal.editId = action?.id ?? '';
  actionModal.form = action
    ? {
        content: action.content,
        ownerOrg: action.ownerOrg,
        ownerName: action.ownerName,
        dueAt: action.dueAt || null,
        status: action.status,
        progress: normalizeActionProgress(action.status, action.progress)
      }
    : {
        content: '',
        ownerOrg: plan.ownerOrg,
        ownerName: plan.ownerName,
        dueAt: plan.dueAt || null,
        status: 'TODO',
        progress: 0
      };
  actionModal.show = true;
}

/** 状态与进度联动：未开始=0、已完成=100；进行中/逾期在 1-99 之间 */
function onActionStatusChange(status: ActionStatus): void {
  actionModal.form.progress = normalizeActionProgress(status, actionModal.form.progress);
}

function submitAction(): void {
  const plan = findPlan(actionModal.planId);
  if (!plan) {
    toastError('方案不存在或已被移除');
    return;
  }
  const f = actionModal.form;
  if (!f.content.trim()) {
    toastError('请填写行动项内容');
    return;
  }
  if (!f.ownerOrg.trim() || !f.ownerName.trim()) {
    toastError('请填写责任单位与责任人');
    return;
  }
  if (!f.dueAt) {
    toastError('请选择行动项截止日期');
    return;
  }
  const progress = clampProgress(f.progress);
  if (f.status === 'TODO' && progress !== 0) {
    toastError('状态为“未开始”时进度必须为 0%');
    return;
  }
  if (f.status === 'DONE' && progress !== 100) {
    toastError('状态为“已完成”时进度必须为 100%');
    return;
  }
  if ((f.status === 'DOING' || f.status === 'OVERDUE') && (progress <= 0 || progress >= 100)) {
    toastError('“进行中 / 已逾期”状态进度须在 1-99% 之间；全部完成请选择“已完成”');
    return;
  }
  actionModal.saving = true;
  try {
    if (actionModal.editId) {
      const target = plan.actions.find(a => a.id === actionModal.editId);
      if (!target) throw new Error('行动项不存在或已被删除');
      Object.assign(target, {
        content: f.content.trim(),
        ownerOrg: f.ownerOrg.trim(),
        ownerName: f.ownerName.trim(),
        dueAt: f.dueAt,
        status: f.status,
        progress
      });
      pushLog(plan, '编辑行动项', `${target.content}（${ACTION_STATUS_MAP[target.status]} ${target.progress}%）`);
    } else {
      const action: ResponseAction = {
        id: `act-${Date.now()}`,
        content: f.content.trim(),
        ownerOrg: f.ownerOrg.trim(),
        ownerName: f.ownerName.trim(),
        dueAt: f.dueAt,
        status: f.status,
        progress
      };
      plan.actions.push(action);
      pushLog(plan, '新增行动项', `${action.content}（${ACTION_STATUS_MAP[action.status]} ${action.progress}%）`);
    }
    syncPlanProgress(plan);
    actionModal.show = false;
    toastOk('行动项已保存，方案整体进度已按行动项自动汇总');
  } catch (e) {
    toastError(e);
  } finally {
    actionModal.saving = false;
  }
}

function removeAction(plan: ResponsePlan, action: ResponseAction): void {
  const idx = plan.actions.findIndex(a => a.id === action.id);
  if (idx < 0) return;
  plan.actions.splice(idx, 1);
  syncPlanProgress(plan);
  pushLog(plan, '删除行动项', action.content);
  toastOk('行动项已删除，方案整体进度已重新汇总');
}

// ---------------- 联动 ISS 整改台账（关联 / 解除） ----------------

const linkModal = reactive({
  show: false,
  loading: false,
  error: '',
  planId: '',
  keyword: '',
  list: [] as Issue[],
  selectedCode: ''
});

const linkedCodes = computed<Set<string>>(() => {
  const plan = findPlan(linkModal.planId);
  return new Set((plan?.links || []).map(l => l.issueCode));
});

const issueColumns = [
  { title: 'ISS 编号', key: 'id', width: 120, render: (r: Issue) => h('span', { class: 'mono' }, r.id) },
  { title: '问题标题', key: 'title', minWidth: 240 },
  { title: '责任单位', key: 'unit', width: 170 },
  {
    title: '台账状态',
    key: 'status',
    width: 96,
    render: (r: Issue) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: r.progress >= 100 ? 'success' : 'warning' },
        () => ISSUE_STATUS_MAP[r.status]
      )
  },
  { title: '进度', key: 'progress', width: 80, render: (r: Issue) => h('span', { class: 'num' }, `${r.progress}%`) }
];

async function openLinkModal(plan: ResponsePlan): Promise<void> {
  linkModal.planId = plan.id;
  linkModal.keyword = '';
  linkModal.selectedCode = '';
  linkModal.list = [];
  linkModal.error = '';
  linkModal.show = true;
  await loadIssues();
}

async function loadIssues(): Promise<void> {
  linkModal.loading = true;
  linkModal.error = '';
  try {
    const page = await remediationApi.issue.page({
      keyword: linkModal.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    // 已关联问题不进入候选，避免重复关联
    linkModal.list = (page.rows || []).filter(i => !linkedCodes.value.has(i.id));
  } catch (e) {
    linkModal.error = errText(e);
    linkModal.list = [];
  } finally {
    linkModal.loading = false;
  }
}

function confirmLink(): void {
  const plan = findPlan(linkModal.planId);
  if (!plan) {
    toastError('方案不存在或已被移除');
    return;
  }
  const issue = linkModal.list.find(i => i.id === linkModal.selectedCode);
  if (!issue) {
    toastError('请先在台账列表中选择一个 ISS 整改问题');
    return;
  }
  if (plan.links.some(l => l.issueCode === issue.id)) {
    toastError('该问题已关联，请勿重复关联');
    return;
  }
  plan.links.push({
    issueCode: issue.id,
    title: issue.title,
    status: ISSUE_STATUS_MAP[issue.status],
    progress: issue.progress
  });
  pushLog(plan, '关联整改问题', `${issue.id} ${issue.title}`);
  linkModal.show = false;
  toastOk('已关联 ISS 台账问题，整改联动总表已同步');
}

function unlinkIssue(plan: ResponsePlan, link: RemediationLink): void {
  const idx = plan.links.findIndex(l => l.issueCode === link.issueCode);
  if (idx < 0) return;
  plan.links.splice(idx, 1);
  pushLog(plan, '解除整改关联', `${link.issueCode} ${link.title}`);
  toastOk('已解除关联，整改联动总表已同步移除');
}

// ---------------- 新增方案（本地内存） ----------------

const createModal = reactive({
  show: false,
  form: {
    riskName: '',
    category: '',
    strategy: 'REDUCE' as ResponseStrategy,
    priority: 'MEDIUM' as PlanPriority,
    ownerOrg: '',
    ownerName: '',
    target: '',
    budgetWan: 0,
    dueAt: null as string | null
  }
});

function openCreate(): void {
  createModal.form = {
    riskName: '',
    category: '',
    strategy: 'REDUCE',
    priority: 'MEDIUM',
    ownerOrg: '',
    ownerName: '',
    target: '',
    budgetWan: 0,
    dueAt: null
  };
  createModal.show = true;
}

function submitCreate(): void {
  const f = createModal.form;
  if (!f.riskName.trim()) {
    toastError('请填写风险事项名称');
    return;
  }
  if (!f.ownerOrg.trim() || !f.ownerName.trim()) {
    toastError('请完整填写责任单位与责任人');
    return;
  }
  if (!f.dueAt) {
    toastError('请选择计划完成日期');
    return;
  }
  if (dayjs(f.dueAt).isBefore(dayjs().startOf('day'))) {
    toastError('计划完成日期不能早于今天');
    return;
  }
  if (!f.target.trim()) {
    toastError('请填写应对目标与量化口径');
    return;
  }
  const maxSeq = rows.value.reduce((m, r) => {
    const n = Number((r.code.match(/(\d{3,})$/) || [])[1] || 0);
    return Math.max(m, n);
  }, 0);
  const seq = String(maxSeq + 1).padStart(3, '0');
  const today = dayjs().format('YYYY-MM-DD');
  const plan: ResponsePlan = {
    id: `rsp-new-${Date.now()}`,
    code: `RSP-${dayjs().year()}-${seq}`,
    riskCode: 'RISK-NEW-01',
    riskName: f.riskName.trim(),
    category: f.category.trim() || '综合风险',
    appetiteCode: 'ERM-APP-000',
    strategy: f.strategy,
    ownerOrg: f.ownerOrg.trim(),
    ownerName: f.ownerName.trim(),
    priority: f.priority,
    status: 'DRAFT',
    target: f.target.trim(),
    budgetWan: Number(f.budgetWan) || 0,
    progress: 0,
    startAt: today,
    dueAt: f.dueAt,
    residualLevel: '待评估',
    kpi: '方案尚未进入执行，待补充 KPI 与基线值',
    actions: [],
    links: []
  };
  rows.value.unshift(plan);
  trailMap.set(plan.id, [{ at: dayjs().format('YYYY-MM-DD HH:mm'), action: '方案登记', operator: f.ownerName.trim() }]);
  createModal.show = false;
  query.pageNum = 1;
  // 创建后直接进入详情，便于维护行动项与关联 ISS，避免 actions/links 被迫为空
  openDetail(plan);
  toastOk('应对方案已登记，可在详情中维护行动项与关联 ISS（演示内存态）');
}

/** 导出当前筛选方案台账 CSV */
function exportPlansCsv(): void {
  const list = filtered.value;
  if (!list.length) {
    toastError('当前筛选条件下暂无方案可导出');
    return;
  }
  const header = [
    '方案编号',
    '风险编号',
    '风险事项',
    '风险分类',
    '偏好编号',
    '应对策略',
    '优先级',
    '状态',
    '责任单位',
    '责任人',
    '预算(万元)',
    '进度(%)',
    '启动日期',
    '计划完成',
    '行动项数',
    '联动整改数'
  ];
  const lines = list.map(r =>
    [
      r.code,
      r.riskCode,
      r.riskName,
      r.category,
      r.appetiteCode,
      RESPONSE_STRATEGY_MAP[r.strategy],
      PLAN_PRIORITY_MAP[r.priority],
      PLAN_STATUS_MAP[r.status],
      r.ownerOrg,
      r.ownerName,
      r.budgetWan,
      effectiveProgress(r),
      r.startAt,
      r.dueAt,
      r.actions.length,
      r.links.length
    ]
      .map(csvCell)
      .join(',')
  );
  downloadBlob(
    `风险应对方案台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
    `\uFEFF${header.join(',')}\n${lines.join('\n')}`,
    'text/csv;charset=utf-8'
  );
  toastOk(`已导出 ${list.length} 个应对方案（CSV）`);
}

/** 导出整改联动视图 CSV */
function exportLinksCsv(): void {
  const list = allLinks.value;
  if (!list.length) {
    toastError('暂无联动整改问题可导出');
    return;
  }
  const header = ['整改问题编号', '问题标题', '关联方案', '关联风险', '责任单位', '整改状态', '进度(%)'];
  const lines = list.map(l =>
    [l.issueCode, l.title, l.planCode, l.riskName, l.ownerOrg, l.status, l.progress].map(csvCell).join(',')
  );
  downloadBlob(
    `应对方案整改联动台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
    `\uFEFF${header.join(',')}\n${lines.join('\n')}`,
    'text/csv;charset=utf-8'
  );
  toastOk(`已导出 ${list.length} 项联动整改问题（CSV）`);
}

/** 导出单个应对方案书 Word（含行动项、整改联动、流转轨迹） */
function exportPlanWord(plan: ResponsePlan): void {
  const trail = ensureTrail(plan)
    .map(
      t =>
        `<tr><td>${escapeHtml(t.at)}</td><td>${escapeHtml(t.action)}</td><td>${escapeHtml(t.operator)}</td><td>${escapeHtml(t.note || '')}</td></tr>`
    )
    .join('');
  const actionRows = plan.actions
    .map(
      a =>
        `<tr><td>${escapeHtml(a.content)}</td><td>${escapeHtml(a.ownerOrg)} / ${escapeHtml(a.ownerName)}</td><td>${escapeHtml(a.dueAt)}</td><td>${escapeHtml(ACTION_STATUS_MAP[a.status])}</td><td style="text-align:right">${a.progress}%</td></tr>`
    )
    .join('');
  const linkRows = plan.links
    .map(
      l =>
        `<tr><td>${escapeHtml(l.issueCode)}</td><td>${escapeHtml(l.title)}</td><td>${escapeHtml(l.status)}</td><td style="text-align:right">${l.progress}%</td></tr>`
    )
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>风险应对方案书 ${escapeHtml(plan.code)}</title>
<style>body{font-family:"SimSun",serif;font-size:11pt;line-height:1.8;}h1{text-align:center;font-size:18pt;}h2{font-size:13pt;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #333;padding:5px;}th{background:#f0f0f0;}</style></head>
<body>
<h1>风险应对方案书</h1>
<table>
<tr><th>方案编号</th><td>${escapeHtml(plan.code)}</td><th>状态</th><td>${escapeHtml(PLAN_STATUS_MAP[plan.status])}</td></tr>
<tr><th>风险编号</th><td>${escapeHtml(plan.riskCode)}</td><th>风险分类</th><td>${escapeHtml(plan.category)}</td></tr>
<tr><th>风险事项</th><td colspan="3">${escapeHtml(plan.riskName)}</td></tr>
<tr><th>应对策略</th><td>${escapeHtml(RESPONSE_STRATEGY_MAP[plan.strategy])}</td><th>优先级</th><td>${escapeHtml(PLAN_PRIORITY_MAP[plan.priority])}</td></tr>
<tr><th>责任单位 / 人</th><td>${escapeHtml(plan.ownerOrg)} / ${escapeHtml(plan.ownerName)}</td><th>预算（万元）</th><td>${plan.budgetWan.toLocaleString('zh-CN')}</td></tr>
<tr><th>启动 / 计划完成</th><td>${escapeHtml(plan.startAt)} / ${escapeHtml(plan.dueAt)}</td><th>整体进度（行动项自动汇总）</th><td>${effectiveProgress(plan)}%</td></tr>
<tr><th>风险偏好编号</th><td>${escapeHtml(plan.appetiteCode)}</td><th>剩余风险等级</th><td>${escapeHtml(plan.residualLevel)}</td></tr>
<tr><th>应对目标</th><td colspan="3">${escapeHtml(plan.target).replace(/\n/g, '<br/>')}</td></tr>
<tr><th>关键指标</th><td colspan="3">${escapeHtml(plan.kpi).replace(/\n/g, '<br/>')}</td></tr>
</table>
<h2>一、行动项跟踪</h2>
<table><thead><tr><th>行动项</th><th>责任方</th><th>截止</th><th>状态</th><th>进度</th></tr></thead><tbody>${actionRows || '<tr><td colspan="5">暂未分解行动项</td></tr>'}</tbody></table>
<h2>二、联动整改问题</h2>
<table><thead><tr><th>问题编号</th><th>问题标题</th><th>整改状态</th><th>进度</th></tr></thead><tbody>${linkRows || '<tr><td colspan="4">暂无联动整改问题</td></tr>'}</tbody></table>
<h2>三、流转轨迹</h2>
<table><thead><tr><th>时间</th><th>动作</th><th>操作人</th><th>备注</th></tr></thead><tbody>${trail}</tbody></table>
<p style="margin-top:24px;">编制人：____________&emsp;审批人：____________&emsp;日期：${dayjs().format('YYYY年MM月DD日')}</p>
</body></html>`;
  downloadBlob(
    `风险应对方案书-${plan.code}-${dayjs().format('YYYYMMDD-HHmm')}.doc`,
    `\uFEFF${html}`,
    'application/msword;charset=utf-8'
  );
  toastOk('应对方案书 Word 已开始下载');
}

const planColumns = [
  { title: '方案编号', key: 'code', width: 120, render: (r: ResponsePlan) => h('span', { class: 'mono' }, r.code) },
  {
    title: '风险事项 / 分类',
    key: 'riskName',
    minWidth: 260,
    render: (r: ResponsePlan) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.riskName),
        h('div', { class: 'sub-text' }, `${r.riskCode} · ${r.category} · 偏好 ${r.appetiteCode}`)
      ])
  },
  {
    title: '应对策略',
    key: 'strategy',
    width: 96,
    render: (r: ResponsePlan) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: strategyTagType(r.strategy) },
        () => RESPONSE_STRATEGY_MAP[r.strategy]
      )
  },
  {
    title: '责任单位 / 人',
    key: 'ownerOrg',
    width: 190,
    render: (r: ResponsePlan) =>
      h('div', { class: 'cell-stack' }, [h('div', {}, r.ownerOrg), h('div', { class: 'sub-text' }, r.ownerName)])
  },
  {
    title: '优先级',
    key: 'priority',
    width: 76,
    render: (r: ResponsePlan) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: priorityTagType(r.priority) },
        () => PLAN_PRIORITY_MAP[r.priority]
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 92,
    render: (r: ResponsePlan) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => PLAN_STATUS_MAP[r.status])
  },
  {
    title: '执行进度',
    key: 'progress',
    width: 150,
    render: (r: ResponsePlan) =>
      h('div', { class: 'prog' }, [
        h(
          'div',
          { class: 'prog-track' },
          h('div', { class: 'prog-bar', style: { width: `${effectiveProgress(r)}%` } })
        ),
        h('span', { class: 'prog-txt' }, `${effectiveProgress(r)}%`)
      ])
  },
  { title: '截止日期', key: 'dueAt', width: 104, render: (r: ResponsePlan) => h('span', { class: 'num' }, r.dueAt) },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    fixed: 'right' as const,
    render: (r: ResponsePlan) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage
    title="ERM 风险应对方案"
    desc="风险应对策略（规避/降低/转移/承担）方案、行动项与整改联动跟踪；方案承接风险偏好限额，行动项与审计整改问题双向关联"
  >
    <PageAiAdvice page-key="erm/response" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.strategy"
          size="small"
          placeholder="应对策略"
          clearable
          :options="RESPONSE_STRATEGY_OPTIONS"
          class="w-120"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="方案状态"
          clearable
          :options="PLAN_STATUS_OPTIONS"
          class="w-120"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.priority"
          size="small"
          placeholder="优先级"
          clearable
          :options="priorityOptions"
          class="w-100"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 风险 / 单位 / 责任人 / 偏好编号"
          clearable
          class="w-280"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" @click="exportPlansCsv">方案台账（CSV）</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记应对方案</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">应对方案总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.running }}</span>
        <span class="stat-label">执行 / 监控中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num stat-err">{{ stats.high }}</span>
        <span class="stat-label">高优先级方案</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.avgProgress }}%</span>
        <span class="stat-label">平均执行进度</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.links }}</span>
        <span class="stat-label">联动整改问题</span>
      </div>
      <div class="stat-card">
        <span class="stat-num stat-warn">{{ stats.overdueActions }}</span>
        <span class="stat-label">逾期行动项</span>
      </div>
    </div>

    <div class="card">
      <NDataTable
        class="dt"
        :columns="planColumns"
        :data="paged"
        :bordered="false"
        size="small"
        :pagination="false"
        :scroll-x="1280"
        :row-key="(r: ResponsePlan) => r.id"
      >
        <template #empty>
          <NEmpty description="暂无符合条件的应对方案" size="small" />
        </template>
      </NDataTable>
      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
      </div>
    </div>

    <div class="card">
      <div class="panel-head">
        <span class="panel-title">整改联动视图（应对方案 ↔ 审计整改 ISS 台账，共 {{ allLinks.length }} 项）</span>
        <span class="panel-extra">
          <NButton text type="primary" size="tiny" @click="exportLinksCsv">导出联动台账（CSV）</NButton>
          <NButton v-if="samplePlan" text type="primary" size="tiny" @click="openDetail(samplePlan)">
            查看方案详情样例
          </NButton>
        </span>
      </div>
      <NDataTable
        class="dt"
        :columns="linkTableColumns"
        :data="allLinks"
        :bordered="false"
        size="small"
        :pagination="false"
        :scroll-x="1180"
        :row-key="(r: FlatLink) => `${r.planCode}-${r.issueCode}`"
      >
        <template #empty>
          <NEmpty description="暂无关联整改问题" size="small" />
        </template>
      </NDataTable>
    </div>

    <NDrawer v-model:show="detail.show" :width="820" placement="right">
      <NDrawerContent v-if="detail.plan" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.plan.riskName }}</div>
          <div class="d-meta">
            <span class="mono">{{ detail.plan.code }}</span>
            <NTag size="small" :bordered="false" :type="strategyTagType(detail.plan.strategy)">
              {{ RESPONSE_STRATEGY_MAP[detail.plan.strategy] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.plan.status)">
              {{ PLAN_STATUS_MAP[detail.plan.status] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="priorityTagType(detail.plan.priority)">
              {{ PLAN_PRIORITY_MAP[detail.plan.priority] }}优先级
            </NTag>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>风险编号</label>
            {{ detail.plan.riskCode }}
          </div>
          <div>
            <label>风险分类</label>
            {{ detail.plan.category }}
          </div>
          <div>
            <label>风险偏好</label>
            <span class="mono">{{ detail.plan.appetiteCode }}</span>
          </div>
          <div>
            <label>责任单位</label>
            {{ detail.plan.ownerOrg }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.plan.ownerName }}
          </div>
          <div>
            <label>预算（万元）</label>
            <span class="num">{{ detail.plan.budgetWan.toLocaleString('zh-CN') }}</span>
          </div>
          <div>
            <label>启动日期</label>
            {{ detail.plan.startAt }}
          </div>
          <div>
            <label>计划完成</label>
            {{ detail.plan.dueAt }}
          </div>
          <div>
            <label>剩余风险等级</label>
            {{ detail.plan.residualLevel }}
          </div>
        </div>

        <div class="d-block">
          <label>应对目标</label>
          <p>{{ detail.plan.target }}</p>
        </div>
        <div class="d-block">
          <label>关键指标（KPI）</label>
          <p>{{ detail.plan.kpi }}</p>
        </div>
        <div class="d-block">
          <label>
            整体进度
            <span v-if="detail.plan.actions.length" class="hint-text">
              （由 {{ detail.plan.actions.length }} 项行动项进度自动汇总）
            </span>
          </label>
          <div class="prog prog-lg">
            <div class="prog-track">
              <div class="prog-bar" :style="{ width: `${effectiveProgress(detail.plan)}%` }" />
            </div>
            <span class="prog-txt">{{ effectiveProgress(detail.plan) }}%</span>
          </div>
        </div>

        <div class="block">
          <div class="block-head">
            <label>行动项（{{ detail.plan.actions.length }}）</label>
            <NButton
              v-if="!isPlanReadonly(detail.plan)"
              size="tiny"
              type="primary"
              ghost
              @click="openActionModal(detail.plan)"
            >
              新增行动项
            </NButton>
            <NTag v-else size="tiny" :bordered="false" type="default">已闭环方案只读</NTag>
          </div>
          <NDataTable
            class="dt"
            :columns="actionColumns"
            :data="detail.plan.actions"
            :bordered="false"
            size="small"
            :pagination="false"
            :scroll-x="760"
            :row-key="(r: ResponseAction) => r.id"
          >
            <template #empty>
              <NEmpty description="暂未分解行动项，点击右上角“新增行动项”维护" size="small" />
            </template>
          </NDataTable>
        </div>

        <div class="block">
          <div class="block-head">
            <label>联动整改问题（{{ detail.plan.links.length }}）</label>
            <NButton
              v-if="!isPlanReadonly(detail.plan)"
              size="tiny"
              type="primary"
              ghost
              @click="openLinkModal(detail.plan)"
            >
              关联 ISS 台账
            </NButton>
            <NTag v-else size="tiny" :bordered="false" type="default">已闭环方案只读</NTag>
          </div>
          <NDataTable
            class="dt"
            :columns="linkColumns"
            :data="detail.plan.links"
            :bordered="false"
            size="small"
            :pagination="false"
            :scroll-x="720"
            :row-key="(r: RemediationLink) => r.issueCode"
          >
            <template #empty>
              <NEmpty description="暂无联动整改问题，点击右上角“关联 ISS 台账”选择" size="small" />
            </template>
          </NDataTable>
        </div>

        <div class="block">
          <label>流转轨迹</label>
          <ul v-if="trailMap.get(detail.plan.id)?.length" class="trail-list">
            <li v-for="(t, i) in trailMap.get(detail.plan.id)" :key="i" class="trail-item">
              <div class="trail-head">
                <span class="trail-action">{{ t.action }}</span>
                <span class="mono">{{ t.at }}</span>
              </div>
              <div class="trail-meta">
                {{ t.operator }}
                <template v-if="t.note">· {{ t.note }}</template>
              </div>
            </li>
          </ul>
          <NEmpty v-else description="暂无流转轨迹" size="small" />
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportPlanWord(detail.plan)">导出方案书（Word）</NButton>
            <NPopconfirm v-if="NEXT_STATUS[detail.plan.status]" @positive-click="transitionPlan(detail.plan)">
              <template #trigger>
                <NButton size="small" type="primary">{{ NEXT_STATUS[detail.plan.status]?.label }}</NButton>
              </template>
              {{ NEXT_STATUS[detail.plan.status]?.confirm }}
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NDrawer v-model:show="createModal.show" :width="560" placement="right">
      <NDrawerContent title="登记风险应对方案" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              风险事项
              <i>*</i>
            </label>
            <NInput
              v-model:value="createModal.form.riskName"
              size="small"
              maxlength="120"
              placeholder="如：重大客户信用集中风险"
            />
          </div>
          <div class="f-row">
            <label>风险分类</label>
            <NInput v-model:value="createModal.form.category" size="small" placeholder="如：财务风险 · 信用风险" />
          </div>
          <div class="f-row">
            <label>应对策略</label>
            <NSelect v-model:value="createModal.form.strategy" size="small" :options="RESPONSE_STRATEGY_OPTIONS" />
          </div>
          <div class="f-row">
            <label>优先级</label>
            <NSelect v-model:value="createModal.form.priority" size="small" :options="priorityOptions" />
          </div>
          <div class="f-row">
            <label>计划完成</label>
            <NDatePicker
              v-model:formatted-value="createModal.form.dueAt"
              type="date"
              value-format="yyyy-MM-dd"
              size="small"
              clearable
              class="w-full"
              placeholder="选择计划完成日期"
            />
          </div>
          <div class="f-row">
            <label>
              责任单位
              <i>*</i>
            </label>
            <NInput v-model:value="createModal.form.ownerOrg" size="small" />
          </div>
          <div class="f-row">
            <label>
              责任人
              <i>*</i>
            </label>
            <NInput v-model:value="createModal.form.ownerName" size="small" />
          </div>
          <div class="f-row">
            <label>预算（万元）</label>
            <NInputNumber
              v-model:value="createModal.form.budgetWan"
              size="small"
              :min="0"
              :show-button="false"
              class="w-full"
            />
          </div>
          <div class="f-row span2">
            <label>应对目标</label>
            <NInput
              v-model:value="createModal.form.target"
              type="textarea"
              size="small"
              :rows="3"
              placeholder="量化目标与容忍度口径"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="createModal.show = false">取消</NButton>
            <NPopconfirm @positive-click="submitCreate">
              <template #trigger>
                <NButton size="small" type="primary">确认登记</NButton>
              </template>
              确认登记该应对方案？登记后进入草稿状态并记录留痕。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 行动项新增 / 编辑 -->
    <NDrawer v-model:show="actionModal.show" :width="560" placement="right">
      <NDrawerContent :title="actionModal.editId ? '编辑行动项' : '新增行动项'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              行动项内容
              <i>*</i>
            </label>
            <NInput
              v-model:value="actionModal.form.content"
              type="textarea"
              size="small"
              :rows="3"
              maxlength="200"
              show-count
              placeholder="描述具体整改 / 应对动作、交付物与验收口径"
            />
          </div>
          <div class="f-row">
            <label>
              责任单位
              <i>*</i>
            </label>
            <NInput v-model:value="actionModal.form.ownerOrg" size="small" />
          </div>
          <div class="f-row">
            <label>
              责任人
              <i>*</i>
            </label>
            <NInput v-model:value="actionModal.form.ownerName" size="small" />
          </div>
          <div class="f-row">
            <label>
              截止日期
              <i>*</i>
            </label>
            <NDatePicker
              v-model:formatted-value="actionModal.form.dueAt"
              type="date"
              value-format="yyyy-MM-dd"
              size="small"
              clearable
              class="w-full"
              placeholder="选择截止日期"
            />
          </div>
          <div class="f-row">
            <label>
              状态
              <i>*</i>
            </label>
            <NSelect
              v-model:value="actionModal.form.status"
              size="small"
              :options="actionStatusOptions"
              @update:value="onActionStatusChange"
            />
          </div>
          <div class="f-row">
            <label>进度（%）</label>
            <NInputNumber
              v-model:value="actionModal.form.progress"
              size="small"
              :min="0"
              :max="100"
              :step="5"
              class="w-full"
            />
          </div>
          <div class="f-row span2">
            <p class="form-tip">
              状态与进度联动：未开始=0%，已完成=100%；进行中 / 已逾期须为
              1-99%。保存后方案整体进度按全部行动项自动平均汇总。
            </p>
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="actionModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="actionModal.saving" @click="submitAction">
              保存行动项
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 关联 ISS 整改台账 -->
    <NDrawer v-model:show="linkModal.show" :width="880" placement="right">
      <NDrawerContent title="关联 ISS 整改问题" closable>
        <div class="link-search">
          <NInput
            v-model:value="linkModal.keyword"
            size="small"
            clearable
            placeholder="搜索 ISS 编号 / 标题 / 责任单位"
            class="w-280"
            @keyup.enter="loadIssues"
          />
          <NButton size="small" type="primary" :loading="linkModal.loading" @click="loadIssues">查询台账</NButton>
          <NButton size="small" :loading="linkModal.loading" @click="loadIssues">刷新</NButton>
          <span class="hint-text">仅展示尚未关联的 ISS 问题，点击行选中</span>
        </div>
        <div v-if="linkModal.error" class="err">ISS 台账加载失败：{{ linkModal.error }}</div>
        <NSpin :show="linkModal.loading">
          <NDataTable
            class="dt"
            :columns="issueColumns"
            :data="linkModal.list"
            :bordered="false"
            size="small"
            :pagination="false"
            :scroll-x="760"
            :row-key="(r: Issue) => r.id"
            :row-class-name="(r: Issue) => (r.id === linkModal.selectedCode ? 'row-selected' : '')"
            :row-props="
              (r: Issue) => ({
                style: 'cursor: pointer',
                onClick: () => {
                  linkModal.selectedCode = r.id;
                }
              })
            "
          >
            <template #empty>
              <NEmpty
                :description="linkModal.loading ? '正在加载 ISS 台账…' : '没有可关联的 ISS 问题（可能已全部关联）'"
                size="small"
              />
            </template>
          </NDataTable>
        </NSpin>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="linkModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :disabled="!linkModal.selectedCode" @click="confirmLink">
              确认关联{{ linkModal.selectedCode ? `（${linkModal.selectedCode}）` : '' }}
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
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
.stat-err {
  color: var(--pv-error);
}
.stat-warn {
  color: var(--pv-warning);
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
}
.w-100 {
  width: 100px;
}
.w-120 {
  width: 120px;
}
.w-280 {
  width: 280px;
}
.w-full {
  width: 100%;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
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
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-extra {
  display: flex;
  gap: 8px;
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
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num),
.num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text),
.sub-text {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 320px;
}
.dt :deep(.ellipsis) {
  display: inline-block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 220px;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.prog {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 120px;
}
.prog-lg {
  min-width: 260px;
}
.prog-track {
  flex: 1 1 auto;
  height: 6px;
  border-radius: 3px;
  background: var(--pv-fill);
  overflow: hidden;
}
.prog-bar {
  height: 100%;
  border-radius: 3px;
  background: var(--pv-primary);
}
.prog-txt {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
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
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.5;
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
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label,
.block > label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.6;
  white-space: pre-wrap;
}
.block {
  margin-bottom: 16px;
}
.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.block-head label {
  margin: 0;
}
.ops {
  display: flex;
  align-items: center;
  gap: 8px;
}
.err {
  padding: 12px 16px;
  margin-bottom: 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.hint-text {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
}
.form-tip {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.link-search {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.row-selected td {
  background-color: var(--pv-fill) !important;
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
  margin-left: 2px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.trail-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.trail-item {
  padding: 8px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.trail-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text);
}
.trail-action {
  font-weight: 600;
}
.trail-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .form-grid,
  .d-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
