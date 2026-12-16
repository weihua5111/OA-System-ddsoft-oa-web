/**
 * 几何基元单测
 *
 * 重点覆盖边界：反向拖拽、负坐标、边缘相接、空集合、旋转 0/90/负角度。
 * 这些是最容易在后续接线时被改错、又最难在界面上发现的地方。
 *
 * 注意字段名：`Point` 用 x/y，`Rect` 用 left/top（与 ComponentSchema 对齐），不是 x/y。
 */

import { describe, expect, it } from 'vitest';
import {
  boxRect,
  clamp,
  clampResizeToCanvas,
  normalizeRect,
  quantizeBoxForDom,
  quantizeResizeForDom,
  rectContainsPoint,
  rectContainsRect,
  rectCorners,
  rectsIntersect,
  rotatePoint,
  roundTo,
  unionRects
} from './geometry';

describe('boxRect', () => {
  it('把节点的位置尺寸映射为矩形', () => {
    expect(boxRect({ left: 10, top: 20, width: 30, height: 40 })).toEqual({
      left: 10,
      top: 20,
      width: 30,
      height: 40
    });
  });

  it('保留负坐标（节点可以拖到原点之外）', () => {
    expect(boxRect({ left: -5, top: -6, width: 1, height: 1 })).toEqual({
      left: -5,
      top: -6,
      width: 1,
      height: 1
    });
  });

  it('返回新对象，不与入参共享引用', () => {
    const source = { left: 1, top: 2, width: 3, height: 4 };
    const rect = boxRect(source);
    rect.left = 999;
    expect(source.left).toBe(1);
  });
});

describe('normalizeRect', () => {
  it('正向拖拽保持不变', () => {
    expect(normalizeRect({ x: 10, y: 20 }, { x: 40, y: 60 })).toEqual({ left: 10, top: 20, width: 30, height: 40 });
  });

  it('反向拖拽（终点在起点左上方）归一化为正宽高', () => {
    expect(normalizeRect({ x: 40, y: 60 }, { x: 10, y: 20 })).toEqual({ left: 10, top: 20, width: 30, height: 40 });
  });

  it('混合方向也能归一化', () => {
    expect(normalizeRect({ x: 40, y: 20 }, { x: 10, y: 60 })).toEqual({ left: 10, top: 20, width: 30, height: 40 });
  });

  it('零面积不报错', () => {
    expect(normalizeRect({ x: 5, y: 5 }, { x: 5, y: 5 })).toEqual({ left: 5, top: 5, width: 0, height: 0 });
  });
});

describe('rectContainsPoint', () => {
  const rect = { left: 0, top: 0, width: 100, height: 50 };

  it('内部点命中', () => {
    expect(rectContainsPoint(rect, { x: 50, y: 25 })).toBe(true);
  });

  it('边界与角点算命中（避免指针压边时选择态闪烁）', () => {
    expect(rectContainsPoint(rect, { x: 0, y: 0 })).toBe(true);
    expect(rectContainsPoint(rect, { x: 100, y: 50 })).toBe(true);
    expect(rectContainsPoint(rect, { x: 100, y: 0 })).toBe(true);
  });

  it('外部点不命中', () => {
    expect(rectContainsPoint(rect, { x: 100.1, y: 25 })).toBe(false);
    expect(rectContainsPoint(rect, { x: 50, y: -0.1 })).toBe(false);
  });
});

describe('rectsIntersect', () => {
  const base = { left: 0, top: 0, width: 100, height: 100 };

  it('面积重叠判定为相交', () => {
    expect(rectsIntersect(base, { left: 50, top: 50, width: 100, height: 100 })).toBe(true);
  });

  it('被完全包住也算相交', () => {
    expect(rectsIntersect(base, { left: 10, top: 10, width: 10, height: 10 })).toBe(true);
  });

  it('边缘相接不算相交（须有面积重叠）', () => {
    expect(rectsIntersect(base, { left: 100, top: 0, width: 10, height: 10 })).toBe(false);
    expect(rectsIntersect(base, { left: 0, top: 100, width: 10, height: 10 })).toBe(false);
  });

  it('完全分离不算相交', () => {
    expect(rectsIntersect(base, { left: 200, top: 200, width: 10, height: 10 })).toBe(false);
  });

  it('负坐标下同样成立', () => {
    expect(rectsIntersect({ left: -50, top: -50, width: 100, height: 100 }, base)).toBe(true);
  });
});

