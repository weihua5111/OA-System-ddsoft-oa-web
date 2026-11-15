// 20261115-chenweihua：统一审批工作流中心数据层（规格书 §12.2 D 域「审批工作流中心」+ X3 流程 SLA 与升级路径）。
// 依赖：vue、demo/store（db / pushToast）。被依赖：approvals.vue、components/PvApproval*.vue、cockpit.vue。
// 约束：
//   1) 时限（SLA）只在本文定义——准入评审 T+3、询比价 T+5~10、PO 确认 T+1~2，不新建流程引擎，只做时限与升级提醒；
//   2) 比率类（超时率/按时率）返回 0–1，页面负责 ×100 格式化；
//   3) 写操作只改本地状态 + pushToast（决策 D4），不调后台；
//   4) 审批轨迹只追加不修改，删除审批记录后轨迹仍在（可追溯）。
import { reactive } from 'vue';
import { db, pushToast } from './store';
import { SPECIALIZED_BLOCK_MSG, specializedWriteBlocked } from './source';

// ============================================================
// 类型与字典
// ============================================================

/** 业务来源域：统一待办要覆盖的审批类型 */
export type ApprovalSource =
  'admission' | 'sourcing' | 'purchase_order' | 'price_protection' | 'incentive' | 'tier' | 'exit' | 'contract';

export const approvalSourceLabel: Record<ApprovalSource, string> = {
  admission: '准入评审',
  sourcing: '询比价',
  purchase_order: 'PO 确认',
  price_protection: '价格保护',
  incentive: '激励计提',
  tier: '分层调整',
  exit: '退出审批',
  contract: '合同审批'
};

/** 审批状态：待审 / 审批中 / 已通过 / 已驳回 / 已转办（委托）/ 已撤回 */
export type ApprovalStatus = 'pending' | 'in_progress' | 'approved' | 'rejected' | 'delegated' | 'withdrawn';

export const approvalStatusLabel: Record<ApprovalStatus, string> = {
  pending: '待提交',
  in_progress: '审批中',
  approved: '已通过',
  rejected: '已驳回',
  delegated: '已转办',
  withdrawn: '已撤回'
};

export const approvalStatusTagType: Record<ApprovalStatus, 'default' | 'info' | 'warning' | 'success' | 'error'> = {
  pending: 'default',
  in_progress: 'info',
  approved: 'success',
  rejected: 'error',
  delegated: 'warning',
  withdrawn: 'default'
};

/** SLA 时限规则：天数上限；多档用 min/max 表示区间（如询比价 T+5~10） */
export interface SlaRule {
  minDays: number;
  maxDays: number;
  /** 超时后升级给的角色 */
  escalateTo: string;
}

export const SLA_RULES: Record<ApprovalSource, SlaRule> = {
  admission: { minDays: 3, maxDays: 3, escalateTo: '采购总监' },
  sourcing: { minDays: 5, maxDays: 10, escalateTo: '采购经理' },
  purchase_order: { minDays: 1, maxDays: 2, escalateTo: '采购经理' },
  price_protection: { minDays: 5, maxDays: 5, escalateTo: '财务总监' },
  incentive: { minDays: 5, maxDays: 10, escalateTo: '财务总监' },
  tier: { minDays: 10, maxDays: 10, escalateTo: '采购总监' },
  exit: { minDays: 5, maxDays: 10, escalateTo: '采购总监' },
  contract: { minDays: 3, maxDays: 7, escalateTo: '法务负责人' }
};

/** 临期提醒提前天数：剩余时限不足该值即标「临期」 */
export const SLA_DUE_SOON_DAYS = 1;

/** 审批轨迹条目 */
export interface ApprovalTrail {
  at: string;
  actor: string;
  action: string;
  opinion: string;
  /** 节点名（岗位） */
  node: string;
}

