// 20261114-chenweihua：伙伴治理域数据层（分层治理 Kraljic / 周期性复审与 KYB / 敏感字段变更管控 / 退出前置检查 / 参与度健康度 / QBR 评审）。
// 依赖：vue、demo/store(pushToast)、demo/mode(demoMode)、demo/source(resourceOf)、service/api/partner。被依赖：tier/compliance/health/qbr 四个演示页。
// 约束：演示态本地乐观更新 + 可撤销；后台态走 /partner/<resource> 写接口，不静默回退假数据；金额一律 number（万元口径在页面标注）。
import { reactive } from 'vue';
import { db, pushToast } from './store';
import { bdb } from './business';
import { backendWrite } from './source';
import { idb } from './incentive';

// ============================================================
// 全域共享口径常量（页面不得再各自硬编码，避免改一处漂一片）
// ============================================================

/** Kraljic 象限分界：采购额（万元） */
export const SPEND_SPLIT = 800;
/** Kraljic 象限分界：供应风险分 */
export const RISK_SPLIT = 40;
/** 参与度活跃线：与 engagementLevelOf 的 good 阈值一致 */
export const ACTIVE_SPLIT = 62;
/** 治理健康分线：低于此值视为绩效 / 合规 / 风险存在缺口 */
export const HEALTH_SPLIT = 70;

// ============================================================
// 类型
// ============================================================

/** Kraljic 象限：利润影响 × 供应风险 */
export type Quadrant = 'strategic' | 'leverage' | 'bottleneck' | 'routine';
/** 治理强度等级：决定评审节奏、审批层级与协作深度 */
export type GovernanceLevel = 'L1' | 'L2' | 'L3' | 'L4';

export interface PartnerTier {
  id: string;
  partnerId: string;
  roleType: string;
  quadrant: Quadrant;
  tierCode: string;
  tierName: string;
  /** 年度采购额（万元），分层主轴之一 */
  spendAmount: number;
  /** 供应风险评分（0-100，越高越危险），分层主轴之二 */
  riskLevel: number;
  /** 治理强度：L1 事务化 / L2 常规 / L3 优选 / L4 战略 */
  governanceLevel: GovernanceLevel;
  /** 复审周期（月） */
  reviewCycle: number;
  /** 审批层级 */
  approvalLevel: string;
  /** 付款账期（天） */
  paymentTerm: number;
  /** 是否纳入 QBR */
  qbrEnabled: boolean;
  owner: string;
  updatedAt: string;
}

export interface TierPolicy {
  tierCode: string;
  tierName: string;
  quadrant: Quadrant;
  governanceLevel: GovernanceLevel;
  reviewCycle: number;
  approvalLevel: string;
  paymentTerm: number;
  qbrEnabled: boolean;
  rebateTier: string;
  desc: string;
}

export type ReviewStatus = 'pending' | 'in_progress' | 'done' | 'overdue';

export interface ReviewPlan {
  id: string;
  partnerId: string;
  reviewType: string;
  lastReviewDate: string;
  nextReviewDate: string;
  reviewer: string;
  status: ReviewStatus;
  /** 复审结论：pass / conditional / fail */
  result: string;
  score: number;
  notes: string;
}

export interface KybCheck {
  id: string;
  partnerId: string;
  checkType: string;
  result: 'pass' | 'fail' | 'pending';
  checkedAt: string;
  detail: string;
}

export type SensitiveFieldType = 'bank_account' | 'tax_no' | 'payee_name';
export type SensitiveChangeStatus = 'pending' | 'approved' | 'cooling' | 'rejected' | 'effective';

export interface SensitiveChange {
  id: string;
  partnerId: string;
  fieldType: SensitiveFieldType;
  oldValue: string;
  newValue: string;
  reason: string;
  submitter: string;
  submitTime: string;
  status: SensitiveChangeStatus;
  approver: string;
  approveTime: string;
  /** 双人复核：提交人 ≠ 审批人 */
  dualConfirmed: boolean;
  /** 是否已通知旧联系人 */
  notifyOldContact: boolean;
  /** 冷静期（小时），期满后生效 */
  coolingHours: number;
  effectAt: string;
}

export interface ExitCheckItem {
  code: string;
  label: string;
  /** 阻塞退出：存在未清事项时为 true */
  blocked: boolean;
  detail: string;
}

export interface EngagementMetric {
  id: string;
  partnerId: string;
  period: string;
  loginDays: number;
  profileCompleteness: number;
  trainingCompletion: number;
  assetDownload: number;
  responseHours: number;
  /** 参与度总分（0-100） */
  activeScore: number;
  /** 健康度等级：excellent / good / watch / risk */
  level: 'excellent' | 'good' | 'watch' | 'risk';
}

export interface QbrItem {
  id: string;
  title: string;
  category: string;
  owner: string;
  due: string;
  status: 'open' | 'doing' | 'done' | 'closed';
  conclusion: string;
}

