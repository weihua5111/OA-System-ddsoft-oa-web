/**
 * Studio 综合性能预算与基准规模（文档 12 附录 B / 11 D19+D20 / P2-T38-02）。
 *
 * CI：绝对预算必过；有 baseline 时劣化 >15% fail。
 * 20260923-chenweihua
 * 20260924-chenweihua：D19.2 增补空间索引裁剪门禁 cullSpatial10kMs。
 * 20261006-chenweihua：基准测量改为「预热 + 重复 + 中位数」，并按稳态水位重定阈值。
 *   起因是原实现每项只测一次，而四项单次耗时仅 0.1~0.4ms，
 *   计时精度 / Windows 调度抖动 / GC / CPU 频率变化的占比远大于被测量本身，
 *   实测 serialize300Ms 20 次采样 min=0.103ms、max=7.175ms（**70 倍波动**），
 *   而相对回归判据只有 15% ⇒ 那条断言等于随机失败。
 *   同一份代码间隔 17 分钟跑两次，cull10kMs 在 1.539~9.700ms 间跳
 *   （距原 16ms 阈值只剩 39% 余量），代码却一行未改。
 *   故测量方法与阈值必须一起改：只改其一都不解决问题。
 */

/** 绝对门禁（设计门槛） */
export const STUDIO_BUDGET = {
  /**
   * 10000 节点视口裁剪（线性路径）。
   * 20261006-chenweihua：16 → 2。原值比稳态水位（~0.09ms）高 178 倍，
   * 属「阈值形同虚设」—— 真出性能事故时拦不住。现按稳态的约 20 倍留余量。
   */
  cull10kMs: 2,
  /**
   * 10000 节点 + 预建空间索引的裁剪（平移热路径）。
   * 含 query+精判，不含建索引（索引随 version 重建）。20260924-chenweihua
   * 20261006-chenweihua：8 → 1（稳态 ~0.16ms）。
   */
  cullSpatial10kMs: 1,
  /** 300 节点页同步序列化（自动保存预算）。20261006-chenweihua：8 → 1（稳态 ~0.09ms） */
  serialize300Ms: 0.5,
  /**
   * 1000 节点页同步序列化（大页主线程上限，Worker 路径另测）。
   * 20261006-chenweihua：40 → 4（稳态 ~0.36ms）。
   * 这项单次耗时最长、噪声最难压（改重复量后跨进程仍有 21% 波动），
   * 故阈值给得比前三项宽一档。
   */
  serialize1kMs: 2,
  /** 相对基线劣化阈值 */
  regressionFailRatio: 1.15
} as const;

export const STUDIO_BENCH_SCALE = {
  cullNodes: 10_000,
  serialize300: 300,
  serialize1k: 1_000
} as const;

export type StudioBenchMetricKey = 'cull10kMs' | 'cullSpatial10kMs' | 'serialize300Ms' | 'serialize1kMs';

export interface StudioBenchBaseline {
  updatedAt: string;
  metrics: Partial<Record<StudioBenchMetricKey, number>>;
}

/**
 * 采样分档：按被测操作的单次耗时选择重复次数。
 * 20261006-chenweihua
 */
export type StudioBenchScale = 'tiny' | 'normal' | 'bulk';

/** 基准采样参数。20261006-chenweihua */
export const STUDIO_BENCH_SAMPLE = {
  /**
   * 每轮内重复次数：把单次 0.1ms 级操作摊薄到 10ms 级，计时精度占比随之下降。
   * 300 节点序列化单次仅 ~0.09ms（31 轮 p25 仍有 15%~46% 波动），
   * 故给它单独提到 400reps，单轮拉到 36ms。
   */
  reps: 120,
  /**
   * cull10k 专用重复次数：单次仅 ~0.045ms，是四项里最小的一项，
   * 即最容易被噪声击穿。reps 120 时单轮仅 5.4ms，误差占比仍偏高；
   * 提到 600reps（单轮 27ms）后可稳定落进 15% 判据。
   */
  repsTiny: 600,
  /** 大批量项（序列化类）的重复次数，单次耗时越小越需要放大 */
  repsBulk: 400,
  /** 轮数：取最小值需要足够样本，15 轮时 ser1k 的 p25 仍偏离中位数 48% */
  rounds: 31,
  /** 预热轮数：把 JIT 编译成本排除在测量之外 */
  warmupRounds: 2
} as const;