export interface ApprovalTask {
  id: string;
  /** 业务单号（各域原单号） */
  bizNo: string;
  source: ApprovalSource;
  partnerId: string;
  title: string;
  /** 金额（万元）；无金额单据为 0 */
  amount: number;
  submitter: string;
  submittedAt: string;
  /** 当前处理岗位 */
  currentNode: string;
  status: ApprovalStatus;
  /** 委托/转办对象 */
  delegateTo?: string;
  /** 轨迹（只追加） */
  trail: ApprovalTrail[];
}

/** SLA 判定结果 */
export interface SlaState {
  /** 规则时限（天） */
  rule: SlaRule;
  /** 距时限剩余天数（负数＝已超时） */
  remainDays: number;
  /** 已用天数 */
  elapsedDays: number;
  /** 是否已超时 */
  overdue: boolean;
  /** 是否临期（未超时但剩余不足 SLA_DUE_SOON_DAYS） */
  dueSoon: boolean;
  /** 超时后应升级给谁 */
  escalateTo: string;
  /** 时限描述，如「T+3」「T+5~10」 */
  text: string;
}

// ============================================================
// 种子数据
// ============================================================

/**
 * 20261115-chenweihua：统一待办种子（20 条，覆盖 8 类业务来源）。
 * 覆盖场景：正常按时、临期、超时未处理、转办委托、已通过、已驳回、已撤回、金额为 0 的无金额单据。
 */
const TASK_ROWS: [string, string, ApprovalSource, string, string, number, string, string, string, ApprovalStatus][] = [
  [
    'ap01',
    'ADM20261101',
    'admission',
    'p013',
    '宏远汽配供应商准入评审',
    0,
    '采购部·周敏',
    '2026-11-08',
    '采购总监',
    'in_progress'
  ],
  [
    'ap02',
    'ADM20261102',
    'admission',
    'p017',
    '数智云图 ISV 角色准入评审',
    0,
    '采购部·周敏',
    '2026-11-11',
    '采购总监',
    'in_progress'
  ],
  [
    'ap03',
    'ADM20261103',
    'admission',
    'p022',
    '海纳百川服务伙伴准入评审',
    0,
    '渠道部·林川',
    '2026-11-13',
    '采购总监',
    'in_progress'
  ],
  [
    'ap04',
    'RFQ2026-018',
    'sourcing',
    'p006',
    '东方宏业防腐涂料年度寻源比价',
    320,
    '采购部·周敏',
    '2026-11-02',
    '采购经理',
    'in_progress'
  ],
  [
    'ap05',
    'RFQ2026-021',
    'sourcing',
    'p011',
    '瑞泽生物培养基原料比价',
    180,
    '采购部·林川',
    '2026-11-08',
    '采购经理',
    'in_progress'
  ],
  [
    'ap06',
    'PO2026-0431',
    'purchase_order',
    'p012',
    '晶科新能源模组 PO 确认',
    1250,
    '采购部·周敏',
    '2026-11-12',
    '采购经理',
    'in_progress'
  ],
  [
    'ap07',
    'PO2026-0432',
    'purchase_order',
    'p001',
    '华鼎精密齿轮 PO 确认',
    86,
    '采购部·周敏',
    '2026-11-13',
    '采购经理',
    'in_progress'
  ],
  [
    'ap08',
    'PP2026-0075',
    'price_protection',
    'p010',
    '西部天成渠道价保护申请',
    42,
    '渠道部·林川',
    '2026-10-28',
    '财务总监',
    'in_progress'
  ],
  [
    'ap09',
    'PP2026-0081',
    'price_protection',
    'p007',
    '广联达渠道价保护申请',
    26,
    '渠道部·林川',
    '2026-11-10',
    '财务总监',
    'in_progress'
  ],
  [
    'ap10',
    'INC2026-Q3-014',
    'incentive',
    'p024',
    '星驰分销 Q3 返利计提审批',
    96,
    '财务部·王雅琴',
    '2026-10-25',
    '财务总监',
    'in_progress'
  ],
  [
    'ap11',
    'INC2026-Q3-019',
    'incentive',
    'p012',
    '晶科新能源 Q3 SPIF 计提审批',
    210,
    '财务部·王雅琴',
    '2026-11-06',
    '财务总监',
    'in_progress'
  ],
  [
    'ap12',
    'TIER2026-0031',
    'tier',
    'p001',
    '华鼎精密供应商分层调整至战略',
    0,
    '采购部·周敏',
    '2026-11-01',
    '采购总监',
    'in_progress'
  ],
  [
    'ap13',
    'TIER2026-0034',
    'tier',
    'p010',
    '西部天成渠道分层调整',
    0,
    '渠道部·林川',
    '2026-11-12',
    '采购总监',
    'in_progress'
  ],
  [
    'ap14',
    'EX2026-0003',
    'exit',
    'p005',
    '云启信息退出与承接方案审批',
    0,
    '采购部·周敏',
    '2026-11-03',
    '采购总监',
    'in_progress'
  ],
  [
    'ap15',
    'EX2026-0007',
    'exit',
    'p014',
    '味源食品退出审批',
    0,
    '渠道部·林川',
    '2026-11-09',
    '采购总监',
    'in_progress'
  ],
  [
    'ap16',
    'CT2026-0088',
    'contract',
    'p015',
    '天工智能年度框架合同审批',
    780,
    '法务部·钱律',
    '2026-11-05',
    '法务负责人',
    'in_progress'
  ],
  [
    'ap17',
    'CT2026-0092',
    'contract',
    'p019',
    '盛达包装补充协议审批',
    35,
    '法务部·钱律',
    '2026-11-13',
    '法务负责人',
    'in_progress'
  ],
  [
    'ap18',
    'RFQ2026-009',
    'sourcing',
    'p003',
    '恒通新材改性粒子比价（已通过）',
    96,
    '采购部·周敏',
    '2026-10-20',
    '采购经理',
    'approved'
  ],
  [
    'ap19',
    'PP2026-0061',
    'price_protection',
    'p019',
    '盛达包装价保护申请（已驳回）',
    58,
    '渠道部·林川',
    '2026-10-18',
    '财务总监',
    'rejected'
  ],
  [
    'ap20',
    'INC2026-Q3-008',
    'incentive',
    'p011',
    '瑞泽生物 Q3 MDF 计提（已撤回）',
    44,
    '财务部·王雅琴',
    '2026-10-30',
    '财务总监',
    'withdrawn'
  ]
];