export interface QbrReview {
  id: string;
  partnerId: string;
  period: string;
  reviewDate: string;
  attendees: string;
  /** 综合得分（0-100） */
  score: number;
  status: 'draft' | 'published' | 'archived';
  summary: string;
  items: QbrItem[];
}

// ============================================================
// 字典与常量
// ============================================================

export const quadrantLabel: Record<Quadrant, string> = {
  strategic: '战略伙伴',
  leverage: '优选杠杆',
  bottleneck: '瓶颈保障',
  routine: '常规事务'
};

export const quadrantDesc: Record<Quadrant, string> = {
  strategic: '高采购额 + 高供应风险：联合路线图、高层发起人、季度业务评审',
  leverage: '高采购额 + 低供应风险：竞争性议价、年度评审、价格对标',
  bottleneck: '低采购额 + 高供应风险：供应保障、替代货源、库存缓冲',
  routine: '低采购额 + 低供应风险：标准 PO、自动对账、最小管理投入'
};

export const governanceLevelLabel: Record<GovernanceLevel, string> = {
  L1: 'L1 事务化',
  L2: 'L2 常规',
  L3: 'L3 优选',
  L4: 'L4 战略'
};

export const sensitiveFieldLabel: Record<SensitiveFieldType, string> = {
  bank_account: '银行账号',
  tax_no: '纳税人识别号',
  payee_name: '收款主体名称'
};

export const sensitiveStatusLabel: Record<SensitiveChangeStatus, string> = {
  pending: '待复核',
  approved: '已批准',
  cooling: '冷静期中',
  rejected: '已驳回',
  effective: '已生效'
};

export const reviewTypeLabel: Record<string, string> = {
  annual: '年度复审',
  quarterly: '季度复审',
  qualification: '资质复审',
  risk: '风险专项复审',
  kyb: '工商信息核验'
};

export const reviewStatusLabel: Record<ReviewStatus, string> = {
  pending: '待复审',
  in_progress: '复审中',
  done: '已完成',
  overdue: '已逾期'
};

export const engagementLevelLabel: Record<EngagementMetric['level'], string> = {
  excellent: '优秀',
  good: '良好',
  watch: '关注',
  risk: '风险'
};

/** 参与度总分 → 健康度等级（阈值与页面健康度看板共用，避免两处口径漂移） */
export function engagementLevelOf(score: number): EngagementMetric['level'] {
  if (score >= 80) return 'excellent';
  if (score >= 62) return 'good';
  if (score >= 45) return 'watch';
  return 'risk';
}

export const kybCheckTypeLabel: Record<string, string> = {
  business_status: '工商存续',
  abnormal_operation: '经营异常',
  judicial: '司法失信',
  equity_penetration: '股权穿透',
  litigation: '涉诉信息'
};

export const tierPolicySeed: TierPolicy[] = [
  {
    tierCode: 'T1',
    tierName: '战略伙伴',
    quadrant: 'strategic',
    governanceLevel: 'L4',
    reviewCycle: 3,
    approvalLevel: '总监 + 总经理',
    paymentTerm: 60,
    qbrEnabled: true,
    rebateTier: '金牌',
    desc: '年度采购额 ≥ 2000 万且风险分 ≥ 40；QBR 季度评审、双人复核付款'
  },
  {
    tierCode: 'T2',
    tierName: '优选伙伴',
    quadrant: 'leverage',
    governanceLevel: 'L3',
    reviewCycle: 6,
    approvalLevel: '总监',
    paymentTerm: 45,
    qbrEnabled: true,
    rebateTier: '银牌',
    desc: '年度采购额 ≥ 800 万；年度评审 + 价格对标 + 联合降本项目'
  },
  {
    tierCode: 'T3',
    tierName: '常规伙伴',
    quadrant: 'routine',
    governanceLevel: 'L2',
    reviewCycle: 12,
    approvalLevel: '经理',
    paymentTerm: 30,
    qbrEnabled: false,
    rebateTier: '普通',
    desc: '一般供应商；标准 PO + 自动对账 + 月度绩效取数'
  },
  {
    tierCode: 'T4',
    tierName: '保障观察',
    quadrant: 'bottleneck',
    governanceLevel: 'L2',
    reviewCycle: 6,
    approvalLevel: '总监',
    paymentTerm: 30,
    qbrEnabled: false,
    rebateTier: '观察',
    desc: '采购额不高但断供影响大；优先替代货源，暂停新订单'
  }
];

// ============================================================
// 种子数据
// ============================================================

function pad(n: number, len = 3): string {
  return String(n).padStart(len, '0');
}
function dateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
/** 依据采购额与风险分按 Kraljic 判定象限（阈值与 tierPolicySeed 描述一致） */
export function quadrantOf(spend: number, risk: number): Quadrant {
  const highSpend = spend >= 800;
  const highRisk = risk >= 40;
  if (highSpend && highRisk) return 'strategic';
  if (highSpend && !highRisk) return 'leverage';
  if (!highSpend && highRisk) return 'bottleneck';
  return 'routine';
}
export function policyOf(quadrant: Quadrant): TierPolicy {
  return tierPolicySeed.find(p => p.quadrant === quadrant) ?? tierPolicySeed[2];
}

