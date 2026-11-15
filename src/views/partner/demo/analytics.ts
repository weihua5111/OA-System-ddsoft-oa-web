// 20261115-chenweihua：伙伴 360 深度分析数据层（规格书 ERM-D1 + M8.7 单一来源集中度预警）。
// 依赖：demo/store（db 主档）、demo/performance（绩效记分卡）、demo/finance（财务健康度）、demo/audit（KYB 结论）。
// 被依赖：analytics.vue、components/PvAnalytics*.vue、cockpit.vue。
// 约束：
//   1) RFM 分层/贡献毛利/风险/关系强度的判定阈值只在本文定义，页面只读结论；
//   2) 比率类返回 0–1，页面负责 ×100 格式化；金额单位万元；
//   3) M8.7 集中度＝按角色口径的采购额占比，单一伙伴超阈值即预警（防低价供应商爆雷）；
//   4) 关系历程时间线从既有流水域聚合，不另造一套事件流。
import { reactive } from 'vue';
import { db } from './store';
import { financeHealthOf } from './finance';
import { gdb, healthCounts } from './governance';
import { pdb, scorecardTotal } from './performance';

// ============================================================
// 阈值（口径单一来源）
// ============================================================

/** RFM 分层阈值：R/F/M 三轴各自的「高」界 */
export const RFM_HIGH_THRESHOLD = 0.7;
/** RFM 分层阈值：「低」界，低于即判低 */
export const RFM_LOW_THRESHOLD = 0.3;
/** 集中度预警线：单一伙伴占比超过该值即预警（0–1） */
export const CONCENTRATION_ALERT = 0.3;
/** 集中度严重线：超过该值即严重预警 */
export const CONCENTRATION_CRITICAL = 0.4;
/** 贡献度分层阈值：贡献额占前 N 名之和的比例达到该值即视为核心伙伴 */
export const CONTRIBUTION_CORE = 0.8;
/** 关系强度分档：高 */
export const STRENGTH_HIGH = 80;
/** 关系强度分档：中 */
export const STRENGTH_MEDIUM = 60;

// ============================================================
// 类型
// ============================================================

/** RFM 分层 */
export type RfmSegment = 'champion' | 'loyal' | 'potential' | 'at_risk' | 'dormant';

export const rfmSegmentLabel: Record<RfmSegment, string> = {
  champion: '核心贡献',
  loyal: '稳定合作',
  potential: '潜力待挖',
  at_risk: '流失预警',
  dormant: '沉睡待激活'
};

export const rfmSegmentTagType: Record<RfmSegment, 'success' | 'info' | 'warning' | 'error' | 'default'> = {
  champion: 'success',
  loyal: 'info',
  potential: 'warning',
  at_risk: 'error',
  dormant: 'default'
};

/** 关系强度分档 */
export type StrengthLevel = 'strong' | 'medium' | 'weak';

export const strengthLevelLabel: Record<StrengthLevel, string> = {
  strong: '紧密',
  medium: '一般',
  weak: '疏松'
};

export const strengthLevelTagType: Record<StrengthLevel, 'success' | 'warning' | 'default'> = {
  strong: 'success',
  medium: 'warning',
  weak: 'default'
};

/** 集中度预警级别 */
export type ConcentrationLevel = 'normal' | 'alert' | 'critical';

export const concentrationLevelLabel: Record<ConcentrationLevel, string> = {
  normal: '正常',
  alert: '预警',
  critical: '严重'
};

export const concentrationLevelTagType: Record<ConcentrationLevel, 'success' | 'warning' | 'error'> = {
  normal: 'success',
  alert: 'warning',
  critical: 'error'
};

/** 单一伙伴的 360 分析视图 */
export interface PartnerAnalytics {
  partnerId: string;
  /** 伙伴简称 */
  partnerName: string;
  /** 最近一次采购发生距今天数（0–1 的 R 分，越大越近） */
  recency: number;
  /** 采购频次归一分 0–1 */
  frequency: number;
  /** 采购额归一分 0–1 */
  monetary: number;
  segment: RfmSegment;
  /** 累计贡献额（万元） */
  contribution: number;
  /** 贡献占比 0–1 */
  contributionShare: number;
  /** 毛利额（万元） */
  grossProfit: number;
  /** 毛利率 0–1 */
  grossMargin: number;
  /** 关系强度分 0–100 */
  strength: number;
  strengthLevel: StrengthLevel;
  /** 风险分 0–100（越高越危险） */
  risk: number;
  /** 风险要点 */
  riskItems: string[];
  /** 绩效加权总分 0–100（无记分卡为 null） */
  performanceScore: number | null;
  /** 财务健康等级 */
  financeLevel: string;
  /** 是否为该角色下的集中度风险来源 */
  concentrationRisk: boolean;
}

