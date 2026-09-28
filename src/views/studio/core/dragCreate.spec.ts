/**
 * dragCreate 单测。20260924-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  canDragCreateTool,
  isDragCreateGesture,
  planDragCreateRect
} from './dragCreate';

describe('dragCreate', () => {
  it('canDragCreateTool：shape/frame 可拖，text/select 否', () => {
    expect(canDragCreateTool('shape')).toBe(true);
    expect(canDragCreateTool('frame')).toBe(true);
    expect(canDragCreateTool('text')).toBe(false);
    expect(canDragCreateTool('select')).toBe(false);
  });

  it('角对角 + Shift 正方形并固定起手角', () => {
    const r = planDragCreateRect({ x: 10, y: 20 }, { x: 50, y: 30 }, { shift: true, alt: false });
    expect(r).toEqual({ left: 10, top: 20, width: 40, height: 40 });
  });

  it('Alt 从中心 + Shift 正方', () => {
    const r = planDragCreateRect({ x: 100, y: 100 }, { x: 130, y: 110 }, { shift: true, alt: true });
    expect(r).toEqual({ left: 70, top: 70, width: 60, height: 60 });
  });

  it('Alt 从中心非等比', () => {
    const r = planDragCreateRect({ x: 50, y: 50 }, { x: 70, y: 60 }, { shift: false, alt: true });
    expect(r).toEqual({ left: 30, top: 40, width: 40, height: 20 });
  });

  it('小位移不算拖势', () => {
    expect(isDragCreateGesture({ x: 0, y: 0 }, { x: 2, y: 2 })).toBe(false);
    expect(isDragCreateGesture({ x: 0, y: 0 }, { x: 10, y: 0 })).toBe(true);
  });
});
