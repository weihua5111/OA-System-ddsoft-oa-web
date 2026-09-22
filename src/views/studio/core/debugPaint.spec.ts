/**
 * 调试覆盖层绘制单测。20260922-chenweihua
 */
import { describe, expect, it, vi } from 'vitest';
import { drawDebugCullRect, drawDebugSnapCandidates, drawDebugSpatialCells } from './debugPaint';
import type { DebugPaintTarget } from './debugPaint';

function mockTarget(): DebugPaintTarget & { strokes: number } {
  const state = { strokes: 0 };
  const ctx = {
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    rect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(() => {
      state.strokes += 1;
    }),
    stroke: vi.fn(() => {
      state.strokes += 1;
    }),
    setLineDash: vi.fn(),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1
  } as unknown as CanvasRenderingContext2D;
  return {
    ctx,
    size: { width: 800, height: 600 },
    view: { x: 0, y: 0, zoom: 1 },
    get strokes() {
      return state.strokes;
    }
  };
}

describe('core/debugPaint', () => {
  it('空格子 / 空候选不画', () => {
    const t = mockTarget();
    drawDebugSpatialCells(t, [], { left: 0, top: 0, width: 100, height: 100 });
    drawDebugSnapCandidates(t, []);
    expect(t.strokes).toBe(0);
  });

  it('视口外格子跳过；视口内格子描边', () => {
    const t = mockTarget();
    drawDebugSpatialCells(
      t,
      [
        { cx: 0, cy: 0, left: 0, top: 0, width: 100, height: 100, count: 1 },
        { cx: 50, cy: 50, left: 5000, top: 5000, width: 100, height: 100, count: 1 }
      ],
      { left: 0, top: 0, width: 200, height: 200 }
    );
    expect(t.strokes).toBe(1);
  });

  it('候选与裁剪框会描边', () => {
    const t = mockTarget();
    drawDebugSnapCandidates(t, [
      {
        id: 'a',
        xs: [0, 50, 100],
        ys: [0, 25, 50],
        box: { left: 0, top: 0, width: 100, height: 50 }
      }
    ]);
    drawDebugCullRect(t, { left: 10, top: 10, width: 100, height: 80 });
    expect(t.strokes).toBeGreaterThanOrEqual(2);
  });
});
