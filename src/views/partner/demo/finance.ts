// 20261115-chenweihua：伙伴财务健康度数据层（规格书 X4：资产负债率/现金流纳入准入评分卡与周期复审）。
// 依赖：无（纯数据）。被依赖：demo/admission-score.ts（评分卡财务维度）、admission.vue、components/PvReviewPanel.vue、components/PvAdmissionScorecard.vue。
// 约束：阈值只在本文定义（口径单一来源）；资产负债率由总负债/总资产派生，不另存字段，避免两份口径打架；
//       财务健康等级分 healthy/warn/risk 三档，risk 的判定条件全部在 financeHealthOf 内，页面只读结论不改判定。
import { reactive } from 'vue';

/** 审计意见类型（财务报告） */
export type AuditOpinion = '无保留意见' | '带强调事项段' | '保留意见' | '无法表示意见' | '否定意见';

/** 财务健康等级：healthy 健康 / warn 关注 / risk 高风险 */
export type FinanceLevel = 'healthy' | 'warn' | 'risk';

/** 审计意见对应的标签色语义（naive-ui tag type） */
export type FinanceAuditTag = 'success' | 'info' | 'warning' | 'error';

export interface FinanceAuditTagType {
  无保留意见: 'success';
  带强调事项段: 'info';
  保留意见: 'warning';
  无法表示意见: 'error';
  否定意见: 'error';
}

export const auditOpinionTagType: Record<AuditOpinion, FinanceAuditTag> = {
  无保留意见: 'success',
  带强调事项段: 'info',
  保留意见: 'warning',
  无法表示意见: 'error',
  否定意见: 'error'
};

/** 资产负债率关注线：超过即进入 warn 档 */
export const FINANCE_DEBT_RATIO_WARN = 0.7;
/** 资产负债率高风险线：超过即进入 risk 档 */
export const FINANCE_DEBT_RATIO_RISK = 0.85;
/** 经营现金流为负即高风险（低价供应商爆雷的典型前兆） */
export const FINANCE_CASH_FLOW_NEGATIVE = 0;
/** 准入评分卡财务维度自评合格线（总分 ≥ 该值方建议通过准入） */
export const ADMISSION_FINANCE_PASS_SCORE = 60;

/**
 * 伙伴财务快照（演示种子，单位：万元）。
 * 覆盖 24 家在册伙伴，包含正常/关注/高风险三类，以及资产负债率处于阈值边界（0.70 / 0.85）的样本。
 */
export interface PartnerFinance {
  partnerId: string;
  /** 报告期 */
  period: string;
  /** 总资产（万元） */
  totalAssets: number;
  /** 总负债（万元） */
  totalLiabilities: number;
  /** 经营活动现金流净额（万元） */
  operatingCashFlow: number;
  /** 营业收入（万元） */
  revenue: number;
  /** 净利润（万元） */
  netProfit: number;
  /** 审计意见 */
  auditOpinion: AuditOpinion;
  /** 审计机构 */
  auditor: string;
  /** 报告出具日 */
  reportDate: string;
}

/**
 * 20261115-chenweihua：财务种子用元组表再映射成对象——字段多、逐字段写对象太啰嗦，
 * 且阈值边界样本（负债率 0.70 / 0.85、现金流为 0）必须一眼可核对，元组最直观。
 * 元组顺序：[partnerId, 总资产, 总负债, 经营现金流, 营收, 净利润, 审计意见, 审计机构, 报告期, 报告日]
 */