/** 集中度分析结果（按角色分组） */
export interface ConcentrationGroup {
  /** 角色口径：supplier / dealer 等 */
  role: string;
  roleLabel: string;
  /** 该口径下的伙伴数 */
  partnerCount: number;
  /** 该口径采购总额（万元） */
  totalAmount: number;
  /** 明细：按占比降序 */
  items: { partnerId: string; partnerName: string; amount: number; share: number; level: ConcentrationLevel }[];
  /** 该口径最高集中伙伴 */
  topPartnerId: string;
  topShare: number;
  level: ConcentrationLevel;
}

/** 关系历程时间线条目 */
export interface RelationshipEvent {
  at: string;
  /** 事件类型 */
  kind: 'admission' | 'qualification' | 'order' | 'settlement' | 'performance' | 'governance' | 'risk';
  title: string;
  detail: string;
}

// ============================================================
// 种子与派生
// ============================================================

/**
 * 20261115-chenweihua：采购贡献种子（累计口径，万元）。
 * 为什么不用订单实时汇总：演示层的履约/结算数据域各自有口径（采购额 vs 已结算额），
 * 360 分析要的是「伙伴贡献」这一独立口径，在本域集中维护才不会与各域打架。
 * 元组顺序：[partnerId, 采购额, 毛利额, 最近采购距今天数, 采购频次]
 */
const CONTRIB_ROWS: [string, number, number, number, number][] = [
  ['p001', 4860, 1264, 3, 42],
  ['p002', 3980, 875, 5, 38],
  ['p003', 2140, 428, 12, 24],
  ['p004', 1560, 405, 26, 18],
  ['p005', 1320, 528, 8, 16],
  ['p006', 2880, 462, 19, 29],
  ['p007', 3240, 1053, 4, 33],
  ['p008', 1980, 356, 31, 21],
  ['p009', 1420, 227, 44, 15],
  ['p010', 1760, 211, 22, 19],
  ['p011', 2640, 739, 6, 27],
  ['p012', 3420, 616, 9, 31],
  ['p013', 1880, 301, 27, 20],
  ['p014', 2310, 739, 11, 26],
  ['p015', 2050, 512, 14, 23],
  ['p016', 1690, 372, 18, 20],
  ['p017', 1240, 496, 7, 14],
  ['p018', 1180, 189, 39, 13],
  ['p019', 860, 86, 52, 10],
  ['p020', 2160, 691, 10, 25],
  ['p021', 320, -48, 96, 4],
  ['p022', 1480, 415, 16, 17],
  ['p023', 640, 38, 68, 8],
  ['p024', 1940, 543, 13, 22]
];

export const anb = reactive({
  contributions: CONTRIB_ROWS.map(([partnerId, amount, grossProfit, lastOrderDays, orders]) => ({
    partnerId,
    amount,
    grossProfit,
    lastOrderDays,
    orders
  }))
});

export function resetAnalytics(): void {
  anb.contributions = CONTRIB_ROWS.map(([partnerId, amount, grossProfit, lastOrderDays, orders]) => ({
    partnerId,
    amount,
    grossProfit,
    lastOrderDays,
    orders
  }));
}

/** 伙伴简称 */
export function partnerNameOf(id: string): string {
  return db.partners.find(p => p.id === id)?.shortName ?? id;
}

/** 伙伴角色集合（一个伙伴可能多角色） */
function rolesOf(partnerId: string): string[] {
  const p = db.partners.find(x => x.id === partnerId);
  return p ? p.roles.map(r => r.type) : [];
}