const tierRaw: {
  pid: string;
  role: string;
  spend: number;
  risk: number;
  owner: string;
}[] = [
  { pid: 'p001', role: 'supplier', spend: 4860, risk: 58, owner: '采购部·周敏' },
  { pid: 'p003', role: 'supplier', spend: 2140, risk: 46, owner: '采购部·周敏' },
  { pid: 'p011', role: 'supplier', spend: 1880, risk: 22, owner: '采购部·林川' },
  { pid: 'p012', role: 'supplier', spend: 1520, risk: 18, owner: '采购部·林川' },
  { pid: 'p013', role: 'supplier', spend: 980, risk: 64, owner: '采购部·林川' },
  { pid: 'p018', role: 'supplier', spend: 760, risk: 26, owner: '工程部·赵宇' },
  { pid: 'p006', role: 'supplier', spend: 420, risk: 15, owner: '采购部·林川' },
  { pid: 'p019', role: 'supplier', spend: 260, risk: 12, owner: '采购部·林川' },
  { pid: 'p007', role: 'dealer', spend: 1320, risk: 30, owner: '渠道部·孙涛' },
  { pid: 'p008', role: 'dealer', spend: 2450, risk: 52, owner: '渠道部·孙涛' },
  { pid: 'p010', role: 'dealer', spend: 640, risk: 20, owner: '渠道部·吴迪' },
  { pid: 'p024', role: 'dealer', spend: 380, risk: 24, owner: '渠道部·吴迪' },
  { pid: 'p009', role: 'agent', spend: 520, risk: 28, owner: '渠道部·吴迪' },
  { pid: 'p004', role: 'service', spend: 890, risk: 22, owner: '行政部·钱进' },
  { pid: 'p016', role: 'outsourcer', spend: 1120, risk: 38, owner: '行政部·钱进' },
  { pid: 'p017', role: 'isv', spend: 460, risk: 14, owner: '数字部·郑楠' }
];

export const tierSeed: PartnerTier[] = tierRaw.map((r, i) => {
  const quadrant = quadrantOf(r.spend, r.risk);
  const policy = policyOf(quadrant);
  return {
    id: `tier${pad(i + 1)}`,
    partnerId: r.pid,
    roleType: r.role,
    quadrant,
    tierCode: policy.tierCode,
    tierName: policy.tierName,
    spendAmount: r.spend,
    riskLevel: r.risk,
    governanceLevel: policy.governanceLevel,
    reviewCycle: policy.reviewCycle,
    approvalLevel: policy.approvalLevel,
    paymentTerm: policy.paymentTerm,
    qbrEnabled: policy.qbrEnabled,
    owner: r.owner,
    updatedAt: dateOffset(-(i % 20))
  };
});

export const reviewSeed: ReviewPlan[] = tierRaw.slice(0, 12).map((r, i) => {
  const status = reviewStatusOf(i);
  const quadrant = quadrantOf(r.spend, r.risk);
  const policy = policyOf(quadrant);
  const done = status === 'done';
  return {
    id: `rev${pad(i + 1)}`,
    partnerId: r.pid,
    reviewType: reviewTypeOf(i),
    lastReviewDate: dateOffset(-(180 + i * 7)),
    nextReviewDate: dateOffset(done ? policy.reviewCycle * 30 : -(6 + i)),
    reviewer: policy.approvalLevel === '总监 + 总经理' ? '总经理·黄立' : '总监·何静',
    status,
    result: done ? reviewResultOf(i) : '',
    score: done ? 72 + ((i * 7) % 26) : 0,
    notes: done ? '质量与交付达标，价格仍有优化空间' : ''
  };
});

/** 复审状态分布：留出逾期样本，便于演示逾期预警 */
function reviewStatusOf(i: number): ReviewStatus {
  if (i % 5 === 0) return 'overdue';
  if (i % 3 === 0) return 'in_progress';
  if (i % 2 === 0) return 'done';
  return 'pending';
}
function reviewTypeOf(i: number): string {
  if (i % 4 === 3) return 'qualification';
  if (i % 4 === 2) return 'risk';
  return 'annual';
}
function reviewResultOf(i: number): string {
  return i % 6 === 0 ? 'conditional' : 'pass';
}
/** QBR 发布状态分布：留出草稿样本，便于演示「发布后才同步门户」 */
function qbrStatusOf(i: number): QbrReview['status'] {
  if (i === 0) return 'published';
  if (i === 1) return 'draft';
  return 'archived';
}

export const kybSeed: KybCheck[] = tierRaw.slice(0, 10).flatMap((r, i) => {
  const types = ['business_status', 'abnormal_operation', 'judicial', 'equity_penetration'];
  return types.map((t, j) => ({
    id: `kyb${pad(i + 1)}${pad(j + 1, 2)}`,
    partnerId: r.pid,
    checkType: t,
    result: kybResultOf(i, j),
    checkedAt: dateOffset(-(i * 3 + j)),
    detail: kybDetailOf(i, j)
  }));
});

