/**
 * OKR · 评分 / 达成度纯函数
 *
 * 20261010-chenweihua:全部派生值（达成度、加权分、平均信心度）都在这里算，
 * 不写死在 mock 数据里 —— 这样单测能直接锁住算法，数据层只负责喂原始值。
 */

/** 达成度三档阈值（v3.1 §M6） */
const EXCEEDED_RATIO = 1;
/** 达成区下限 */
const ACHIEVED_RATIO = 0.7;

/** 达成度计算入参（用对象规避 ESLint max-params ≤ 3） */
export interface ProgressInput {
  /** 期初基线 */
  start: number;
  /** 目标值 */
  target: number;
  /** 当前值（仅打卡写入） */
  current: number;
  /** 指标方向：UP 越大越好 / DOWN 越小越好 */
  direction?: 'UP' | 'DOWN';
}

/**
 * 计算达成进度（0-1，可 >1 表示超额）
 *
 * 🔴 start === target（零跨度）时无法用除法定义进度，
 *    守卫成「current >= target 即 1，否则 0」，避免出现 NaN 渲染到界面。
 * 🔴 结果夹下界到 0（2026-10-10 QA 反馈）：current 填了超出 start/target 区间的值时，
 *    裸算会得到负数，直接渲染成「−86.7%」的进度条。夹取后语义是
 *    「已跌破基线记0%」。上界**不夹**——超额完成要能显示 120% 这类信息，
 *    且 calcAchievement 的 EXCEEDED 档依赖 progress >= 1，夹到1 会把「超额 20%」
 *    和「刚好达成」混为一谈。
 */
export function calcProgress(input: ProgressInput): number {
  const { start, target, current, direction = 'UP' } = input;
  // 用绝对跨度做分母：DOWN 型指标 target < start，若用带符号跨度会得到反向比例
  const span = Math.abs(target - start);
  if (span === 0) return current >= target ? 1 : 0;
  if (direction === 'DOWN') return Math.max(0, (start - current) / span);
  return Math.max(0, (current - start) / span);
}

/** 进度（0-1）→ 达成度档位 */
export function calcAchievement(progress: number): 'EXCEEDED' | 'ACHIEVED' | 'MISSED' {
  if (progress >= EXCEEDED_RATIO) return 'EXCEEDED';
  if (progress >= ACHIEVED_RATIO) return 'ACHIEVED';
  return 'MISSED';
}

/** 达成度百分比（0-100），用于进度条宽度 */
export function calcAchievementPercent(input: ProgressInput): number {
  return calcProgress(input) * 100;
}

/** 最小可评分目标项（KR 加权需要 weight 与 currentValue） */
export interface ScorableKr {
  weight: number;
  startValue: number;
  targetValue: number;
  currentValue: number;
  direction?: 'UP' | 'DOWN';
}

/**
 * 目标级汇总分（按 KR 权重加权，0-1）
 *
 * 🔴 不落库（团队决策 #6）：后端若要持久化需另加字段。
 * 空数组返回 0 而非 NaN，保证界面永远拿得到合法数字。
 */
export function calcObjectiveScore(krs: ScorableKr[]): number {
  const totalWeight = krs.reduce((sum, kr) => sum + kr.weight, 0);
  if (totalWeight === 0) return 0;
  const weighted = krs.reduce((sum, kr) => {
    const progress = calcProgress({
      start: kr.startValue,
      target: kr.targetValue,
      current: kr.currentValue,
      direction: kr.direction
    });
    return sum + progress * (kr.weight / totalWeight);
  }, 0);
  return weighted;
}

/** 平均达成度百分比（0-100） */
export function calcAvgAchievement(krs: ScorableKr[]): number {
  if (krs.length === 0) return 0;
  return calcObjectiveScore(krs) * 100;
}

/** 信心度 → 指数（0-1）。🔴 仅用于风险识别，不参与评分（v3.1 §M4） */
export const CONFIDENCE_INDEX: Record<string, number> = {
  HIGH: 1,
  MEDIUM: 0.7,
  LOW: 0.4,
  AT_RISK: 0.1
};

/** 平均信心度指数（0-1）；空数组返回 0 */
export function calcAvgConfidence(confidences: string[]): number {
  if (confidences.length === 0) return 0;
  const total = confidences.reduce((sum, c) => sum + (CONFIDENCE_INDEX[c] ?? 0), 0);
  return total / confidences.length;
}

/**
 * 🔴 v3.1 §2 红线判定：关联任务全部完成，但 KR 尚未达标。
 * 只用于 UI 出提示，调用方**禁止**据此回写 currentValue 或评分。
 */
export function isTaskDoneButKrUnmet(params: { taskProgressList: number[]; krProgress: number }): boolean {
  const { taskProgressList, krProgress } = params;
  if (taskProgressList.length === 0) return false;
  const allDone = taskProgressList.every(p => p >= 100);
  return allDone && krProgress < 1;
}

/* ==================== 风险状态（RiskLevel） ==================== */

/** 时间进度落后该阈值（百分点）→ 直接判已偏离 */
const OFF_TRACK_GAP = 0.2;
/** 时间进度落后该阈值（百分点）→ 判存在风险 */
const AT_RISK_GAP = 0.1;
/** 停滞天数达该阈值视为停滞信号 */
const STALLED_DAYS_THRESHOLD = 10;

/** calcRiskLevel 入参（对象参数规避 ESLint max-params ≤ 3） */
export interface RiskSignalInput {
  /** 达成进度 0-1 */
  progress: number;
  /** 周期时间进度 0-1（用于判断「落后多少个百分点」） */
  timeProgress?: number;
  /** 最近一次打卡的信心度；未知枚举按中性处理，不误判风险 */
  confidence?: string;
  /** 已停滞天数（当前值未变化的天数） */
  stalledDays?: number;
  /** 未解决阻塞数 */
  openBlockerCount?: number;
}

/**
 * 聚合风险信号 → RiskLevel（v3.1 §M5）
 *
 * 20261010-chenweihua:为什么用「取最严重」而不是「加权打分」——
 * 干预决策是二值判断（要不要停下来做事），一个OFF_TRACK 信号就足以触发三选一，
 * 加权反而会被一堆 ON_TRACK 稀释掉红线。判定顺序也固定：硬信号先判，
 * 保证「落后 30 个百分点但信心度 HIGH」不会被算成 AT_RISK 而放过。
 */
export function calcRiskLevel(input: RiskSignalInput): 'ON_TRACK' | 'AT_RISK' | 'OFF_TRACK' {
  const { progress, timeProgress = 0, confidence = 'MEDIUM', stalledDays = 0, openBlockerCount = 0 } = input;
  const gap = timeProgress - progress;
  const lowConfidence = confidence === 'LOW' || confidence === 'AT_RISK';
  const stalled = stalledDays >= STALLED_DAYS_THRESHOLD;

  if (gap >= OFF_TRACK_GAP) return 'OFF_TRACK';
  // 停滞 + 另一个佐证信号同时出现才判已偏离，单看停滞只到AT_RISK（避免误伤长周期 KR）
  if (stalled && (lowConfidence || openBlockerCount > 0)) return 'OFF_TRACK';

  if (gap >= AT_RISK_GAP) return 'AT_RISK';
  if (lowConfidence || stalled || openBlockerCount > 0) return 'AT_RISK';
  return 'ON_TRACK';
}
