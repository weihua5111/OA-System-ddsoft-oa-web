/**
 * scaleProps 单测。20260924-chenweihua
 */
import { describe, expect, it } from 'vitest';
import { planContentScale, scaleFactorFromBoxes } from './scaleProps';

describe('scaleProps', () => {
  it('字号/圆角/描边/阴影按 factor 缩放', () => {
    const plan = planContentScale(
      {
        radius: 8,
        style: {
          fontSize: 16,
          stroke: { color: '#000', width: 2, dash: [4, 2] },
          shadow: [{ x: 2, y: 4, blur: 6, spread: 1, color: '#000' }]
        }
      },
      2
    );
    expect(plan?.radius).toBe(16);
    expect(plan?.style.fontSize).toBe(32);
    expect(plan?.style.stroke?.width).toBe(4);
    expect(plan?.style.stroke?.dash).toEqual([8, 4]);
    expect(plan?.style.shadow?.[0]).toMatchObject({ x: 4, y: 8, blur: 12, spread: 2 });
  });

  it('四角圆角与区间字号', () => {
    const plan = planContentScale(
      {
        radius: [1, 2, 3, 4],
        style: {},
        props: { runs: [{ start: 0, end: 2, style: { fontSize: 10 } }] }
      },
      0.5
    );
    expect(plan?.radius).toEqual([0.5, 1, 1.5, 2]);
    expect((plan?.props?.runs as { style: { fontSize: number } }[])[0]?.style.fontSize).toBe(5);
  });

  it('factor≈1 或非法返回 null', () => {
    expect(planContentScale({ radius: 1, style: { fontSize: 12 } }, 1)).toBeNull();
    expect(planContentScale({ radius: 1, style: {} }, 0)).toBeNull();
  });

  it('scaleFactorFromBoxes 优先宽', () => {
    expect(scaleFactorFromBoxes({ width: 100, height: 50 }, { width: 200, height: 100 })).toBe(2);
  });
});