/** 核验结果分布：留出失败与待重试样本，便于演示异常闭环 */
function kybResultOf(i: number, j: number): KybCheck['result'] {
  if ((i + j) % 7 === 0) return 'fail';
  if ((i + j) % 5 === 0) return 'pending';
  return 'pass';
}
function kybDetailOf(i: number, j: number): string {
  if ((i + j) % 7 === 0) return '命中经营异常名录，需人工核实并限制新增订单';
  if ((i + j) % 5 === 0) return '外部数据源未返回结果，待重试';
  return '核验通过';
}

export const sensitiveSeed: SensitiveChange[] = [
  {
    id: 'sc001',
    partnerId: 'p001',
    fieldType: 'bank_account',
    oldValue: '6222 **** **** 3810',
    newValue: '6222 **** **** 9027',
    reason: '供应商更换收款账户，已收到加盖公章的账户变更函',
    submitter: '采购部·周敏',
    submitTime: dateOffset(-2),
    status: 'pending',
    approver: '',
    approveTime: '',
    dualConfirmed: false,
    notifyOldContact: false,
    coolingHours: 24,
    effectAt: ''
  },
  {
    id: 'sc002',
    partnerId: 'p008',
    fieldType: 'tax_no',
    oldValue: '9131 **** **** 22KL',
    newValue: '9131 **** **** 55XP',
    reason: '税务迁移，税号变更',
    submitter: '渠道部·孙涛',
    submitTime: dateOffset(-8),
    status: 'effective',
    approver: '财务总监·柳青',
    approveTime: dateOffset(-7),
    dualConfirmed: true,
    notifyOldContact: true,
    coolingHours: 24,
    effectAt: dateOffset(-6)
  },
  {
    id: 'sc003',
    partnerId: 'p011',
    fieldType: 'payee_name',
    oldValue: '瑞泽生物医药有限公司',
    newValue: '瑞泽生物医药（上海）有限公司',
    reason: '集团内主体重组，收款主体变更',
    submitter: '采购部·林川',
    submitTime: dateOffset(-15),
    status: 'effective',
    approver: '财务总监·柳青',
    approveTime: dateOffset(-14),
    dualConfirmed: true,
    notifyOldContact: true,
    coolingHours: 48,
    effectAt: dateOffset(-12)
  },
  {
    id: 'sc004',
    partnerId: 'p021',
    fieldType: 'bank_account',
    oldValue: '6217 **** **** 0044',
    newValue: '6217 **** **** 9911',
    reason: '临时申请变更（未附变更函）',
    submitter: '渠道部·吴迪',
    submitTime: dateOffset(-1),
    status: 'rejected',
    approver: '合规经理·谭静',
    approveTime: dateOffset(-1),
    dualConfirmed: false,
    notifyOldContact: false,
    coolingHours: 24,
    effectAt: ''
  }
];

export const engagementSeed: EngagementMetric[] = tierRaw.slice(0, 16).map((r, i) => {
  const loginDays = 2 + ((i * 5) % 26);
  const profileCompleteness = 40 + ((i * 13) % 60);
  const trainingCompletion = 30 + ((i * 17) % 70);
  const assetDownload = 4 + ((i * 11) % 40);
  const responseHours = 4 + ((i * 7) % 40);
  const activeScore = Math.min(
    100,
    Math.round(
      loginDays * 1.6 +
        profileCompleteness * 0.2 +
        trainingCompletion * 0.25 +
        assetDownload * 0.2 -
        responseHours * 0.15
    )
  );
  return {
    id: `eng${pad(i + 1)}`,
    partnerId: r.pid,
    period: '2026-Q3',
    loginDays,
    profileCompleteness,
    trainingCompletion,
    assetDownload,
    responseHours,
    activeScore,
    level: engagementLevelOf(activeScore)
  };
});

export const qbrSeed: QbrReview[] = tierSeed
  .filter(t => t.qbrEnabled)
  .slice(0, 5)
  .map((t, i) => ({
    id: `qbr${pad(i + 1)}`,
    partnerId: t.partnerId,
    period: '2026-Q3',
    reviewDate: dateOffset(-(i * 12 + 3)),
    attendees: `${t.owner}、总监·何静、对方负责人`,
    score: 74 + ((i * 6) % 22),
    status: qbrStatusOf(i),
    summary: '交付与质量达标，协同预测能力不足；双方同意推进联合产能规划',
    items: [
      {
        id: `qi${pad(i + 1)}01`,
        title: '交付准时率提升至 96%',
        category: '交付',
        owner: '对方生产经理',
        due: dateOffset(30 + i * 5),
        status: (i === 0 ? 'doing' : 'open') as QbrItem['status'],
        conclusion: ''
      },
      {
        id: `qi${pad(i + 1)}02`,
        title: '二季度降价目标落地',
        category: '成本',
        owner: t.owner,
        due: dateOffset(15 + i),
        status: 'done' as QbrItem['status'],
        conclusion: '已完成年度框架协议价格下调 3.2%'
      },
      {
        id: `qi${pad(i + 1)}03`,
        title: '联合产能预测月度滚动机制',
        category: '协同',
        owner: '对方销售总监',
        due: dateOffset(60),
        status: 'open' as QbrItem['status'],
        conclusion: ''
      }
    ]
  }));

