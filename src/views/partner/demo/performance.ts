// 20261114-chenweihua：供应商绩效记分卡数据层（五维评分 → 加权总分 → 绩效等级 → 评分/复核/发布流转 → 分层联动建议）。
// 依赖：vue、demo/store(db/pushToast)、demo/governance(gdb，只读分层数据)。被依赖：scorecard.vue 与 PvScorecard* 三个组件。
// 约束：权重合计必须为 1（校验在本层，页面只提交不判定）；等级阈值与趋势判定阈值只在本层；
//       复核人 ≠ 评分人；未完成复核不得发布；分层只给建议，绝不自动改分层。
import { reactive } from 'vue';
import { gdb } from './governance';
import type { Quadrant } from './governance';
import { db, pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型
// ============================================================

/** 记分卡五个维度 */
export const SCORECARD_DIMENSIONS = ['quality', 'delivery', 'cost', 'service', 'compliance'] as const;
export type ScorecardDimension = (typeof SCORECARD_DIMENSIONS)[number];

/** 评估流程状态：评分中 → 待复核 → 已发布 */
export type ScorecardStatus = 'scoring' | 'reviewing' | 'published';

/** 绩效等级 */
export type PerformanceGrade = 'A' | 'B' | 'C' | 'D' | 'E';

/** 环比方向 */
export type TrendDirection = 'up' | 'flat' | 'down';

/** 单条记分卡的流转留痕 */
export interface ScorecardLog {
  at: string;
  actor: string;
  action: string;
  opinion: string;
  stage: 'scoring' | 'review' | 'publish';
}

export interface Scorecard {
  id: string;
  partnerId: string;
  /** 本期 */
  period: string;
  /** 上期（环比基准） */
  prevPeriod: string;
  status: ScorecardStatus;
  /** 五维权重，合计必须为 1 */
  weights: Record<ScorecardDimension, number>;
  /** 本期五维得分（0-100） */
  scores: Record<ScorecardDimension, number>;
  /** 上期五维得分（0-100） */
  prevScores: Record<ScorecardDimension, number>;
  /** 评分人 */
  scorer: string;
  scoredAt: string;
  scoreOpinion: string;
  /** 复核人 */
  reviewer: string;
  reviewedAt: string;
  reviewOpinion: string;
  /** 发布人 */
  publisher: string;
  publishedAt: string;
  publishOpinion: string;
  logs: ScorecardLog[];
}

/** 记分卡视图模型：页面与表格只读它，不自行计算 */
export interface ScorecardView {
  card: Scorecard;
  /** 加权总分 */
  total: number;
  grade: PerformanceGrade;
  /** 总分环比 */
  trend: { delta: number; direction: TrendDirection };
  /** 各维度环比 */
  dimTrends: Record<ScorecardDimension, { delta: number; direction: TrendDirection }>;
  /** 权重异常说明（正常为 null） */
  weightIssue: string | null;
  /** 是否已评分（各项全 0 视为未评分） */
  scored: boolean;
  /** 分层调整建议（只建议，不改分层） */
  suggestion: TierSuggestion;
}

/** 分层联动建议 */
export interface TierSuggestion {
  type: 'relax' | 'tighten' | 'keep';
  text: string;
  /** 建议的目标象限（keep 时为空） */
  targetQuadrant: Quadrant | null;
}

// ============================================================
// 字典与口径常量（页面不得硬编码阈值）
// ============================================================

export const dimensionLabel: Record<ScorecardDimension, string> = {
  quality: '质量',
  delivery: '交付',
  cost: '成本',
  service: '服务',
  compliance: '合规'
};

export const dimensionDesc: Record<ScorecardDimension, string> = {
  quality: '来料合格率、退货率与质量事故',
  delivery: '准时交付率与交期达成情况',
  cost: '价格竞争力与降本贡献',
  service: '响应速度、协同与售后支持',
  compliance: '资质、廉洁与安全合规'
};

export const scorecardStatusLabel: Record<ScorecardStatus, string> = {
  scoring: '评分中',
  reviewing: '待复核',
  published: '已发布'
};

/** 记分卡评估周期（页面统计口径统一取此周期） */
export const SCORECARD_PERIOD = '2026-Q3';
/** 上期（环比基准） */
export const SCORECARD_PREV_PERIOD = '2026-Q2';

/** 默认权重：质量 25 / 交付 25 / 成本 20 / 服务 15 / 合规 15（合计 1） */
export const SCORECARD_WEIGHTS: Record<ScorecardDimension, number> = {
  quality: 0.25,
  delivery: 0.25,
  cost: 0.2,
  service: 0.15,
  compliance: 0.15
};

/**
 * 等级阈值表：加权总分 → 绩效等级。
 * 阈值只在本文件维护，页面展示时一律读这里的常量，避免多处各写一份。
 */
export const GRADE_THRESHOLDS: { grade: PerformanceGrade; min: number; desc: string }[] = [
  { grade: 'A', min: 90, desc: '优秀，可作为优选谈判对象' },
  { grade: 'B', min: 80, desc: '良好，维持现有合作' },
  { grade: 'C', min: 70, desc: '合格，需关注短板' },
  { grade: 'D', min: 60, desc: '待改进，出具整改计划' },
  { grade: 'E', min: 0, desc: '不合格，限期整改或引入备选' }
];

export const gradeLabel: Record<PerformanceGrade, string> = {
  A: 'A 优秀',
  B: 'B 良好',
  C: 'C 合格',
  D: 'D 待改进',
  E: 'E 不合格'
};

/** 合格线：加权总分低于此值视为不合格伙伴 */
export const PASS_SCORE_THRESHOLD = 60;

/** 环比持平阈值：分差绝对值不超过该值即视为持平，避免 0.1 分抖动被读成趋势 */
export const TREND_FLAT_DELTA = 1;

/** 绩效等级对应的分层建议口径 */
export const TIER_SUGGEST_HIGH_GRADES: PerformanceGrade[] = ['A', 'B'];
export const TIER_SUGGEST_LOW_GRADES: PerformanceGrade[] = ['D', 'E'];

/** 当前操作人（演示态） */
export const CURRENT_OPERATOR = '当前用户·周敏';

// ============================================================
// 种子数据
// ============================================================

type ScoreTuple = [number, number, number, number, number];

interface RawCard {
  pid: string;
  status: ScorecardStatus;
  cur: ScoreTuple;
  prev: ScoreTuple;
  /** 权重覆盖（用于制造权重合计不等于 1 的异常样本） */
  weights?: Partial<Record<ScorecardDimension, number>>;
  scorer: string;
  scoredAt: number;
  scoreOpinion: string;
  reviewer?: string;
  reviewedAt?: number;
  reviewOpinion?: string;
  publisher?: string;
  publishedAt?: number;
  publishOpinion?: string;
}

function pad(n: number, len = 3): string {
  return String(n).padStart(len, '0');
}

function dateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function toScores(t: ScoreTuple): Record<ScorecardDimension, number> {
  return {
    quality: t[0],
    delivery: t[1],
    cost: t[2],
    service: t[3],
    compliance: t[4]
  };
}

/**
 * 种子覆盖三类场景：
 * 正常（均衡 A/B）、异常（合规严重不达标 / 质量为 0 / 权重合计≠1 / 长期未复核）、
 * 边界（总分恰落等级阈值 / 新建未评分 / 本期与上期持平）。
 */
const rawCards: RawCard[] = [
  {
    pid: 'p001',
    status: 'published',
    cur: [92, 90, 88, 91, 95],
    prev: [88, 86, 85, 87, 90],
    scorer: '采购部·周敏',
    scoredAt: -40,
    scoreOpinion: '来料合格率 99.2%，全年未发生质量事故',
    reviewer: '质量总监·秦芳',
    reviewedAt: -36,
    reviewOpinion: '评分依据充分，成本口径需下期对齐目标价',
    publisher: '采购总监·何静',
    publishedAt: -34,
    publishOpinion: '绩效 A，纳入年度优选名单'
  },
  {
    pid: 'p003',
    status: 'published',
    cur: [85, 83, 80, 86, 88],
    prev: [82, 80, 79, 83, 85],
    scorer: '采购部·林川',
    scoredAt: -40,
    scoreOpinion: '交付稳定，价格仍高于市场均价 3%',
    reviewer: '总监·何静',
    reviewedAt: -37,
    reviewOpinion: '同意评分，建议下期推进降本谈判',
    publisher: '采购总监·何静',
    publishedAt: -35,
    publishOpinion: '绩效 B，保持现有份额'
  },
  {
    pid: 'p011',
    status: 'published',
    cur: [78, 80, 82, 77, 85],
    prev: [77, 79, 82, 77, 85],
    scorer: '采购部·林川',
    scoredAt: -38,
    scoreOpinion: '各维度基本持平，服务响应偏慢',
    reviewer: '总监·何静',
    reviewedAt: -35,
    reviewOpinion: '与上期基本一致，按期发布',
    publisher: '采购总监·何静',
    publishedAt: -33,
    publishOpinion: '绩效 B，纳入季度改善清单'
  },
  {
    pid: 'p012',
    status: 'published',
    cur: [90, 88, 92, 85, 90],
    prev: [88, 86, 90, 84, 88],
    scorer: '采购部·林川',
    scoredAt: -38,
    scoreOpinion: '成本优势明显，交付偶有延后',
    reviewer: '质量总监·秦芳',
    reviewedAt: -34,
    reviewOpinion: '数据齐全',
    publisher: '采购总监·何静',
    publishedAt: -32,
    publishOpinion: '绩效 B 偏上，优先续签'
  },
  {
    pid: 'p007',
    status: 'published',
    cur: [82, 79, 84, 80, 83],
    prev: [85, 83, 86, 82, 86],
    scorer: '渠道部·孙涛',
    scoredAt: -36,
    scoreOpinion: '渠道服务响应下降，成本优势收窄',
    reviewer: '总监·何静',
    reviewedAt: -33,
    reviewOpinion: '同比下滑，已要求对方提交改善方案',
    publisher: '采购总监·何静',
    publishedAt: -31,
    publishOpinion: '绩效 B，转为观察'
  },
  {
    pid: 'p008',
    status: 'reviewing',
    cur: [88, 86, 90, 84, 89],
    prev: [86, 84, 88, 83, 87],
    scorer: '渠道部·孙涛',
    scoredAt: -6,
    scoreOpinion: '各维度同比提升，成本改善明显'
  },
  {
    pid: 'p010',
    status: 'published',
    cur: [76, 74, 79, 72, 80],
    prev: [74, 72, 78, 70, 79],
    scorer: '渠道部·吴迪',
    scoredAt: -34,
    scoreOpinion: '整体达标，服务与交付为主要短板',
    reviewer: '总监·何静',
    reviewedAt: -31,
    reviewOpinion: '评分合理',
    publisher: '采购总监·何静',
    publishedAt: -29,
    publishOpinion: '绩效 C，限期提升交付准时率'
  },
  {
    pid: 'p016',
    status: 'published',
    cur: [70, 72, 68, 74, 66],
    prev: [69, 71, 67, 73, 65],
    scorer: '行政部·钱进',
    scoredAt: -32,
    scoreOpinion: '成本与合规均低于基线',
    reviewer: '合规经理·谭静',
    reviewedAt: -29,
    reviewOpinion: '合规项需补充整改材料后再确认',
    publisher: '采购总监·何静',
    publishedAt: -27,
    publishOpinion: '绩效 C，出具整改计划'
  },
  {
    pid: 'p017',
    status: 'published',
    cur: [93, 91, 90, 94, 92],
    prev: [90, 88, 88, 91, 89],
    scorer: '数字部·郑楠',
    scoredAt: -30,
    scoreOpinion: '服务与质量均为标杆',
    reviewer: '总监·何静',
    reviewedAt: -27,
    reviewOpinion: '同意',
    publisher: '采购总监·何静',
    publishedAt: -25,
    publishOpinion: '绩效 A，优先合作'
  },
  {
    pid: 'p024',
    status: 'published',
    cur: [84, 82, 86, 80, 85],
    prev: [82, 80, 84, 79, 83],
    scorer: '渠道部·吴迪',
    scoredAt: -28,
    scoreOpinion: '各维度稳定小幅提升',
    reviewer: '总监·何静',
    reviewedAt: -25,
    reviewOpinion: '同意',
    publisher: '采购总监·何静',
    publishedAt: -23,
    publishOpinion: '绩效 B，正常续约'
  },
  {
    pid: 'p013',
    status: 'published',
    cur: [55, 62, 58, 60, 12],
    prev: [60, 65, 60, 63, 35],
    scorer: '采购部·林川',
    scoredAt: -26,
    scoreOpinion: '合规严重不达标，存在重大违规记录',
    reviewer: '合规经理·谭静',
    reviewedAt: -22,
    reviewOpinion: '合规项不合格，评分维持低分',
    publisher: '采购总监·何静',
    publishedAt: -20,
    publishOpinion: '绩效 E，暂停新增订单并启动替代货源'
  },
  {
    pid: 'p014',
    status: 'published',
    cur: [0, 58, 60, 55, 70],
    prev: [35, 60, 61, 56, 72],
    scorer: '采购部·林川',
    scoredAt: -24,
    scoreOpinion: '本期发生批量质量问题，质量项计 0 分',
    reviewer: '质量总监·秦芳',
    reviewedAt: -21,
    reviewOpinion: '质量事故属实，同意 0 分',
    publisher: '采购总监·何静',
    publishedAt: -19,
    publishOpinion: '绩效 E，暂停接单并索赔'
  },
  {
    pid: 'p019',
    status: 'reviewing',
    cur: [88, 85, 86, 84, 90],
    prev: [86, 84, 84, 83, 88],
    // 异常样本：权重合计为 0.95，评分提交时必须被数据层拦下
    weights: { compliance: 0.1 },
    scorer: '采购部·周敏',
    scoredAt: -5,
    scoreOpinion: '各项表现良好，但权重未按标准配置'
  },
  {
    pid: 'p021',
    status: 'reviewing',
    cur: [66, 63, 70, 60, 45],
    prev: [70, 68, 72, 64, 58],
    scorer: '渠道部·吴迪',
    scoredAt: -45,
    scoreOpinion: '合规连续两期不达标，其余维度下滑'
  },
  {
    pid: 'p022',
    status: 'published',
    cur: [0, 58, 62, 55, 0],
    prev: [30, 60, 63, 56, 25],
    scorer: '采购部·林川',
    scoredAt: -22,
    scoreOpinion: '质量与合规同时为 0，触发红线',
    reviewer: '合规经理·谭静',
    reviewedAt: -18,
    reviewOpinion: '红线项成立',
    publisher: '采购总监·何静',
    publishedAt: -16,
    publishOpinion: '绩效 E，启动退出评估'
  },
  {
    pid: 'p002',
    status: 'published',
    cur: [62, 66, 64, 60, 25],
    prev: [66, 70, 68, 64, 40],
    scorer: '采购部·周敏',
    scoredAt: -20,
    scoreOpinion: '合规项不达标，其余维度勉强达标',
    reviewer: '合规经理·谭静',
    reviewedAt: -17,
    reviewOpinion: '合规扣分成立',
    publisher: '采购总监·何静',
    publishedAt: -15,
    publishOpinion: '绩效 E，限期整改'
  },
  {
    pid: 'p004',
    status: 'published',
    cur: [90, 90, 90, 90, 90],
    prev: [87, 88, 87, 86, 89],
    scorer: '采购部·周敏',
    scoredAt: -18,
    scoreOpinion: '五维同为 90，加权总分恰为 90',
    reviewer: '总监·何静',
    reviewedAt: -15,
    reviewOpinion: '边界分值，等级按阈值表判定为 A',
    publisher: '采购总监·何静',
    publishedAt: -13,
    publishOpinion: '绩效 A，纳入战略候选'
  },
  {
    pid: 'p005',
    status: 'published',
    cur: [80, 80, 80, 80, 80],
    prev: [78, 79, 78, 79, 78],
    scorer: '采购部·林川',
    scoredAt: -16,
    scoreOpinion: '五维同为 80，加权总分恰为 80',
    reviewer: '总监·何静',
    reviewedAt: -14,
    reviewOpinion: '边界分值，等级按阈值表判定为 B',
    publisher: '采购总监·何静',
    publishedAt: -12,
    publishOpinion: '绩效 B'
  },
  {
    pid: 'p018',
    status: 'published',
    cur: [60, 60, 60, 60, 60],
    prev: [62, 61, 60, 60, 61],
    scorer: '工程部·赵宇',
    scoredAt: -14,
    scoreOpinion: '五维同为 60，加权总分恰在合格线',
    reviewer: '总监·何静',
    reviewedAt: -12,
    reviewOpinion: '边界分值，等级按阈值表判定为 D',
    publisher: '采购总监·何静',
    publishedAt: -10,
    publishOpinion: '绩效 D，出整改计划'
  },
  {
    pid: 'p009',
    status: 'scoring',
    cur: [0, 0, 0, 0, 0],
    prev: [0, 0, 0, 0, 0],
    scorer: '',
    scoredAt: 0,
    scoreOpinion: ''
  },
  {
    pid: 'p006',
    status: 'published',
    cur: [80, 80, 80, 80, 80],
    prev: [80, 80, 80, 80, 80],
    scorer: '采购部·林川',
    scoredAt: -12,
    scoreOpinion: '五维与上期完全一致，环比持平',
    reviewer: '总监·何静',
    reviewedAt: -10,
    reviewOpinion: '持平，同意发布',
    publisher: '采购总监·何静',
    publishedAt: -8,
    publishOpinion: '绩效 B，持平维持'
  },
  {
    pid: 'p015',
    status: 'published',
    cur: [86, 84, 88, 82, 89],
    prev: [83, 82, 85, 80, 86],
    scorer: '工程部·赵宇',
    scoredAt: -10,
    scoreOpinion: '各维度小幅提升',
    reviewer: '总监·何静',
    reviewedAt: -8,
    reviewOpinion: '同意',
    publisher: '采购总监·何静',
    publishedAt: -6,
    publishOpinion: '绩效 B'
  }
];

/** 按状态生成流转留痕，保证留痕与状态一致，不靠人工手写 */
function buildLogs(r: RawCard): ScorecardLog[] {
  const logs: ScorecardLog[] = [];
  if (r.scorer && r.scoredAt !== 0) {
    logs.push({
      at: dateOffset(r.scoredAt),
      actor: r.scorer,
      action: '提交评分',
      opinion: r.scoreOpinion,
      stage: 'scoring'
    });
  }
  if (r.reviewer) {
    logs.push({
      at: dateOffset(r.reviewedAt ?? r.scoredAt),
      actor: r.reviewer,
      action: '复核通过',
      opinion: r.reviewOpinion ?? '',
      stage: 'review'
    });
  }
  if (r.publisher) {
    logs.push({
      at: dateOffset(r.publishedAt ?? r.scoredAt),
      actor: r.publisher,
      action: '发布记分卡',
      opinion: r.publishOpinion ?? '',
      stage: 'publish'
    });
  }
  return logs;
}

export const scorecardSeed: Scorecard[] = rawCards.map((r, i) => ({
  id: `sc${pad(i + 1)}`,
  partnerId: r.pid,
  period: SCORECARD_PERIOD,
  prevPeriod: SCORECARD_PREV_PERIOD,
  status: r.status,
  weights: { ...SCORECARD_WEIGHTS, ...(r.weights ?? {}) },
  scores: toScores(r.cur),
  prevScores: toScores(r.prev),
  scorer: r.scorer,
  scoredAt: r.scorer ? dateOffset(r.scoredAt) : '',
  scoreOpinion: r.scoreOpinion,
  reviewer: r.reviewer ?? '',
  reviewedAt: r.reviewer ? dateOffset(r.reviewedAt ?? r.scoredAt) : '',
  reviewOpinion: r.reviewOpinion ?? '',
  publisher: r.publisher ?? '',
  publishedAt: r.publisher ? dateOffset(r.publishedAt ?? r.scoredAt) : '',
  publishOpinion: r.publishOpinion ?? '',
  logs: buildLogs(r)
}));

// ============================================================
// 状态
// ============================================================

export const pdb = reactive({
  cards: scorecardSeed.map(c => ({ ...c, logs: c.logs.map(l => ({ ...l })) })) as Scorecard[]
});

const performanceSeedSnapshot = scorecardSeed;

export function resetPerformance(): void {
  pdb.cards = performanceSeedSnapshot.map(c => ({ ...c, logs: c.logs.map(l => ({ ...l })) }));
}

// ============================================================
// 派生口径（页面与组件只调用这里的函数，不自行计算）
// ============================================================

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** 伙伴简称：统一从主档取，页面与组件不得硬编码中文名 */
export function partnerNameOf(partnerId: string): string {
  return db.partners.find(p => p.id === partnerId)?.shortName ?? partnerId;
}

/** 权重合计 */
export function weightSum(weights: Record<ScorecardDimension, number>): number {
  return Number(SCORECARD_DIMENSIONS.reduce((s, d) => s + (weights[d] ?? 0), 0).toFixed(4));
}

/** 权重校验：返回错误说明，合法返回 null */
export function validateWeights(weights: Record<ScorecardDimension, number>): string | null {
  const sum = weightSum(weights);
  if (Math.abs(sum - 1) > 0.0001) {
    return `权重合计为 ${(sum * 100).toFixed(1)}%，必须等于 100%`;
  }
  return null;
}

/** 加权总分 = Σ(维度分 × 权重) */
export function weightedTotal(
  scores: Record<ScorecardDimension, number>,
  weights: Record<ScorecardDimension, number>
): number {
  const sum = SCORECARD_DIMENSIONS.reduce((s, d) => s + (scores[d] ?? 0) * (weights[d] ?? 0), 0);
  return Number(sum.toFixed(1));
}

/** 加权总分 → 绩效等级（阈值表唯一来源） */
export function gradeOf(total: number): PerformanceGrade {
  const hit = GRADE_THRESHOLDS.find(t => total >= t.min);
  return hit ? hit.grade : 'E';
}

/** 等级阈值说明（供页面提示用） */
export function gradeThresholdText(): string {
  return GRADE_THRESHOLDS.map(t => `${t.grade} ≥ ${t.min}`).join('，');
}

/** 环比方向：分差绝对值不超过 TREND_FLAT_DELTA 视为持平 */
export function trendOf(current: number, previous: number): { delta: number; direction: TrendDirection } {
  const delta = Number((current - previous).toFixed(1));
  if (delta > TREND_FLAT_DELTA) return { delta, direction: 'up' };
  if (delta < -TREND_FLAT_DELTA) return { delta, direction: 'down' };
  return { delta, direction: 'flat' };
}

export const trendLabel: Record<TrendDirection, string> = {
  up: '上升',
  flat: '持平',
  down: '下降'
};

/** 记分卡加权总分 */
export function scorecardTotal(card: Scorecard): number {
  return weightedTotal(card.scores, card.weights);
}

/** 权重异常说明（正常返回 null） */
export function weightIssueOf(card: Scorecard): string | null {
  return validateWeights(card.weights);
}

/**
 * 分层联动建议：只给建议不改分层。
 * 低影响 + 高绩效 → 建议纳入常规事务；高影响 + 低绩效 → 建议收紧治理。
 */
export function tierSuggestionOf(card: Scorecard): TierSuggestion {
  const tier = gdb.tiers.find(t => t.partnerId === card.partnerId);
  if (!tier) {
    return {
      type: 'keep',
      text: '该伙伴未纳入分层治理范围，暂无分层调整建议',
      targetQuadrant: null
    };
  }
  const grade = gradeOf(scorecardTotal(card));
  const highImpact = tier.quadrant === 'strategic' || tier.quadrant === 'bottleneck';
  if (!highImpact && TIER_SUGGEST_HIGH_GRADES.includes(grade)) {
    return {
      type: 'relax',
      text: `绩效 ${grade} 且属于低影响分层（${tier.tierName}），建议纳入常规事务管理、放宽治理强度`,
      targetQuadrant: 'routine'
    };
  }
  if (highImpact && TIER_SUGGEST_LOW_GRADES.includes(grade)) {
    return {
      type: 'tighten',
      text: `绩效 ${grade} 且属于高影响分层（${tier.tierName}），建议收紧治理：提高治理强度、限期整改并准备替代货源`,
      targetQuadrant: tier.quadrant
    };
  }
  return {
    type: 'keep',
    text: `绩效 ${grade} 与分层影响度匹配，维持现有分层（${tier.tierName}）`,
    targetQuadrant: null
  };
}

/** 记分卡视图模型 */
export function scorecardView(card: Scorecard): ScorecardView {
  const total = scorecardTotal(card);
  const prevTotal = weightedTotal(card.prevScores, card.weights);
  const dimTrends = SCORECARD_DIMENSIONS.reduce(
    (acc, d) => {
      acc[d] = trendOf(card.scores[d] ?? 0, card.prevScores[d] ?? 0);
      return acc;
    },
    {} as Record<ScorecardDimension, { delta: number; direction: TrendDirection }>
  );
  return {
    card,
    total,
    grade: gradeOf(total),
    trend: trendOf(total, prevTotal),
    dimTrends,
    weightIssue: weightIssueOf(card),
    scored: SCORECARD_DIMENSIONS.some(d => (card.scores[d] ?? 0) > 0),
    suggestion: tierSuggestionOf(card)
  };
}

/** 指标卡口径：评估伙伴数 / 已发布数 / 平均加权总分 / 需复核数 / 不合格伙伴数 */
export function performanceMetrics(): {
  evaluatedPartners: number;
  publishedCount: number;
  avgTotal: number;
  pendingReviewCount: number;
  unqualifiedCount: number;
} {
  const published = pdb.cards.filter(c => c.status === 'published');
  const totals = published.map(c => scorecardTotal(c));
  const avgTotal = totals.length ? Number((totals.reduce((s, v) => s + v, 0) / totals.length).toFixed(1)) : 0;
  const unqualified = new Set(published.filter(c => scorecardTotal(c) < PASS_SCORE_THRESHOLD).map(c => c.partnerId))
    .size;
  return {
    evaluatedPartners: new Set(pdb.cards.map(c => c.partnerId)).size,
    publishedCount: published.length,
    avgTotal,
    pendingReviewCount: pdb.cards.filter(c => c.status === 'reviewing').length,
    unqualifiedCount: unqualified
  };
}

// ============================================================
// 动作（写操作一律经这里，页面不得直接改数据层对象）
// ============================================================

let seq = 7000;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}

