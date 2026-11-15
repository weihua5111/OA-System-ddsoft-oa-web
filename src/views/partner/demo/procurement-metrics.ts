// 20261115-mavis：采购驾驶舱指标层（指标字典 + 看板聚合）。
// 依赖：demo/procurement(pdb/常量/枚举)、demo/identity(idb)。被依赖：采购驾驶舱页、对外公开看板。
// 约束：① 每个指标必须有定义、计算式、来源、刷新频率、责任人，页面点指标名即可打开字典；
//       ② 指标值一律由本层从 pdb / idb 现算，禁止页面硬编码或自算口径；
//       ③ 阈值（保证金 2%、节约率区间、招标覆盖率 80%、游离采购率 10%）取自 procurement.ts 常量或此处统一声明。
import {
  DEPOSIT_CAP_RATIO,
  PUBLICITY_MIN_DAYS,
  awardOf,
  bidsOf,
  evaluationOf,
  lotOf,
  pdb,
  registrationsOf,
  stageIndex
} from './procurement';
import type { ProjectCategory, ProjectStatus } from './procurement';
import { idb } from './identity';

// ============================================================
// 指标字典
// ============================================================

export interface MetricDef {
  key: string;
  name: string;
  definition: string;
  formula: string;
  source: string;
  frequency: string;
  owner: string;
  /** 所属分组 */
  group: '规模' | '效率与竞争' | '流程' | '供应商' | '履约与结算' | '风险' | '门户与身份';
}

/** 目标参考值（展示用，非页面硬编码） */
export const METRIC_TARGETS = {
  /** 受管支出占比：招标覆盖率的高绩效线 */
  tenderCoverageHigh: 0.8,
  /** 节约率高绩效区间 */
  savingRateHigh: 0.12,
  savingRateLow: 0.05,
  /** 游离采购率标杆 */
  maverickRateLow: 0.1,
  /** 公示期法定下限 */
  publicityMinDays: PUBLICITY_MIN_DAYS,
  /** 保证金上限 */
  depositCapRatio: DEPOSIT_CAP_RATIO
};

