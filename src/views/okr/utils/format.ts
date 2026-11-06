/**
 * OKR · 展示格式化
 *
 * 20261010-chenweihua：比率类一律返回 '--' 而非 NaN/Infinity（PRD §1.4 硬要求），
 * 所以分母为 0 的分支必须显式处理，不能指望调用方兜底。
 *
 * 20261106-chenweihua：指标值的单位改从 KR 的 `unit` 列取。
 * 原先按 `metricType` 反查单位表（METRIC_TYPE_UNIT），后端没有这张映射 ——
 * `metric_type` 只有 numeric/percent/milestone/boolean 四档，真正的展示单位
 * （¥、天、%、次）存在 `unit varchar(32)`，两者是两个维度，不能靠类型枚举硬凑。
 */
import type { Confidence, ScoreLevel } from '@/types/api/okr';
import { CONFIDENCE_COLOR, CONFIDENCE_LABEL, SCORE_LEVEL_COLOR, SCORE_LEVEL_LABEL } from '@/types/api/okr';

/** 无数据占位 */
export const PLACEHOLDER = '--';

/** 比率型格式化：分母为 0 返回 '--'，否则 value/denominator*100 保留 1 位小数 */
export function formatRatio(value: number, denominator: number, unit = '%'): string {
  if (denominator === 0) return PLACEHOLDER;
  return `${((value / denominator) * 100).toFixed(1)}${unit}`;
}

/** 0-1 小数 → 百分比文本 */
export function formatPercent(ratio: number, digits = 0): string {
  if (Number.isNaN(ratio)) return PLACEHOLDER;
  return `${(ratio * 100).toFixed(digits)}%`;
}

/** 0-100 数值 → 百分比文本（带符号，用于 delta 展示） */
export function formatSigned(value: number, digits = 1): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(digits)}%`;
}

/** 整数不带小数点，符合业务观感 */
function trimNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

/**
 * 指标值 + 单位。
 *
 * 单位来自后端 `fe_okr_key_result.unit`；没有配置单位就只显示数值，
 * 🔴 不自造默认单位 —— 界面写「¥120」而库里没配币种，等于替用户编数据。
 */
export function formatMetricValue(value: number, unit?: string | null): string {
  if (!Number.isFinite(value)) return PLACEHOLDER;
  const text = trimNumber(value);
  return unit ? `${unit}${text}` : text;
}

/** 目标值区间：`12 → 100`（打卡表单与 KR 卡片共用） */
export function formatValueRange(start: number, target: number, unit?: string | null): string {
  return `${formatMetricValue(start, unit)} → ${formatMetricValue(target, unit)}`;
}

/** 日期截断到 YYYY-MM-DD（后端 LocalDate 下发就是这一天格式） */
export function formatDate(value?: string | null): string {
  if (!value) return PLACEHOLDER;
  return value.slice(0, 10);
}

/** 时间格式化到分钟（后端 LocalDateTime 为 `yyyy-MM-dd HH:mm:ss`，空格分隔） */
export function formatDateTime(value?: string | null): string {
  if (!value) return PLACEHOLDER;
  return value.slice(0, 16);
}

/** 周次展示：`2026 Q4-W07`；week 为周期内第几周（后端 cycle_week，1 起） */
export function formatWeek(cycleName: string, week: number): string {
  return `${cycleName}-W${String(week).padStart(2, '0')}`;
}

/** 权重展示：后端 weight 是百分比数值（0-100），不是 0-1 比例 */
export function formatWeight(weight: number): string {
  return `${trimNumber(weight)}%`;
}

/** 评分展示：后端 score 是 0-1 的 BigDecimal */
export function formatScore(score: number | null | undefined): string {
  if (score === null || score === undefined || Number.isNaN(score)) return PLACEHOLDER;
  return score.toFixed(2);
}

/** 达成档位文案（后端 `ScoreLevelEnum`） */
export function formatScoreLevel(level: ScoreLevel | null | undefined): string {
  if (!level) return PLACEHOLDER;
  return SCORE_LEVEL_LABEL[level] ?? level;
}

/** 达成档位配色 */
export function scoreLevelColor(level: ScoreLevel | null | undefined): string {
  if (!level) return '#94A3B8';
  return SCORE_LEVEL_COLOR[level] ?? '#94A3B8';
}

/** 信心度文案 */
export function formatConfidence(confidence: Confidence | null | undefined): string {
  if (!confidence) return PLACEHOLDER;
  return CONFIDENCE_LABEL[confidence] ?? confidence;
}

/** 信心度配色 */
export function confidenceTagColor(confidence: Confidence | null | undefined): string {
  if (!confidence) return '#94A3B8';
  return CONFIDENCE_COLOR[confidence] ?? '#94A3B8';
}

/** 截断长文本，超长补省略号（标题两行截断场景） */
export function ellipsis(text: string, max = 40): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}…`;
}

/**
 * 可空枚举列 → 中文文案。
 *
 * 20261106-chenweihua：后端的 `metric_type` / `kr_type` / `objective_type` 三列**允许为 null**
 * （新建草稿态的目标常常还没填类型）。直接 `LABEL[row.krType]` 会在页面上印出 `undefined`，
 * 而 `as KrType` 强转只是把错误压到运行时。统一走这里：缺失显示 `--`，未知码原样显示，
 * 便于发现「后端加了枚举但前端码表没跟上」。
 */
export function enumLabel<T extends string>(map: Record<T, string>, value: T | null | undefined): string {
  if (!value) return PLACEHOLDER;
  return map[value] ?? value;
}
