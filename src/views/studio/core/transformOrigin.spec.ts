/**
 * transformOrigin 单测。20260924-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  adjustBoxForRotate,
  applyRotateKeepingOrigin,
  clampOrigin,
  isCenterOrigin,
  resolveOrigin
} from './transformOrigin';

describe('transformOrigin', () => {
  it('缺省与钳制', () => {
    expect(resolveOrigin({})).toEqual({ x: 0.5, y: 0.5 });
    expect(clampOrigin(2, -1)).toEqual({ x: 1, y: 0 });
    expect(isCenterOrigin({ x: 0.5, y: 0.5 })).toBe(true);
  });

  it('中心原点旋转不平移', () => {
    const box = { left: 10, top: 20, width: 100, height: 40 };
    expect(adjustBoxForRotate(box, { x: 0.5, y: 0.5 }, 0, 90)).toEqual({ left: 10, top: 20 });
  });

  it('左上角为原点时 90° 校正 left/top', () => {
    // 枢轴世界坐标在 (10,20)；绕中心 (60,40) 转 90° 后需平移回来
    const box = { left: 10, top: 20, width: 100, height: 40 };
    const adj = adjustBoxForRotate(box, { x: 0, y: 0 }, 0, 90);
    const after = applyRotateKeepingOrigin({ ...box, rotate: 0 }, { x: 0, y: 0 }, 90);
    expect(after.rotate).toBe(90);
    // 枢轴应仍在 (10,20)：中心移到 (adj.left+50, adj.top+20)，局部(0,0) 转 90°
    const cx = adj.left + 50;
    const cy = adj.top + 20;
    // local (10,20) → 相对中心 (-50,-20) → 转 90° CW → (20,-50) → 世界 (cx+20, cy-50)
    expect(cx + 20).toBeCloseTo(10, 6);
    expect(cy - 50).toBeCloseTo(20, 6);
  });
});