function addLog(
  card: Scorecard,
  entry: { stage: ScorecardLog['stage']; action: string; actor: string; opinion: string }
): void {
  card.logs.push({ at: today(), ...entry });
}

/**
 * 新建记分卡：草稿（评分中），各项为 0 待评分。
 * 返回 true 表示成功，调用方据此决定是否关闭弹窗（失败不关弹窗）。
 */
export async function createScorecard(input: { partnerId: string; period: string }): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  if (!input.partnerId) {
    pushToast('warning', '请选择评估伙伴');
    return false;
  }
  if (!db.partners.some(p => p.id === input.partnerId)) {
    pushToast('warning', '评估伙伴不存在于伙伴主档');
    return false;
  }
  if (!input.period.trim()) {
    pushToast('warning', '请填写评估周期');
    return false;
  }
  const id = nextId('sc');
  pdb.cards.unshift({
    id,
    partnerId: input.partnerId,
    period: input.period.trim(),
    prevPeriod: SCORECARD_PREV_PERIOD,
    status: 'scoring',
    weights: { ...SCORECARD_WEIGHTS },
    scores: { ...SCORECARD_DIMENSIONS.reduce((a, d) => ({ ...a, [d]: 0 }), {} as Record<ScorecardDimension, number>) },
    prevScores: {
      ...SCORECARD_DIMENSIONS.reduce((a, d) => ({ ...a, [d]: 0 }), {} as Record<ScorecardDimension, number>)
    },
    scorer: '',
    scoredAt: '',
    scoreOpinion: '',
    reviewer: '',
    reviewedAt: '',
    reviewOpinion: '',
    publisher: '',
    publishedAt: '',
    publishOpinion: '',
    logs: []
  });
  pushToast('success', `已为「${partnerNameOf(input.partnerId)}」新建记分卡（${input.period.trim()}），请完成评分`);
  return true;
}