const FINANCE_ROWS: [string, number, number, number, number, number, AuditOpinion, string, string, string][] = [
  ['p001', 42000, 16800, 5200, 38000, 3600, '无保留意见', '致衡会计师事务所', '2026-Q2', '2026-08-20'],
  ['p002', 26000, 10400, 2800, 22000, 1900, '无保留意见', '中汇会计师事务所', '2026-Q2', '2026-08-22'],
  ['p003', 18000, 10800, 900, 15000, 800, '无保留意见', '中汇会计师事务所', '2026-Q2', '2026-08-25'],
  ['p004', 12000, 8400, 600, 9800, 420, '带强调事项段', '立信会计师事务所', '2026-Q2', '2026-08-28'],
  ['p005', 9000, 2700, 1500, 7600, 1100, '无保留意见', '致衡会计师事务所', '2026-Q2', '2026-09-01'],
  ['p006', 34000, 23800, 1200, 29000, 1500, '保留意见', '国富天健会计师事务所', '2026-Q2', '2026-09-03'],
  ['p007', 7000, 4550, 800, 6000, 500, '无保留意见', '立信会计师事务所', '2026-Q2', '2026-09-05'],
  ['p008', 15000, 6000, 2100, 13000, 1200, '无保留意见', '致衡会计师事务所', '2026-Q2', '2026-09-06'],
  ['p009', 5200, 3900, 120, 4800, 180, '保留意见', '国富天健会计师事务所', '2026-Q2', '2026-09-08'],
  ['p010', 9800, 8820, -620, 8600, -430, '保留意见', '国富天健会计师事务所', '2026-Q1', '2026-05-30'],
  ['p011', 21000, 8400, 3100, 18000, 2400, '无保留意见', '中汇会计师事务所', '2026-Q2', '2026-08-21'],
  ['p012', 46000, 32200, 2600, 39000, 2100, '无保留意见', '致衡会计师事务所', '2026-Q2', '2026-08-23'],
  ['p013', 16000, 8800, 1400, 14000, 900, '无保留意见', '立信会计师事务所', '2026-Q2', '2026-08-26'],
  ['p014', 11000, 3300, 1700, 9500, 1300, '无保留意见', '致衡会计师事务所', '2026-Q2', '2026-08-29'],
  ['p015', 19000, 7600, 1900, 16000, 1600, '无保留意见', '中汇会计师事务所', '2026-Q2', '2026-09-02'],
  ['p016', 8000, 4800, 700, 7200, 400, '带强调事项段', '立信会计师事务所', '2026-Q2', '2026-09-04'],
  ['p017', 13000, 3900, 1600, 11000, 1400, '无保留意见', '致衡会计师事务所', '2026-Q2', '2026-09-07'],
  ['p018', 24000, 16800, 1500, 21000, 1200, '保留意见', '国富天健会计师事务所', '2026-Q2', '2026-09-09'],
  ['p019', 6800, 5780, -180, 5900, -260, '无法表示意见', '国富天健会计师事务所', '2026-Q1', '2026-06-12'],
  ['p020', 14000, 4900, 1800, 12500, 1500, '无保留意见', '中汇会计师事务所', '2026-Q2', '2026-09-10'],
  ['p021', 4200, 3780, -900, 3000, -1500, '否定意见', '国富天健会计师事务所', '2025-Q4', '2026-03-28'],
  ['p022', 10500, 6300, 1100, 9200, 800, '无保留意见', '立信会计师事务所', '2026-Q2', '2026-09-11'],
  ['p023', 6000, 4800, 150, 3800, -120, '保留意见', '国富天健会计师事务所', '2026-Q1', '2026-05-28'],
  ['p024', 7500, 3000, 900, 6800, 620, '无保留意见', '致衡会计师事务所', '2026-Q2', '2026-09-12']
];

export const financeSeed: PartnerFinance[] = FINANCE_ROWS.map(
  ([
    partnerId,
    totalAssets,
    totalLiabilities,
    operatingCashFlow,
    revenue,
    netProfit,
    auditOpinion,
    auditor,
    period,
    reportDate
  ]) => ({
    partnerId,
    period,
    totalAssets,
    totalLiabilities,
    operatingCashFlow,
    revenue,
    netProfit,
    auditOpinion,
    auditor,
    reportDate
  })
);

export const fdb = reactive({
  finances: financeSeed.map(f => ({ ...f }))
});

export function resetFinance(): void {
  fdb.finances = financeSeed.map(f => ({ ...f }));
}

/** 资产负债率（0–1）：总负债 / 总资产；总资产为 0 时返回 1（视为资不抵债口径的极端值） */
export function debtRatioOf(f: PartnerFinance): number {
  if (!f.totalAssets) return 1;
  return f.totalLiabilities / f.totalAssets;
}

export interface FinanceHealth {
  finance: PartnerFinance;
  /** 资产负债率 0–1 */
  debtRatio: number;
  /** 净利率 0–1（净利润/营收） */
  profitMargin: number;
  level: FinanceLevel;
  /** 财务维度自评分 0–100 */
  score: number;
  /** 风险/关注事项（每条都是可读结论，页面直接展示） */
  issues: string[];
  /** 建议动作 */
  advice: string;
}

/** 负债档位分：负债率越低越好，三个阈值段线性取分 */
function debtScoreOf(debtRatio: number): number {
  if (debtRatio > FINANCE_DEBT_RATIO_RISK) return 35;
  if (debtRatio > FINANCE_DEBT_RATIO_WARN) return 60;
  if (debtRatio > 0.5) return 85;
  return 100;
}

/** 现金流档位分：经营现金流为负直接判低分（爆雷前兆） */
function cashScoreOf(operatingCashFlow: number): number {
  if (operatingCashFlow < FINANCE_CASH_FLOW_NEGATIVE) return 30;
  if (operatingCashFlow === FINANCE_CASH_FLOW_NEGATIVE) return 60;
  return 100;
}

/** 审计意见档位分 */
function auditScoreOf(opinion: AuditOpinion): number {
  if (opinion === '否定意见') return 20;
  if (opinion === '无法表示意见') return 30;
  if (opinion === '保留意见') return 60;
  if (opinion === '带强调事项段') return 85;
  return 100;
}

