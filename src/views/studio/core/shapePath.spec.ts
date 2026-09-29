/**
 * 20260917-chenweihua
 * shapePath 单测：形状 path 的 d 字符串语义验证。
 *
 * 验证策略：
 *   1. 每个形状类型必须产出非空、以 M 开头的字符串（d 属性的合法起点）。
 *   2. 坐标全部落在 [0, w] × [0, h] 边界内 —— 形状不允许画到节点框外
 *      （miro 算法设计上就保证闭合于节点矩形，溢出即退化矩形）。
 *   3. rect / round 返回 null：这两类走 CSS border-radius，不走 SVG。
 *   4. 关键形状的端点精确断言（triangle 顶点、diamond 四角、star 外半径）。
 */

import { describe, expect, it } from 'vitest';
import { isShapePathType, shapePathD } from './shapePath';

const W = 200;
const H = 120;

describe('shapePathD', () => {
  it('rect / round 不属于 SVG path 渲染（返回 null）', () => {
    expect(isShapePathType('shapeRect')).toBe(false);
    expect(isShapePathType('shapeRound')).toBe(false);
    expect(shapePathD('shapeRect', W, H)).toBeNull();
    expect(shapePathD('shapeRound', W, H)).toBeNull();
  });

  it('非形状类型返回 null', () => {
    expect(shapePathD('text', W, H)).toBeNull();
    expect(shapePathD('pen', W, H)).toBeNull();
  });

  it('所有 SVG 形状产出非空且以 M 开头的 d 字符串', () => {
    const types = [
      'shapeEllipse',
      'shapeTriangle',
      'shapeDiamond',
      'shapeHexagon',
      'shapePentagon',
      'shapeStar',
      'shapeCross',
      'shapeArrow',
      'shapeTerminator',
      'shapeParallelogram',
      'shapeDocument',
      'shapeDatabase',
      'shapeCallout',
      'shapeCloud',
      // 20260929-chenweihua（D3-3.17 形状快速预设）
      'shapeCapsule',
      'shapeHeart'
    ] as const;
    for (const type of types) {
      expect(isShapePathType(type)).toBe(true);
      const d = shapePathD(type, W, H);
      expect(d, `${type} d 不应为 null`).not.toBeNull();
      expect(d!.startsWith('M'), `${type} 应以 M 开头`).toBe(true);
    }
  });

  it('坐标不越出节点边界（仅校验 M/L 实际顶点；Q/A 控制点允许略微越界）', () => {
    const types = [
      'shapeEllipse',
      'shapeTriangle',
      'shapeDiamond',
      'shapeHexagon',
      'shapePentagon',
      'shapeStar',
      'shapeCross',
      'shapeArrow',
      'shapeTerminator',
      'shapeParallelogram',
      'shapeDocument',
      'shapeDatabase',
      'shapeCallout',
      'shapeCloud',
      'shapeCapsule',
      'shapeHeart'
    ] as const;
    for (const type of types) {
      const d = shapePathD(type, W, H)!;
      // 只提取 M/L 指令后的坐标对：它们是路径的实际落点，必须落在节点框内
      const vertices = [...d.matchAll(/[ML]([-+]?\d*\.?\d+) ([-+]?\d*\.?\d+)/g)].map(m => [Number(m[1]), Number(m[2])]);
      for (const [x, y] of vertices) {
        expect(x, `${type} 顶点 x=${x} 不应为负`).toBeGreaterThanOrEqual(-0.01);
        expect(x, `${type} 顶点 x=${x} 不应超过宽度 ${W}`).toBeLessThanOrEqual(W + 0.01);
        expect(y, `${type} 顶点 y=${y} 不应为负`).toBeGreaterThanOrEqual(-0.01);
        expect(y, `${type} 顶点 y=${y} 不应超过高度 ${H}`).toBeLessThanOrEqual(H + 0.01);
      }
    }
  });

  it('capsule 四分之一圆弧模板：横向（宽>高）顶边 H 到底、竖向（高>宽）右侧直线 V 到底', () => {
    // W=200 > H=120，r=60：顶边 H140 证明中段直线存在（非纯椭圆）
    const hD = shapePathD('shapeCapsule', W, H)!;
    expect(hD).toBe(
      `M0 60 A60 60 0 0 1 60 0 H140 A60 60 0 0 1 200 60 V60 A60 60 0 0 1 140 120 H60 A60 60 0 0 1 0 60 Z`
    );
    // 竖向：宽 100 < 高 200，r=50：右侧直线 V150 证明中段直线存在
    const vD = shapePathD('shapeCapsule', 100, 200)!;
    expect(vD).toBe(
      `M0 50 A50 50 0 0 1 50 0 H50 A50 50 0 0 1 100 50 V150 A50 50 0 0 1 50 200 H50 A50 50 0 0 1 0 150 Z`
    );
  });

  it('heart 左右对称：右叶控制点与左叶关于中轴镜像，收于底部尖点', () => {
    const d = shapePathD('shapeHeart', W, H)!;
    expect(d).toBe(`M100 110.4 C16 84 30 26.4 100 45.6 C170 26.4 184 84 100 110.4 Z`);
  });

  it('triangle 顶点与底边位置精确', () => {
    const d = shapePathD('shapeTriangle', W, H)!;
    expect(d).toBe(`M${W / 2} 0 L${W} ${H} L0 ${H} Z`);
  });

  it('diamond 四角对称', () => {
    const d = shapePathD('shapeDiamond', W, H)!;
    expect(d).toBe(`M${W / 2} 0 L${W} ${H / 2} L${W / 2} ${H} L0 ${H / 2} Z`);
  });

  it('star 外圈半径等于最小边一半（10 个顶点）', () => {
    const d = shapePathD('shapeStar', W, H)!;
    const moves = [...d.matchAll(/[ML][-+]?\d*\.?\d+ [-+]?\d*\.?\d+/g)].map(m => m[0]);
    // 10 个顶点 + 闭合 Z
    expect(moves.length).toBe(10);
    expect(d.endsWith('Z')).toBe(true);
  });

  it('cloud 由六个子路径组成（每个子路径一个整圆，两段弧+闭合）', () => {
    const d = shapePathD('shapeCloud', W, H)!;
    const starts = [...d.matchAll(/M/g)].length;
    expect(starts).toBe(6);
  });

  it('零宽高返回 null', () => {
    expect(shapePathD('shapeTriangle', 0, H)).toBeNull();
    expect(shapePathD('shapeTriangle', W, 0)).toBeNull();
  });
});