// ============================================================
// 状态与动作
// ============================================================

export const gdb = reactive({
  tiers: tierSeed.map(t => ({ ...t })) as PartnerTier[],
  reviews: reviewSeed.map(r => ({ ...r })) as ReviewPlan[],
  kyb: kybSeed.map(k => ({ ...k })) as KybCheck[],
  sensitive: sensitiveSeed.map(s => ({ ...s })) as SensitiveChange[],
  engagement: engagementSeed.map(e => ({ ...e })) as EngagementMetric[],
  qbrs: qbrSeed.map(q => ({ ...q, items: q.items.map(i => ({ ...i })) })) as QbrReview[]
});

export const governanceSeedSnapshot = {
  tiers: tierSeed,
  reviews: reviewSeed,
  kyb: kybSeed,
  sensitive: sensitiveSeed,
  engagement: engagementSeed,
  qbrs: qbrSeed
};

export function resetGovernance(): void {
  gdb.tiers = governanceSeedSnapshot.tiers.map(t => ({ ...t }));
  gdb.reviews = governanceSeedSnapshot.reviews.map(r => ({ ...r }));
  gdb.kyb = governanceSeedSnapshot.kyb.map(k => ({ ...k }));
  gdb.sensitive = governanceSeedSnapshot.sensitive.map(s => ({ ...s }));
  gdb.engagement = governanceSeedSnapshot.engagement.map(e => ({ ...e }));
  gdb.qbrs = governanceSeedSnapshot.qbrs.map(q => ({ ...q, items: q.items.map(i => ({ ...i })) }));
}

let seq = 7000;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}

/** 后台写路由：返回 true 表示已由后台处理（或已被拦截），调用方不再改本地状态 */
async function bw(rows: any[], op: 'create' | 'update' | 'remove', payload?: any): Promise<boolean> {
  return backendWrite(rows, op, payload);
}

/** 调整分层：按象限重算政策字段（治理强度 / 复审周期 / 审批层级 / 账期） */
export async function updateTier(id: string, patch: Partial<PartnerTier>): Promise<void> {
  const t = gdb.tiers.find(x => x.id === id);
  if (!t) return;
  if (await bw(gdb.tiers, 'update', { ...t, ...patch })) return;
  const snapshot = { ...t };
  Object.assign(t, patch);
  if (patch.quadrant) {
    const policy = policyOf(patch.quadrant);
    t.tierCode = policy.tierCode;
    t.tierName = policy.tierName;
    t.governanceLevel = policy.governanceLevel;
    t.reviewCycle = policy.reviewCycle;
    t.approvalLevel = policy.approvalLevel;
    t.paymentTerm = policy.paymentTerm;
    t.qbrEnabled = policy.qbrEnabled;
  }
  t.updatedAt = new Date().toISOString().slice(0, 10);
  pushToast('success', `「${t.tierName}」分层已更新`, () => {
    Object.assign(t, snapshot);
    pushToast('info', '已恢复分层');
  });
}

/** 提交复审并落结论 */
export async function completeReview(
  id: string,
  outcome: { result: string; score: number; notes: string }
): Promise<void> {
  const r = gdb.reviews.find(x => x.id === id);
  if (!r) return;
  if (await bw(gdb.reviews, 'update', { ...r, status: 'done', ...outcome })) return;
  r.status = 'done';
  r.result = outcome.result;
  r.score = outcome.score;
  r.notes = outcome.notes;
  r.lastReviewDate = new Date().toISOString().slice(0, 10);
  r.nextReviewDate = dateOffset(30);
  pushToast('success', '复审结论已保存');
}

/** 敏感字段变更审批：双人复核 + 冷静期 → 生效。校验下沉到数据层，页面绕过也拦得住 */
export async function approveSensitive(id: string, approver: string): Promise<void> {
  const s = gdb.sensitive.find(x => x.id === id);
  if (!s) return;
  if (!approver.trim()) {
    pushToast('warning', '请填写审批人');
    return;
  }
  if (approver.trim() === s.submitter) {
    pushToast('error', '审批人不得与提交人相同（双人复核要求）');
    return;
  }
  if (s.status !== 'pending') {
    pushToast('warning', '该变更已处理，无需重复审批');
    return;
  }
  if (
    await bw(gdb.sensitive, 'update', {
      ...s,
      status: 'cooling',
      approver,
      approveTime: new Date().toISOString().slice(0, 10)
    })
  )
    return;
  s.status = 'cooling';
  s.approver = approver;
  s.approveTime = new Date().toISOString().slice(0, 10);
  s.dualConfirmed = true;
  s.notifyOldContact = true;
  const eff = new Date();
  eff.setHours(eff.getHours() + s.coolingHours);
  s.effectAt = eff.toISOString().slice(0, 16).replace('T', ' ');
  pushToast('success', `已通过并进入 ${s.coolingHours} 小时冷静期，届时生效`);
}