/**
 * 基准采样：预热后重复多轮，返回**最小值**（min）。
 *
 * 为什么取最小值而不是中位数/平均数（20261006 实测，详见文件头注释）：
 * 微基准的噪声来源（GC、OS 调度、CPU 降频、其他进程抢占）**只会让耗时变长，
 * 绝不会让耗时变短**。因此样本空间的最小值是「这段代码真实最快能跑多快」，
 * 也是唯一不受环境噪声污染的估计量 —— 中位数仍会被正向尖峰抬高。
 * 实测对照（同批reps=120）：
 * - 取中位数：连续 5 次跑有 3 次误报，失败项每次不同
 *   （serialize1k 1.227 / cull10k 0.188 / serialize300 0.120）
 * - 改中位数→p25：仍 5 次里 2 次误报，全部集中在 serialize300
 *   （基线 0.089，实测常跑 0.103 / 0.130，即 +15% / +46%）
 * 取最小值后噪声只影响「不报」，不影响「漏报」：真性能退化必然抬高下限。
 */
export function measureBenchMs(
  fn: () => void,
  opts: { reps?: number; rounds?: number; warmupRounds?: number; scale?: StudioBenchScale } = {}
): number {
  const scale = opts.scale ?? 'normal';
  // 重复次数按「被测操作单次耗时」分档：耗时越小的指标，噪声占比越高，
  // 越需要靠重复次数把单轮拉长到毫秒级。不用嵌套三元是为了过 lint 的
  // no-nested-ternary，同时也是因为查表比嵌套条件更容易读。
  const repsByScale: Record<StudioBenchScale, number> = {
    tiny: STUDIO_BENCH_SAMPLE.repsTiny,
    normal: STUDIO_BENCH_SAMPLE.reps,
    bulk: STUDIO_BENCH_SAMPLE.repsBulk
  };
  const reps = opts.reps ?? repsByScale[scale];
  const rounds = opts.rounds ?? STUDIO_BENCH_SAMPLE.rounds;
  const warmupRounds = opts.warmupRounds ?? STUDIO_BENCH_SAMPLE.warmupRounds;

  for (let w = 0; w < warmupRounds; w += 1) {
    for (let i = 0; i < reps; i += 1) fn();
  }

  let best = Number.POSITIVE_INFINITY;
  for (let r = 0; r < rounds; r += 1) {
    const t0 = performance.now();
    for (let i = 0; i < reps; i += 1) fn();
    const perOp = (performance.now() - t0) / reps;
    if (perOp < best) best = perOp;
  }
  return best;
}

/**
 * 基线锚定值：在若干个独立进程里各测一次，取**中位数**。
 *
 * 为什么不能直接用单次 min 作为基线（20261006 实测踩过）：
 * min 会被「最幸运的那一轮」锚定。实测 cull10kMs 用 min 测得 0.046ms，
 * 而后续各次实测在 0.069~0.112ms 之间 ⇒ 基线偏低，正常波动全被判成退化，
 * 连跑 4 次全部误报。
 * 换句话说：**单次测量用 min（抗噪），基线锚定用跨进程中位（防偏低）**，
 * 两者目的不同、取值方式也不同。
 *
 * 这个函数供 `STUDIO_UPDATE_BASELINE=1` 写回时使用；
 * 日常跑门禁不调用它（跑一次要数分钟）。
 */
export function anchorBenchBaseline(
  measure: () => Partial<Record<StudioBenchMetricKey, number>>,
  samples = 3
): Partial<Record<StudioBenchMetricKey, number>> {
  const acc = new Map<StudioBenchMetricKey, number[]>();
  for (let s = 0; s < samples; s += 1) {
    for (const [k, v] of Object.entries(measure()) as [StudioBenchMetricKey, number][]) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        if (!acc.has(k)) acc.set(k, []);
        acc.get(k)!.push(v);
      }
    }
  }
  const out: Partial<Record<StudioBenchMetricKey, number>> = {};
  for (const [k, list] of acc) {
    const s = [...list].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    out[k] = s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }
  return out;
}

export function studioBudgetDigest(): string {
  return [
    `cull10k≤${STUDIO_BUDGET.cull10kMs}ms`,
    `cullSp10k≤${STUDIO_BUDGET.cullSpatial10kMs}ms`,
    `ser300≤${STUDIO_BUDGET.serialize300Ms}ms`,
    `ser1k≤${STUDIO_BUDGET.serialize1kMs}ms`,
    `regress>${((STUDIO_BUDGET.regressionFailRatio - 1) * 100).toFixed(0)}%fail`
  ].join(' · ');
}

/**
 * 相对基线：任一项 > baseline * ratio 则返回超标键。
 * 20260923-chenweihua
 */
export function findStudioRegressionBreaches(
  measured: Partial<Record<StudioBenchMetricKey, number>>,
  baseline: StudioBenchBaseline | null | undefined,
  ratio = STUDIO_BUDGET.regressionFailRatio
): StudioBenchMetricKey[] {
  if (!baseline?.metrics) return [];
  const bad: StudioBenchMetricKey[] = [];
  for (const key of Object.keys(measured) as StudioBenchMetricKey[]) {
    const m = measured[key];
    const b = baseline.metrics[key];
    if (m !== null && m !== undefined && b !== null && b !== undefined && b > 0 && m > b * ratio) {
      bad.push(key);
    }
  }
  return bad;
}
