/**
 * 20261228（R1 收口）：W1 语义层只读适配 —— 审计底稿库种子基线（纯 TS）。
 *
 * 数据基线：逐条镜像 src/views/audit/demo/ext/workpaper-ext.ts 中 seedWorkpapers()
 * 的 12 条演示底稿（id/code/reviewStatus 三字段，与源种子逐条一致，禁止编造）。
 * 该源模块含 vue reactive（workpaperState），semantic 受 §2.2 边界约束不得 import，
 * 因此在此维护纯数据只读镜像，仅供语义指标计算。
 *
 * 口径边界：
 * - 本快照只代表演示种子基线：total=12、reviewed=reviewStatus==='REVIEWED' 共 5 条；
 * - W2 运行态的新建/提交/复核/退回等内存变更由 capabilities 适配 workpaper-ext
 *   响应式 store 承载，semantic 不跟踪运行态可变数据；W2 统一经 getMetric/listMetrics
 *   或本快照读取基线，避免另造聚合。
 * - 一致性校验方式：临时探针在 node 中打包真实 workpaper-ext，调用 resetWorkpaperDemo()
 *   后比对 workpaperState.workpapers 的 id+reviewStatus 与本镜像完全一致（探针跑完即删）。
 */

export type WorkpaperReviewStatus = 'PENDING' | 'REVIEWING' | 'REVIEWED' | 'RETURNED' | 'ARCHIVED';

export interface WorkpaperSeedRow {
  id: string;
  code: string;
  reviewStatus: WorkpaperReviewStatus;
}

/** 与 workpaper-ext.ts#seedWorkpapers 逐条对应的只读基线（12 条，顺序保持一致）。 */
export const WORKPAPER_SEED_BASELINE: readonly WorkpaperSeedRow[] = [
  { id: 'WP-2026-01', code: 'WP-2026-01', reviewStatus: 'REVIEWING' },
  { id: 'WP-2026-02', code: 'WP-2026-02', reviewStatus: 'REVIEWED' },
  { id: 'WP-2026-03', code: 'WP-2026-03', reviewStatus: 'PENDING' },
  { id: 'WP-2026-04', code: 'WP-2026-04', reviewStatus: 'REVIEWED' },
  { id: 'WP-2026-05', code: 'WP-2026-05', reviewStatus: 'RETURNED' },
  { id: 'WP-2026-06', code: 'WP-2026-06', reviewStatus: 'REVIEWING' },
  { id: 'WP-2026-07', code: 'WP-2026-07', reviewStatus: 'REVIEWED' },
  { id: 'WP-2026-08', code: 'WP-2026-08', reviewStatus: 'PENDING' },
  { id: 'WP-2026-09', code: 'WP-2026-09', reviewStatus: 'REVIEWED' },
  { id: 'WP-2026-10', code: 'WP-2026-10', reviewStatus: 'RETURNED' },
  { id: 'WP-2026-11', code: 'WP-2026-11', reviewStatus: 'REVIEWED' },
  { id: 'WP-2026-12', code: 'WP-2026-12', reviewStatus: 'REVIEWING' }
];

export interface WorkpaperSnapshot {
  source: string;
  /** 种子基线底稿总数（12） */
  total: number;
  /** 已复核数（reviewStatus=REVIEWED，5） */
  reviewed: number;
  /** 复核状态分布（PENDING/REVIEWING/REVIEWED/RETURNED） */
  reviewStatusDist: Record<string, number>;
  rows: readonly WorkpaperSeedRow[];
}

/** 读取底稿种子基线快照（纯函数，不访问响应式状态）。 */
export function getWorkpaperSnapshot(): WorkpaperSnapshot {
  const reviewStatusDist: Record<string, number> = {};
  for (const row of WORKPAPER_SEED_BASELINE) {
    reviewStatusDist[row.reviewStatus] = (reviewStatusDist[row.reviewStatus] ?? 0) + 1;
  }
  return {
    source: 'demo/ext/workpaper-ext.ts#seedWorkpapers（semantic 纯 TS 只读镜像基线）',
    total: WORKPAPER_SEED_BASELINE.length,
    reviewed: WORKPAPER_SEED_BASELINE.filter(row => row.reviewStatus === 'REVIEWED').length,
    reviewStatusDist,
    rows: WORKPAPER_SEED_BASELINE
  };
}
