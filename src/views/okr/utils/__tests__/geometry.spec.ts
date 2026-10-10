/**
 * geometry.ts · SVG 几何纯函数单测
 * 20261010-chenweihua:雷达图顶点坐标必须与纯函数输出逐点一致，
 * 故这里用精确字符串断言（toBe），不做近似比较。
 */
import { describe, expect, it } from 'vitest';
import {
  RADAR_START_ANGLE,
  buildAxisPoints,
  buildClosedPath,
  buildGridPath,
  buildMiniBars,
  buildPolygonPath,
  buildRegularPolygonPoints,
  buildRingRatios,
  buildSparklinePoints,
  calcCircumference,
  calcDashOffset,
  polarToCartesian
} from '../geometry';

describe('polarToCartesian', () => {
  it('0° 指向 +x，-90° 指向正上方', () => {
    expect(polarToCartesian({ cx: 0, cy: 0, radius: 10, angleDeg: 0 })).toEqual({ x: 10, y: 0 });
    const top = polarToCartesian({ cx: 0, cy: 0, radius: 10, angleDeg: RADAR_START_ANGLE });
    expect(top.x).toBeCloseTo(0);
    expect(top.y).toBeCloseTo(-10);
  });
});

describe('buildRegularPolygonPoints', () => {
  it('六边形：首个顶点在正上方，顺时针均分 60°', () => {
    const points = buildRegularPolygonPoints({ cx: 0, cy: 0, radius: 100, count: 6 });
    expect(points).toHaveLength(6);
    expect(points[0].x).toBeCloseTo(0);
    expect(points[0].y).toBeCloseTo(-100);
    // 第二个顶点在 -90+60=-30° → x 正、y 负半
    expect(points[1].x).toBeCloseTo(100 * Math.cos((-30 * Math.PI) / 180));
    expect(points[1].y).toBeCloseTo(100 * Math.sin((-30 * Math.PI) / 180));
  });

  it('顶点数 <3 返回空数组（避免除零）', () => {
    expect(buildRegularPolygonPoints({ cx: 0, cy: 0, radius: 10, count: 2 })).toEqual([]);
    expect(buildRegularPolygonPoints({ cx: 0, cy: 0, radius: 10, count: 0 })).toEqual([]);
  });

  it('三角形起步可用（雷达图下限3 维）', () => {
    expect(buildRegularPolygonPoints({ cx: 5, cy: 5, radius: 50, count: 3 })).toHaveLength(3);
  });
});

describe('buildRingRatios', () => {
  it('rings=4 → 0.25/0.5/0.75/1；rings<=0 返回空数组', () => {
    expect(buildRingRatios(4)).toEqual([0.25, 0.5, 0.75, 1]);
    expect(buildRingRatios(0)).toEqual([]);
    expect(buildRingRatios(-2)).toEqual([]);
  });
});

describe('buildPolygonPath', () => {
  it('输出 "x,y" 逗号串、空格分隔', () => {
    expect(
      buildPolygonPath([
        { x: 0, y: 1 },
        { x: 2.005, y: 3 }
      ])
    ).toBe('0,1 2.01,3');
    expect(buildPolygonPath([])).toBe('');
  });
});

describe('buildClosedPath', () => {
  it('以 M 起首、L 连接、Z 闭合（path 的 d 格式）', () => {
    expect(
      buildClosedPath([
        { x: 0, y: 1 },
        { x: 2.005, y: 3 },
        { x: 4, y: 5 }
      ])
    ).toBe('M0,1 L2.01,3 L4,5 Z');
  });

  it('空点集返回空串，单点只输出 move', () => {
    expect(buildClosedPath([])).toBe('');
    expect(buildClosedPath([{ x: 1, y: 2 }])).toBe('M1,2 Z');
  });

  it('不以 M 起首会让浏览器抛 "Expected moveto path command"，故不可复用 points 格式', () => {
    const points = buildRegularPolygonPoints({ cx: 160, cy: 160, radius: 102.4, count: 6 });
    expect(buildPolygonPath(points).startsWith('M')).toBe(false);
    expect(buildClosedPath(points).startsWith('M')).toBe(true);
  });
});

