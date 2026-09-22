/**
 * 离屏缓冲单测。20260923-chenweihua
 */

import { describe, expect, it, vi } from 'vitest';
import { ensureOffscreenBuf, viewSignature } from './buf';

function mockCanvas() {
  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => ({
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      drawImage: vi.fn()
    }))
  };
  return canvas as unknown as HTMLCanvasElement;
}

describe('canvas2d/buf', () => {
  it('viewSignature 稳定量化', () => {
    expect(viewSignature(1.001, 2.004, 1.5, 800, 600)).toBe(viewSignature(1.004, 2.001, 1.5, 800, 600));
    expect(viewSignature(0, 0, 1, 800, 600)).not.toBe(viewSignature(0, 0, 1, 801, 600));
  });

  it('ensureOffscreenBuf：同尺寸复用；变尺寸 resized', () => {
    const create = vi.fn(() => mockCanvas());
    const a = ensureOffscreenBuf(null, 100, 50, 2, create);
    expect(a.resized).toBe(true);
    expect(a.buf.canvas.width).toBe(200);
    expect(a.buf.canvas.height).toBe(100);
    const b = ensureOffscreenBuf(a.buf, 100, 50, 2, create);
    expect(b.resized).toBe(false);
    expect(create).toHaveBeenCalledTimes(1);
    const c = ensureOffscreenBuf(b.buf, 120, 50, 2, create);
    expect(c.resized).toBe(true);
  });
});
