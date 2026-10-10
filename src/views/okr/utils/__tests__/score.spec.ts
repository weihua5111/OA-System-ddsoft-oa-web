/**
 * score.ts · 评分纯函数单测
 * 20261010-chenweihua:重点锁住三个易错点 —— 零基线守卫、direction='DOWN' 反向、超 100%。
 */
import { describe, expect, it } from 'vitest';
import {
  CONFIDENCE_INDEX,
  calcAchievement,
  calcAchievementPercent,
  calcAvgAchievement,
  calcAvgConfidence,
  calcObjectiveScore,
  calcProgress,
  calcRiskLevel,
  isTaskDoneButKrUnmet
} from '../score';

describe('calcProgress', () => {
  it('UP 型：按start→target 线性插值', () => {
    expect(calcProgress({ start: 0, target: 100, current: 50 })).toBe(0.5);
    expect(calcProgress({ start: 20, target: 40, current: 30 })).toBe(0.5);
  });

  it('UP 型：超出目标时返回 >1（不 clamp 上界，超额信息要能显示）', () => {
    expect(calcProgress({ start: 0, target: 100, current: 120 })).toBeCloseTo(1.2);
  });

  it('DOWN 型：越小越好，结果取补数', () => {
    // 100 → 30，当前 60：已下降 40/70
    expect(calcProgress({ start: 100, target: 30, current: 60, direction: 'DOWN' })).toBeCloseTo(40 / 70);
    expect(calcProgress({ start: 100, target: 30, current: 30, direction: 'DOWN' })).toBe(1);
  });

  // 🔴 2026-10-10 QA 回归：kr5「注册转化漏斗整体流失下降 15%」误标 direction:'UP'，
  //    current 15 落在 (13, 28) 区间之外，裸算得 (15-28)/15 = -0.8667，
  //    界面渲染出「−86.7%」进度条。修复：mock 标回 DOWN + calcProgress 夹下界。
  it('DOWN 型：current 反向超出区间时夹到 0，不产生负达成度', () => {
    expect(calcProgress({ start: 28, target: 13, current: 15, direction: 'DOWN' })).toBeCloseTo(13 / 15);
    expect(calcProgress({ start: 100, target: 30, current: 130, direction: 'DOWN' })).toBe(0);
  });

  it('UP 型：current 低于基线时夹到 0', () => {
    expect(calcProgress({ start: 20, target: 80, current: 5 })).toBe(0);
  });

  it('全方向兜底：任意 current 组合下progress 恒 >= 0', () => {
    const samples = [0, -100, 5, 15, 28, 100];
    const pairs: { start: number; target: number }[] = [
      { start: 28, target: 13 },
      { start: 0, target: 100 },
      { start: 100, target: 0 }
    ];
    pairs.forEach(({ start, target }) => {
      samples.forEach(current => {
        (['UP', 'DOWN'] as const).forEach(direction => {
          const progress = calcProgress({ start, target, current, direction });
          expect(progress).toBeGreaterThanOrEqual(0);
          // 明确断言不是 NaN：toBeNaN() 的否定式证明力弱，这里要求是真数字且非 NaN
          expect(Number.isNaN(progress)).toBe(false);
        });
      });
    });
  });

  it('零基线守卫：start === target 时不产生 NaN/Infinity', () => {
    expect(calcProgress({ start: 5, target: 5, current: 5 })).toBe(1);
    expect(calcProgress({ start: 5, target: 5, current: 4 })).toBe(0);
  });

  it('direction 缺省视为 UP', () => {
    expect(calcProgress({ start: 0, target: 10, current: 3 })).toBeCloseTo(0.3);
  });
});

describe('calcAchievement', () => {
  it('三档边界：>=1 超越 / >=0.7 达成 / 其余未达成', () => {
    expect(calcAchievement(1)).toBe('EXCEEDED');
    expect(calcAchievement(1.3)).toBe('EXCEEDED');
    expect(calcAchievement(0.7)).toBe('ACHIEVED');
    expect(calcAchievement(0.999)).toBe('ACHIEVED');
    expect(calcAchievement(0.699)).toBe('MISSED');
    expect(calcAchievement(0)).toBe('MISSED');
  });
});

describe('calcAchievementPercent', () => {
  it('进度 0-1 转百分比 0-100', () => {
    expect(calcAchievementPercent({ start: 0, target: 200, current: 50 })).toBe(25);
  });
});

describe('calcObjectiveScore', () => {
  it('按 KR 权重加权，空数组与零权重均为 0（不返回 NaN）', () => {
    expect(calcObjectiveScore([])).toBe(0);
    expect(calcObjectiveScore([{ weight: 0, startValue: 0, targetValue: 10, currentValue: 5 }])).toBe(0);
  });

  it('权重非 100 时按占比归一（60/40 权重刚好各占 0.6/0.4）', () => {
    const score = calcObjectiveScore([
      { weight: 60, startValue: 0, targetValue: 100, currentValue: 100 },
      { weight: 40, startValue: 0, targetValue: 100, currentValue: 0 }
    ]);
    expect(score).toBeCloseTo(0.6);
  });

  it('混合方向：DOWN 型按反向进度参与加权', () => {
    const score = calcObjectiveScore([
      { weight: 50, startValue: 0, targetValue: 100, currentValue: 100 },
      { weight: 50, startValue: 100, targetValue: 0, currentValue: 0, direction: 'DOWN' }
    ]);
    expect(score).toBeCloseTo(1);
  });
});

