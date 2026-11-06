/**
 * OKR · 进度 / 评分纯函数
 *
 * 20261106-chenweihua：这里只保留**后端算法的镜像**，用途是「打卡表单里输入当前值 →
 * 立刻预览进度与档位」。落库值一律以后端返回为准，界面不拿这里的结果去覆盖后端字段。
 *
 * 三个判据逐条对齐后端，改动必须同步改，否则「预览」与「保存后」会出现两个数：
 * - `ProgressCalculator.calcPercent` → {@link calcProgressPercent}
 * - `ScoringEngine.calcScore`        → {@link calcScore}
 * - `ScoringEngine.levelOf`          → {@link scoreLevelOf}
 *
 * 后端源码位置：
 * `flowengine-okr-domain/src/main/java/org/flowengine/okr/domain/service/`
 */
import type { Confidence, KrDirection, OkrKeyResult, ScoreLevel } from '@/types/api/okr';

/** 后端 `ProgressCalculator` 的上下界：0 与 100，**上界也夹** */
const MAX_PERCENT = 100;

/** 后端 `ScoringEngine` 的档位阈值 */
const LEVEL_EXCELLENT = 0.7;
const LEVEL_GOOD = 0.4;

/** 后端 `ScoringEngine.SCORE_SCALE`：分数保留 4 位小数 */
const SCORE_SCALE = 4;

/** 进度/评分的共同入参（对象参数规避 ESLint max-params ≤ 3） */
export interface ProgressInput {
  /** 期初基线 */
  start: number;
  /** 目标值 */
  target: number;
  /** 当前值（仅打卡写入） */
  current: number;
  /**
   * 指标方向，缺省 increase。
   * 🔴 允许 null：`fe_okr_key_result.direction` 是可空列（历史数据未填），
   * 表格与详情页直接把实体的 null 透传进来，强迫每个调用点自己兜值必然出现两种口径。
   */
  direction?: KrDirection | null;
}

/** 后端两段分子分母：DECREASE 时分子分母同时取反（详见 calcProgressPercent 注释） */
function toRatioParts(input: ProgressInput): { numerator: number; denominator: number } | null {
  const { start, target, current } = input;
  const direction = input.direction ?? 'increase';
  if ([start, target, current].some(v => !Number.isFinite(v))) return null;
  let numerator = current - start;
  let denominator = target - start;
  if (direction === 'decrease') {
    numerator = -numerator;
    denominator = -denominator;
  }
  if (denominator === 0) return null;
  return { numerator, denominator };
}

/**
 * 达成进度（0-100 整数），镜像 `ProgressCalculator.calcPercent`。
 *
 * 三条与前端旧实现不同、但必须跟随后端的口径：
 * 1. 结果**上下都夹**到 0-100（旧实现刻意不夹上界以显示「超额 120%」，后端不这么算）；
 * 2. 任一值缺失或分母为 0 → 0（不是 NaN，也不臆造「已完成」）；
 * 3. 🔴 `decrease` 是分子分母同时取反（后端就这么写），与「只翻分子」不同：
 *    只翻分子会让 100→30、当前 60 这种正常推进的逆向 KR 算出 −57%，夹下界后显示 0%，
 *    即「明明在推进的 KR 永远显示没开始」。逆向指标的分子分母本来就同为负，商天然为正，
 *    所以后端的取反在数学上是恒等操作 —— 这里保持逐行同构，
 *    将来后端若改成只翻一侧，这一处会立刻在 diff 里暴露。
 *
 * 超额完成在界面上的表达改用 `currentValue` 与 `targetValue` 原值，而不是被夹掉的百分比。
 */
export function calcProgressPercent(input: ProgressInput): number {
  const parts = toRatioParts(input);
  if (!parts) return 0;
  // 后端先按 6 位小数取整（HALF_UP）再乘 100 取整，两段都保留，避免预览与落库差 1 个百分点
  const ratio = roundHalfUp(parts.numerator / parts.denominator, 6);
  const percent = roundHalfUp(ratio * MAX_PERCENT, 0);
  return Math.max(0, Math.min(MAX_PERCENT, percent));
}

/**
 * 0-1 建议分，镜像 `ScoringEngine.calcScore`；不可评分返回 null（后端同样返回 null）。
 *
 * `decrease` 的分子分母同时取反，理由同 {@link calcProgressPercent}。
 */
