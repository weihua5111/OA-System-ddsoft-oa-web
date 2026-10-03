/**
 * 区间样式单测（P3-T39-02）。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  applyTextRunPatch,
  normalizeTextRuns,
  remapTextRunsOnTextChange,
  resolveSpanVisual,
  spanStyleInRange,
  textToSegments
} from './runs';

describe('core/text/runs', () => {
  it('normalize 合并相邻同 style、裁越界', () => {
    const runs = normalizeTextRuns(
      [
        { start: 0, end: 2, style: { fontWeight: 700 } },
        { start: 2, end: 4, style: { fontWeight: 700 } },
        { start: -3, end: 1, style: { color: '#f00' } },
        { start: 10, end: 20, style: { color: '#0f0' } }
      ],
      5
    );
    expect(runs).toEqual([
      { start: 0, end: 1, style: { fontWeight: 700, color: '#f00' } },
      { start: 1, end: 4, style: { fontWeight: 700 } }
    ]);
  });

  it('applyTextRunPatch 叠加重叠选区', () => {
    const base = [{ start: 0, end: 6, style: { color: '#111' } }];
    const next = applyTextRunPatch(base, 6, { start: 2, end: 4 }, { fontWeight: 700 });
    expect(textToSegments('abcdef', next).map(s => ({ t: s.text, w: s.style.fontWeight, c: s.style.color }))).toEqual([
      { t: 'ab', w: undefined, c: '#111' },
      { t: 'cd', w: 700, c: '#111' },
      { t: 'ef', w: undefined, c: '#111' }
    ]);
  });

  it('remap 前缀保留、全换清空', () => {
    const runs = [{ start: 0, end: 3, style: { fontWeight: 700 } }];
    expect(remapTextRunsOnTextChange(runs, 'hello', 'help')).toEqual([
      { start: 0, end: 3, style: { fontWeight: 700 } }
    ]);
    expect(remapTextRunsOnTextChange(runs, 'hello', 'world')).toEqual([]);
  });

  it('resolveSpanVisual 继承基样式', () => {
    expect(resolveSpanVisual({ color: '#333', fontSize: 16, fontWeight: 400 }, { fontWeight: 700 })).toMatchObject({
      color: '#333',
      fontSize: 16,
      fontWeight: 700
    });
  });

  it('spanStyleInRange 取选区交集', () => {
    const runs = [
      { start: 0, end: 3, style: { fontWeight: 700, color: '#f00' } },
      { start: 3, end: 6, style: { fontWeight: 700, color: '#00f' } }
    ];
    expect(spanStyleInRange(runs, 6, { start: 0, end: 6 })).toEqual({ fontWeight: 700 });
    expect(spanStyleInRange(runs, 6, { start: 1, end: 2 })).toEqual({ fontWeight: 700, color: '#f00' });
  });
});