export const approvalSeed: ApprovalTask[] = TASK_ROWS.map(
  ([id, bizNo, source, partnerId, title, amount, submitter, submittedAt, currentNode, status]) => ({
    id,
    bizNo,
    source,
    partnerId,
    title,
    amount,
    submitter,
    submittedAt,
    currentNode,
    status,
    trail: [
      {
        at: submittedAt,
        actor: submitter,
        action: '提交申请',
        opinion: '已按流程提交，请审批。',
        node: '发起人'
      }
    ]
  })
);

export const wdb = reactive({
  tasks: approvalSeed.map(t => ({ ...t, trail: [...t.trail] }))
});

export function resetApproval(): void {
  wdb.tasks = approvalSeed.map(t => ({ ...t, trail: [...t.trail] }));
}

// ============================================================
// 派生
// ============================================================

/** 相对天数差（今天 − 基准日），按自然日算 */
function daysFromToday(base: string): number {
  const now = new Date();
  const baseDate = new Date(`${base}T00:00:00`);
  const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((todayDate.getTime() - baseDate.getTime()) / 86400000);
}

/** SLA 时限描述：单档 T+n，区间 T+n~m */
export function slaTextOf(source: ApprovalSource): string {
  const rule = SLA_RULES[source];
  return rule.minDays === rule.maxDays ? `T+${rule.maxDays}` : `T+${rule.minDays}~${rule.maxDays}`;
}

/**
 * 20261115-chenweihua：SLA 判定。
 * 为什么时限上界取 maxDays：区间型规则（如询比价 T+5~10）允许提前完成，
 * 但超时判定用上界——超过 T+10 仍未处理才算超时，这样「临期」才有意义。
 */