/** RFM 分层判定（三轴分位：R/F/M 各 0–1） */
export function rfmSegmentOf(r: number, f: number, m: number): RfmSegment {
  const high = (v: number) => v >= RFM_HIGH_THRESHOLD;
  const low = (v: number) => v <= RFM_LOW_THRESHOLD;
  if (high(r) && high(f) && high(m)) return 'champion';
  if (high(r) && low(m)) return 'at_risk';
  if (low(r) && low(f)) return 'dormant';
  if (high(m) && high(f)) return 'loyal';
  return 'potential';
}

/** 关系强度分：贡献额、频次、绩效、互动四因子加权 0–100 */
function strengthScoreOf(partnerId: string, contribution: number, orders: number): number {
  const perfCard = pdb.cards.find(c => c.partnerId === partnerId);
  const perf = perfCard ? scorecardTotal(perfCard) : 70;
  const engagement = gdb.engagement.find(e => e.partnerId === partnerId);
  const engageScore = engagement ? engagement.activeScore : 60;
  const amountPart = Math.min(100, contribution / 50);
  const orderPart = Math.min(100, orders * 2.2);
  return Math.round(amountPart * 0.34 + orderPart * 0.26 + perf * 0.22 + engageScore * 0.18);
}

function strengthLevelOf(score: number): StrengthLevel {
  if (score >= STRENGTH_HIGH) return 'strong';
  if (score >= STRENGTH_MEDIUM) return 'medium';
  return 'weak';
}

/** 风险分：主档风险分 + 财务高风险 + 质量问题 合成 0–100 */
function riskScoreOf(partnerId: string): { score: number; items: string[] } {
  const p = db.partners.find(x => x.id === partnerId);
  const items: string[] = [];
  let score = p ? p.riskScore : 0;
  if (p && (p.status === 'frozen' || p.status === 'blacklisted')) {
    score = Math.max(score, 80);
    items.push(`主档状态为 ${p.status === 'frozen' ? '已冻结' : '黑名单'}`);
  }
  const fin = financeHealthOf(partnerId);
  if (fin && fin.level === 'risk') {
    score = Math.max(score, 75);
    items.push(...fin.issues);
  } else if (fin && fin.level === 'warn') {
    score = Math.max(score, 55);
    items.push(...fin.issues);
  }
  const kyb = gdb.kyb.find(k => k.partnerId === partnerId);
  if (kyb && kyb.result === 'fail') {
    score = Math.max(score, 70);
    items.push(`KYB 核验未通过（${kyb.checkType}）`);
  }
  const overdue = gdb.reviews.filter(r => r.partnerId === partnerId && r.status === 'overdue');
  if (overdue.length) {
    score = Math.max(score, 60);
    items.push(`存在 ${overdue.length} 项逾期复审`);
  }
  if (!items.length) items.push('无异常项');
  return { score: Math.min(100, score), items };
}

/** 归一化：把一组正数映射到 0–1（最大值=1） */
function normalize(values: number[]): number[] {
  const max = Math.max(...values, 1);
  return values.map(v => v / max);
}

/**
 * 20261115-chenweihua：伙伴 360 分析列表（全伙伴）。
 * R/F/M 三个分位在全体伙伴内比较，因此每次都要整体重算（种子固定，结果稳定）。
 */
export function analyticsList(): PartnerAnalytics[] {
  const rows = anb.contributions;
  const amountN = normalize(rows.map(r => r.amount));
  const orderN = normalize(rows.map(r => r.orders));
  const daysN = normalize(rows.map(r => 90 - Math.min(90, r.lastOrderDays)));
  const totalAmount = rows.reduce((sum, r) => sum + r.amount, 0);

  return rows
    .map((r, i) => {
      const recency = daysN[i];
      const frequency = orderN[i];
      const monetary = amountN[i];
      const segment = rfmSegmentOf(recency, frequency, monetary);
      const perfCard = pdb.cards.find(c => c.partnerId === r.partnerId);
      const risk = riskScoreOf(r.partnerId);
      const strength = strengthScoreOf(r.partnerId, r.amount, r.orders);
      const fin = financeHealthOf(r.partnerId);
      return {
        partnerId: r.partnerId,
        partnerName: partnerNameOf(r.partnerId),
        recency,
        frequency,
        monetary,
        segment,
        contribution: r.amount,
        contributionShare: totalAmount ? r.amount / totalAmount : 0,
        grossProfit: r.grossProfit,
        grossMargin: r.amount ? r.grossProfit / r.amount : 0,
        strength,
        strengthLevel: strengthLevelOf(strength),
        risk: risk.score,
        riskItems: risk.items,
        performanceScore: perfCard ? scorecardTotal(perfCard) : null,
        financeLevel: fin ? fin.level : 'unknown',
        concentrationRisk: false
      } satisfies PartnerAnalytics;
    })
    .sort((a, b) => b.contribution - a.contribution);
}

