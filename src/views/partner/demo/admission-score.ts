// 20261115-chenweihua：准入评分卡数据层（规格书 M2.2 + X4 + X1 联动）。
// 依赖：demo/finance（财务健康度）、demo/sample（X1 样品结论）、demo/store（伙伴主档）。
// 被依赖：admission.vue、components/PvAdmissionScorecard.vue。
// 约束：六维权重只在本文定义；财务维度取 financeHealthOf 的自评分，质量体系维度引用 partnerSampleStats 的样品合格率；
//       无样品记录时质量维度按 60 计（中性）并在说明里标「未送检」，不让缺数据变成隐性扣分。
import { financeHealthOf } from './finance';
import { partnerSampleStats } from './sample';

export const ADMISSION_DIMENSIONS = ['qualification', 'finance', 'capacity', 'quality', 'price', 'location'] as const;
export type AdmissionDimension = (typeof ADMISSION_DIMENSIONS)[number];

export const admissionDimensionLabel: Record<AdmissionDimension, string> = {
  qualification: '资质完整性',
  finance: '财务状况',
  capacity: '产能保障',
  quality: '质量体系',
  price: '价格竞争力',
  location: '地理位置'
};

export const admissionDimensionDesc: Record<AdmissionDimension, string> = {
  qualification: '营业执照、行业认证、授权书等必备证照的有效与临期占比',
  finance: '资产负债率、经营现金流与审计意见构成的综合财务健康度（X4）',
  capacity: '产线规模、交付弹性与历史准时交付率',
  quality: '体系认证与样品验证结论（X1 合格率/验证评分）',
  price: '历史报价竞争力与降本贡献',
  location: '基地与目标市场的物流半径、关税与地缘风险'
};

/** 六维权重（合计 1）：财务与资质是准入底线，各占两成 */
export const ADMISSION_WEIGHTS: Record<AdmissionDimension, number> = {
  qualification: 0.22,
  finance: 0.2,
  capacity: 0.15,
  quality: 0.18,
  price: 0.15,
  location: 0.1
};

/** 准入总分通过线（低于该值建议驳回或补充材料） */
export const ADMISSION_PASS_SCORE = 70;
/** 评分展示档位：>=GOOD 绿 / >=WARN 黄 / 其余红（口径单一来源，页面不硬编码阈值） */
export const ADMISSION_SCORE_GOOD = 80;
export const ADMISSION_SCORE_WARN = 60;
/** 无样品记录时质量维度的中性基准分（不因缺数据隐性扣分） */
export const ADMISSION_QUALITY_NEUTRAL = 60;

/** 评分展示档位 */
export type AdmissionScoreTone = 'success' | 'warning' | 'error';

/** 评分档位判定：页面只读此处，不自行比较阈值 */
export function admissionScoreTone(total: number): AdmissionScoreTone {
  if (total >= ADMISSION_SCORE_GOOD) return 'success';
  if (total >= ADMISSION_SCORE_WARN) return 'warning';
  return 'error';
}

export type AdmissionGrade = 'A' | 'B' | 'C' | 'D';

export const admissionGradeLabel: Record<AdmissionGrade, string> = {
  A: 'A 优秀',
  B: 'B 良好',
  C: 'C 合格',
  D: 'D 不合格'
};

export interface AdmissionScorecard {
  id: string;
  partnerId: string;
  /** 六维得分 0–100 */
  scores: Record<AdmissionDimension, number>;
  /** 加权总分 0–100 */
  total: number;
  grade: AdmissionGrade;
  /** 维度说明（含财务健康度与样品结论引用） */
  notes: Record<AdmissionDimension, string>;
  /** 阻断/提示项：非空即需在审核弹窗里点名 */
  blockers: string[];
  scoredAt: string;
  scorer: string;
}

/**
 * 20261115-chenweihua：各维度的原始评估分（演示值，人工评审录入的成分保留在数据层，页面只读）。
 * 元组顺序：[partnerId, 资质, 产能, 价格, 地理位置]
 * 财务维度与质量体系维度不落库——前者由 finance.ts 实时算，后者由 X1 样品结论实时算，避免两份口径。
 */
const BASE_ROWS: [string, number, number, number, number][] = [
  ['p001', 92, 90, 86, 84],
  ['p002', 88, 84, 90, 82],
  ['p003', 76, 72, 78, 80],
  ['p004', 85, 80, 74, 88],
  ['p005', 90, 86, 82, 90],
  ['p006', 70, 74, 76, 78],
  ['p007', 80, 72, 88, 86],
  ['p008', 86, 78, 80, 78],
  ['p009', 72, 68, 74, 82],
  ['p010', 64, 60, 82, 76],
  ['p011', 90, 88, 78, 84],
  ['p012', 84, 90, 72, 76],
  ['p013', 74, 70, 76, 80],
  ['p014', 88, 82, 84, 86],
  ['p015', 86, 84, 80, 88],
  ['p016', 82, 76, 78, 84],
  ['p017', 90, 82, 86, 90],
  ['p018', 68, 66, 70, 74],
  ['p019', 58, 62, 72, 76],
  ['p020', 86, 80, 88, 82],
  ['p021', 42, 40, 46, 60],
  ['p022', 80, 74, 78, 82],
  ['p023', 52, 50, 58, 66],
  ['p024', 78, 72, 84, 80]
];

/**
 * 20261115-chenweihua：评分卡缓存改为非响应式容器。
 * 为什么：admissionScorecardOf 既被表格渲染列直接调用，又在函数内部写入缓存；
 * 若缓存是 reactive 对象，渲染期写入会触发「Maximum recursive updates exceeded」递归更新报错。
 * 缓存只用于留痕，不参与页面响应式，因此用普通数组即可。
 */
