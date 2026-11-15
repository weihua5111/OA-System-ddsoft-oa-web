/**
 * 指标在线动态监测 — 智能分析算法层（异常检测 / 诊断 / 贡献度 / 元监控）
 *
 * 依赖：@/types/api/indicator（纯类型）
 * 被依赖：data/service.ts、data/demoReaders.ts、data/grain.ts、视图组件
 * 约束：① 纯函数，不写状态、不读 DOM；② 只用可解释的统计方法，不引入 ML 依赖；
 *       ③ 接口态由后端给同名字段（forecast/anomalies），前端算法仅用于演示态与本地预演；
 *       ④ 本仓 ESLint 全局禁位运算，一律用四则运算实现；函数参数不超过 3 个，
 *       多参数一律收进 options 对象。
 *
 * 方法论来源（业界最佳实践，见 docs/20261115-指标在线动态监测系统-专业功能规划V1.0.md 第 2 章）：
 * - 基线：滚动均值 + 标准差（静态阈值之外的第二层，适合分布稳定的指标）；
 * - 季节性：对有同比序列的指标用「去年同期 × 同比因子」做基线，抗季节波动；
 * - 异常三分类：点异常（单点突刺后回归）/ 上下文异常（该时点异常，别的时段正常）/ 集体异常（连续劣化）；
 * - 元监控：以人工确认过的告警为标签，与算法检出对比算误报率与覆盖率。
 *
 * 预测与多粒度折叠在同目录 grain.ts（它们共享基线口径，放一起便于对照）。
 */
import type { AnomalyKind, AnomalyPoint, ContributionRow, DiagnosisCard, LampKey } from '@/types/api/indicator';

/** 算法参数（集中在此，避免散落的魔法数字） */
export const ANALYTICS = {
  /** 滚动基线窗口长度（月） */
  window: 3,
  /** 偏离基线多少倍标准差判为异常 */
  sigma: 2,
  /** 连续同向偏离多少期判为集体异常 */
  collective: 3,
  /** 预测步长（月） */
  horizon: 3,
  /** Holt 平滑系数：水平 */
  alpha: 0.5,
  /** Holt 平滑系数：趋势 */
  beta: 0.3,
  /** 置信带倍数（残差标准差） */
  band: 1.96
} as const;

export type BaselineMode = 'rolling' | 'seasonal';

export interface DetectOptions {
  mode?: BaselineMode;
  sigma?: number;
  /** 同比因子（用于季节基线），缺省按 1 处理 */
  growth?: number;
  /** 去年同期累计序列（季节基线用） */
  lastYear?: number[];
}

export interface DiagnoseInput {
  name: string;
  unit: string;
  value: number;
  plan: number;
  /** 近 N 期同比 */
  yoy?: number;
  /** 连续恶化期数 */
  streak?: number;
  anomalies?: AnomalyPoint[];
  contrib?: ContributionRow[];
  kind?: 'amount' | 'rate';
}

export function mean(list: number[]) {
  if (!list.length) return 0;
  return list.reduce((a, b) => a + b, 0) / list.length;
}

function stdDev(list: number[]) {
  if (list.length < 2) return 0;
  const m = mean(list);
  const variance = list.reduce((acc, v) => acc + (v - m) * (v - m), 0) / (list.length - 1);
  return Math.sqrt(variance);
}

/** 取最近 window 期的有效值（不含当前点，避免自证） */
function trailing(values: (number | null)[], index: number) {
  const out: number[] = [];
  for (let i = Math.max(0, index - ANALYTICS.window); i < index; i += 1) {
    const v = values[i];
    if (typeof v === 'number') out.push(v);
  }
  return out;
}

/** 季节基线：去年同期值 × 同比因子；没有去年同期时返回 null（调用方回退滚动基线） */
function seasonalBaseline(lastYear: number[], index: number, growth: number) {
  const ly = lastYear[index];
  if (typeof ly !== 'number' || ly === 0) return null;
  return ly * growth;
}