/** 集中度分析：按角色分组统计单一伙伴占比（M8.7） */
export function concentrationGroups(): ConcentrationGroup[] {
  const list = analyticsList();
  const roleMap = new Map<string, PartnerAnalytics[]>();
  list.forEach(item => {
    const roles = rolesOf(item.partnerId);
    roles.forEach(role => {
      const arr = roleMap.get(role) ?? [];
      arr.push(item);
      roleMap.set(role, arr);
    });
  });

  return [...roleMap.entries()]
    .map(([role, items]) => {
      const totalAmount = items.reduce((sum, i) => sum + i.contribution, 0);
      const detail = items
        .map(i => ({
          partnerId: i.partnerId,
          partnerName: i.partnerName,
          amount: i.contribution,
          share: totalAmount ? i.contribution / totalAmount : 0,
          level: concentrationLevelOf(totalAmount ? i.contribution / totalAmount : 0)
        }))
        .sort((a, b) => b.share - a.share);
      const top = detail[0];
      return {
        role,
        roleLabel: roleLabelOf(role),
        partnerCount: items.length,
        totalAmount,
        items: detail,
        topPartnerId: top?.partnerId ?? '',
        topShare: top?.share ?? 0,
        level: concentrationLevelOf(top?.share ?? 0)
      } satisfies ConcentrationGroup;
    })
    .sort((a, b) => b.topShare - a.topShare);
}

/** 角色中文名 */
export function roleLabelOf(role: string): string {
  const map: Record<string, string> = {
    supplier: '供应商',
    dealer: '经销商',
    agent: '代理商',
    isv: 'ISV',
    service: '服务商',
    outsourcer: '外包商',
    strategic: '战略伙伴'
  };
  return map[role] ?? role;
}

/** 集中度等级判定（阈值单一来源） */
export function concentrationLevelOf(share: number): ConcentrationLevel {
  if (share > CONCENTRATION_CRITICAL) return 'critical';
  if (share > CONCENTRATION_ALERT) return 'alert';
  return 'normal';
}

/**
 * 20261115-chenweihua：关系历程时间线——从既有流水域聚合，不另造事件流。
 * 覆盖准入、资质、订单、结算、绩效、治理、风险七类，让 360 能看清关系怎么走到今天。
 */
export function relationshipTimeline(partnerId: string): RelationshipEvent[] {
  const events: RelationshipEvent[] = [];
  db.admissions
    .filter(a => a.partnerId === partnerId)
    .forEach(a => {
      events.push({
        at: a.submitDate,
        kind: 'admission',
        title: `准入申请 ${a.admissionNo}`,
        detail: `${roleLabelOf(a.roleType)}准入，当前状态：${a.status}`
      });
    });
  db.qualifications
    .filter(q => q.partnerId === partnerId)
    .forEach(q => {
      events.push({
        at: q.issueDate,
        kind: 'qualification',
        title: `资质：${q.qualName}`,
        detail: `${q.issueOrg} 核发，到期 ${q.expireDate}（${q.status}）`
      });
    });
  db.changelog
    .filter(c => c.partnerId === partnerId)
    .forEach(c => {
      events.push({
        at: c.createTime,
        kind: 'governance',
        title: `变更：${c.fieldName}`,
        detail: `${c.oldValue} → ${c.newValue}（${c.operator}）`
      });
    });
  db.contracts
    .filter(c => c.partnerId === partnerId)
    .forEach(c => {
      events.push({
        at: c.signDate,
        kind: 'settlement',
        title: `合同：${c.contractName}`,
        detail: `金额 ${c.amount.toFixed(2)} 万元，${c.status}`
      });
    });
  pdb.cards
    .filter(c => c.partnerId === partnerId)
    .forEach(c => {
      events.push({
        at: c.scoredAt,
        kind: 'performance',
        title: `绩效记分卡 ${c.period}`,
        detail: `加权总分 ${scorecardTotal(c)} 分，评分人 ${c.scorer}`
      });
    });
  gdb.kyb
    .filter(k => k.partnerId === partnerId)
    .forEach(k => {
      events.push({
        at: k.checkedAt,
        kind: 'risk',
        title: `KYB 核验：${k.checkType}`,
        detail: `${k.result}｜${k.detail}`
      });
    });
  const contribution = anb.contributions.find(c => c.partnerId === partnerId);
  if (contribution) {
    events.push({
      at: `2026-${String(Math.max(1, 12 - Math.min(11, contribution.lastOrderDays))).padStart(2, '0')}-01`,
      kind: 'order',
      title: '最近一次采购',
      detail: `距今 ${contribution.lastOrderDays} 天，累计 ${contribution.orders} 次采购`
    });
  }
  return events.sort((a, b) => b.at.localeCompare(a.at));
}

