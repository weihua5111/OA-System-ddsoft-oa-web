// 20261116-chenweihua：人事 P3 人才纯函数规则层（Task 2，签名冻结自 P3 实施计划，逐字采用）。
// 依赖：types/api/hr/talent（import type）。被依赖：后续 perf-plan/perf-task/perf-calibration（Task 7/8）
// 与 training-enrollment（Task 10）。纯函数无副作用，不 import store/mode（logic-payroll 先例同口径）。
import type { HrPerfPlan, HrTrainingEnrollment } from '@/types/api/hr/talent';

// 20261116-chenweihua：非有限入参统一按 0 参与运算（Number.isFinite 同时拦 NaN/±Infinity），
// 单人脏数据不得以 NaN 传染整批统计，也不中断演示层批量核算（logic-payroll num 先例）。
function num(n: number): number {
  return Number.isFinite(n) ? n : 0;
}

// 分数/人数/学分统一收敛两位小数：IEEE754 下 0.1+0.2=0.30000000000000004，
// 展示与断言必须收敛到可预期精度；演示量级（<1e9）噪声可被 Math.round 吸收，不引十进制库。
function round2(n: number): number {
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

// 20261116-chenweihua：权重合计校验——百分比口径合计须为 100，容差 0.01 含等号
// （99.99/100.01 均合格）。IEEE754 下 |99.99-100|=0.010000000000005116，直接 <=0.01 会误拒
// 边界值，故加 1e-9 吸收浮点噪声（远小于业务容差，不放宽实际口径）。容差判定必须以 raw 合计：
// 先 round2 再判会把 >2 位小数的越界合计放宽（50.007+50.007=100.014 收敛成 100.01 误判合格，
// T2 审查 Minor-1）；sum 仅展示口径 round2 收敛求和噪声（33.33+33.33+33.34）。
// 空数组 sum=0 不合格：无权重不等于合格。
export function validateWeights(items: { weight: number }[]): { ok: boolean; sum: number } {
  const raw = items.reduce((s, it) => s + num(it.weight), 0);
  return { ok: Math.abs(raw - 100) <= 0.01 + 1e-9, sum: round2(raw) };
}

// 20261116-chenweihua：加权得分=Σ(score×weight)/100，weight 为百分比口径（40 表示 40%）。
// 不做归一化：权重合计≠100 时按实际权重产出（合计校验职责在 validateWeights，调用方先校验），
// 避免掩盖漏配权重。结果 round2；种子权重均为 10 的倍数（数学上至多一位小数），与种子 round1 无分歧。
export function weightedScore(items: { score: number; weight: number }[]): number {
  return round2(items.reduce((s, it) => s + (num(it.score) * num(it.weight)) / 100, 0));
}

// 20261116-chenweihua：分数→等级映射口径冻结——阈值 90/80/70/60 含等号归高档，按序配对
// ratios 的等级序列，末档兜底：种子 gradeRatios 序 S/A/B/C/D 即 S≥90/A≥80/B≥70/C≥60/D<60，
// 与 seed-talent gradeOfScore 完全一致（种子口径对齐用例交叉验证）。ratios 只取等级名与顺序，
// ratio 数值不参与分数线（强制分布比例是人数口径，见 distributionCheck）。
// NaN 得分按 0 → 兜底档；ratios 为空返回空串，不臆造等级。
export function gradeOf(score: number, ratios: HrPerfPlan['gradeRatios']): string {
  if (ratios.length === 0) return '';
  const thresholds = [90, 80, 70, 60];
  const s = num(score);
  for (let i = 0; i < ratios.length - 1 && i < thresholds.length; i += 1) {
    if (s >= thresholds[i]) return ratios[i].grade;
  }
  return ratios[ratios.length - 1].grade;
}

// 20261116-chenweihua：强制分布对照——actual/expected 均为人数口径：actual=该等级任务数，
// expected=总任务数×ratio/100（round2），over=actual>expected（恰好达标不算超）。
// 未评级（grade 空串）与未知等级不计入任何 actual，但计入总人数基数——校准期未评任务
// 也占编制，按全量基数对照才能暴露"评完即超"的风险。输出行序与 ratios 一致。
export function distributionCheck(
  tasks: { grade: string }[],
  ratios: HrPerfPlan['gradeRatios']
): { grade: string; actual: number; expected: number; over: boolean }[] {
  const total = tasks.length;
  return ratios.map(r => {
    const actual = tasks.filter(t => t.grade === r.grade).length;
    const expected = round2((total * num(r.ratio)) / 100);
    return { grade: r.grade, actual, expected, over: actual > expected };
  });
}

// 20261116-chenweihua：招聘漏斗相邻阶段转化率——rate=当前/前一阶段×100（百分比，round2），
// 首阶段无前项恒 null；前阶段 count≤0 时分母为零转化率无意义，同样 null（而非臆造 0%/100%）。
// count 经 num 守卫且负数钳 0；人数回升 rate 可超 100，不钳位——暴露数据异常而非掩盖。
export function funnelRates(
  stages: { name: string; count: number }[]
): { name: string; count: number; rate: number | null }[] {
  const counts = stages.map(s => Math.max(0, num(s.count)));
  return stages.map((s, i) => ({
    name: s.name,
    count: counts[i],
    rate: i === 0 || counts[i - 1] <= 0 ? null : round2((counts[i] / counts[i - 1]) * 100)
  }));
}

// 20261116-chenweihua：学分合计只计 completed 报名——enrolled/attended/cancelled 即便携带
// credits 也不计入（种子非完成态学分恒 0，但规则层不依赖种子自洽，按状态门自行把关）。
export function creditsSum(enrollments: Pick<HrTrainingEnrollment, 'status' | 'credits'>[]): number {
  return round2(enrollments.reduce((s, e) => s + (e.status === 'completed' ? num(e.credits) : 0), 0));
}