describe('calcAvgAchievement', () => {
  it('空数组返回 0；非空返回加权百分比', () => {
    expect(calcAvgAchievement([])).toBe(0);
    expect(calcAvgAchievement([{ weight: 100, startValue: 0, targetValue: 100, currentValue: 80 }])).toBeCloseTo(80);
  });
});

describe('calcAvgConfidence', () => {
  it('四档指数与文档一致', () => {
    expect(CONFIDENCE_INDEX.HIGH).toBe(1);
    expect(CONFIDENCE_INDEX.MEDIUM).toBe(0.7);
    expect(CONFIDENCE_INDEX.LOW).toBe(0.4);
    expect(CONFIDENCE_INDEX.AT_RISK).toBe(0.1);
  });

  it('取平均；空数组与未知枚举按 0 计', () => {
    expect(calcAvgConfidence([])).toBe(0);
    expect(calcAvgConfidence(['HIGH', 'AT_RISK'])).toBeCloseTo(0.55);
    expect(calcAvgConfidence(['UNKNOWN'])).toBe(0);
  });
});

describe('isTaskDoneButKrUnmet', () => {
  it('任务全完成但 KR 未达标 → true（用于红线提示）', () => {
    expect(isTaskDoneButKrUnmet({ taskProgressList: [100, 100], krProgress: 0.8 })).toBe(true);
  });

  it('KR 已达标 → false（无需提示）', () => {
    expect(isTaskDoneButKrUnmet({ taskProgressList: [100], krProgress: 1 })).toBe(false);
  });

  it('任务未全完成 → false', () => {
    expect(isTaskDoneButKrUnmet({ taskProgressList: [100, 60], krProgress: 0.5 })).toBe(false);
  });

  it('无关联任务 → false（不能凭「无任务」判红线）', () => {
    expect(isTaskDoneButKrUnmet({ taskProgressList: [], krProgress: 0.2 })).toBe(false);
  });
});

describe('calcRiskLevel', () => {
  it('无任何信号 → ON_TRACK', () => {
    expect(calcRiskLevel({ progress: 0.8, confidence: 'HIGH', stalledDays: 0, openBlockerCount: 0 })).toBe('ON_TRACK');
  });

  it('进度落后时间进度 20 个百分点以上 → OFF_TRACK（硬信号优先于信心度）', () => {
    expect(
      calcRiskLevel({ progress: 0.3, timeProgress: 0.52, confidence: 'HIGH', stalledDays: 0, openBlockerCount: 0 })
    ).toBe('OFF_TRACK');
  });

  it('信心度 LOW / AT_RISK → 至少 AT_RISK', () => {
    expect(calcRiskLevel({ progress: 0.9, confidence: 'LOW', stalledDays: 0, openBlockerCount: 0 })).toBe('AT_RISK');
    expect(calcRiskLevel({ progress: 0.9, confidence: 'AT_RISK', stalledDays: 0, openBlockerCount: 0 })).toBe(
      'AT_RISK'
    );
  });

  it('停滞达阈值 → AT_RISK；停滞且已有阻塞/低信心 → OFF_TRACK', () => {
    expect(calcRiskLevel({ progress: 0.9, confidence: 'HIGH', stalledDays: 10, openBlockerCount: 0 })).toBe('AT_RISK');
    expect(calcRiskLevel({ progress: 0.9, confidence: 'HIGH', stalledDays: 10, openBlockerCount: 2 })).toBe(
      'OFF_TRACK'
    );
  });

  it('存在未解决阻塞 → 至少 AT_RISK', () => {
    expect(calcRiskLevel({ progress: 0.95, confidence: 'HIGH', stalledDays: 0, openBlockerCount: 1 })).toBe('AT_RISK');
  });

  it('中等程度落后（落后 10~20 个百分点）→ AT_RISK，未落后则 ON_TRACK', () => {
    expect(
      calcRiskLevel({ progress: 0.38, timeProgress: 0.52, confidence: 'HIGH', stalledDays: 0, openBlockerCount: 0 })
    ).toBe('AT_RISK');
    expect(
      calcRiskLevel({ progress: 0.75, timeProgress: 0.52, confidence: 'HIGH', stalledDays: 0, openBlockerCount: 0 })
    ).toBe('ON_TRACK');
  });

  it('未知信心度枚举按中性处理，不误判为风险', () => {
    expect(calcRiskLevel({ progress: 0.9, confidence: 'UNKNOWN', stalledDays: 0, openBlockerCount: 0 })).toBe(
      'ON_TRACK'
    );
  });
});