/** 分析域指标卡口径 */
export function analyticsMetrics(): {
  partnerCount: number;
  totalContribution: number;
  totalGrossProfit: number;
  /** 综合毛利率 0–1 */
  grossMargin: number;
  championCount: number;
  atRiskCount: number;
  /** 高集中度角色数 */
  concentrationAlerts: number;
  /** 平均关系强度 0–100 */
  avgStrength: number;
  /** 健康度分布（复用治理域口径） */
  health: Record<string, number>;
} {
  const list = analyticsList();
  const totalContribution = list.reduce((s, i) => s + i.contribution, 0);
  const totalGrossProfit = list.reduce((s, i) => s + i.grossProfit, 0);
  const groups = concentrationGroups();
  return {
    partnerCount: list.length,
    totalContribution,
    totalGrossProfit,
    grossMargin: totalContribution ? totalGrossProfit / totalContribution : 0,
    championCount: list.filter(i => i.segment === 'champion').length,
    atRiskCount: list.filter(i => i.segment === 'at_risk').length,
    concentrationAlerts: groups.filter(g => g.level !== 'normal').length,
    avgStrength: list.length ? Math.round(list.reduce((s, i) => s + i.strength, 0) / list.length) : 0,
    health: healthCounts()
  };
}

/**
 * 20261115-chenweihua：同类伙伴对标——同角色内按贡献额排序，取该伙伴所在角色的中位表现做对比。
 * 为什么要对标：单看绝对值无法判断「好不好」，必须放进同类里比。
 */
export interface PeerBenchmark {
  partnerId: string;
  peerCount: number;
  /** 同类伙伴贡献额中位数 */
  medianContribution: number;
  /** 同类伙伴关系强度中位数 */
  medianStrength: number;
  /** 同类伙伴风险分中位数 */
  medianRisk: number;
  /** 本伙伴贡献额相对中位数的倍数（1 表示持平） */
  contributionRatio: number;
  /** 相对中位数的评价 */
  verdict: string;
}

export function peerBenchmarkOf(partnerId: string): PeerBenchmark | undefined {
  const roles = rolesOf(partnerId);
  if (!roles.length) return undefined;
  const list = analyticsList();
  const peers = list.filter(i => roles.some(r => rolesOf(i.partnerId).includes(r)));
  if (peers.length < 2) return undefined;
  const median = (nums: number[]) => {
    const sorted = [...nums].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  };
  const medianContribution = median(peers.map(p => p.contribution));
  const medianStrength = median(peers.map(p => p.strength));
  const medianRisk = median(peers.map(p => p.risk));
  const self = list.find(i => i.partnerId === partnerId);
  if (!self) return undefined;
  const ratio = medianContribution ? self.contribution / medianContribution : 1;
  let verdict = '与同类持平';
  if (ratio >= 1.3) verdict = '显著优于同类';
  else if (ratio >= 1.1) verdict = '略优于同类';
  else if (ratio <= 0.7) verdict = '明显低于同类';
  else if (ratio <= 0.9) verdict = '略低于同类';
  return {
    partnerId,
    peerCount: peers.length,
    medianContribution,
    medianStrength,
    medianRisk,
    contributionRatio: Math.round(ratio * 100) / 100,
    verdict
  };
}
