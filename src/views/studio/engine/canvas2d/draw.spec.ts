/**
 * 绘制辅助单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import { clearImageDrawCache, drawWrappedText, hitTableCell, resolveSolidFill } from './draw';

function node(partial: Partial<ComponentSchema> & { id: string }): ComponentSchema {
  return {
    type: 'rect',
    left: 0,
    top: 0,
    width: 100,
    height: 80,
    rotate: 0,
    name: partial.id,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {},
    ...partial
  };
}

describe('canvas2d/draw', () => {
  it('resolveSolidFill', () => {
    expect(resolveSolidFill(undefined, '#fff')).toBe('#fff');
    expect(resolveSolidFill({ type: 'none' }, '#fff')).toBe('#fff');
    expect(resolveSolidFill({ type: 'solid', color: '#abc' }, '#fff')).toBe('#abc');
    expect(
      resolveSolidFill({ type: 'linear', angle: 0, stops: [{ pos: 0, color: '#111' }] }, '#fff')
    ).toBe('#111');
  });

  it('hitTableCell 按行列命中', () => {
    clearImageDrawCache();
    const t = node({
      id: 't1',
      type: 'table',
      left: 0,
      top: 0,
      width: 200,
      height: 100,
      props: {
        cells: [
          ['a', 'b'],
          ['c', 'd']
        ]
      }
    });
    expect(hitTableCell(t, { x: 10, y: 10 })).toEqual({ row: 0, col: 0 });
    expect(hitTableCell(t, { x: 150, y: 10 })).toEqual({ row: 0, col: 1 });
    expect(hitTableCell(t, { x: 10, y: 60 })).toEqual({ row: 1, col: 0 });
    expect(hitTableCell(t, { x: -1, y: 0 })).toBeNull();
  });

  it('drawWrappedText 有 runs 时按段 fillText', () => {
    const calls: string[] = [];
    const ctx = {
      save() {},
      restore() {},
      beginPath() {},
      rect() {},
      clip() {},
      fillText(text: string) {
        calls.push(text);
      },
      measureText(text: string) {
        return { width: text.length * 8 };
      },
      moveTo() {},
      lineTo() {},
      stroke() {}
    } as unknown as CanvasRenderingContext2D;
    const t = node({
      id: 'tx',
      type: 'text',
      width: 200,
      height: 40,
      style: { fontSize: 14, fontFamily: 'sans-serif', fontWeight: 400 },
      props: {
        text: 'ab',
        runs: [{ start: 0, end: 1, style: { fontWeight: 700 } }]
      }
    });
    drawWrappedText(ctx, t, 'ab');
    expect(calls).toEqual(['a', 'b']);
  });
});