export async function rejectSensitive(id: string, approver: string, reason: string): Promise<void> {
  const s = gdb.sensitive.find(x => x.id === id);
  if (!s) return;
  if (
    await bw(gdb.sensitive, 'update', {
      ...s,
      status: 'rejected',
      approver,
      approveTime: new Date().toISOString().slice(0, 10)
    })
  )
    return;
  s.status = 'rejected';
  s.approver = approver;
  s.approveTime = new Date().toISOString().slice(0, 10);
  s.notifyOldContact = true;
  pushToast('warning', `已驳回：${reason}`);
}

export async function addSensitive(
  input: Omit<SensitiveChange, 'id' | 'status' | 'approver' | 'approveTime'>
): Promise<void> {
  const entity: SensitiveChange = {
    ...input,
    id: nextId('sc'),
    status: 'pending',
    approver: '',
    approveTime: ''
  };
  if (await bw(gdb.sensitive, 'create', entity)) return;
  gdb.sensitive.unshift(entity);
  pushToast('success', '变更申请已提交，等待双人复核');
}

/** 未闭环 QBR 改进项（open + doing 都要算未闭环，清单 / 页面 / 侧边栏徽标共用同一口径） */
export function unclosedQbrItems(partnerId?: string): QbrItem[] {
  return gdb.qbrs
    .filter(q => !partnerId || q.partnerId === partnerId)
    .flatMap(q => q.items)
    .filter(i => i.status === 'open' || i.status === 'doing');
}

// ============================================================
// 健康度口径（页面与侧边栏徽标共用，避免两处各算一套）
// ============================================================

/** 角色等级 → 绩效分（A 战略 95 … E 淘汰预警 35） */
const GRADE_SCORE: Record<string, number> = { A: 95, B: 85, C: 70, D: 55, E: 35 };

export interface HealthRow {
  id: string;
  partnerId: string;
  partnerName: string;
  period: string;
  loginDays: number;
  profileCompleteness: number;
  trainingCompletion: number;
  assetDownload: number;
  responseHours: number;
  activeScore: number;
  /** 数据层参与度等级（活跃轴判定） */
  level: EngagementMetric['level'];
  /** 四象限健康等级（看板与指标卡口径） */
  quadrant: EngagementMetric['level'];
  healthScore: number;
  perfGrade: string;
  issues: string[];
}