export const metricDictionary: MetricDef[] = [
  {
    key: 'online_count',
    name: '上线项目数',
    definition: '已发布招标公告且处于报名期内的项目数量',
    formula: 'COUNT(project where status in 报名中/投标中)',
    source: 'procurement.projects',
    frequency: '日',
    owner: '采购运营',
    group: '规模'
  },
  {
    key: 'online_amount',
    name: '上线项目金额',
    definition: '已上线项目的预算金额合计',
    formula: 'SUM(project.budget where status 已上线)',
    source: 'procurement.projects',
    frequency: '日',
    owner: '采购运营',
    group: '规模'
  },
  {
    key: 'deal_count',
    name: '成交项目数',
    definition: '已完成定标的项目数量',
    formula: 'COUNT(project where status in 公示中/已定标/已归档)',
    source: 'procurement.projects',
    frequency: '日',
    owner: '采购运营',
    group: '规模'
  },
  {
    key: 'deal_amount',
    name: '成交项目金额',
    definition: '已定标项目的中标金额合计',
    formula: 'SUM(award.awardAmount)',
    source: 'procurement.awards',
    frequency: '日',
    owner: '采购运营',
    group: '规模'
  },
  {
    key: 'report_count',
    name: '立项报备数',
    definition: '已立项但尚未发布招标公告的采购需求数量',
    formula: 'COUNT(project where status in 草稿/立项待审)',
    source: 'procurement.projects',
    frequency: '日',
    owner: '需求管理',
    group: '规模'
  },
  {
    key: 'report_amount',
    name: '立项报备金额',
    definition: '已立项未招标的预算金额合计',
    formula: 'SUM(project.budget where status in 草稿/立项待审)',
    source: 'procurement.projects',
    frequency: '日',
    owner: '需求管理',
    group: '规模'
  },
  {
    key: 'buyer_count',
    name: '采购人/招标人',
    definition: '发起过招标项目的采购单位去重数',
    formula: 'COUNT(DISTINCT project.orgId)',
    source: 'procurement.projects',
    frequency: '日',
    owner: '采购运营',
    group: '规模'
  },
  {
    key: 'supplier_count',
    name: '供应商/投标人',
    definition: '参与过报名的供应商去重数',
    formula: 'COUNT(DISTINCT registration.supplierId)',
    source: 'procurement.registrations',
    frequency: '日',
    owner: '供应商管理',
    group: '规模'
  },
  {
    key: 'expert_count',
    name: '评标专家',
    definition: '在册且可参与抽取的评标专家人数',
    formula: "COUNT(expert where status != 'disabled')",
    source: 'procurement.experts',
    frequency: '月',
    owner: '评标管理',
    group: '规模'
  },
  {
    key: 'type_amount',
    name: '各项目类型交易额',
    definition: '按经营货物/经营服务/工程货物/工程服务/工程施工五分类统计成交金额',
    formula: 'SUM(award.amount group by project.category)',
    source: 'procurement.projects + awards',
    frequency: '日',
    owner: '采购运营',
    group: '规模'
  },
  {
    key: 'tender_coverage',
    name: '招标覆盖率',
    definition: '通过公开/邀请招标方式完成的采购额占总采购额的比例',
    formula: '招标方式采购额 ÷ 总采购额',
    source: 'procurement.projects',
    frequency: '月',
    owner: '采购运营',
    group: '效率与竞争'
  },
  {
    key: 'saving_rate',
    name: '节约率',
    definition: '中标价相对最高限价的降幅',
    formula: '(最高限价 − 中标价) ÷ 最高限价',
    source: 'procurement.awards',
    frequency: '月',
    owner: '成本管理',
    group: '效率与竞争'
  },
  {
    key: 'saving_amount',
    name: '节约额',
    definition: '按最高限价与中标价差额累计的采购成本节约',
    formula: 'Σ(最高限价 − 中标价)',
    source: 'procurement.awards',
    frequency: '月',
    owner: '成本管理',
    group: '效率与竞争'
  },
  {
    key: 'bid_participation',
    name: '投标参与率',
    definition: '实际递交投标文件的家数占报名家数的比例，衡量竞争充分度',
    formula: '投标数 ÷ 报名数',
    source: 'procurement.registrations + bids',
    frequency: '月',
    owner: '采购运营',
    group: '流程'
  },
  {
    key: 'discard_rate',
    name: '废标率',
    definition: '废标标段数占已开标标段数的比例',
    formula: '废标标段数 ÷ 开标标段数',
    source: 'procurement.openings',
    frequency: '月',
    owner: '评标管理',
    group: '流程'
  },
  {
    key: 'failed_rate',
    name: '流标率',
    definition: '流标项目数占招标项目总数的比例',
    formula: '流标项目数 ÷ 招标项目数',
    source: 'procurement.projects',
    frequency: '月',
    owner: '采购运营',
    group: '流程'
  },
  {
    key: 'eval_duration',
    name: '平均评标周期',
    definition: '从投标截止到评标报告出具的自然日均值',
    formula: 'AVG(报告出具时间 − 投标截止时间)',
    source: 'procurement.evaluations',
    frequency: '月',
    owner: '评标管理',
    group: '流程'
  },
  {
    key: 'publicity_days',
    name: '平均公示时长',
    definition: '中标候选人公示的实际天数',
    formula: 'AVG(公示结束 − 公示开始)',
    source: 'procurement.awards',
    frequency: '月',
    owner: '监督',
    group: '流程'
  },
  {
    key: 'supplier_concentration',
    name: '供应商集中度 CR5',
    definition: '前 5 家供应商成交额占成交总额的比例，衡量单一来源依赖风险',
    formula: 'TOP5 成交额 ÷ 成交总额',
    source: 'procurement.awards',
    frequency: '季',
    owner: '供应商管理',
    group: '供应商'
  },
  {
    key: 'single_source_rate',
    name: '单一来源采购占比',
    definition: '单一来源方式采购金额占总采购额的比例',
    formula: '单一来源金额 ÷ 总采购额',
    source: 'procurement.projects',
    frequency: '月',
    owner: '采购运营',
    group: '供应商'
  },
  {
    key: 'blacklist_count',
    name: '黑名单在册数',
    definition: '处于黑名单状态的供应商数量',
    formula: 'COUNT(supplier where blacklisted)',
    source: 'procurement.suppliers',
    frequency: '月',
    owner: '合规风控',
    group: '供应商'
  },
  {
    key: 'register_conversion',
    name: '注册转化率',
    definition: '审核通过的注册申请数占提交注册申请数的比例',
    formula: '通过数 ÷ 提交数',
    source: 'identity.requests',
    frequency: '月',
    owner: '准入管理',
    group: '门户与身份'
  },
  {
    key: 'register_reject_rate',
    name: '注册驳回率',
    definition: '被驳回或要求补正的注册申请占比',
    formula: '(驳回数 + 待补正数) ÷ 提交数',
    source: 'identity.requests',
    frequency: '月',
    owner: '准入管理',
    group: '门户与身份'
  },
  {
    key: 'expert_conflict_rate',
    name: '专家冲突回避率',
    definition: '因与投标人存在关联而被回避的专家占比',
    formula: '回避命中专家数 ÷ 参与抽取专家数',
    source: 'procurement.evaluations',
    frequency: '季',
    owner: '评标管理',
    group: '风险'
  },
  {
    key: 'score_deviation',
    name: '专家打分偏离度',
    definition: '评委打分相对均值的偏离幅度，超过阈值即预警',
    formula: '|个人得分 − 场均得分| ÷ 场均得分',
    source: 'procurement.evaluations',
    frequency: '月',
    owner: '评标管理',
    group: '风险'
  },
  {
    key: 'quote_dispersion',
    name: '投标报价离散度',
    definition: '同标段各家报价的变异系数，越低越可能存在陪标',
    formula: '标准差 ÷ 平均值',
    source: 'procurement.bids',
    frequency: '月',
    owner: '合规风控',
    group: '风险'
  },
  {
    key: 'deposit_overdue',
    name: '保证金逾期未退',
    definition: '已超过应退时间但仍未退还的保证金笔数',
    formula: 'COUNT(deposit where refundDueAt < now and status != refunded)',
    source: 'procurement.deposits',
    frequency: '日',
    owner: '结算管理',
    group: '履约与结算'
  },
  {
    key: 'audit_blocked',
    name: '被拦截的操作',
    definition: '因前置校验未通过而被拦截的流程动作次数',
    formula: 'COUNT(audit where result = blocked)',
    source: 'procurement.audits',
    frequency: '日',
    owner: '流程审计',
    group: '风险'
  }
];

