// src/views/hr/demo/__tests__/logic-talent.spec.ts
// 20261116-chenweihua：全部用例锚定固定基准日 2026-11-16——人才规则层是纯数值函数本不读时钟，
// 钉死系统时间是为防止未来实现偷引运行日导致用例随运行日漂移（logic-payroll.spec 同精神）。
// 夹具自含不 import 种子；唯一例外是末尾「种子口径对齐」组——gradeOf/weightedScore 与种子的
// 等级/得分口径对齐是本任务的冻结契约，必须以种子真值交叉验证（Task 2 简报明确要求）。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HrPerfPlan } from '@/types/api/hr/talent';
import { creditsSum, distributionCheck, funnelRates, gradeOf, validateWeights, weightedScore } from '../logic-talent';
import { seedPerfPlans, seedPerfTasks } from '../seed-talent';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-16T00:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

// 与种子 PP1 同构的强制分布（百分比口径，合计 100）
const RATIOS: HrPerfPlan['gradeRatios'] = [
  { grade: 'S', ratio: 10 },
  { grade: 'A', ratio: 20 },
  { grade: 'B', ratio: 40 },
  { grade: 'C', ratio: 20 },
  { grade: 'D', ratio: 10 }
];

describe('validateWeights 权重合计校验（合计 100 容差 0.01）', () => {
  it('恰好 100：ok=true，sum=100', () => {
    expect(validateWeights([{ weight: 40 }, { weight: 30 }, { weight: 20 }, { weight: 10 }])).toEqual({
      ok: true,
      sum: 100
    });
  });
  it('下边界 99.99：容差含等号，ok=true（IEEE754 噪声不得误拒）', () => {
    expect(validateWeights([{ weight: 99.99 }])).toEqual({ ok: true, sum: 99.99 });
  });
  it('上边界 100.01：容差含等号，ok=true', () => {
    expect(validateWeights([{ weight: 100.01 }])).toEqual({ ok: true, sum: 100.01 });
  });
  it('越界 99.98 / 100.02：ok=false', () => {
    expect(validateWeights([{ weight: 99.98 }]).ok).toBe(false);
    expect(validateWeights([{ weight: 100.02 }]).ok).toBe(false);
  });
  it('小数权重浮点噪声收敛：33.33+33.33+33.34 → sum=100 ok=true', () => {
    expect(validateWeights([{ weight: 33.33 }, { weight: 33.33 }, { weight: 33.34 }])).toEqual({
      ok: true,
      sum: 100
    });
  });
  // 20261116-chenweihua：T2 审查 Minor-1——先 round2 再判容差会把 >2 位小数的越界合计放宽：
  // 50.007+50.007=100.014 超容差 0.01，round2 先行收敛成 100.01 后误判合格。须以 raw 合计判容差。
  it('>2 位小数越界 100.014：raw 超容差须拒绝，不得被 round2 先行放宽（sum 仍收敛展示 100.01）', () => {
    expect(validateWeights([{ weight: 50.007 }, { weight: 50.007 }])).toEqual({ ok: false, sum: 100.01 });
  });
  it('真浮点噪声权重：0.1+0.2+99.7 数学合计恰 100，IEEE754 尾巴不得误拒', () => {
    expect(validateWeights([{ weight: 0.1 }, { weight: 0.2 }, { weight: 99.7 }])).toEqual({ ok: true, sum: 100 });
  });
  it('种子 PP2 校验靶：40+30+20=90 → ok=false', () => {
    expect(validateWeights([{ weight: 40 }, { weight: 30 }, { weight: 20 }])).toEqual({
      ok: false,
      sum: 90
    });
  });
  it('空数组：sum=0 ok=false（无权重不等于合格）', () => {
    expect(validateWeights([])).toEqual({ ok: false, sum: 0 });
  });
  it('NaN/Infinity 权重按 0 参与合计，不传染 sum', () => {
    expect(validateWeights([{ weight: Number.NaN }, { weight: 100 }])).toEqual({ ok: true, sum: 100 });
    expect(validateWeights([{ weight: Number.POSITIVE_INFINITY }, { weight: 90 }])).toEqual({
      ok: false,
      sum: 90
    });
  });
});