export const adb = {
  scorecards: [] as AdmissionScorecard[]
};

export function resetAdmissionScore(): void {
  adb.scorecards.length = 0;
}

/** 质量体系维度分：引用 X1 样品结论（合格率 + 验证评分），无样品记录按中性 60 */
function qualityScoreOf(partnerId: string): { score: number; note: string } {
  const stats = partnerSampleStats(partnerId);
  if (!stats.concluded) {
    return { score: ADMISSION_QUALITY_NEUTRAL, note: '无已出结论的样品验证记录，按中性 60 计' };
  }
  const rate = stats.passRate ?? 0;
  // 合格率 70% 起步映射到 70 分，每提升 1 个百分点加 0.4 分，验证评分加成最多 10 分
  const rateScore = Math.min(100, 70 + (rate - 0.7) * 40);
  const avgScore = stats.avgScore ?? 60;
  const score = Math.round(Math.max(0, Math.min(100, rateScore * 0.8 + avgScore * 0.2)));
  const rateText = `${(rate * 100).toFixed(0)}%`;
  return {
    score,
    note: `样品验证 ${stats.concluded} 次出结论，合格率 ${rateText}${stats.avgScore !== null ? `，验证评分 ${stats.avgScore.toFixed(0)}` : ''}`
  };
}

/** 财务维度分：取 finance.ts 的财务健康度自评分，财务缺失时按 60 中性并提示 */
function financeScoreOf(partnerId: string): { score: number; note: string; blockers: string[] } {
  const health = financeHealthOf(partnerId);
  if (!health) {
    return {
      score: ADMISSION_QUALITY_NEUTRAL,
      note: '未提供财务数据，按中性 60 计',
      blockers: ['未提供财务数据，无法评估财务健康度']
    };
  }
  const blockers: string[] = [];
  if (health.level === 'risk') blockers.push(...health.issues);
  const note = `资产负债率 ${(health.debtRatio * 100).toFixed(1)}%，经营现金流 ${health.finance.operatingCashFlow} 万元，${health.finance.auditOpinion}｜财务维度 ${health.score} 分`;
  return { score: health.score, note, blockers };
}

function gradeOf(total: number): AdmissionGrade {
  if (total >= 85) return 'A';
  if (total >= ADMISSION_PASS_SCORE) return 'B';
  if (total >= 60) return 'C';
  return 'D';
}

/**
 * 20261115-chenweihua：生成（或复用）某伙伴的准入评分卡。
 * 为什么现算而不是落库：财务与样品结论会随演示动作变化，评分卡若静态存盘会与页面看到的数据打架。
 */
export function admissionScorecardOf(partnerId: string): AdmissionScorecard {
  const base = BASE_ROWS.find(r => r[0] === partnerId);
  const qualification = base?.[1] ?? 60;
  const capacity = base?.[2] ?? 60;
  const price = base?.[3] ?? 60;
  const location = base?.[4] ?? 60;
  const fin = financeScoreOf(partnerId);
  const qua = qualityScoreOf(partnerId);

  const scores: Record<AdmissionDimension, number> = {
    qualification,
    finance: fin.score,
    capacity,
    quality: qua.score,
    price,
    location
  };
  const notes: Record<AdmissionDimension, string> = {
    qualification: '必备证照齐备、有效期内（临期证照需在宽限期前完成续证）',
    finance: fin.note,
    capacity: '产线规模与历史准时交付率评估',
    quality: qua.note,
    price: '历史报价水平与降本贡献评估',
    location: '物流半径与地缘/关税风险评估'
  };

  const total = Math.round(ADMISSION_DIMENSIONS.reduce((sum, d) => sum + scores[d] * ADMISSION_WEIGHTS[d], 0));
  const blockers = [...fin.blockers];
  if (total < ADMISSION_PASS_SCORE) blockers.push(`加权总分 ${total} 分低于准入通过线 ${ADMISSION_PASS_SCORE} 分`);

  const card: AdmissionScorecard = {
    id: `sc-${partnerId}`,
    partnerId,
    scores,
    total,
    grade: gradeOf(total),
    notes,
    blockers,
    scoredAt: '2026-11-10',
    scorer: '采购部·周敏'
  };
  const idx = adb.scorecards.findIndex(c => c.partnerId === partnerId);
  if (idx >= 0) adb.scorecards[idx] = card;
  else adb.scorecards.push(card);
  return card;
}

/** 评分卡维度明细（页面按此顺序渲染，权重与说明同源） */
export function admissionScorecardRows(card: AdmissionScorecard): {
  key: AdmissionDimension;
  label: string;
  desc: string;
  weight: number;
  score: number;
  /** 该维度加权贡献分 */
  weighted: number;
  note: string;
}[] {
  return ADMISSION_DIMENSIONS.map(key => ({
    key,
    label: admissionDimensionLabel[key],
    desc: admissionDimensionDesc[key],
    weight: ADMISSION_WEIGHTS[key],
    score: card.scores[key],
    weighted: Math.round(card.scores[key] * ADMISSION_WEIGHTS[key] * 10) / 10,
    note: card.notes[key]
  }));
}

/** 准入评分通过判定：通过线以上且无财务高风险阻断 */
export function admissionVerdict(card: AdmissionScorecard): { pass: boolean; reason: string } {
  if (card.blockers.length) return { pass: false, reason: card.blockers.join('；') };
  if (card.total < ADMISSION_PASS_SCORE)
    return { pass: false, reason: `加权总分 ${card.total} 分低于通过线 ${ADMISSION_PASS_SCORE} 分` };
  return { pass: true, reason: `加权总分 ${card.total} 分，达到通过线 ${ADMISSION_PASS_SCORE} 分且无财务阻断项` };
}