/** 收集财务异常项（每条都是可读结论，页面直接展示） */
function collectIssues(finance: PartnerFinance, debtRatio: number): string[] {
  const issues: string[] = [];
  if (debtRatio > FINANCE_DEBT_RATIO_RISK)
    issues.push(
      `资产负债率 ${(debtRatio * 100).toFixed(1)}%，已超 ${(FINANCE_DEBT_RATIO_RISK * 100).toFixed(0)}% 高风险线`
    );
  else if (debtRatio > FINANCE_DEBT_RATIO_WARN)
    issues.push(
      `资产负债率 ${(debtRatio * 100).toFixed(1)}%，高于 ${(FINANCE_DEBT_RATIO_WARN * 100).toFixed(0)}% 关注线`
    );
  if (finance.operatingCashFlow < 0)
    issues.push(`经营现金流为负（${finance.operatingCashFlow} 万元），存在履约资金链风险`);
  else if (finance.operatingCashFlow === 0) issues.push('经营现金流为零，利润未转化为现金');
  if (finance.auditOpinion !== '无保留意见') issues.push(`审计意见为「${finance.auditOpinion}」`);
  if (finance.netProfit < 0) issues.push(`净利润为负（${finance.netProfit} 万元）`);
  return issues;
}

/** 高风险判定：负债率超线、现金流为负、审计意见为否定/无法表示 */
function isHighRisk(finance: PartnerFinance, debtRatio: number): boolean {
  if (debtRatio > FINANCE_DEBT_RATIO_RISK) return true;
  if (finance.operatingCashFlow < 0) return true;
  return finance.auditOpinion === '否定意见' || finance.auditOpinion === '无法表示意见';
}

/**
 * 20261115-chenweihua：财务健康度判定与自评分。
 * 为什么把判定放数据层：准入评分卡与复审面板都要用同一套结论，页面各自判断必然出现两套口径。
 */
export function financeHealthOf(partnerId: string): FinanceHealth | undefined {
  const finance = fdb.finances.find(f => f.partnerId === partnerId);
  if (!finance) return undefined;
  const debtRatio = debtRatioOf(finance);
  const profitMargin = finance.revenue ? finance.netProfit / finance.revenue : 0;

  const score = Math.round(
    debtScoreOf(debtRatio) * 0.45 +
      cashScoreOf(finance.operatingCashFlow) * 0.35 +
      auditScoreOf(finance.auditOpinion) * 0.2
  );
  const issues = collectIssues(finance, debtRatio);

  let level: FinanceLevel = 'healthy';
  if (isHighRisk(finance, debtRatio)) level = 'risk';
  else if (issues.length > 0) level = 'warn';

  let advice = '财务状况健康，按常规付款条件执行';
  if (level === 'risk') advice = '建议暂停常规授信，改用预付/现款结算或要求提供履约保函';
  else if (level === 'warn') advice = '建议缩短付款账期并按月跟踪现金流与负债率变化';

  return { finance, debtRatio, profitMargin, level, score, issues, advice };
}

export const financeLevelLabel: Record<FinanceLevel, string> = {
  healthy: '健康',
  warn: '关注',
  risk: '高风险'
};

/** 财务健康度汇总：供仪表盘/复审页统计 */
export function financeMetrics(): {
  total: number;
  healthy: number;
  warn: number;
  risk: number;
  negativeCashFlow: number;
  /** 平均资产负债率 0–1 */
  avgDebtRatio: number;
} {
  const list = fdb.finances.map(f => financeHealthOf(f.partnerId)).filter((x): x is FinanceHealth => Boolean(x));
  const debtSum = list.reduce((sum, x) => sum + x.debtRatio, 0);
  return {
    total: list.length,
    healthy: list.filter(x => x.level === 'healthy').length,
    warn: list.filter(x => x.level === 'warn').length,
    risk: list.filter(x => x.level === 'risk').length,
    negativeCashFlow: list.filter(x => x.finance.operatingCashFlow < 0).length,
    avgDebtRatio: list.length ? debtSum / list.length : 0
  };
}

/** 风险等级排序权重：risk 最前、warn 次之、healthy 最后 */
function levelWeight(level: FinanceLevel): number {
  if (level === 'risk') return 0;
  if (level === 'warn') return 1;
  return 2;
}

/** 财务健康度列表（按风险等级排序：risk → warn → healthy，同级按负债率降序） */
export function financeHealthList(): FinanceHealth[] {
  return fdb.finances
    .map(f => financeHealthOf(f.partnerId))
    .filter((x): x is FinanceHealth => Boolean(x))
    .sort((a, b) => levelWeight(a.level) - levelWeight(b.level) || b.debtRatio - a.debtRatio);
}