export function slaStateOf(task: ApprovalTask): SlaState {
  const rule = SLA_RULES[task.source];
  const elapsedDays = daysFromToday(task.submittedAt);
  const remainDays = rule.maxDays - elapsedDays;
  const overdue = remainDays < 0;
  const dueSoon = !overdue && remainDays <= SLA_DUE_SOON_DAYS;
  return {
    rule,
    elapsedDays,
    remainDays,
    overdue,
    dueSoon,
    escalateTo: rule.escalateTo,
    text: slaTextOf(task.source)
  };
}

/** 是否仍需处理（待办口径） */
export function isOpenTask(task: ApprovalTask): boolean {
  return task.status === 'in_progress' || task.status === 'pending';
}

/** 伙伴名（主档取名，缺失时回落到伙伴 ID） */
export function partnerName(id: string): string {
  return db.partners.find(p => p.id === id)?.shortName ?? id;
}

export interface ApprovalMetrics {
  total: number;
  open: number;
  overdue: number;
  dueSoon: number;
  approved: number;
  rejected: number;
  delegated: number;
  /** 按时率 0–1（已处理单据中未超时的占比） */
  onTimeRate: number;
  /** 待办金额合计（万元） */
  openAmount: number;
}

/** 审批中心指标：全部口径来自数据层，页面不自己数 */
export function approvalMetrics(): ApprovalMetrics {
  const tasks = wdb.tasks;
  const open = tasks.filter(isOpenTask);
  const overdue = open.filter(t => slaStateOf(t).overdue);
  const dueSoon = open.filter(t => slaStateOf(t).dueSoon);
  const closed = tasks.filter(t => t.status === 'approved' || t.status === 'rejected');
  const onTime = closed.filter(t => slaStateOf(t).overdue === false).length;
  return {
    total: tasks.length,
    open: open.length,
    overdue: overdue.length,
    dueSoon: dueSoon.length,
    approved: tasks.filter(t => t.status === 'approved').length,
    rejected: tasks.filter(t => t.status === 'rejected').length,
    delegated: tasks.filter(t => t.status === 'delegated').length,
    onTimeRate: closed.length ? onTime / closed.length : 1,
    openAmount: open.reduce((sum, t) => sum + t.amount, 0)
  };
}

/** 待办列表：超时最前 → 临期 → 常规，按剩余天数升序 */
export function approvalTasks(options?: {
  source?: ApprovalSource | null;
  status?: ApprovalStatus | null;
  keyword?: string;
}): ApprovalTask[] {
  const kw = options?.keyword?.trim() ?? '';
  return wdb.tasks
    .filter(t => (!options?.source || t.source === options.source) && (!options?.status || t.status === options.status))
    .filter(t => !kw || `${t.title}${t.bizNo}${partnerName(t.partnerId)}${t.submitter}`.includes(kw))
    .slice()
    .sort((a, b) => {
      const sa = slaStateOf(a);
      const sb = slaStateOf(b);
      const w = (s: SlaState, open: boolean) => {
        if (!open) return 3;
        if (s.overdue) return 0;
        if (s.dueSoon) return 1;
        return 2;
      };
      return w(sa, isOpenTask(a)) - w(sb, isOpenTask(b)) || sa.remainDays - sb.remainDays;
    });
}

// ============================================================
// 动作
// ============================================================

/** 审批动作入参（对象参数，max-params ≤3） */
export interface ApprovalActionInput {
  id: string;
  actor: string;
  opinion: string;
}

export interface ApprovalResult {
  ok: boolean;
  message: string;
}

/**
 * 20261115-chenweihua：审批通过。
 * 门禁：审批人不能与提交人相同（不相容职务分离）；意见必填——审批结论必须可追溯。
 */