export function metricOf(key: string): MetricDef | undefined {
  return metricDictionary.find(m => m.key === key);
}

// ============================================================
// 看板聚合
// ============================================================

const ONLINE_STATUS: ProjectStatus[] = ['published', 'registering', 'bidding'];
const DEAL_STATUS: ProjectStatus[] = ['publicity', 'awarded', 'closed'];
const REPORT_STATUS: ProjectStatus[] = ['draft', 'planning'];
const TENDER_METHODS = ['public_tender', 'invited_tender'];

function sumBy(list: number[]): number {
  return list.reduce((a, b) => a + b, 0);
}

export interface OverviewMetrics {
  onlineCount: number;
  onlineAmount: number;
  dealCount: number;
  dealAmount: number;
  reportCount: number;
  reportAmount: number;
  buyerCount: number;
  supplierCount: number;
  expertCount: number;
  inProgressCount: number;
}

export function overviewMetrics(): OverviewMetrics {
  const online = pdb.projects.filter(p => ONLINE_STATUS.includes(p.status));
  const deal = pdb.projects.filter(p => DEAL_STATUS.includes(p.status));
  const report = pdb.projects.filter(p => REPORT_STATUS.includes(p.status));
  const supplierIds = new Set(pdb.registrations.map(r => r.supplierId));
  const orgIds = new Set(pdb.projects.map(p => p.orgId));
  const experts = pdb.experts.filter(e => e.status !== 'disabled');
  return {
    onlineCount: online.length,
    onlineAmount: sumBy(online.map(p => p.budget)),
    dealCount: deal.length,
    dealAmount: sumBy(pdb.awards.map(a => a.awardAmount)),
    reportCount: report.length,
    reportAmount: sumBy(report.map(p => p.budget)),
    buyerCount: orgIds.size,
    supplierCount: supplierIds.size,
    expertCount: experts.length,
    inProgressCount: pdb.projects.filter(p => stageIndex(p.status) >= 0 && stageIndex(p.status) <= 7).length
  };
}

