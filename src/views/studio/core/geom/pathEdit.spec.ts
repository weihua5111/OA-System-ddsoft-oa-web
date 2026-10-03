/**
 * 20260918-chenweihua
 * 路径编辑 / 重拟合单测（文档 20 / M9 二期）。
 */

import { describe, expect, it } from 'vitest';
import type { PathAnchor, SubPath } from '../../types/schema';
import { evalCubic } from './bezier';
import { fitCubic } from './fit';
import {
  closeSubPath,
  cycleAnchorKind,
  insertAnchor,
  removeAnchors,
  resolveAnchorKind,
  reverseSubPath,
  setAnchorKind,
  simplifySubPath,
  toggleSmooth
} from './pathEdit';

function a(id: string, x: number, y: number, extra: Partial<PathAnchor> = {}): PathAnchor {
  return { id, x, y, hIn: null, hOut: null, smooth: false, ...extra };
}

describe('insertAnchor', () => {
  it('de Casteljau 插入后形状采样偏差 < 1e-6', () => {
    const sub: SubPath = {
      id: 'sp',
      closed: false,
      anchors: [a('a0', 0, 0, { hOut: { x: 40, y: 80 } }), a('a1', 100, 0, { hIn: { x: -40, y: 80 } })]
    };
    const before = { p0: { x: 0, y: 0 }, p1: { x: 40, y: 80 }, p2: { x: 60, y: 80 }, p3: { x: 100, y: 0 } };
    const next = insertAnchor(sub, 0, 0.4);
    expect(next.anchors).toHaveLength(3);
    // 原曲线在 t=0.4 处应等于新锚点
    const mid = evalCubic(before, 0.4);
    expect(next.anchors[1].x).toBeCloseTo(mid.x, 6);
    expect(next.anchors[1].y).toBeCloseTo(mid.y, 6);
  });
});

describe('removeAnchors / toggleSmooth', () => {
  it('删除后闭合路径少于 3 点改开放', () => {
    const sub: SubPath = {
      id: 'sp',
      closed: true,
      anchors: [a('a', 0, 0), a('b', 10, 0), a('c', 10, 10)]
    };
    const next = removeAnchors(sub, new Set(['c']));
    expect(next.anchors).toHaveLength(2);
    expect(next.closed).toBe(false);
  });

  it('开启平滑镜像出入手柄', () => {
    const anchor = a('a', 0, 0, { hOut: { x: 10, y: 0 }, hIn: { x: -3, y: 0 } });
    const next = toggleSmooth(anchor);
    expect(next.smooth).toBe(true);
    expect(next.hIn?.x).toBeCloseTo(-3, 6);
    expect(next.hIn?.y).toBeCloseTo(0, 6);
  });
});

describe('anchor kind D3.20', () => {
  it('cycle 角点→平滑→对称→角点', () => {
    let a0 = a('a', 0, 0, { hOut: { x: 10, y: 0 } });
    expect(resolveAnchorKind(a0)).toBe('corner');
    a0 = cycleAnchorKind(a0);
    expect(resolveAnchorKind(a0)).toBe('smooth');
    a0 = cycleAnchorKind(a0);
    expect(resolveAnchorKind(a0)).toBe('symmetric');
    expect(a0.hIn?.x).toBeCloseTo(-10, 6);
    a0 = cycleAnchorKind(a0);
    expect(resolveAnchorKind(a0)).toBe('corner');
  });

  it('setAnchorKind symmetric 等长', () => {
    const next = setAnchorKind(a('a', 0, 0, { hOut: { x: 8, y: 0 }, hIn: { x: -2, y: 0 } }), 'symmetric');
    expect(next.symmetric).toBe(true);
    expect(Math.hypot(next.hIn!.x, next.hIn!.y)).toBeCloseTo(Math.hypot(next.hOut!.x, next.hOut!.y), 6);
  });
});

describe('fitCubic', () => {
  it('两点回退为单段折线三次', () => {
    const segs = fitCubic(
      [
        { x: 0, y: 0 },
        { x: 30, y: 0 }
      ],
      0.5
    );
    expect(segs).toHaveLength(1);
    expect(segs[0].p0).toEqual({ x: 0, y: 0 });
    expect(segs[0].p3).toEqual({ x: 30, y: 0 });
  });

  it('空输入返回空', () => {
    expect(fitCubic([])).toEqual([]);
  });
});

describe('path ops D3.21', () => {
  it('reverse 交换顺序与出入手柄', () => {
    const sub: SubPath = {
      id: 'sp',
      closed: false,
      anchors: [
        a('a0', 0, 0, { hOut: { x: 10, y: 0 } }),
        a('a1', 50, 0, { hIn: { x: -5, y: 0 }, hOut: { x: 5, y: 0 } }),
        a('a2', 100, 0, { hIn: { x: -10, y: 0 } })
      ]
    };
    const next = reverseSubPath(sub);
    expect(next.anchors.map(x => x.id)).toEqual(['a2', 'a1', 'a0']);
    expect(next.anchors[0]!.hOut).toEqual({ x: -10, y: 0 });
    expect(next.anchors[0]!.hIn).toBeNull();
    expect(next.anchors[2]!.hIn).toEqual({ x: 10, y: 0 });
  });

  it('simplify 降低折线点数', () => {
    const anchors = Array.from({ length: 20 }, (_, i) => a(`p${i}`, i * 10, i % 2 === 0 ? 0 : 0.01));
    const sub: SubPath = { id: 'sp', closed: false, anchors };
    const next = simplifySubPath(sub, 1);
    expect(next.anchors.length).toBeLessThan(anchors.length);
    expect(next.anchors.length).toBeGreaterThanOrEqual(2);
    expect(next.anchors.every(x => !x.hIn && !x.hOut && !x.smooth)).toBe(true);
  });

  it('close 开放路径 ≥3 点', () => {
    const sub: SubPath = {
      id: 'sp',
      closed: false,
      anchors: [a('a', 0, 0), a('b', 10, 0), a('c', 10, 10)]
    };
    expect(closeSubPath(sub).closed).toBe(true);
  });
});