describe('buildGridPath', () => {
  it('ratio 缩放半径，且输出 path 的 d 格式', () => {
    const path = buildGridPath({ cx: 0, cy: 0, radius: 100, count: 3, ratio: 0.5 });
    const expectedPoints = buildRegularPolygonPoints({ cx: 0, cy: 0, radius: 50, count: 3 });
    expect(path).toBe(buildClosedPath(expectedPoints));
    expect(path.startsWith('M')).toBe(true);
  });

  it('count < 3 时顶点为空，输出空串而非非法路径', () => {
    expect(buildGridPath({ cx: 0, cy: 0, radius: 100, count: 2, ratio: 1 })).toBe('');
  });
});

describe('buildAxisPoints', () => {
  it('轴端点与标签点一一对应，标签沿半径方向外移', () => {
    const { axis, label } = buildAxisPoints({ cx: 0, cy: 0, radius: 100, count: 4, labelOffset: 10 });
    expect(axis).toHaveLength(4);
    expect(label).toHaveLength(4);
    // 首顶点正上方，标签应更靠上（y 更小）
    expect(label[0].y).toBeLessThan(axis[0].y);
    expect(label[0].x).toBeCloseTo(axis[0].x);
  });

  it('labelOffset 缺省为 0，标签点等于轴端点', () => {
    const { axis, label } = buildAxisPoints({ cx: 3, cy: 4, radius: 20, count: 3 });
    expect(label).toEqual(axis);
  });
});

describe('calcCircumference / calcDashOffset', () => {
  it('圆周长公式正确', () => {
    expect(calcCircumference(10)).toBeCloseTo(2 * Math.PI * 10);
  });

  it('进度 0 / 50 / 100 分别留空、半圈、满圈', () => {
    const c = calcCircumference(10);
    expect(calcDashOffset({ circumference: c, value: 0 })).toBeCloseTo(c);
    expect(calcDashOffset({ circumference: c, value: 50 })).toBeCloseTo(c / 2);
    expect(calcDashOffset({ circumference: c, value: 100 })).toBeCloseTo(0);
  });

  it('越界值 clamp 到 [0,100]', () => {
    const c = calcCircumference(10);
    expect(calcDashOffset({ circumference: c, value: -20 })).toBeCloseTo(c);
    expect(calcDashOffset({ circumference: c, value: 180 })).toBeCloseTo(0);
  });
});

describe('buildSparklinePoints', () => {
  it('升序数据映射到 y 从满到0（左上坐标系）', () => {
    const points = buildSparklinePoints([0, 50, 100], 100, 40);
    expect(points).toHaveLength(3);
    expect(points[0]).toEqual({ x: 0, y: 40 });
    expect(points[2].x).toBe(100);
    expect(points[2].y).toBe(0);
  });

  it('空数组 / 单点：分别返回空与居中点，避免除零', () => {
    expect(buildSparklinePoints([], 100, 40)).toEqual([]);
    expect(buildSparklinePoints([7], 100, 40)).toEqual([{ x: 0, y: 20 }]);
  });

  it('全等值画水平居中线', () => {
    const points = buildSparklinePoints([5, 5, 5], 100, 40);
    expect(points.map(p => p.y)).toEqual([20, 20, 20]);
  });
});

describe('buildMiniBars', () => {
  it('柱宽扣除 gap，总宽不超过画布宽', () => {
    const bars = buildMiniBars({ data: [1, 2, 3], width: 100, height: 40, gap: 2 });
    expect(bars).toHaveLength(3);
    const last = bars[2];
    expect(last.x + last.width).toBeLessThanOrEqual(100.0001);
    expect(last.height).toBe(40);
    expect(bars[0].height).toBeCloseTo(40 / 3);
  });

  it('全为 0 时画 1px 细条（表示"本周无风险"而非空白）', () => {
    const bars = buildMiniBars({ data: [0, 0], width: 100, height: 40 });
    expect(bars.every(b => b.height === 1 && b.y === 39)).toBe(true);
  });

  it('gap 缺省 2', () => {
    expect(buildMiniBars({ data: [], width: 100, height: 40 })).toEqual([]);
    // 宽 100、两根柱、gap 2 → 柱宽 49，第二根 x = 51
    expect(buildMiniBars({ data: [1, 1], width: 100, height: 40 })[1].x).toBe(51);
  });
});