function clampScore(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

/** 绩效：伙伴在其主要角色上的等级分 */
function perfOf(partnerId: string): { score: number; grade: string } {
  const p = db.partners.find(x => x.id === partnerId);
  if (!p) return { score: 0, grade: '—' };
  const tier = gdb.tiers.find(t => t.partnerId === partnerId);
  const role = (tier ? p.roles.find(r => r.type === tier.roleType) : undefined) ?? p.roles[0];
  const grade = role?.grade ?? 'C';
  return { score: GRADE_SCORE[grade] ?? GRADE_SCORE.C, grade };
}

/** 合规健康：资质失效 / 复审逾期 / 敏感变更待复核都会扣分 */
function complianceOf(partnerId: string): { score: number; issues: string[] } {
  let score = 100;
  const issues: string[] = [];
  const quals = db.qualifications.filter(q => q.partnerId === partnerId);
  const invalid = quals.filter(q => q.status === 'expired' || q.status === 'revoked');
  const expiring = quals.filter(q => q.status === 'expiring');
  if (invalid.length) {
    score -= invalid.length * 20;
    issues.push(`${invalid.length} 项资质失效/吊销`);
  }
  if (expiring.length) {
    score -= expiring.length * 8;
    issues.push(`${expiring.length} 项资质临期`);
  }
  const overdue = gdb.reviews.filter(r => r.partnerId === partnerId && r.status === 'overdue');
  if (overdue.length) {
    score -= overdue.length * 20;
    issues.push(`${overdue.length} 项复审逾期`);
  }
  const pending = gdb.sensitive.filter(s => s.partnerId === partnerId && s.status === 'pending');
  if (pending.length) {
    score -= pending.length * 15;
    issues.push(`${pending.length} 条敏感变更待复核`);
  }
  return { score: clampScore(score), issues };
}

/** 风险扣分：KYB 不通过 + 黑名单/冻结 + 分层风险分 */
function riskOf(partnerId: string): { penalty: number; issues: string[] } {
  let penalty = 0;
  const issues: string[] = [];
  const p = db.partners.find(x => x.id === partnerId);
  const fails = gdb.kyb.filter(k => k.partnerId === partnerId && k.result === 'fail');
  if (fails.length) {
    penalty += fails.length * 20;
    issues.push(`${fails.length} 项 KYB 核验不通过`);
  }
  if (p?.status === 'blacklisted') {
    penalty += 40;
    issues.push('已在黑名单');
  } else if (p?.status === 'frozen') {
    penalty += 20;
    issues.push('伙伴已冻结');
  }
  const tier = gdb.tiers.find(t => t.partnerId === partnerId);
  if (tier) penalty += tier.riskLevel * 0.3;
  return { penalty: Math.min(100, penalty), issues };
}

/** 四象限归属：活跃轴（数据层参与度等级） × 治理健康轴（绩效 / 合规 / 风险合成） */
export function healthQuadrantOf(level: EngagementMetric['level'], healthScore: number): EngagementMetric['level'] {
  const active = level === 'excellent' || level === 'good';
  const healthy = healthScore >= HEALTH_SPLIT;
  if (active && healthy) return 'excellent';
  if (active) return 'watch';
  return healthy ? 'good' : 'risk';
}

/**
 * 健康度明细行：页面与侧边栏徽标共用同一份计算结果，
 * 避免出现「页面风险数」与「徽标风险数」两个口径。
 */
export function buildHealthRows(): HealthRow[] {
  return gdb.engagement.map(e => {
    const perf = perfOf(e.partnerId);
    const compliance = complianceOf(e.partnerId);
    const risk = riskOf(e.partnerId);
    const healthScore = clampScore(0.5 * perf.score + 0.5 * compliance.score - risk.penalty);
    return {
      id: e.id,
      partnerId: e.partnerId,
      partnerName: db.partners.find(p => p.id === e.partnerId)?.shortName ?? e.partnerId,
      period: e.period,
      loginDays: e.loginDays,
      profileCompleteness: e.profileCompleteness,
      trainingCompletion: e.trainingCompletion,
      assetDownload: e.assetDownload,
      responseHours: e.responseHours,
      activeScore: e.activeScore,
      level: e.level,
      quadrant: healthQuadrantOf(e.level, healthScore),
      healthScore,
      perfGrade: perf.grade,
      issues: [...compliance.issues, ...risk.issues]
    };
  });
}

/** 各健康等级计数，供指标卡与侧边栏徽标共用 */
export function healthCounts(): Record<EngagementMetric['level'], number> {
  const rows = buildHealthRows();
  return {
    excellent: rows.filter(r => r.quadrant === 'excellent').length,
    good: rows.filter(r => r.quadrant === 'good').length,
    watch: rows.filter(r => r.quadrant === 'watch').length,
    risk: rows.filter(r => r.quadrant === 'risk').length
  };
}

// ============================================================
// 敏感值脱敏（展示默认掩码，明文查看走权限位）
// ============================================================

/** 敏感值脱敏：保留首尾各 4 位，中间以 * 代替；过短值整体掩码 */
export function maskSensitiveValue(value: string): string {
  const v = (value ?? '').trim();
  if (!v) return '';
  if (v.length <= 8) return '*'.repeat(v.length);
  return `${v.slice(0, 4)} ${'*'.repeat(Math.max(4, v.length - 8))} ${v.slice(-4)}`;
}

/** KYB 重筛 / 人工闭环：让不通过的核验项有解除阻塞的入口 */
export async function recheckKyb(id: string, result: KybCheck['result'], detail: string): Promise<void> {
  const k = gdb.kyb.find(x => x.id === id);
  if (!k) return;
  if (await bw(gdb.kyb, 'update', { ...k, result, detail, checkedAt: new Date().toISOString().slice(0, 10) })) return;
  k.result = result;
  k.detail = detail;
  k.checkedAt = new Date().toISOString().slice(0, 10);
  pushToast('success', result === 'pass' ? '核验已闭环通过' : '核验结论已更新');
}

/** 在途未交付采购订单（取自采购订单数据源，按伙伴简称关联） */
function inTransitOrders(partnerId: string): { poNo: string; amount: number; deliveryDate: string }[] {
  const short = db.partners.find(p => p.id === partnerId)?.shortName;
  if (!short) return [];
  const today = new Date().toISOString().slice(0, 10);
  return bdb.purchaseOrders
    .filter(
      o => o.supplier === short && ['pending', 'confirmed', 'partial'].includes(o.status) && o.deliveryDate >= today
    )
    .map(o => ({ poNo: o.poNo, amount: o.amount / 10000, deliveryDate: o.deliveryDate }));
}

/** 未结发票与未付付款计划（取自发票 / 付款数据源，按伙伴简称关联） */
function openInvoices(partnerId: string): { invNo: string; amount: number }[] {
  const short = db.partners.find(p => p.id === partnerId)?.shortName;
  if (!short) return [];
  return bdb.invoices
    .filter(i => i.supplier === short && i.status !== 'matched')
    .map(i => ({ invNo: i.invNo, amount: i.amount / 10000 }));
}

function openPayments(partnerId: string): { payNo: string; amount: number }[] {
  const short = db.partners.find(p => p.id === partnerId)?.shortName;
  if (!short) return [];
  return bdb.payments
    .filter(p => p.supplier === short && p.status !== 'paid')
    .map(p => ({ payNo: p.payNo, amount: p.amount / 10000 }));
}

/** 退出前置检查清单：任一阻塞项未清零则不可退出。各项必须取真实数据，禁止硬编码放行 */
export function exitChecklist(partnerId: string): ExitCheckItem[] {
  const pendingSensitive = gdb.sensitive.filter(s => s.partnerId === partnerId && s.status === 'pending').length;
  const overdueReview = gdb.reviews.filter(r => r.partnerId === partnerId && r.status === 'overdue').length;
  const openQbr = unclosedQbrItems(partnerId).length;
  const badKyb = gdb.kyb.filter(k => k.partnerId === partnerId && k.result === 'fail').length;
  // 未兑付激励：已计提 / 伙伴已确认 尚未付款抵扣；价格保护已批准未兑付
  const openAccruals = idb.accruals.filter(
    a => a.partnerId === partnerId && (a.payoutStatus === 'accrued' || a.payoutStatus === 'confirmed')
  );
  const openAccrualAmount = openAccruals.reduce((s, a) => s + a.accrualAmount, 0);
  const openProtection = idb.protections.filter(
    p => p.partnerId === partnerId && (p.status === 'approved' || p.status === 'submitted')
  );
  const openProtectionAmount = openProtection.reduce((s, p) => s + p.diffAmount, 0);
  const transit = inTransitOrders(partnerId);
  const transitAmount = transit.reduce((s, o) => s + o.amount, 0);
  const invoices = openInvoices(partnerId);
  const payments = openPayments(partnerId);
  const invoiceAmount = invoices.reduce((s, i) => s + i.amount, 0) + payments.reduce((s, p) => s + p.amount, 0);
  return [
    {
      code: 'order',
      label: '在途采购订单',
      blocked: transit.length > 0,
      detail:
        transit.length > 0
          ? `${transit.length} 笔在途未交付订单，合计 ${transitAmount.toFixed(2)} 万（${transit.map(o => o.poNo).join('、')}）`
          : '无在途未交付订单'
    },
    {
      code: 'invoice',
      label: '未结发票与付款计划',
      blocked: invoices.length > 0 || payments.length > 0,
      detail:
        invoices.length > 0 || payments.length > 0
          ? `未结发票 ${invoices.length} 笔、未付付款计划 ${payments.length} 笔，合计 ${invoiceAmount.toFixed(2)} 万`
          : '发票与付款计划均已结清'
    },
    {
      code: 'incentive',
      label: '未核销返利 / MDF 余额',
      blocked: openAccrualAmount > 0 || openProtectionAmount > 0,
      detail:
        openAccrualAmount > 0 || openProtectionAmount > 0
          ? `未兑付激励 ${openAccrualAmount.toFixed(2)} 万（含价格保护 ${openProtectionAmount.toFixed(2)} 万），共 ${openAccruals.length + openProtection.length} 笔待结清`
          : '激励台账无未兑现余额'
    },
    {
      code: 'sensitive',
      label: '敏感信息变更复核',
      blocked: pendingSensitive > 0,
      detail: pendingSensitive > 0 ? `存在 ${pendingSensitive} 条待复核的账户/税号变更` : '无待复核变更'
    },
    {
      code: 'review',
      label: '复审完成情况',
      blocked: overdueReview > 0,
      detail: overdueReview > 0 ? `存在 ${overdueReview} 项逾期复审` : '复审均已完成'
    },
    {
      code: 'kyb',
      label: '外部核验风险',
      blocked: badKyb > 0,
      detail: badKyb > 0 ? '存在未闭环的工商/司法核验异常（可在核验面板重筛闭环）' : '核验无异常'
    },
    {
      code: 'qbr',
      label: 'QBR 改进项闭环',
      blocked: openQbr > 0,
      detail: openQbr > 0 ? `存在 ${openQbr} 项未闭环改进项` : '改进项均已闭环'
    }
  ];
}

export async function addQbr(input: Omit<QbrReview, 'id' | 'status' | 'items'>): Promise<void> {
  const entity: QbrReview = { ...input, id: nextId('qbr'), status: 'draft', items: [] };
  if (await bw(gdb.qbrs, 'create', entity)) return;
  gdb.qbrs.unshift(entity);
  pushToast('success', 'QBR 评审已创建');
}

export async function saveQbrItem(qbrId: string, item: QbrItem): Promise<void> {
  const q = gdb.qbrs.find(x => x.id === qbrId);
  if (!q) return;
  if (await bw(gdb.qbrs, 'update', { ...q })) return;
  const idx = q.items.findIndex(i => i.id === item.id);
  if (idx >= 0) q.items[idx] = item;
  else q.items.push(item);
  pushToast('success', '改进项已保存');
}

export async function publishQbr(id: string): Promise<void> {
  const q = gdb.qbrs.find(x => x.id === id);
  if (!q) return;
  if (await bw(gdb.qbrs, 'update', { ...q, status: 'published' })) return;
  q.status = 'published';
  pushToast('success', 'QBR 已发布并同步伙伴门户');
}

export async function saveEngagement(id: string, patch: Partial<EngagementMetric>): Promise<void> {
  const e = gdb.engagement.find(x => x.id === id);
  if (!e) return;
  if (await bw(gdb.engagement, 'update', { ...e, ...patch })) return;
  Object.assign(e, patch);
  pushToast('success', '参与度指标已更新');
}
