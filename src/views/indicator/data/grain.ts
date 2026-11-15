/**
 * 指标在线动态监测 — 多粒度折叠与预测（口径最易算错的一层）
 *
 * 依赖：@/types/api/indicator（纯类型）、data/analytics.ts（基线与异常检测）
 * 被依赖：data/demoReaders.ts、data/analytics.spec.ts
 * 约束：① 纯函数；② **累计序列只能取期末值**，当期值序列才求和/取平均；
 *       ③ 折叠后季节基线用去年同期同粒度累计；④ 预测只在月粒度外推。
 */
import type { AnomalyPoint, ForecastBand } from '@/types/api/indicator';
import { ANALYTICS, detectAnomalies, mean, round2 } from './analytics';

export interface FoldOptions {
  grain: '月' | '季' | '年';
  kind: 'amount' | 'rate';
  /**
   * 折叠口径：
   * - period（默认）：序列是「当期值」→ 量指标求和、率指标取平均；
   * - cumulative：序列是「累计值」→ 只能取**期末值**（季末累计 / 年末累计），
   *   绝不能求和，否则 10+20+30 会被当成 Q1 累计（真实值是 30）。
   */
  mode?: 'period' | 'cumulative';
}

/**
 * Holt 线性趋势预测：对已有的期末序列做水平/趋势二阶平滑，外推 horizon 期。
 * 返回预测值与残差置信带；置信带随步长线性展宽。
 */
export function forecastBand(values: (number | null)[], labels: string[], horizon = ANALYTICS.horizon): ForecastBand {
  const points = values.filter((v): v is number => typeof v === 'number');
  if (points.length < 3) {
    return { labels: [], value: [], lower: [], upper: [] };
  }
  const alpha = ANALYTICS.alpha;
  const beta = ANALYTICS.beta;
  let level = points[0];
  let trend = points[1] - points[0];
  const residuals: number[] = [];
  for (let i = 1; i < points.length; i += 1) {
    const prevLevel = level;
    level = alpha * points[i] + (1 - alpha) * (level + trend);
    trend = beta * (level - prevLevel) + (1 - beta) * trend;
    residuals.push(Math.abs(points[i] - (prevLevel + trend)));
  }
  const sigma = residuals.length ? mean(residuals) : 0;

  // 基线月份取「最后一个有数据的期」，不能取标签轴最后一项：
  // 数据只到 10 月而轴有 12 项时，按 12 月推会得到 1月/2月/3月，与真实月份重名。
  let baseIdx = -1;
  values.forEach((v, i) => {
    if (typeof v === 'number') baseIdx = i;
  });
  if (baseIdx < 0) return { labels: [], value: [], lower: [], upper: [] };
  const baseMonth = parseMonth(labels[baseIdx] ?? '');
  const outLabels: string[] = [];
  const outValue: (number | null)[] = [];
  const outLower: (number | null)[] = [];
  const outUpper: (number | null)[] = [];

  for (let step = 1; step <= horizon; step += 1) {
    const value = level + trend * step;
    const spread = sigma * Math.sqrt(step) * ANALYTICS.band;
    outLabels.push(nextLabel(baseMonth, step));
    outValue.push(round2(value));
    outLower.push(round2(value - spread));
    outUpper.push(round2(value + spread));
  }
  return { labels: outLabels, value: outValue, lower: outLower, upper: outUpper };
}

/** 「10月」→ 10；解析不出来时按 1 月兜底 */
function parseMonth(label: string) {
  const m = /(\d+)\s*月/.exec(label);
  return m ? Number(m[1]) : 1;
}

/** 「10月」→「11月」式的下一期标签；跨年标「次年」避免与轴上月份重名 */
function nextLabel(month: number, step: number) {
  const total = month - 1 + step;
  const m = (total % 12) + 1;
  return total >= 12 ? `次年${m}月` : `${m}月`;
}

/**
 * 多粒度折叠：把月度序列折成季/年。
 * - 当期值序列：可加指标求和，不可加指标（比率）取平均 —— 这正是语义层「可加性」的用处；
 * - 累计值序列：取期末值（季末累计 / 年末累计），求和会重复计数。
 */
export function foldGrain(
  values: (number | null)[],
  labels: string[],
  options: FoldOptions
): { labels: string[]; values: (number | null)[] } {
  const { grain, kind } = options;
  if (grain === '月') return { labels: [...labels], values: [...values] };
  const size = grain === '季' ? 3 : 12;
  const cumulative = options.mode === 'cumulative';
  const outLabels: string[] = [];
  const outValues: (number | null)[] = [];
  for (let i = 0; i < values.length; i += size) {
    const chunk = values.slice(i, i + size);
    const valid = chunk.filter((v): v is number => typeof v === 'number');
    outLabels.push(grain === '季' ? `${Math.floor(i / size) + 1}季度` : '全年');
    if (!valid.length) {
      outValues.push(null);
    } else if (cumulative) {
      // 累计序列：取该粒度内的最后一个有效值（期末累计）
      outValues.push(round2(valid[valid.length - 1]));
    } else {
      const total = kind === 'rate' ? mean(valid) : valid.reduce((a, b) => a + b, 0);
      outValues.push(round2(total));
    }
  }
  return { labels: outLabels, values: outValues };
}

