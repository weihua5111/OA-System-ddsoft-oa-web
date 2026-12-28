/**
 * 20261227：投资后评价标杆（AUDIT-TOP-TIER 3.0 L1）—— 前端确定性财务计算。
 * 仅做 IRR / NPV / 静态与动态回收期 / 敏感性测算，纯函数、不引第三方库；
 * 金额单位统一为万元，利率入参为百分数（如 8 表示 8%）。
 * 所有结果仅用于演示态后评价分析，不替代正式财务复核与审计底稿。
 */

/** 净现值：ratePct 为百分数，cfs[0] 为期初现金流（通常为负投资） */
export function npv(ratePct: number, cfs: number[]): number {
  const r = ratePct / 100;
  if (!Number.isFinite(r)) return Number.NaN;
  return cfs.reduce((acc, cf, t) => acc + cf / (1 + r) ** t, 0);
}

function npvAt(rate: number, cfs: number[]): number {
  return cfs.reduce((acc, cf, t) => acc + cf / (1 + rate) ** t, 0);
}

/**
 * 内部收益率（百分数）。先在 [-99%, 1000%] 区间扫描变号，再二分逼近；
 * 不存在唯一变号根（如全正现金流）时返回 null，由 UI 显示“不适用”。
 */
export function irr(cfs: number[]): number | null {
  if (!cfs.length || cfs.every(cf => cf >= 0)) return null;
  const loScan = -0.99;
  const hiScan = 10;
  const steps = 2198;
  let prevRate = loScan;
  let prevNpv = npvAt(prevRate, cfs);
  let bracket: [number, number] | null = null;
  for (let i = 1; i <= steps; i += 1) {
    const rate = loScan + ((hiScan - loScan) * i) / steps;
    const curNpv = npvAt(rate, cfs);
    if (Number.isFinite(prevNpv) && Number.isFinite(curNpv) && prevNpv * curNpv <= 0 && prevNpv !== curNpv) {
      bracket = [prevRate, rate];
      break;
    }
    prevRate = rate;
    prevNpv = curNpv;
  }
  if (!bracket) return null;
  let [lo, hi] = bracket;
  let flo = npvAt(lo, cfs);
  for (let i = 0; i < 200; i += 1) {
    const mid = (lo + hi) / 2;
    const fm = npvAt(mid, cfs);
    if (Math.abs(fm) < 1e-7) return mid * 100;
    if (flo * fm <= 0) {
      hi = mid;
    } else {
      lo = mid;
      flo = fm;
    }
  }
  return ((lo + hi) / 2) * 100;
}

/** 静态投资回收期（年，含小数插值）；累计现金流始终未回正返回 null */
export function paybackStatic(cfs: number[]): number | null {
  let cum = 0;
  for (let t = 0; t < cfs.length; t += 1) {
    const prev = cum;
    cum += cfs[t];
    if (t > 0 && prev < 0 && cum >= 0 && cfs[t] > 0) {
      return t - 1 + -prev / cfs[t];
    }
  }
  return null;
}

/** 动态投资回收期（年）：先按基准收益率折现再求累计回收 */
export function paybackDynamic(ratePct: number, cfs: number[]): number | null {
  const r = ratePct / 100;
  const discounted = cfs.map((cf, t) => cf / (1 + r) ** t);
  return paybackStatic(discounted);
}

export interface InvOpYear {
  /** 对应现金流数组下标（年份 t） */
  cfIndex: number;
  /** 营业收入（万元，税前） */
  revenue: number;
  /** 营业成本（万元，税前） */
  cost: number;
  /** 变动成本占营业成本比例（0–1），用于销量敏感性 */
  varCostRatio: number;
}

export type SensFactor = 'price' | 'cost' | 'volume';

export const SENS_FACTOR_META: Array<{ key: SensFactor; name: string; unit: string }> = [
  { key: 'price', name: '产品单价', unit: '单价变动' },
  { key: 'cost', name: '单位成本', unit: '成本变动' },
  { key: 'volume', name: '产销量', unit: '销量变动' }
];

export interface ShockInput {
  baseCfs: number[];
  opYears: InvOpYear[];
  factor: SensFactor;
  deltaPct: number;
}

/**
 * 敏感性测算：对经营年度的收入/成本施加 ±10% 等变动，重建现金流并计算 IRR。
 * - price：收入随单价变动，成本不变；
 * - cost：成本随单位成本变动，收入不变；
 * - volume：收入与变动成本随销量同比例变动，固定成本不变。
 * 建设期资本开支等非经营现金流保持不变。
 */
export function irrAfterShock(input: ShockInput): number | null {
  const { baseCfs, opYears, factor, deltaPct } = input;
  const d = deltaPct / 100;
  const next = [...baseCfs];
  for (const op of opYears) {
    const idx = op.cfIndex;
    if (idx >= 0 && idx < next.length) {
      let nextNet = op.revenue - op.cost;
      if (factor === 'price') {
        nextNet = op.revenue * (1 + d) - op.cost;
      } else if (factor === 'cost') {
        nextNet = op.revenue - op.cost * (1 + d);
      } else {
        const varCost = op.cost * op.varCostRatio;
        const fixedCost = op.cost - varCost;
        nextNet = op.revenue * (1 + d) - (varCost * (1 + d) + fixedCost);
      }
      next[idx] = nextNet;
    }
  }
  return irr(next);
}

/** 偏差率（%）：(actual - plan) / |plan| * 100；plan 为 0 时返回 null */
export function deviationPct(plan: number, actual: number): number | null {
  if (Math.abs(plan) < 1e-9) return null;
  return ((actual - plan) / Math.abs(plan)) * 100;
}

/** 百分数偏差（百分点） */
export function deltaPoint(planPct: number | null, actualPct: number | null): number | null {
  if (planPct === null || actualPct === null) return null;
  return actualPct - planPct;
}

export function round1(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return v.toFixed(1);
}

export function round2(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return v.toFixed(2);
}

export function fmtWan(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return Math.round(v).toLocaleString('zh-CN');
}