describe('weightedScore 加权得分（Σ(score×weight)/100，权重百分比口径）', () => {
  it('常规四项：90×40%+80×30%+70×20%+60×10%=80', () => {
    expect(
      weightedScore([
        { score: 90, weight: 40 },
        { score: 80, weight: 30 },
        { score: 70, weight: 20 },
        { score: 60, weight: 10 }
      ])
    ).toBe(80);
  });
  it('权重合计≠100 不做归一化：100×50%=50（校验职责在 validateWeights）', () => {
    expect(weightedScore([{ score: 100, weight: 50 }])).toBe(50);
  });
  it('空数组 → 0', () => {
    expect(weightedScore([])).toBe(0);
  });
  it('NaN 得分/权重按 0 参与：NaN×40%+80×60%=48', () => {
    expect(
      weightedScore([
        { score: Number.NaN, weight: 40 },
        { score: 80, weight: 60 }
      ])
    ).toBe(48);
    expect(
      weightedScore([
        { score: 90, weight: Number.NaN },
        { score: 80, weight: 100 }
      ])
    ).toBe(80);
  });
  it('小数结果收敛两位：57×0.4+61×0.3+66×0.2+70×0.1=61.3（无浮点尾巴）', () => {
    expect(
      weightedScore([
        { score: 57, weight: 40 },
        { score: 61, weight: 30 },
        { score: 66, weight: 20 },
        { score: 70, weight: 10 }
      ])
    ).toBe(61.3);
  });
});

describe('gradeOf 分数→等级（阈值冻结 90/80/70/60，与种子 S/A/B/C/D 口径对齐）', () => {
  it('阈值含等号归高档：90→S 80→A 70→B 60→C；阈值下侧落下一档', () => {
    expect(gradeOf(100, RATIOS)).toBe('S');
    expect(gradeOf(90, RATIOS)).toBe('S');
    expect(gradeOf(89.99, RATIOS)).toBe('A');
    expect(gradeOf(80, RATIOS)).toBe('A');
    expect(gradeOf(79.99, RATIOS)).toBe('B');
    expect(gradeOf(70, RATIOS)).toBe('B');
    expect(gradeOf(69.99, RATIOS)).toBe('C');
    expect(gradeOf(60, RATIOS)).toBe('C');
    expect(gradeOf(59.99, RATIOS)).toBe('D');
    expect(gradeOf(0, RATIOS)).toBe('D');
  });
  it('NaN 得分按 0 → 兜底档 D；负分同样兜底', () => {
    expect(gradeOf(Number.NaN, RATIOS)).toBe('D');
    expect(gradeOf(-5, RATIOS)).toBe('D');
  });
  it('ratios 为空 → 空串（无等级配置不臆造等级）', () => {
    expect(gradeOf(95, [])).toBe('');
  });
  it('等级序列随 ratios：三档 A/B/C 按序配对阈值 90/80，末档兜底', () => {
    const three: HrPerfPlan['gradeRatios'] = [
      { grade: 'A', ratio: 30 },
      { grade: 'B', ratio: 40 },
      { grade: 'C', ratio: 30 }
    ];
    expect(gradeOf(90, three)).toBe('A');
    expect(gradeOf(80, three)).toBe('B');
    expect(gradeOf(79.99, three)).toBe('C');
  });
});

describe('distributionCheck 强制分布对照（actual/expected 人数口径，等于不算超）', () => {
  function tasksOf(grades: string[]): { grade: string }[] {
    return grades.map(g => ({ grade: g }));
  }
  it('恰好达标：10 人 S1/A2/B4/C2/D1 → expected 1/2/4/2/1，全部 over=false', () => {
    const rows = distributionCheck(tasksOf(['S', 'A', 'A', 'B', 'B', 'B', 'B', 'C', 'C', 'D']), RATIOS);
    expect(rows).toEqual([
      { grade: 'S', actual: 1, expected: 1, over: false },
      { grade: 'A', actual: 2, expected: 2, over: false },
      { grade: 'B', actual: 4, expected: 4, over: false },
      { grade: 'C', actual: 2, expected: 2, over: false },
      { grade: 'D', actual: 1, expected: 1, over: false }
    ]);
  });
  it('超限一人即 over：10 人 S2 → S expected=1 actual=2 over=true', () => {
    const rows = distributionCheck(tasksOf(['S', 'S', 'A', 'B', 'B', 'B', 'B', 'C', 'C', 'D']), RATIOS);
    expect(rows[0]).toEqual({ grade: 'S', actual: 2, expected: 1, over: true });
    expect(rows.slice(1).every(r => !r.over)).toBe(true);
  });
  it('种子校准靶同构：40 人 S6（60%）→ expected=4 actual=6 over=true', () => {
    const grades = Array.from({ length: 40 }, (_, i) => (i < 6 ? 'S' : 'B'));
    const rows = distributionCheck(tasksOf(grades), RATIOS);
    expect(rows[0]).toEqual({ grade: 'S', actual: 6, expected: 4, over: true });
  });
  it('空任务集：actual/expected 全 0，over 全 false', () => {
    expect(distributionCheck([], RATIOS)).toEqual(
      RATIOS.map(r => ({ grade: r.grade, actual: 0, expected: 0, over: false }))
    );
  });
  it('未评级（grade 空串）与未知等级不计入任何 actual，但计入总人数基数', () => {
    const rows = distributionCheck(tasksOf(['', '', 'X', 'S']), RATIOS);
    expect(rows[0]).toEqual({ grade: 'S', actual: 1, expected: 0.4, over: true });
    expect(rows.reduce((s, r) => s + r.actual, 0)).toBe(1);
  });
  it('输出行序与 ratios 一致；NaN ratio 按 0 → expected=0', () => {
    const rows = distributionCheck(tasksOf(['S']), [{ grade: 'S', ratio: Number.NaN }]);
    expect(rows).toEqual([{ grade: 'S', actual: 1, expected: 0, over: true }]);
  });
});