export interface GrainInput {
  /** 本年累计 */
  cum: (number | null)[];
  /** 本年累计计划 */
  plan: number[];
  /** 去年当期值（图表「去年同期」柱） */
  lastYear?: number[];
  /** 去年同期累计（同比与季节基线用） */
  lastCum?: number[];
  /** 月度标签 */
  labels: string[];
  /** 量指标可加（求和），率指标不可加（取平均） */
  kind: 'amount' | 'rate';
  /** 目标粒度 */
  grain: '月' | '季' | '年';
}

export interface GrainSeries {
  grain: '月' | '季' | '年';
  labels: string[];
  /** 本年累计（同粒度，取期末累计） */
  cum: (number | null)[];
  /** 本年累计计划（同粒度，取期末累计） */
  plan: number[];
  /** 去年同期当期值（同粒度，量求和 / 率取平均） */
  lastYear: number[];
  /** 去年同期累计（同粒度，取期末累计） */
  lastCum: number[];
  yoy: (number | null)[];
  forecast: ForecastBand;
  anomalies: AnomalyPoint[];
}

/** 非月粒度不做外推（跨年无数据），用空带表示「不预测」而不是「预测为 0」 */
const EMPTY_FORECAST: ForecastBand = { labels: [], value: [], lower: [], upper: [] };

/** 末尾连续的未出数月份（如 11/12 月还没数）要裁掉：否则图表尾部是空槽，预测标签还会与轴上月份重名 */
function trailingCount(values: (number | null)[]) {
  let last = -1;
  values.forEach((v, i) => {
    if (typeof v === 'number') last = i;
  });
  return last + 1;
}

/**
 * 把「累计 + 计划 + 去年同期当期值 + 去年同期累计」整套序列折到目标粒度，
 * 并重算同比、预测与异常。
 *
 * 关键点：
 * 1) 「去年同期柱」用去年当期值（period 口径：量求和 / 率取平均），
 *    同比与季节基线用去年同期累计（cumulative 口径：取期末值）；
 * 2) 本年累计、计划、去年同期累计都是**累计序列**，折叠只能取期末值，
 *    求和会重复计数（10+20+30≠Q1 累计，Q1 累计就是 30）；
 * 3) 折叠后季节基线用去年同期同粒度累计（growth 取 1），
 *    否则拿去年同期月值当基线会把季度点判成异常；
 * 4) 预测置信带只在月粒度外推：季/年外推要跨年，而次年数据尚不存在，
 *    编一个「5季度」或跨年标签都属于假数据。
 */
export function grainSeries(input: GrainInput): GrainSeries {
  const options: FoldOptions = { grain: input.grain, kind: input.kind };
  const cumOptions: FoldOptions = { ...options, mode: 'cumulative' };
  const keep = trailingCount(input.cum);
  const labels = input.labels.slice(0, keep);
  const cum = foldGrain(input.cum.slice(0, keep), labels, cumOptions);
  const plan = foldGrain(input.plan.slice(0, keep), labels, cumOptions);
  const lastYear = input.lastYear?.length ? foldGrain(input.lastYear.slice(0, keep), labels, options) : null;
  const lastCum = input.lastCum?.length ? foldGrain(input.lastCum.slice(0, keep), labels, cumOptions) : null;
  const lastYearValues = (lastYear?.values ?? []).map(v => (typeof v === 'number' ? v : 0));
  const lastCumValues = (lastCum?.values ?? []).map(v => (typeof v === 'number' ? v : 0));

  const yoy: (number | null)[] = cum.values.map((v, i) => {
    const base = lastCumValues[i];
    if (typeof v !== 'number' || !base) return null;
    return input.kind === 'rate' ? round2(v - base) : round2(((v - base) / base) * 100);
  });

  const forecast = input.grain === '月' ? forecastBand(cum.values, cum.labels) : EMPTY_FORECAST;
  const anomalies = detectAnomalies(cum.values, cum.labels, {
    mode: 'seasonal',
    growth: 1,
    lastYear: lastCumValues
  });

  return {
    grain: input.grain,
    labels: cum.labels,
    cum: cum.values,
    plan: plan.values.map(v => v ?? 0),
    lastYear: lastYearValues,
    lastCum: lastCumValues,
    yoy,
    forecast,
    anomalies
  };
}
