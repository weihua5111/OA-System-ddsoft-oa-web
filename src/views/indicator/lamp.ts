/**
 * 指标在线动态监测 — 灯色聚合口径
 *
 * 依赖：constants.ts、@/types/api/indicator
 * 被依赖：monitor.vue、detail.vue、home.vue、components/home/*
 * 约束：「取最差灯」是全模块统一口径（预警 > 关注 > 正常 > 完成较好 > 未出数），
 *       各处不得另写一份排序表，否则同一指标在不同页面会亮不同颜色。
 */
import type { AlertResult, LampKey, QualityLamp, QualityRow } from '@/types/api/indicator';
import { QUALITY_NATURES } from './constants';

export const LAMP_RANK: Record<LampKey, number> = { warn: 4, watch: 3, normal: 2, good: 1, none: 0 };

const QUALITY_TO_LAMP: Record<QualityLamp, LampKey> = {
  red: 'warn',
  yellow: 'watch',
  green: 'normal',
  gray: 'none'
};

export function worseLamp(a: LampKey, b: LampKey): LampKey {
  return LAMP_RANK[a] >= LAMP_RANK[b] ? a : b;
}

/** 指标的最差监测灯；无任何预警结果时为「未出数」，不用「正常」冒充 */
export function alertLampOf(rows: AlertResult[], indicatorId: string): LampKey {
  return rows.filter(r => r.indicatorId === indicatorId).reduce<LampKey>((acc, r) => worseLamp(acc, r.level), 'none');
}

/** 指标的最差质量灯：四性单元格逐格取最差，全灰即未出数 */
export function qualityLampOf(rows: QualityRow[], indicatorId: string): LampKey {
  return rows
    .filter(r => r.indicatorId === indicatorId)
    .flatMap(r => QUALITY_NATURES.map(n => r.cells[n] ?? 'gray'))
    .reduce<LampKey>((acc, cell) => worseLamp(acc, QUALITY_TO_LAMP[cell]), 'none');
}