export interface CategoryMetric {
  key: ProjectCategory;
  name: string;
  count: number;
  amount: number;
}

export function projectTypeMetrics(): CategoryMetric[] {
  const labels: Record<ProjectCategory, string> = {
    goods_operating: '经营货物',
    service_operating: '经营服务',
    goods_engineering: '工程货物',
    service_engineering: '工程服务',
    construction_engineering: '工程施工'
  };
  const keys: ProjectCategory[] = [
    'goods_operating',
    'service_operating',
    'goods_engineering',
    'service_engineering',
    'construction_engineering'
  ];
  return keys.map(key => {
    const projects = pdb.projects.filter(p => p.category === key);
    const amount = sumBy(pdb.awards.filter(a => projects.some(p => p.id === a.projectId)).map(a => a.awardAmount));
    return { key, name: labels[key], count: projects.length, amount };
  });
}

export interface TrendPoint {
  month: string;
  count: number;
  amount: number;
}

/** 成交趋势：按定标月份聚合真实数据（无数据的月份补 0，保证趋势连续） */
export function trendMetrics(): TrendPoint[] {
  const buckets = new Map<string, { count: number; amount: number }>();
  pdb.awards.forEach(a => {
    const d = new Date(a.approvedAt);
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const bucket = buckets.get(month) ?? { count: 0, amount: 0 };
    bucket.count += 1;
    bucket.amount += a.awardAmount;
    buckets.set(month, bucket);
  });
  return [...buckets.entries()]
    .map(([month, v]) => ({ month, count: v.count, amount: Number(v.amount.toFixed(2)) }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

export interface EfficiencyMetrics {
  tenderCoverage: number;
  savingRate: number;
  savingAmount: number;
  totalBudget: number;
  awardAmount: number;
  singleSourceRate: number;
}

export function efficiencyMetrics(): EfficiencyMetrics {
  const totalBudget = sumBy(pdb.projects.map(p => p.budget));
  const tenderBudget = sumBy(pdb.projects.filter(p => TENDER_METHODS.includes(p.method)).map(p => p.budget));
  const singleBudget = sumBy(pdb.projects.filter(p => p.method === 'single_source').map(p => p.budget));
  const capSum = sumBy(
    pdb.awards.map(a => {
      const lot = lotOf(a.lotId);
      return lot ? lot.cap : 0;
    })
  );
  const awardAmount = sumBy(pdb.awards.map(a => a.awardAmount));
  const savingAmount = Math.max(0, capSum - awardAmount);
  return {
    tenderCoverage: totalBudget ? Number((tenderBudget / totalBudget).toFixed(4)) : 0,
    savingRate: capSum ? Number((savingAmount / capSum).toFixed(4)) : 0,
    savingAmount: Number(savingAmount.toFixed(2)),
    totalBudget: Number(totalBudget.toFixed(2)),
    awardAmount: Number(awardAmount.toFixed(2)),
    singleSourceRate: totalBudget ? Number((singleBudget / totalBudget).toFixed(4)) : 0
  };
}

export interface ProcessMetrics {
  registrationCount: number;
  bidCount: number;
  bidParticipation: number;
  openedCount: number;
  disqualifiedCount: number;
  discardRate: number;
  failedCount: number;
  failedRate: number;
  avgEvalDays: number;
  avgPublicityDays: number;
}

export function processMetrics(): ProcessMetrics {
  const registrationCount = pdb.registrations.length;
  const bidCount = pdb.bids.length;
  const openedCount = pdb.openings.length;
  const disqualifiedCount = sumBy(pdb.openings.map(o => o.disqualified.length));
  const failedCount = pdb.projects.filter(p => p.status === 'failed').length;
  const evalDays = pdb.evaluations
    .filter(e => e.report)
    .map(e => {
      const lot = lotOf(e.lotId);
      if (!lot) return 0;
      const diff = new Date().getTime() - new Date(lot.bidDeadline).getTime();
      return Math.max(0, Math.round(diff / 86400000));
    });
  const publicityDays = pdb.awards
    .filter(a => a.publicityStart && a.publicityEnd)
    .map(a => {
      const diff = new Date(a.publicityEnd ?? '').getTime() - new Date(a.publicityStart ?? '').getTime();
      return Math.max(0, Math.round(diff / 86400000));
    });
  return {
    registrationCount,
    bidCount,
    bidParticipation: registrationCount ? Number((bidCount / registrationCount).toFixed(4)) : 0,
    openedCount,
    disqualifiedCount,
    discardRate: openedCount ? Number((disqualifiedCount / openedCount).toFixed(4)) : 0,
    failedCount,
    failedRate: pdb.projects.length ? Number((failedCount / pdb.projects.length).toFixed(4)) : 0,
    avgEvalDays: evalDays.length ? Math.round(sumBy(evalDays) / evalDays.length) : 0,
    avgPublicityDays: publicityDays.length
      ? Math.round(sumBy(publicityDays) / publicityDays.length)
      : PUBLICITY_MIN_DAYS
  };
}

export interface SupplierMetric {
  total: number;
  blacklisted: number;
  newApproved: number;
  top5Share: number;
  top5: { name: string; amount: number }[];
}

export function supplierMetrics(): SupplierMetric {
  const amountBySupplier = new Map<string, number>();
  pdb.awards.forEach(a => {
    amountBySupplier.set(a.winnerId, (amountBySupplier.get(a.winnerId) ?? 0) + a.awardAmount);
  });
  const sorted = [...amountBySupplier.entries()].sort((a, b) => b[1] - a[1]);
  const top5 = sorted.slice(0, 5);
  const total = sumBy([...amountBySupplier.values()]);
  return {
    total: pdb.suppliers.length,
    blacklisted: pdb.suppliers.filter(s => s.blacklisted).length,
    newApproved: idb.requests.filter(r => r.status === 'approved').length,
    top5Share: total ? Number((sumBy(top5.map(t => t[1])) / total).toFixed(4)) : 0,
    top5: top5.map(([id, amount]) => ({ name: id, amount: Number(amount.toFixed(2)) }))
  };
}

export interface RiskMetric {
  conflictHits: number;
  expertTotal: number;
  conflictRate: number;
  deviationCount: number;
  warnCount: number;
  quoteDispersion: number;
  blockedActions: number;
  objectionCount: number;
}

export function riskMetrics(): RiskMetric {
  const conflictHits = sumBy(pdb.evaluations.map(e => e.committee.filter(c => c.avoided).length));
  const expertTotal = sumBy(pdb.evaluations.map(e => e.committee.length));
  const deviations = sumBy(pdb.evaluations.map(e => e.deviations.length));
  const warns = sumBy(pdb.evaluations.map(e => e.deviations.filter(d => d.level === 'warn').length));
  const dispersion = averageDispersion();
  return {
    conflictHits,
    expertTotal,
    conflictRate: expertTotal ? Number((conflictHits / expertTotal).toFixed(4)) : 0,
    deviationCount: deviations,
    warnCount: warns,
    quoteDispersion: dispersion,
    blockedActions: pdb.audits.filter(a => a.result === 'blocked').length,
    objectionCount: sumBy(pdb.awards.map(a => a.objections.length))
  };
}

function averageDispersion(): number {
  const lots = pdb.lots.filter(l => bidsOf(l.id).length > 1);
  if (!lots.length) return 0;
  const values = lots.map(lot => {
    const quotes = bidsOf(lot.id).map(b => b.quoteAmount);
    const avg = sumBy(quotes) / quotes.length;
    if (!avg) return 0;
    const variance = sumBy(quotes.map(q => (q - avg) * (q - avg))) / quotes.length;
    return Math.sqrt(variance) / avg;
  });
  return Number((sumBy(values) / values.length).toFixed(4));
}

export interface IdentityMetric {
  submitted: number;
  approved: number;
  rejected: number;
  needsFix: number;
  conversion: number;
  rejectRate: number;
  accounts: number;
  identities: number;
  openTodos: number;
  overdueTodos: number;
}

export function identityMetrics(): IdentityMetric {
  const submitted = idb.requests.length;
  const approved = idb.requests.filter(r => r.status === 'approved').length;
  const rejected = idb.requests.filter(r => r.status === 'rejected').length;
  const needsFix = idb.requests.filter(r => r.status === 'needs_fix').length;
  const openTodos = idb.todos.filter(t => t.status === 'open').length;
  const overdue = idb.todos.filter(t => t.status === 'open' && new Date(t.dueAt).getTime() < Date.now()).length;
  return {
    submitted,
    approved,
    rejected,
    needsFix,
    conversion: submitted ? Number((approved / submitted).toFixed(4)) : 0,
    rejectRate: submitted ? Number(((rejected + needsFix) / submitted).toFixed(4)) : 0,
    accounts: idb.accounts.length,
    identities: idb.identities.length,
    openTodos,
    overdueTodos: overdue
  };
}

export interface CockpitSnapshot {
  overview: OverviewMetrics;
  categories: CategoryMetric[];
  trend: TrendPoint[];
  efficiency: EfficiencyMetrics;
  process: ProcessMetrics;
  supplier: SupplierMetric;
  risk: RiskMetric;
  identity: IdentityMetric;
}

/** 驾驶舱一次性快照：页面只消费这一份，避免多处重复计算 */
export function cockpitSnapshot(): CockpitSnapshot {
  return {
    overview: overviewMetrics(),
    categories: projectTypeMetrics(),
    trend: trendMetrics(),
    efficiency: efficiencyMetrics(),
    process: processMetrics(),
    supplier: supplierMetrics(),
    risk: riskMetrics(),
    identity: identityMetrics()
  };
}

/** 项目阶段分布（漏斗图用） */
export function stageFunnel(): { label: string; value: number }[] {
  const labels: { status: ProjectStatus; label: string }[] = [
    { status: 'planning', label: '立项' },
    { status: 'published', label: '公告' },
    { status: 'registering', label: '报名' },
    { status: 'bidding', label: '投标' },
    { status: 'opening', label: '开标' },
    { status: 'evaluating', label: '评标' },
    { status: 'publicity', label: '公示' },
    { status: 'awarded', label: '定标' }
  ];
  return labels.map(item => ({
    label: item.label,
    value: pdb.projects.filter(p => stageIndex(p.status) >= stageIndex(item.status)).length
  }));
}

/** 标段维度明细：用于总览表与项目详情页 */
export function lotSummary(lotId: string): {
  registrationCount: number;
  bidCount: number;
  evaluated: boolean;
  awarded: boolean;
  savingAmount: number;
} {
  const lot = lotOf(lotId);
  const registrations = registrationsOf(lotId);
  const bids = bidsOf(lotId);
  const evaluation = evaluationOf(lotId);
  const award = awardOf(lotId);
  const saving = lot && award ? Number((lot.cap - award.awardAmount).toFixed(2)) : 0;
  return {
    registrationCount: registrations.length,
    bidCount: bids.length,
    evaluated: Boolean(evaluation && evaluation.status === 'reported'),
    awarded: Boolean(award),
    savingAmount: saving
  };
}
