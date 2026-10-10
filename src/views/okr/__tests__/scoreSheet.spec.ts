/**
 * 20261010-chenweihua:周期评分表按 cycleId 过滤的三条契约。
 *
 * 背景：fetchScoreSheet 此前接收 query 却完全不用，返回全周期混合的评分行。
 * 当时放弃过滤的理由是「怕滤掉已归档周期 c2 的 3 条定稿记录」——顾虑成立，
 * 但解法错了。本文件锁住修正后的语义：
 *   1) 指定周期 → 只返回该周期的行；
 *   2) 缺省 → 返回当前执行中（ACTIVE）的周期，而不是全量混合；
 *   3) 显式切到已归档周期 → 历史定稿记录必须完整取回（这是当初不敢过滤的原因）。
 */
import { describe, expect, it } from 'vitest';
import { fetchScoreSheet } from '../mock/service';
import { okrCycles, okrKeyResults, okrScores } from '../mock/data';

/** 独立复算「某周期应有多少评分行」，避免用被测函数自己的过滤结果来自证 */
function expectedRowCount(cycleId: string): number {
  return okrScores.filter(score => okrKeyResults.some(kr => kr.id === score.keyResultId && kr.cycleId === cycleId))
    .length;
}

describe('fetchScoreSheet · cycleId 参与过滤', () => {
  it('指定周期：只返回该周期的行，且不含其它周期的 keyResultId', async () => {
    const { data } = await fetchScoreSheet({ cycleId: 'c1' });
    const c1KrIds = new Set(okrKeyResults.filter(kr => kr.cycleId === 'c1').map(kr => kr.id));
    const c2KrIds = new Set(okrKeyResults.filter(kr => kr.cycleId === 'c2').map(kr => kr.id));

    expect(data.cycleId).toBe('c1');
    expect(data.rows.length).toBe(expectedRowCount('c1'));
    data.rows.forEach(row => {
      expect(c1KrIds.has(row.keyResultId)).toBe(true);
      expect(c2KrIds.has(row.keyResultId)).toBe(false);
    });
  });

  it('缺省不传 cycleId：取当前 ACTIVE 周期，而非全周期混合', async () => {
    const activeId = okrCycles.find(c => c.status === 'ACTIVE')?.id;
    const { data } = await fetchScoreSheet();

    expect(activeId).toBeDefined();
    expect(data.cycleId).toBe(activeId);
    // 🔴 核心断言：结果条数必须等于「单一周期」的条数。
    // 等于全量条数就说明过滤没生效（回归到旧缺陷）
    expect(data.rows.length).toBe(expectedRowCount(activeId!));
    if (expectedRowCount(activeId!) !== okrScores.length) {
      expect(data.rows.length).not.toBe(okrScores.length);
    }
    expect(data.cycleName).toBe(okrCycles.find(c => c.id === activeId)?.name);
  });

  it('🔴 切到已归档周期 c2：3 条定稿记录必须完整取回（历史凭据不丢）', async () => {
    const { data } = await fetchScoreSheet({ cycleId: 'c2' });
    const finalized = data.rows.filter(r => r.finalized);

    expect(data.cycleId).toBe('c2');
    expect(data.rows.length).toBeGreaterThan(0);
    // 当初不敢过滤正是因为这 3 条；过滤语义改成「按指定周期」后它们必须还在
    expect(finalized.length).toBe(3);
    finalized.forEach(row => {
      expect(typeof row.adjustReason).toBe('string');
      expect(row.effectiveScore).toBeCloseTo(row.finalScore ?? row.suggestScore, 5);
    });
  });

  it('筹备中周期 c3 无任何目标数据：返回空行但仍标明是哪个周期', async () => {
    const { data } = await fetchScoreSheet({ cycleId: 'c3' });

    // 空数组无法自证周期，所以 cycleId/cycleName 必须照常回传，
    // 否则页面分不清「本周期没人评分」与「查错了周期」
    expect(data.rows).toHaveLength(0);
    expect(data.cycleId).toBe('c3');
    expect(data.cycleName).toBeTruthy();
  });

  it('未知周期：返回空行而非回落到全量数据', async () => {
    const { data } = await fetchScoreSheet({ cycleId: 'c-not-exist' });

    expect(data.rows).toHaveLength(0);
    expect(data.cycleId).toBe('c-not-exist');
  });

  it('过滤的是评分行的归属周期，而非按归档状态排除（c2 是 ARCHIVED 但仍可查）', async () => {
    const c2 = okrCycles.find(c => c.id === 'c2');
    expect(c2?.status).toBe('ARCHIVED');

    const { data } = await fetchScoreSheet({ cycleId: 'c2' });
    expect(data.rows.length).toBeGreaterThan(0);
  });
});
