/**
 * 空间索引的单测
 *
 * 20260917-chenweihua
 * 这里守两条最容易写错的：① 跨格对象必须去重（否则框选会把同一个节点选中多次、
 * 选中计数与高亮都会错）；② 负坐标的格子归属（用 trunc 而不是 floor 会把 -1 与 0 混进同一格）。
 */

import { describe, expect, it } from 'vitest';
import type { NodeBox } from '../types/schema';
import { buildSpatialIndex, hitTopIdAt } from './spatial';
import type { HitNodeBox } from './spatial';

/** 格子取 100，方便手动构造跨格场景 */
const CELL = 100;

/** 矩形用元组传，避免位置参数超过项目 eslint 的 3 个上限 */
function box(id: string, area: [number, number, number, number]): NodeBox {
  const [left, top, width, height] = area;
  return { id, left, top, width, height };
}

describe('core/spatial', () => {
  it('命中范围内的对象', () => {
    const index = buildSpatialIndex([box('a', [10, 10, 20, 20]), box('b', [500, 500, 20, 20])], CELL);
    expect(index.query({ left: 0, top: 0, width: 40, height: 40 })).toEqual(['a']);
  });

  it('跨格对象只返回一次', () => {
    // 250×250 覆盖 9 个格子，查询区域同样覆盖这 9 格，去重必须生效
    const index = buildSpatialIndex([box('big', [0, 0, 250, 250])], CELL);
    expect(index.query({ left: 0, top: 0, width: 250, height: 250 })).toEqual(['big']);
  });

  it('范围外的对象不返回', () => {
    const index = buildSpatialIndex([box('a', [10, 10, 20, 20])], CELL);
    expect(index.query({ left: 900, top: 900, width: 50, height: 50 })).toEqual([]);
  });

  it('跨越格子边界时两侧都能查到', () => {
    // 对象落在 x=95..115，横跨格 0 与格 1
    const index = buildSpatialIndex([box('a', [95, 95, 20, 20])], CELL);
    expect(index.query({ left: 0, top: 0, width: 50, height: 50 })).toEqual(['a']);
    expect(index.query({ left: 110, top: 110, width: 50, height: 50 })).toEqual(['a']);
  });

  it('负坐标按 floor 归格，不与第 0 格混淆', () => {
    // 对象在 x=-150..-130 → 属于格 -2；若用 trunc(-1.5) = -1 会错归到 -1 格
    const index = buildSpatialIndex([box('neg', [-150, -150, 20, 20])], CELL);
    expect(index.query({ left: -200, top: -200, width: 100, height: 100 })).toEqual(['neg']);
    // 只查格 0 附近时不应命中它
    expect(index.query({ left: 0, top: 0, width: 50, height: 50 })).toEqual([]);
  });

  it('零尺寸查询返回空，不误命中整格', () => {
    const index = buildSpatialIndex([box('a', [10, 10, 20, 20])], CELL);
    expect(index.query({ left: 10, top: 10, width: 0, height: 0 })).toEqual([]);
  });

  it('空索引可安全查询', () => {
    const index = buildSpatialIndex([], CELL);
    expect(index.size).toBe(0);
    expect(index.query({ left: 0, top: 0, width: 100, height: 100 })).toEqual([]);
  });

  it('size 反映对象数而不是登记次数', () => {
    // 三个对象共覆盖 1 + 9 + 1 个格子，size 仍应为 3
    const index = buildSpatialIndex(
      [box('a', [0, 0, 10, 10]), box('b', [0, 0, 250, 250]), box('c', [400, 400, 10, 10])],
      CELL
    );
    expect(index.size).toBe(3);
  });

  it('debugCells 导出非空格且世界矩形与 cellSize 对齐', () => {
    const index = buildSpatialIndex([box('a', [10, 10, 20, 20]), box('b', [250, 250, 10, 10])], CELL);
    expect(index.cellSize).toBe(CELL);
    const cells = index.debugCells();
    expect(cells.length).toBeGreaterThan(0);
    for (const cell of cells) {
      expect(cell.width).toBe(CELL);
      expect(cell.height).toBe(CELL);
      expect(cell.left).toBe(cell.cx * CELL);
      expect(cell.top).toBe(cell.cy * CELL);
      expect(cell.count).toBeGreaterThan(0);
    }
  });

  it('queryPoint 单格只读桶；hitTopIdAt 取最高 z', () => {
    const index = buildSpatialIndex(
      [box('under', [0, 0, 50, 50]), box('over', [10, 10, 50, 50]), box('locked', [15, 15, 20, 20])],
      CELL
    );
    const at = index.queryPoint({ x: 20, y: 20 });
    expect(at.includes('under')).toBe(true);
    expect(at.includes('over')).toBe(true);
    const byId = new Map<string, HitNodeBox>([
      ['under', { id: 'under', left: 0, top: 0, width: 50, height: 50 }],
      ['over', { id: 'over', left: 10, top: 10, width: 50, height: 50 }],
      ['locked', { id: 'locked', left: 15, top: 15, width: 20, height: 20, locked: true }]
    ]);
    const zOrder = new Map([
      ['under', 0],
      ['over', 1],
      ['locked', 2]
    ]);
    expect(hitTopIdAt(index, { x: 20, y: 20 }, { byId, zOrder, skipLocked: true })).toBe('over');
    expect(hitTopIdAt(index, { x: 20, y: 20 }, { byId, zOrder, skipLocked: false })).toBe('locked');
    expect(hitTopIdAt(index, { x: 900, y: 900 }, { byId, zOrder })).toBeNull();
  });
});