export function approveTask(input: ApprovalActionInput): ApprovalResult {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (specializedWriteBlocked()) return { ok: false, message: SPECIALIZED_BLOCK_MSG };
  const task = wdb.tasks.find(t => t.id === input.id);
  if (!task) return { ok: false, message: '审批单不存在' };
  if (!isOpenTask(task)) return { ok: false, message: '该单据已处理，无法重复审批' };
  if (!input.actor.trim()) return { ok: false, message: '请填写审批人' };
  if (input.actor.trim() === task.submitter) return { ok: false, message: '审批人不能与提交人相同（不相容职务分离）' };
  if (!input.opinion.trim()) return { ok: false, message: '请填写审批意见' };
  task.status = 'approved';
  task.trail.push({
    at: today(),
    actor: input.actor.trim(),
    action: '审批通过',
    opinion: input.opinion.trim(),
    node: task.currentNode
  });
  pushToast('success', `审批通过：${task.title}`);
  return { ok: true, message: '审批通过' };
}

/** 审批驳回：同样要求审批人与意见 */
export function rejectTask(input: ApprovalActionInput): ApprovalResult {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (specializedWriteBlocked()) return { ok: false, message: SPECIALIZED_BLOCK_MSG };
  const task = wdb.tasks.find(t => t.id === input.id);
  if (!task) return { ok: false, message: '审批单不存在' };
  if (!isOpenTask(task)) return { ok: false, message: '该单据已处理，无法重复审批' };
  if (!input.actor.trim()) return { ok: false, message: '请填写审批人' };
  if (!input.opinion.trim()) return { ok: false, message: '请填写驳回原因' };
  task.status = 'rejected';
  task.trail.push({
    at: today(),
    actor: input.actor.trim(),
    action: '审批驳回',
    opinion: input.opinion.trim(),
    node: task.currentNode
  });
  pushToast('warning', `已驳回：${task.title}`);
  return { ok: true, message: '已驳回' };
}

/** 转办/委托：必须指定接收人 */
export function delegateTask(input: {
  id: string;
  actor: string;
  delegateTo: string;
  opinion: string;
}): ApprovalResult {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (specializedWriteBlocked()) return { ok: false, message: SPECIALIZED_BLOCK_MSG };
  const task = wdb.tasks.find(t => t.id === input.id);
  if (!task) return { ok: false, message: '审批单不存在' };
  if (!isOpenTask(task)) return { ok: false, message: '该单据已处理，无法转办' };
  if (!input.actor.trim()) return { ok: false, message: '请填写转办人' };
  if (!input.delegateTo.trim()) return { ok: false, message: '请选择转办对象' };
  task.status = 'delegated';
  task.delegateTo = input.delegateTo.trim();
  task.trail.push({
    at: today(),
    actor: input.actor.trim(),
    action: `转办给 ${input.delegateTo.trim()}`,
    opinion: input.opinion.trim() || '转办处理',
    node: task.currentNode
  });
  pushToast('success', `已转办给 ${input.delegateTo.trim()}`);
  return { ok: true, message: '已转办' };
}

/** 撤回：仅发起人可撤回自己提交的单据 */
export function withdrawTask(input: { id: string; actor: string; reason: string }): ApprovalResult {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (specializedWriteBlocked()) return { ok: false, message: SPECIALIZED_BLOCK_MSG };
  const task = wdb.tasks.find(t => t.id === input.id);
  if (!task) return { ok: false, message: '审批单不存在' };
  if (!isOpenTask(task)) return { ok: false, message: '该单据已处理，无法撤回' };
  if (input.actor.trim() !== task.submitter) return { ok: false, message: '仅提交人可撤回该单据' };
  if (!input.reason.trim()) return { ok: false, message: '请填写撤回原因' };
  task.status = 'withdrawn';
  task.trail.push({
    at: today(),
    actor: input.actor.trim(),
    action: '撤回申请',
    opinion: input.reason.trim(),
    node: '发起人'
  });
  pushToast('warning', `已撤回：${task.title}`);
  return { ok: true, message: '已撤回' };
}

/** 今日日期（YYYY-MM-DD） */
function today(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** SLA 规则清单（供页面展示「时限口径」说明） */
export function slaRuleList(): { source: ApprovalSource; label: string; text: string; escalateTo: string }[] {
  return (Object.keys(SLA_RULES) as ApprovalSource[]).map(source => ({
    source,
    label: approvalSourceLabel[source],
    text: slaTextOf(source),
    escalateTo: SLA_RULES[source].escalateTo
  }));
}
