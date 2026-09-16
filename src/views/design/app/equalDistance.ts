/**
 * 2026-09-17 chenweihua：同距距离集合（Phase3）。
 * 意图：静物计数拖拽内固定；每帧只把活动间距（≤4）叠加上去，结果与「全量再统计」等价。
 */

/** 由间距列表生成 rounded 距离计数（用于建静物缓存） */
export function countRoundedDistances(distances: number[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (let i = 0; i < distances.length; i++) {
    const d = Math.round(distances[i]);
    if (d > 0 && d < 5000) {
      counts.set(d, (counts.get(d) || 0) + 1);
    }
  }
  return counts;
}

/**
 * 静物计数 + 本帧活动距离 → 出现次数≥2 的同距集合。
 * 不修改 staticCounts。
 */
export function buildEqualDistanceSet(
  staticCounts: Map<number, number> | null | undefined,
  activeDistances: number[]
): Set<number> {
  const equal = new Set<number>();
  const bump = countRoundedDistances(activeDistances);

  if (!staticCounts || staticCounts.size === 0) {
    bump.forEach((c, d) => {
      if (c >= 2) equal.add(d);
    });
    return equal;
  }

  const seen = new Set<number>();
  staticCounts.forEach((c, d) => {
    seen.add(d);
    const total = c + (bump.get(d) || 0);
    if (total >= 2) equal.add(d);
  });
  bump.forEach((c, d) => {
    if (seen.has(d)) return;
    if (c >= 2) equal.add(d);
  });
  return equal;
}