describe('rectContainsRect', () => {
  const outer = { left: 0, top: 0, width: 100, height: 100 };

  it('严格包含为真', () => {
    expect(rectContainsRect(outer, { left: 10, top: 10, width: 10, height: 10 })).toBe(true);
  });

  it('两个矩形完全相同也算包含', () => {
    expect(rectContainsRect(outer, { ...outer })).toBe(true);
  });

  it('仅部分重叠为假', () => {
    expect(rectContainsRect(outer, { left: 50, top: 50, width: 100, height: 100 })).toBe(false);
  });

  it('尺寸超出但位置在内仍为假', () => {
    expect(rectContainsRect(outer, { left: 10, top: 10, width: 200, height: 10 })).toBe(false);
  });
});

describe('unionRects', () => {
  it('空数组返回 null（调用方必须判空，而不是拿到零矩形）', () => {
    expect(unionRects([])).toBeNull();
  });

  it('单个矩形返回自身', () => {
    expect(unionRects([{ left: 1, top: 2, width: 3, height: 4 }])).toEqual({ left: 1, top: 2, width: 3, height: 4 });
  });

  it('多个矩形返回最小包围盒', () => {
    expect(
      unionRects([
        { left: 0, top: 0, width: 10, height: 10 },
        { left: 100, top: 50, width: 10, height: 10 },
        { left: -20, top: 5, width: 5, height: 5 }
      ])
    ).toEqual({ left: -20, top: 0, width: 130, height: 60 });
  });
});

describe('clamp', () => {
  it('区间内原样返回', () => {
    expect(clamp(5, 0, 10)).toBe(5);
  });

  it('越界收敛到端点', () => {
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
  });

  it('min 大于 max 时不抛异常（调用方传反了也要有确定行为：返回 min）', () => {
    expect(clamp(5, 10, 0)).toBe(10);
  });
});

describe('roundTo', () => {
  it('消除浮点尾数', () => {
    expect(roundTo(0.1 + 0.2)).toBe(0.3);
  });

  it('默认保留两位小数', () => {
    expect(roundTo(1.23456)).toBe(1.23);
    expect(roundTo(1.23556)).toBe(1.24);
  });

  it('可指定小数位', () => {
    expect(roundTo(1.23456, 0)).toBe(1);
    expect(roundTo(1.23456, 3)).toBe(1.235);
  });

  it('负数同样收敛', () => {
    expect(roundTo(-1.23456)).toBe(-1.23);
  });

  it('整数不受影响', () => {
    expect(roundTo(120)).toBe(120);
  });
});

describe('rotatePoint', () => {
  it('0 度返回原点坐标', () => {
    expect(rotatePoint({ x: 10, y: 20 }, { x: 0, y: 0 }, 0)).toEqual({ x: 10, y: 20 });
  });

  it('绕原点顺时针 90 度', () => {
    const result = rotatePoint({ x: 1, y: 0 }, { x: 0, y: 0 }, 90);
    expect(result.x).toBeCloseTo(0, 10);
    expect(result.y).toBeCloseTo(1, 10);
  });

  it('绕非原点中心旋转', () => {
    const result = rotatePoint({ x: 2, y: 1 }, { x: 1, y: 1 }, 90);
    expect(result.x).toBeCloseTo(1, 10);
    expect(result.y).toBeCloseTo(2, 10);
  });

  it('旋转 360 度回到原位', () => {
    const result = rotatePoint({ x: 7, y: 3 }, { x: 1, y: 1 }, 360);
    expect(result.x).toBeCloseTo(7, 10);
    expect(result.y).toBeCloseTo(3, 10);
  });

  it('旋转 0 度时返回新对象', () => {
    const source = { x: 1, y: 2 };
    const result = rotatePoint(source, { x: 0, y: 0 }, 0);
    result.x = 999;
    expect(source.x).toBe(1);
  });
});