export function calcScore(input: ProgressInput): number | null {
  const parts = toRatioParts(input);
  if (!parts) return null;
  // 后端是「先 6 位、再 4 位」两段 HALF_UP，直接 toFixed(4) 会少一段
  const score = roundHalfUp(roundHalfUp(parts.numerator / parts.denominator, 6), SCORE_SCALE);
  return Math.max(0, Math.min(1, score));
}

/**
 * HALF_UP 取整（对齐 `RoundingMode.HALF_UP`）。
 *
 * 不用 `toFixed`：它是「二进制最接近值 + 半值向偶」的混合行为，`0.5` 这类边界会漂；
 * 这里用 `Math.round` 的「向 +∞」配负数修正，正负两侧都与 BigDecimal 一致。
 * 本模块的负值最终都会夹到 0，但保留正确语义比依赖夹取更稳。
 */
function roundHalfUp(value: number, digits: number): number {
  const factor = 10 ** digits;
  const scaled = value * factor;
  const rounded = scaled < 0 ? -Math.round(-scaled) : Math.round(scaled);
  return rounded / factor;
}

/** 分数 → 档位，镜像 `ScoringEngine.levelOf`；分数为 null 返回 null，不臆造档位 */
export function scoreLevelOf(score: number | null | undefined): ScoreLevel | null {
  if (score === null || score === undefined) return null;
  if (score >= LEVEL_EXCELLENT) return 'excellent';
  if (score >= LEVEL_GOOD) return 'good';
  return 'poor';
}

/** 可参与目标级汇总的 KR 最小形状 */
export interface ScorableKr {
  weight: number;
  startValue: number;
  targetValue: number;
  currentValue: number;
  direction?: KrDirection | null;
  /** 已有的建议分；后端 `score` 列优先于现算 */
  score?: number | null;
}

/**
 * 目标级加权汇总分（0-1），镜像 `ScoringEngine.weightedTotal`。
 *
 * 与后端同两条边界：权重全 0 时退化成算术平均；无有效分数返回 null（不是 0），
 * 这样界面显示 '--' 而不是「0.00」——后者会被读成「一分没拿」。
 */
export function calcObjectiveScore(krs: ScorableKr[]): number | null {
  const pairs = krs
    .map(kr => ({
      score:
        kr.score ??
        calcScore({ start: kr.startValue, target: kr.targetValue, current: kr.currentValue, direction: kr.direction }),
      weight: Number(kr.weight) || 0
    }))
    .filter(pair => pair.score !== null);
  if (pairs.length === 0) return null;
  const weightSum = pairs.reduce((sum, pair) => sum + pair.weight, 0);
  if (weightSum === 0) {
    const plain = pairs.reduce((sum, pair) => sum + (pair.score as number), 0) / pairs.length;
    return roundHalfUp(plain, SCORE_SCALE);
  }
  const weighted = pairs.reduce((sum, pair) => sum + (pair.score as number) * pair.weight, 0) / weightSum;
  return Math.max(0, Math.min(1, roundHalfUp(weighted, SCORE_SCALE)));
}

/**
 * 🔴 v3.1 §2 红线判定：关联任务全部完成，但 KR 尚未达标。
 * 只用于 UI 出提示，调用方**禁止**据此回写 currentValue 或评分。
 *
 * 后端 `TaskLinkApplicationService` 已经把同样的信号算好（`LinkSuggestion.suggestUpdate`），
 * 能拿到后端信号的地方一律用它，这个函数只服务「本地已有任务进度数组」的场景。
 */
export function isTaskDoneButKrUnmet(params: { taskProgressList: number[]; krProgress: number }): boolean {
  const { taskProgressList, krProgress } = params;
  if (taskProgressList.length === 0) return false;
  const allDone = taskProgressList.every(p => p >= 100);
  return allDone && krProgress < 100;
}

/** 风险信号聚合入参（对象参数规避 ESLint max-params ≤ 3） */
export interface RiskSignalInput {
  /** 达成进度 0-100 */
  progress: number;
  /** 周期时间进度 0-100（用于判断「落后多少个百分点」） */
  timeProgress?: number;
  /** 最近一次打卡的信心度；未知值按中性处理，不误判风险 */
  confidence?: Confidence | string;
  /** 已停滞天数（当前值未变化的天数） */
  stalledDays?: number;
  /** 未解决阻塞数 */
  openBlockerCount?: number;
}

