/**
 * score.ts · 进度/评分纯函数单测
 *
 * 20261106-chenweihua：这批断言逐条对着后端 `ProgressCalculator` / `ScoringEngine` 的
 * 真实行为写，不是对着前端旧实现写。三处「旧断言必须翻掉」的地方用 🔴 标出，
 * 防止后人看到 0/null 就当成 bug 又改回旧口径：
 * - 上界夹到 100（旧实现刻意不夹，用来显示超额 120%）；
 * - start === target 时进度返回 0、分数返回 null（旧实现返回 1 或 0）；
 * - `decrease` 是分子分母同时取反（只翻分子会把正常推进的逆向 KR 算成负数再夹成 0%）。
 */
import { describe, expect, it } from 'vitest';
import {
  calcObjectiveScore,
  calcProgressPercent,
  calcRiskConfidence,
  calcScore,
  isTaskDoneButKrUnmet,
  krProgressPercent,
  scoreLevelOf
} from '../score';

describe('calcProgressPercent（镜像 ProgressCalculator.calcPercent）', () => {
  it('increase：按 start→target 线性插值并取整数百分比', () => {
    expect(calcProgressPercent({ start: 0, target: 100, current: 50 })).toBe(50);
    expect(calcProgressPercent({ start: 20, target: 40, current: 30 })).toBe(50);
    expect(calcProgressPercent({ start: 0, target: 3, current: 1 })).toBe(33);
  });

  it('🔴 increase：超额完成夹到 100，不显示 120%', () => {
    expect(calcProgressPercent({ start: 0, target: 100, current: 120 })).toBe(100);
  });

  it('increase：current 低于基线时夹到 0，不产生负进度', () => {
    expect(calcProgressPercent({ start: 20, target: 80, current: 5 })).toBe(0);
  });

  it('decrease：逆向指标正常推进（100→30，当前 60）得正进度', () => {
    // 分子 -40 / 分母 -70 = 0.571429 → 57.1429 → HALF_UP 57
    expect(calcProgressPercent({ start: 100, target: 30, current: 60, direction: 'decrease' })).toBe(57);
    expect(calcProgressPercent({ start: 100, target: 30, current: 30, direction: 'decrease' })).toBe(100);
  });

  it('decrease：current 反向恶化时夹到 0', () => {
    expect(calcProgressPercent({ start: 100, target: 30, current: 130, direction: 'decrease' })).toBe(0);
  });

  it('decrease：QA 回归样本（28→13，当前 15）等于后端的 87%', () => {
    expect(calcProgressPercent({ start: 28, target: 13, current: 15, direction: 'decrease' })).toBe(87);
  });

  it('🔴 零跨度守卫：start === target 一律返回 0，不臆造「已完成」', () => {
    expect(calcProgressPercent({ start: 5, target: 5, current: 5 })).toBe(0);
    expect(calcProgressPercent({ start: 5, target: 5, current: 4 })).toBe(0);
    expect(calcProgressPercent({ start: 5, target: 5, current: 9, direction: 'decrease' })).toBe(0);
  });

  it('非有限值（null 三值转成 NaN/Infinity 后传进来）返回 0，不返回 NaN', () => {
    expect(calcProgressPercent({ start: Number.NaN, target: 100, current: 50 })).toBe(0);
    expect(calcProgressPercent({ start: 0, target: Number.POSITIVE_INFINITY, current: 50 })).toBe(0);
    expect(calcProgressPercent({ start: 0, target: 100, current: Number.NaN })).toBe(0);
  });

  it('direction 缺省视为 increase', () => {
    expect(calcProgressPercent({ start: 0, target: 10, current: 3 })).toBe(30);
    expect(calcProgressPercent({ start: 0, target: 10, current: 3, direction: 'maintain' })).toBe(30);
  });

  it('全方向兜底：任意三值组合下进度恒为 0-100 的有限数', () => {
    const samples = [0, -100, 5, 15, 28, 100, 130];
    const pairs: [number, number][] = [
      [28, 13],
      [0, 100],
      [100, 0],
      [7, 7]
    ];
    pairs.forEach(([start, target]) => {
      samples.forEach(current => {
        (['increase', 'decrease', 'maintain'] as const).forEach(direction => {
          const percent = calcProgressPercent({ start, target, current, direction });
          expect(percent).toBeGreaterThanOrEqual(0);
          expect(percent).toBeLessThanOrEqual(100);
          expect(Number.isFinite(percent)).toBe(true);
        });
      });
    });
  });
});

