import { describe, expect, it } from 'vitest';
import { foldGrain, grainSeries } from './grain';
import { freshnessOf } from './freshness';

describe('foldGrain 多粒度折叠', () => {
  it('当期值序列：量指标按季求和（可加）', () => {
    const out = foldGrain([10, 20, 30, 40, 50, 60], ['1月', '2月', '3月', '4月', '5月', '6月'], {
      grain: '季',
      kind: 'amount'
    });
    expect(out.values).toEqual([60, 150]);
    expect(out.labels).toEqual(['1季度', '2季度']);
  });

  it('当期值序列：率指标按季取平均（不可加）', () => {
    const out = foldGrain([10, 20, 30], ['1月', '2月', '3月'], { grain: '季', kind: 'rate' });
    expect(out.values).toEqual([20]);
  });

  it('累计值序列：取期末累计而不是求和（否则重复计数）', () => {
    const out = foldGrain([10, 20, 30, 40, 50, 60], ['1月', '2月', '3月', '4月', '5月', '6月'], {
      grain: '季',
      kind: 'amount',
      mode: 'cumulative'
    });
    expect(out.values).toEqual([30, 60]);
  });

  it('累计值序列：整段无有效值时置空，不补 0', () => {
    const out = foldGrain([null, null, null], ['1月', '2月', '3月'], {
      grain: '季',
      kind: 'amount',
      mode: 'cumulative'
    });
    expect(out.values).toEqual([null]);
  });

  it('月粒度原样返回', () => {
    const out = foldGrain([1, 2, 3], ['1月', '2月', '3月'], { grain: '月', kind: 'amount' });
    expect(out.values).toEqual([1, 2, 3]);
  });
});

describe('grainSeries 整套序列折叠', () => {
  const base = {
    cum: [10, 20, 30, 40, 50, 60],
    plan: [10, 20, 30, 40, 50, 60],
    lastYear: [5, 6, 7, 8, 9, 10],
    lastCum: [8, 15, 25, 30, 45, 55],
    labels: ['1月', '2月', '3月', '4月', '5月', '6月'],
    kind: 'amount' as const,
    grain: '季' as const
  };

  it('累计序列取期末值、当期值序列按季合计', () => {
    const out = grainSeries(base);
    // 本年累计：Q1 期末 = 30，Q2 期末 = 60（不是 10+20+30）
    expect(out.cum).toEqual([30, 60]);
    // 累计计划同理取期末
    expect(out.plan).toEqual([30, 60]);
    // 去年同期当期值：1~3 月 5+6+7=18，4~6 月 8+9+10=27
    expect(out.lastYear).toEqual([18, 27]);
    // 去年同期累计：Q1 期末 = 25，Q2 期末 = 55
    expect(out.lastCum).toEqual([25, 55]);
    expect(out.labels).toEqual(['1季度', '2季度']);
  });

  it('量指标同比按百分比、率指标同比按百分点', () => {
    const amount = grainSeries(base);
    expect(amount.yoy[0]).toBeCloseTo(20, 1); // (30-25)/25
    const rate = grainSeries({ ...base, kind: 'rate' });
    // 率指标：季末累计 30 vs 去年同期季末累计 25 → 5 个百分点
    expect(rate.yoy[0]).toBeCloseTo(5, 1);
  });

  it('折叠后用去年同期同粒度值做季节基线，不把正常季点判成异常', () => {
    const seasonal = {
      cum: [10, 20, 30, 40, 50, 60],
      plan: [10, 20, 30, 40, 50, 60],
      lastYear: [9, 19, 29, 39, 49, 59],
      lastCum: [9, 19, 29, 39, 49, 59],
      labels: ['1月', '2月', '3月', '4月', '5月', '6月'],
      kind: 'amount' as const,
      grain: '季' as const
    };
    const out = grainSeries(seasonal);
    expect(out.anomalies).toHaveLength(0);
  });

  it('月粒度保留预测与异常标注结构', () => {
    const out = grainSeries({ ...base, grain: '月' });
    expect(out.cum).toHaveLength(6);
    expect(out.forecast.labels.length).toBeGreaterThan(0);
    expect(Array.isArray(out.anomalies)).toBe(true);
  });

  it('季年粒度不做外推预测（跨年无数据，不能编）', () => {
    const out = grainSeries(base);
    expect(out.forecast.labels).toEqual([]);
    expect(out.forecast.value).toEqual([]);
  });
});

describe('freshnessOf 数据新鲜度', () => {
  const now = new Date('2026-11-15T12:00:00');

  it('日频 3 天未更新判为临近超期，6 天判为已超期', () => {
    const aging = freshnessOf({ updatedAt: '2026-11-12 08:30', cycle: '日' }, now);
    expect(aging.level).toBe('aging');
    const stale = freshnessOf({ updatedAt: '2026-11-09 08:30', cycle: '日' }, now);
    expect(stale.level).toBe('stale');
  });

  it('月频 40 天未更新判为已超期（与日频不同尺子）', () => {
    const out = freshnessOf({ updatedAt: '2026-10-06 08:30', cycle: '月' }, now);
    expect(out.level).toBe('stale');
    expect(out.days).toBe(40);
  });

  it('正常更新判为 fresh 且不产生提醒', () => {
    const out = freshnessOf({ updatedAt: '2026-11-14 08:30', cycle: '月' }, now);
    expect(out.level).toBe('fresh');
  });

  it('从未出数直接判 stale', () => {
    expect(freshnessOf({}, now).level).toBe('stale');
  });
});