/** 时间进度落后该阈值（百分点）→ 直接判已偏航 */
const OFF_TRACK_GAP = 20;
/** 时间进度落后该阈值（百分点）→ 判有风险 */
const AT_RISK_GAP = 10;
/** 停滞天数达该阈值视为停滞信号 */
const STALLED_DAYS_THRESHOLD = 10;

/**
 * 聚合风险信号 → 信心度 3 档（后端 `ConfidenceEnum` 的取值域）。
 *
 * 20261106-chenweihua：返回类型从自造的 `RiskLevel` 改成 `Confidence` ——
 * 后端只有一个 `confidence` 列，打卡写入、健康检查读取用的是同一套 3 档取值；
 * 前端再维护一套 ON_TRACK/AT_RISK/OFF_TRACK 的大写同义词，等于同一个概念两个词表。
 *
 * 判定顺序固定「先判硬信号」：一个「已偏航」就足以触发干预三选一，
 * 加权平均会被一堆正常信号稀释掉红线。
 *
 * 🔴 中期干预页不要用它：那一页的数据来自 `GET /okr/intervention/scan`，
 * 后端已经算好 `health` 与 `reasons`，前端重复算只会和后端对不上。
 */
export function calcRiskConfidence(input: RiskSignalInput): Confidence {
  const { progress, timeProgress = 0, confidence = 'on_track', stalledDays = 0, openBlockerCount = 0 } = input;
  const gap = timeProgress - progress;
  const risky = confidence === 'at_risk' || confidence === 'off_track';
  const stalled = stalledDays >= STALLED_DAYS_THRESHOLD;

  if (gap >= OFF_TRACK_GAP) return 'off_track';
  // 停滞 + 另一个佐证信号同时出现才判已偏航，单看停滞只到有风险（避免误伤长周期 KR）
  if (stalled && (risky || openBlockerCount > 0)) return 'off_track';

  if (gap >= AT_RISK_GAP) return 'at_risk';
  if (risky || stalled || openBlockerCount > 0) return 'at_risk';
  return 'on_track';
}

/** 从 KR 行直接取展示用进度（后端已算好，前端不再推算） */
export function krProgressPercent(kr: Pick<OkrKeyResult, 'progress'>): number {
  return Number(kr.progress) || 0;
}

/** 可参与进度聚合的 KR 最小形状 */
export interface ProgressKr {
  /** 0-100；后端未打卡时可能下发 null */
  progress: number | null;
  weight: number | null;
}

/**
 * 按权重聚合多条 KR 的进度，返回 0-100；镜像 `StatAggregator.weightedAverage`。
 *
 * 后端先把进度归一到 0-1（4 位小数）再加权，最后再乘回 100 —— 这里保持同样的两段
 * 取整顺序，否则「周期列表 62%」与「统计页 62.3%」会差出来说不清。
 * 三条同后端的边界：进度全缺失返回 null（界面显示 `--`，不显示 0%）；
 * 权重全为 0 退化为等权平均；结果夹在 0-100。
 */
export function calcWeightedProgress(krs: ProgressKr[]): number | null {
  const pairs = krs
    .map(kr => ({
      value:
        kr.progress === null || !Number.isFinite(Number(kr.progress))
          ? null
          : roundHalfUp(Math.max(0, Math.min(100, Number(kr.progress))) / 100, SCORE_SCALE),
      weight: Number(kr.weight) || 0
    }))
    .filter(pair => pair.value !== null);
  if (pairs.length === 0) return null;
  const weightSum = pairs.reduce((sum, pair) => sum + pair.weight, 0);
  const plainSum = pairs.reduce((sum, pair) => sum + (pair.value as number), 0);
  const ratio =
    weightSum === 0
      ? plainSum / pairs.length
      : pairs.reduce((sum, pair) => sum + (pair.value as number) * pair.weight, 0) / weightSum;
  return Math.max(0, Math.min(100, roundHalfUp(roundHalfUp(ratio, SCORE_SCALE) * 100, 0)));
}
