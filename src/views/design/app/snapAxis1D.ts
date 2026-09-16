/**
 * 2026-09-17 chenweihua：一维吸附轴（学 snap-axis / refline 分桶，无第三方依赖）。
 * 意图：按 round(value) 分桶，容差内 O(桶宽) 查找，替代全表扫描。
 */
export class SnapAxis1D {
  /** key = Math.round(value) → 该桶内精确值 */
  private buckets = new Map<number, number[]>();

  clear() {
    this.buckets.clear();
  }

  add(value: number) {
    if (!Number.isFinite(value)) return;
    const k = Math.round(value);
    let list = this.buckets.get(k);
    if (!list) {
      list = [];
      this.buckets.set(k, list);
    }
    for (let i = 0; i < list.length; i++) {
      if (list[i] === value) return;
    }
    list.push(value);
  }

  /** 容差内全部精确值 */
  collect(value: number, tolerance: number): number[] {
    if (!Number.isFinite(value) || tolerance < 0) return [];
    const lo = Math.floor(value - tolerance);
    const hi = Math.ceil(value + tolerance);
    const out: number[] = [];
    for (let k = lo; k <= hi; k++) {
      const list = this.buckets.get(k);
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        if (Math.abs(v - value) <= tolerance) out.push(v);
      }
    }
    return out;
  }

  /** 容差内最近的一个精确值；无则 null */
  nearest(value: number, tolerance: number): number | null {
    const list = this.collect(value, tolerance);
    if (list.length === 0) return null;
    let best = list[0];
    let bestD = Math.abs(best - value);
    for (let i = 1; i < list.length; i++) {
      const d = Math.abs(list[i] - value);
      if (d < bestD) {
        best = list[i];
        bestD = d;
      }
    }
    return best;
  }
}