/** 提交评分：校验权重合计与五维得分区间，通过后进入待复核 */
export async function submitScoring(
  id: string,
  input: {
    scores: Record<ScorecardDimension, number>;
    weights: Record<ScorecardDimension, number>;
    opinion: string;
  }
): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const card = pdb.cards.find(c => c.id === id);
  if (!card) return false;
  if (card.status !== 'scoring') {
    pushToast('warning', `当前状态「${scorecardStatusLabel[card.status]}」不可提交评分`);
    return false;
  }
  const weightIssue = validateWeights(input.weights);
  if (weightIssue) {
    pushToast('error', weightIssue);
    return false;
  }
  const bad = SCORECARD_DIMENSIONS.find(d => {
    const v = input.scores[d];
    return v === undefined || v === null || Number.isNaN(v) || v < 0 || v > 100;
  });
  if (bad) {
    pushToast('warning', `请填写有效的「${dimensionLabel[bad]}」得分（0-100）`);
    return false;
  }
  card.weights = { ...input.weights };
  card.scores = { ...input.scores };
  card.scorer = CURRENT_OPERATOR;
  card.scoredAt = today();
  card.scoreOpinion = input.opinion.trim();
  card.status = 'reviewing';
  addLog(card, { stage: 'scoring', action: '提交评分', actor: CURRENT_OPERATOR, opinion: card.scoreOpinion });
  pushToast('success', '评分已提交，记分卡进入待复核');
  return true;
}

