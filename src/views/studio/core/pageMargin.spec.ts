/**
 * 20260922-chenweihua
 * 画布四边距单测。
 * 这里守三件容易改坏的事：① 负边距（越出画布）必须丢弃，否则屏幕外会出现一条反向垃圾线；
 * ② 0 边距要保留 —— 贴着画布边时用户最需要确认「到底贴没贴上」；
 * ③ 页面有原点偏移时按差值算，不能假设 page.left/top 恒为 0。
 */

import { describe, expect, it } from 'vitest';
import type { Rect } from '../types/geometry';
import { pageMarginMarks } from './pageMargin';

function rect(area: [number, number, number, number]): Rect {
  const [left, top, width, height] = area;
  return { left, top, width, height };
}

describe('core/pageMargin', () => {
  it('四条边距都给出来，跨轴取选区中线', () => {
    const marks = pageMarginMarks(rect([100, 60, 200, 80]), rect([0, 0, 1000, 800]));

    expect(marks).toHaveLength(4);
    // 左：0 → 100，中线 y=100
    expect(marks[0]).toMatchObject({ axis: 'x', from: 0, to: 100, cross: 100, gap: 100, kind: 'page', related: true });
    // 右：300 → 1000
    expect(marks[1]).toMatchObject({ axis: 'x', from: 300, to: 1000, gap: 700 });
    // 上：0 → 60，中线 x=200
    expect(marks[2]).toMatchObject({ axis: 'y', from: 0, to: 60, cross: 200, gap: 60 });
    // 下：140 → 800
    expect(marks[3]).toMatchObject({ axis: 'y', from: 140, to: 800, gap: 660 });
  });

  it('色带盖住选区投影，四边距才有可读的底色块', () => {
    const marks = pageMarginMarks(rect([100, 60, 200, 80]), rect([0, 0, 1000, 800]));
    expect(marks[0].band).toBe(60);
    expect(marks[0].bandSize).toBe(80);
    expect(marks[2].band).toBe(100);
    expect(marks[2].bandSize).toBe(200);
  });

  it('贴边时 0 边距照样画', () => {
    const marks = pageMarginMarks(rect([0, 0, 100, 100]), rect([0, 0, 1000, 800]));
    expect(marks.filter(mark => mark.gap === 0)).toHaveLength(2);
    expect(marks).toHaveLength(4);
  });

  it('越出画布的一侧不画，另一侧照常', () => {
    const marks = pageMarginMarks(rect([-50, -20, 200, 100]), rect([0, 0, 1000, 800]));
    // 左边距 -50、上边距 -20 都被丢掉
    expect(marks.some(mark => mark.axis === 'x' && mark.from === 0)).toBe(false);
    expect(marks.some(mark => mark.axis === 'y' && mark.from === 0)).toBe(false);
    expect(marks.some(mark => mark.axis === 'x' && mark.gap === 850)).toBe(true);
    expect(marks.some(mark => mark.axis === 'y' && mark.gap === 720)).toBe(true);
  });

  it('页面原点不取零时按差值计算', () => {
    const marks = pageMarginMarks(rect([120, 90, 60, 40]), rect([100, 80, 500, 400]));
    expect(marks.find(mark => mark.axis === 'x' && mark.from === 100)?.gap).toBe(20);
    expect(marks.find(mark => mark.axis === 'x' && mark.from === 180)?.gap).toBe(420);
    expect(marks.find(mark => mark.axis === 'y' && mark.from === 80)?.gap).toBe(10);
    expect(marks.find(mark => mark.axis === 'y' && mark.from === 130)?.gap).toBe(350);
  });
});
