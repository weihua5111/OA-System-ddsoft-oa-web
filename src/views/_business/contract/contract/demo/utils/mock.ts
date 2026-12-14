/** 固定种子随机（保证演示数据每次一致） */
export function createSeededRandom(seed: number): () => number {
  // 线性同余（Numerical Recipes 参数）：状态始终落在 [0, 2^32) 内。
  // 用取模而非位运算，既满足仓库 no-bitwise 规则，数值范围也在 Number 安全整数内。
  const MOD = 4294967296;
  let state = seed % MOD;
  return () => {
    state = (state * 1664525 + 1013904223) % MOD;
    return state / MOD;
  };
}

/** 从一个数组里随机取一项 */
export function pickOne<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

/** 随机取 count 项（不重复） */
export function pickMany<T>(rng: () => number, arr: readonly T[], count: number): T[] {
  const copy = [...arr];
  const result: T[] = [];
  const n = Math.min(count, copy.length);
  for (let i = 0; i < n; i += 1) {
    const idx = Math.floor(rng() * copy.length);
    result.push(copy.splice(idx, 1)[0]);
  }
  return result;
}

/** 生成区间随机整数 [min, max] */
export function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

/** 生成区间随机小数，保留两位 */
export function randFloat(rng: () => number, min: number, max: number): number {
  return Number((rng() * (max - min) + min).toFixed(2));
}

/** 生成区间随机整数（元），用于金额类字段 */
export function randAmount(rng: () => number, min: number, max: number): number {
  return Math.round(rng() * (max - min) + min);
}

/** 生成 id */
export function genId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/** 根据基础日期偏移天 */
export function offsetDate(base: string | Date, days: number): string {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