/** 提交复核：复核人 ≠ 评分人；不通过则打回评分中 */
export async function submitReview(
  id: string,
  input: { reviewer: string; opinion: string; approved: boolean }
): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const card = pdb.cards.find(c => c.id === id);
  if (!card) return false;
  if (card.status !== 'reviewing') {
    pushToast('warning', `当前状态「${scorecardStatusLabel[card.status]}」不可提交复核`);
    return false;
  }
  if (!input.reviewer.trim()) {
    pushToast('warning', '请填写复核人');
    return false;
  }
  if (input.reviewer.trim() === card.scorer) {
    pushToast('warning', `复核人不能与评分人相同（${card.scorer}），请换一位复核人`);
    return false;
  }
  if (!input.opinion.trim()) {
    pushToast('warning', '请填写复核意见');
    return false;
  }
  if (!input.approved) {
    card.status = 'scoring';
    card.reviewer = '';
    card.reviewedAt = '';
    card.reviewOpinion = '';
    addLog(card, { stage: 'review', action: '复核打回', actor: input.reviewer.trim(), opinion: input.opinion.trim() });
    pushToast('warning', '复核未通过，已打回评分环节');
    return true;
  }
  card.reviewer = input.reviewer.trim();
  card.reviewedAt = today();
  card.reviewOpinion = input.opinion.trim();
  addLog(card, { stage: 'review', action: '复核通过', actor: card.reviewer, opinion: card.reviewOpinion });
  pushToast('success', '复核通过，可继续发布记分卡');
  return true;
}

/** 发布记分卡：必须先完成复核 */
export async function publishScorecard(id: string, input: { publisher: string; opinion: string }): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const card = pdb.cards.find(c => c.id === id);
  if (!card) return false;
  if (card.status !== 'reviewing') {
    pushToast('warning', `当前状态「${scorecardStatusLabel[card.status]}」不可发布`);
    return false;
  }
  if (!card.reviewedAt) {
    pushToast('warning', '发布前必须先完成复核，请先提交复核');
    return false;
  }
  if (!input.publisher.trim()) {
    pushToast('warning', '请填写发布人');
    return false;
  }
  if (!input.opinion.trim()) {
    pushToast('warning', '请填写发布意见');
    return false;
  }
  card.publisher = input.publisher.trim();
  card.publishedAt = today();
  card.publishOpinion = input.opinion.trim();
  card.status = 'published';
  addLog(card, { stage: 'publish', action: '发布记分卡', actor: card.publisher, opinion: card.publishOpinion });
  pushToast('success', `记分卡已发布，绩效等级 ${gradeLabel[gradeOf(scorecardTotal(card))]}`);
  return true;
}