describe('calcScore（镜像 ScoringEngine.calcScore）', () => {
  it('比例不夹到整数百分比，保留 4 位小数', () => {
    expect(calcScore({ start: 0, target: 10, current: 3 })).toBe(0.3);
    // 1/3 → 后端 6 位再 4 位：0.333333 → 0.3333
    expect(calcScore({ start: 0, target: 3, current: 1 })).toBe(0.3333);
  });

  it('区间恒为 [0,1]：超额不给超分，倒挂不给负分', () => {
    expect(calcScore({ start: 0, target: 100, current: 120 })).toBe(1);
    expect(calcScore({ start: 0, target: 100, current: -20 })).toBe(0);
  });

  it('decrease 与 increase 同语义（100→30，当前 60 得 0.5714）', () => {
    expect(calcScore({ start: 100, target: 30, current: 60, direction: 'decrease' })).toBe(0.5714);
  });

  it('🔴 0 基线守卫：分母为 0 返回 null（不可评分），不是 0 分', () => {
    expect(calcScore({ start: 5, target: 5, current: 5 })).toBeNull();
    expect(calcScore({ start: 5, target: 5, current: 99, direction: 'decrease' })).toBeNull();
  });

  it('三值缺失返回 null', () => {
    expect(calcScore({ start: Number.NaN, target: 10, current: 3 })).toBeNull();
    expect(calcScore({ start: 0, target: 10, current: Number.NaN })).toBeNull();
  });
});

describe('scoreLevelOf（镜像 ScoringEngine.levelOf）', () => {
  it('三档边界：>=0.7 达标 / >=0.4 基本达标 / 其余未达标', () => {
    expect(scoreLevelOf(1)).toBe('excellent');
    expect(scoreLevelOf(0.7)).toBe('excellent');
    expect(scoreLevelOf(0.6999)).toBe('good');
    expect(scoreLevelOf(0.4)).toBe('good');
    expect(scoreLevelOf(0.3999)).toBe('poor');
    expect(scoreLevelOf(0)).toBe('poor');
  });

  it('🔴 分数为 null/undefined 时返回 null，不臆造「未达标」档位', () => {
    expect(scoreLevelOf(null)).toBeNull();
    expect(scoreLevelOf(undefined)).toBeNull();
  });
});

describe('calcObjectiveScore（镜像 ScoringEngine.weightedTotal）', () => {
  it('按 KR 权重加权归一（60/40 权重各占其比）', () => {
    expect(
      calcObjectiveScore([
        { weight: 60, startValue: 0, targetValue: 100, currentValue: 100 },
        { weight: 40, startValue: 0, targetValue: 100, currentValue: 0 }
      ])
    ).toBe(0.6);
  });

  it('混合方向：decrease 型按同语义分数参与加权', () => {
    expect(
      calcObjectiveScore([
        { weight: 50, startValue: 0, targetValue: 100, currentValue: 100 },
        { weight: 50, startValue: 100, targetValue: 0, currentValue: 0, direction: 'decrease' }
      ])
    ).toBe(1);
  });

  it('🔴 空数组与无有效分数返回 null，界面显示 -- 而不是 0.00', () => {
    expect(calcObjectiveScore([])).toBeNull();
    // 唯一一条 KR 分母为 0 → 不可评分 → 汇总也是 null
    expect(calcObjectiveScore([{ weight: 100, startValue: 10, targetValue: 10, currentValue: 20 }])).toBeNull();
  });

  it('权重全 0 退化为等权平均（先建 KR 后调权重的中间态）', () => {
    expect(
      calcObjectiveScore([
        { weight: 0, startValue: 0, targetValue: 10, currentValue: 10 },
        { weight: 0, startValue: 0, targetValue: 10, currentValue: 0 }
      ])
    ).toBe(0.5);
  });

  it('已有建议分优先于现算（后端 score 列是结算依据）', () => {
    expect(calcObjectiveScore([{ weight: 100, startValue: 0, targetValue: 100, currentValue: 100, score: 0.2 }])).toBe(
      0.2
    );
  });

  it('未评分项被跳过，不进分母', () => {
    expect(
      calcObjectiveScore([
        { weight: 50, startValue: 0, targetValue: 100, currentValue: 100 },
        { weight: 50, startValue: 7, targetValue: 7, currentValue: 7 }
      ])
    ).toBe(1);
  });
});