/**
 * 异常检测：返回点级异常标注。
 * mode='seasonal' 时用去年同期基线，否则用滚动均值。
 */
export function detectAnomalies(
  values: (number | null)[],
  labels: string[],
  options: DetectOptions = {}
): AnomalyPoint[] {
  const lastYear = options.lastYear ?? [];
  const mode = options.mode ?? (lastYear.length ? 'seasonal' : 'rolling');
  const k = options.sigma ?? ANALYTICS.sigma;
  const growth = options.growth ?? 1;
  const result: AnomalyPoint[] = [];

  values.forEach((value, index) => {
    if (typeof value !== 'number') return;
    const base = mode === 'seasonal' ? seasonalBaseline(lastYear, index, growth) : null;
    const hist = trailing(values, index);
    const baseline = base ?? (hist.length ? mean(hist) : value);
    const sigma = hist.length >= 2 ? stdDev(hist) : 0;
    if (!sigma) return;
    const score = Math.abs(value - baseline) / sigma;
    if (score < k) return;
    result.push({
      index,
      label: labels[index] ?? `${index + 1}`,
      value,
      baseline: round2(baseline),
      score: round2(score),
      kind: classify({ values, index, baseline }),
      dir: value >= baseline ? 1 : -1
    });
  });

  return result;
}

interface ClassifyInput {
  values: (number | null)[];
  index: number;
  baseline: number;
}

/**
 * 异常三分类：
 * - 集体异常：连续 >= collective 期同向偏离基线；
 * - 点异常：单点偏离且下一期回归基线附近；
 * - 上下文异常：其余（偏离但不属于集体趋势）。
 */
function classify(input: ClassifyInput): AnomalyKind {
  const { values, index, baseline } = input;
  const current = values[index];
  const dir = current !== null && current >= baseline ? 1 : -1;
  let streak = 1;
  for (let i = index + 1; i < values.length; i += 1) {
    const v = values[i];
    if (typeof v !== 'number') break;
    const sameDir = v >= baseline ? 1 : -1;
    if (sameDir !== dir) break;
    streak += 1;
  }
  if (streak >= ANALYTICS.collective) return '集体异常';
  const next = values[index + 1];
  const currentGap = current === null ? 0 : Math.abs(current - baseline);
  if (typeof next === 'number' && Math.abs(next - baseline) < currentGap * 0.5) return '点异常';
  return '上下文异常';
}

export function round2(v: number) {
  return Math.round(v * 100) / 100;
}

/**
 * 贡献度分解：把各部分对「实际 vs 计划」总偏离的贡献拆开并排序。
 * 比率类指标跨维度不可加，界面须标注「按偏离量分解」，因此算法不区分类型。
 */
export function contributions(parts: { name: string; value: number; plan: number }[]): ContributionRow[] {
  const rows = parts.map(p => ({
    name: p.name,
    value: p.value,
    contribution: round2(p.value - p.plan),
    share: 0,
    level: 'none' as LampKey
  }));
  const totalAbs = rows.reduce((acc, r) => acc + Math.abs(r.contribution), 0);
  return rows
    .map(r => ({
      ...r,
      share: totalAbs ? round2((Math.abs(r.contribution) / totalAbs) * 100) : 0,
      level: (r.contribution > 0 ? 'normal' : 'watch') as LampKey
    }))
    .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
}

/** 严重度：偏离幅度越大越严重 */
function severityOf(gapPct: number): LampKey {
  const abs = Math.abs(gapPct);
  if (abs >= 15) return 'warn';
  if (abs >= 5) return 'watch';
  return 'normal';
}