describe('funnelRates 相邻阶段转化率（百分比，首阶段 null）', () => {
  it('常规漏斗：100→50→10 → [null,50,20]', () => {
    expect(
      funnelRates([
        { name: '投递', count: 100 },
        { name: '面试', count: 50 },
        { name: 'Offer', count: 10 }
      ])
    ).toEqual([
      { name: '投递', count: 100, rate: null },
      { name: '面试', count: 50, rate: 50 },
      { name: 'Offer', count: 10, rate: 20 }
    ]);
  });
  it('单阶段仅首行 null；空数组 → []', () => {
    expect(funnelRates([{ name: '投递', count: 7 }])).toEqual([{ name: '投递', count: 7, rate: null }]);
    expect(funnelRates([])).toEqual([]);
  });
  it('前阶段 count=0 → 分母为零转化率无意义，rate=null', () => {
    expect(
      funnelRates([
        { name: '投递', count: 0 },
        { name: '面试', count: 5 }
      ])
    ).toEqual([
      { name: '投递', count: 0, rate: null },
      { name: '面试', count: 5, rate: null }
    ]);
  });
  it('人数回升不钳位：10→15 → 150（暴露数据异常而非掩盖）', () => {
    expect(
      funnelRates([
        { name: 'a', count: 10 },
        { name: 'b', count: 15 }
      ])[1].rate
    ).toBe(150);
  });
  it('小数收敛两位：3→1 → 33.33', () => {
    expect(
      funnelRates([
        { name: 'a', count: 3 },
        { name: 'b', count: 1 }
      ])[1].rate
    ).toBe(33.33);
  });
  it('NaN count 按 0、负数钳 0，不传染 rate', () => {
    expect(
      funnelRates([
        { name: 'a', count: Number.NaN },
        { name: 'b', count: 5 }
      ])
    ).toEqual([
      { name: 'a', count: 0, rate: null },
      { name: 'b', count: 5, rate: null }
    ]);
    expect(
      funnelRates([
        { name: 'a', count: -3 },
        { name: 'b', count: 5 }
      ])[0].count
    ).toBe(0);
  });
});

describe('creditsSum 学分合计（仅 completed 报名计入）', () => {
  it('四种状态混合：只累加 completed 的 credits', () => {
    expect(
      creditsSum([
        { status: 'completed', credits: 2 },
        { status: 'enrolled', credits: 5 },
        { status: 'attended', credits: 3 },
        { status: 'cancelled', credits: 4 }
      ])
    ).toBe(2);
  });
  it('多条 completed 累加；空数组 → 0', () => {
    expect(
      creditsSum([
        { status: 'completed', credits: 1 },
        { status: 'completed', credits: 2.5 }
      ])
    ).toBe(3.5);
    expect(creditsSum([])).toBe(0);
  });
  it('NaN credits 按 0，不传染合计', () => {
    expect(
      creditsSum([
        { status: 'completed', credits: Number.NaN },
        { status: 'completed', credits: 3 }
      ])
    ).toBe(3);
  });
});

describe('种子口径对齐（Task 2 冻结契约：gradeOf/weightedScore 与 seed-talent 一致）', () => {
  const plan = seedPerfPlans[0];
  it('全部已评任务：gradeOf(managerScore, gradeRatios) 与种子 grade 逐一相等', () => {
    const graded = seedPerfTasks.filter(t => t.grade !== '');
    expect(graded.length).toBeGreaterThan(0);
    for (const t of graded) {
      expect(gradeOf(t.managerScore, plan.gradeRatios)).toBe(t.grade);
    }
  });
  it('全部已评任务：weightedScore(items) 与种子 managerScore 相等（0.1 精度内无舍入分歧）', () => {
    for (const t of seedPerfTasks.filter(x => x.grade !== '')) {
      expect(weightedScore(t.items)).toBe(t.managerScore);
    }
  });
  it('种子校准靶经 distributionCheck：managerDone 池 10 人 S6 超强制比例 10%（与 seed spec 同池口径）', () => {
    const pool = seedPerfTasks.filter(t => t.status === 'managerDone');
    expect(pool.length).toBe(10);
    const rows = distributionCheck(pool, plan.gradeRatios);
    expect(rows.find(r => r.grade === 'S')).toEqual({ grade: 'S', actual: 6, expected: 1, over: true });
  });
});