describe('isTaskDoneButKrUnmet', () => {
  it('任务全完成但 KR 进度未满 100 → true（用于红线提示）', () => {
    expect(isTaskDoneButKrUnmet({ taskProgressList: [100, 100], krProgress: 80 })).toBe(true);
  });

  it('KR 已达标 → false（无需提示）', () => {
    expect(isTaskDoneButKrUnmet({ taskProgressList: [100], krProgress: 100 })).toBe(false);
  });

  it('任务未全完成 → false', () => {
    expect(isTaskDoneButKrUnmet({ taskProgressList: [100, 60], krProgress: 50 })).toBe(false);
  });

  it('无关联任务 → false（不能凭「无任务」判红线）', () => {
    expect(isTaskDoneButKrUnmet({ taskProgressList: [], krProgress: 20 })).toBe(false);
  });
});

describe('calcRiskConfidence（后端 ConfidenceEnum 三档）', () => {
  it('无任何信号 → on_track', () => {
    expect(
      calcRiskConfidence({
        progress: 80,
        timeProgress: 80,
        confidence: 'on_track',
        stalledDays: 0,
        openBlockerCount: 0
      })
    ).toBe('on_track');
  });

  it('进度落后时间进度 20 个百分点以上 → off_track（硬信号优先于信心度）', () => {
    expect(
      calcRiskConfidence({
        progress: 30,
        timeProgress: 52,
        confidence: 'on_track',
        stalledDays: 0,
        openBlockerCount: 0
      })
    ).toBe('off_track');
  });

  it('中等程度落后（10~20 个百分点）→ at_risk，未落后则 on_track', () => {
    expect(calcRiskConfidence({ progress: 38, timeProgress: 52 })).toBe('at_risk');
    expect(calcRiskConfidence({ progress: 75, timeProgress: 52 })).toBe('on_track');
  });

  it('信心度 at_risk / off_track → 至少 at_risk', () => {
    expect(calcRiskConfidence({ progress: 90, confidence: 'at_risk' })).toBe('at_risk');
    expect(calcRiskConfidence({ progress: 90, confidence: 'off_track' })).toBe('at_risk');
  });

  it('停滞达阈值 → at_risk；停滞且另有佐证信号 → off_track', () => {
    expect(calcRiskConfidence({ progress: 90, confidence: 'on_track', stalledDays: 10 })).toBe('at_risk');
    expect(calcRiskConfidence({ progress: 90, confidence: 'on_track', stalledDays: 10, openBlockerCount: 2 })).toBe(
      'off_track'
    );
    expect(calcRiskConfidence({ progress: 90, confidence: 'at_risk', stalledDays: 10 })).toBe('off_track');
  });

  it('存在未解决阻塞 → 至少 at_risk', () => {
    expect(calcRiskConfidence({ progress: 95, confidence: 'on_track', openBlockerCount: 1 })).toBe('at_risk');
  });

  it('未知信心度取值按中性处理，不误判为风险', () => {
    expect(calcRiskConfidence({ progress: 90, confidence: 'NOT_A_ENUM_VALUE' })).toBe('on_track');
  });
});

describe('krProgressPercent', () => {
  it('直接取后端算好的进度（service 层已把数字字符串转成 number）', () => {
    expect(krProgressPercent({ progress: 37 })).toBe(37);
    expect(krProgressPercent({ progress: 0 })).toBe(0);
    expect(krProgressPercent({ progress: 100 })).toBe(100);
  });

  it('缺失/非法值返回 0，不返回 NaN', () => {
    expect(krProgressPercent({ progress: null as unknown as number })).toBe(0);
    expect(krProgressPercent({ progress: Number.NaN })).toBe(0);
  });
});