/** 判断依据：把事实逐条列出，不做推断 */
function buildEvidence(input: DiagnoseInput, gapPct: number): string[] {
  const { name, unit, value, plan } = input;
  const evidences: string[] = [];
  evidences.push(
    `当期 ${value}${unit}，${gapPct >= 0 ? '高于' : '低于'}计划 ${Math.abs(round2(value - plan))}${unit}（偏差 ${round2(gapPct)}%）`
  );
  if (typeof input.yoy === 'number') {
    evidences.push(`同比 ${input.yoy >= 0 ? '+' : ''}${round2(input.yoy)}%`);
  }
  if (input.streak && input.streak > 1) {
    evidences.push(`已连续 ${input.streak} 个周期偏离计划`);
  }
  const point = input.anomalies?.find(a => a.kind === '点异常');
  if (point) {
    evidences.push(`${point.label} 出现点异常（偏离基线 ${point.score} 倍标准差）`);
  }
  const collective = input.anomalies?.find(a => a.kind === '集体异常');
  if (collective) {
    evidences.push(`${collective.label} 起出现集体异常（连续同向偏离）`);
  }
  const top = (input.contrib ?? []).slice(0, 2).filter(c => Math.abs(c.contribution) > 0);
  if (top.length) {
    evidences.push(
      `主要来源：${top.map(c => `${c.name}（${c.contribution > 0 ? '+' : ''}${c.contribution}${unit}）`).join('、')}`
    );
  }
  if (!evidences.length) {
    evidences.push(`${name} 当前无明显偏离证据`);
  }
  return evidences;
}

/** 建议动作：按证据类型给出可执行动作 */
function buildActions(input: DiagnoseInput): string[] {
  const actions: string[] = [];
  const top = (input.contrib ?? []).slice(0, 1).filter(c => Math.abs(c.contribution) > 0);
  if (top.length) {
    actions.push(`核实 ${top[0].name} 的数据报送与口径，确认偏离是否属实`);
  }
  if (input.streak && input.streak > 1) {
    actions.push('连续偏离已达预警门槛，建议发起处置工单并明确整改时间');
  }
  if (input.anomalies?.some(a => a.kind === '集体异常')) {
    actions.push('呈持续劣化趋势，建议复盘上期整改措施落实情况');
  }
  if (!actions.length) {
    actions.push('偏离幅度在正常波动区间，保持常规监控即可');
  }
  return actions;
}

/**
 * 一句话诊断卡：把「偏离 → 主因 → 建议」串成可读结论。
 * 规则透明、无黑盒；数据不足时只给事实不给推断。
 */
export function diagnose(input: DiagnoseInput): DiagnosisCard {
  const { name, value, plan } = input;
  const gap = value - plan;
  const gapPct = plan ? (gap / plan) * 100 : 0;
  const evidences = buildEvidence(input, gapPct);
  const actions = buildActions(input);
  const top = (input.contrib ?? []).slice(0, 1).filter(c => Math.abs(c.contribution) > 0);
  const mainCause = top.length ? `，主因 ${top[0].name}` : '';
  const summary = `${name}当期 ${gap >= 0 ? '高于' : '低于'}计划 ${Math.abs(round2(gapPct))}%${mainCause}。`;
  return {
    summary,
    evidences: evidences.slice(0, 4),
    actions: actions.slice(0, 3),
    severity: severityOf(gapPct)
  };
}

/**
 * 元监控：以「已确认告警」为标签，与算法检出对比，算误报率与覆盖率。
 * 这是监控系统的监控 —— 没有它，无法知道检测器本身是否还有效。
 */
export function detectMeta(input: {
  /** 算法检出条数 */
  detected: number;
  /** 人工确认过的告警条数 */
  labeled: number;
  /** 两者重合条数 */
  hit: number;
  /** 参与评估的期数 */
  periods: number;
}): { precision: number; recall: number; falseRate: number; coverage: number; missed: number } {
  const precision = input.detected ? round2((input.hit / input.detected) * 100) : 0;
  const recall = input.labeled ? round2((input.hit / input.labeled) * 100) : 0;
  const falseRate = round2(100 - precision);
  const coverage = round2((input.labeled / Math.max(1, input.periods)) * 100);
  return { precision, recall, falseRate, coverage, missed: input.labeled - input.hit };
}