describe('rectCorners', () => {
  const rect = { left: 0, top: 0, width: 10, height: 20 };

  it('顺序固定为左上、右上、右下、左下', () => {
    expect(rectCorners(rect)).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 20 },
      { x: 0, y: 20 }
    ]);
  });

  it('旋转 90 度后角点绕中心重排', () => {
    // 中心 (5,10)。左上 (0,0) 旋转后落到右上位置 (15,5)，右下 (10,20) 落到左下 (-5,15)
    const corners = rectCorners(rect, 90);
    expect(corners[0].x).toBeCloseTo(15, 10);
    expect(corners[0].y).toBeCloseTo(5, 10);
    expect(corners[2].x).toBeCloseTo(-5, 10);
    expect(corners[2].y).toBeCloseTo(15, 10);
  });

  it('负坐标矩形同样成立', () => {
    expect(rectCorners({ left: -10, top: -20, width: 10, height: 10 })[0]).toEqual({ x: -10, y: -20 });
  });
});

describe('quantizeBoxForDom', () => {
  it('右缘与 left+width 同为整数，避免各自 round 错位', () => {
    const q = quantizeBoxForDom({ left: 100.6, top: 10.2, width: 99.4, height: 40.7 });
    expect(q.left).toBe(101);
    expect(q.left + q.width).toBe(200);
    expect(q.top + q.height).toBe(Math.round(10.2 + 40.7));
  });

  it('宽高至少为 1', () => {
    expect(quantizeBoxForDom({ left: 5.2, top: 5.2, width: 0.1, height: 0.1 }).width).toBeGreaterThanOrEqual(1);
  });
});

describe('quantizeResizeForDom', () => {
  it('拖右边时 left 锁在锚定盒，不因 round 挪动', () => {
    const anchor = { left: 100, top: 20, width: 80, height: 40 };
    const q = quantizeResizeForDom({ left: 100.4, top: 20, width: 99.6, height: 40 }, 'right', anchor);
    expect(q.left).toBe(100);
    expect(q.left + q.width).toBe(200);
    expect(q.top).toBe(20);
    expect(q.height).toBe(40);
  });

  it('拖顶边时 bottom 锁定', () => {
    const anchor = { left: 0, top: 50, width: 10, height: 100 };
    const q = quantizeResizeForDom({ left: 0, top: 47.6, width: 10, height: 102.4 }, 'top', anchor);
    expect(q.top + q.height).toBe(150);
    expect(q.left).toBe(0);
    expect(q.width).toBe(10);
  });
});

describe('clampResizeToCanvas', () => {
  const canvas = { width: 400, height: 800 };

  it('完全在画布内时原样返回（不产生任何边偏移）', () => {
    expect(clampResizeToCanvas({ left: 10, top: 20, width: 100, height: 50 }, canvas)).toEqual({
      left: 10,
      top: 20,
      width: 100,
      height: 50
    });
  });

  it('拖右边超界只贴右缘，left / 纵向边不动', () => {
    // clampToCanvas 在这里会把 left 拽成 400-300=100，即「调宽却把左边也搬走」
    const q = clampResizeToCanvas({ left: 200, top: 20, width: 300, height: 50 }, canvas);
    expect(q.left).toBe(200);
    expect(q.top).toBe(20);
    expect(q.height).toBe(50);
    expect(q.left + q.width).toBe(400);
  });

  it('拖底边超出只贴下缘，上缘与横向边不动', () => {
    const q = clampResizeToCanvas({ left: 30, top: 700, width: 60, height: 200 }, canvas);
    expect(q.left).toBe(30);
    expect(q.width).toBe(60);
    expect(q.top).toBe(700);
    expect(q.top + q.height).toBe(800);
  });

  it('拖左上角越界时贴回 0，右下角锚点保持', () => {
    const q = clampResizeToCanvas({ left: -40, top: -25, width: 140, height: 125 }, canvas);
    expect(q.left).toBe(0);
    expect(q.top).toBe(0);
    expect(q.left + q.width).toBe(100);
    expect(q.top + q.height).toBe(100);
  });

  it('拖左边把对边留在原位（右缘即锚点）', () => {
    const q = clampResizeToCanvas({ left: -10, top: 0, width: 110, height: 10 }, canvas);
    expect(q.left).toBe(0);
    expect(q.left + q.width).toBe(100);
    expect(q.top).toBe(0);
    expect(q.height).toBe(10);
  });

  it('画布尺寸缺失时不改几何，避免把手势结果压成 1px', () => {
    expect(clampResizeToCanvas({ left: 5, top: 6, width: 7, height: 8 }, { width: 0, height: 0 })).toEqual({
      left: 5,
      top: 6,
      width: 7,
      height: 8
    });
  });
});
