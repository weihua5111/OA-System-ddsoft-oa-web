/**
 * 面板布局纯函数单测（P1-T26-16）。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  PANEL_FLOAT_DEFAULT_TOP,
  PANEL_FLOAT_EDGE_PAD,
  PANEL_WIDTH_DEFAULT,
  PANEL_WIDTH_LEFT_MAX,
  PANEL_WIDTH_LEFT_MIN,
  PANEL_WIDTH_RIGHT_MAX,
  PANEL_WIDTH_RIGHT_MIN
} from './constants';
import {
  clampFloatPosition,
  clampPanelWidth,
  defaultLeftFloat,
  defaultRightFloat,
  readFloatPoint,
  readPanelWidth
} from './panelLayout';

describe('clampPanelWidth / readPanelWidth', () => {
  it('左/右独立上下限', () => {
    expect(clampPanelWidth('left', 100)).toBe(PANEL_WIDTH_LEFT_MIN);
    expect(clampPanelWidth('left', 999)).toBe(PANEL_WIDTH_LEFT_MAX);
    expect(clampPanelWidth('right', 100)).toBe(PANEL_WIDTH_RIGHT_MIN);
    expect(clampPanelWidth('right', 999)).toBe(PANEL_WIDTH_RIGHT_MAX);
    expect(clampPanelWidth('left', 240.6)).toBe(241);
  });

  it('非法落盘回默认', () => {
    expect(readPanelWidth('left', 'x')).toBe(PANEL_WIDTH_DEFAULT);
    expect(readPanelWidth('left', 10)).toBe(PANEL_WIDTH_DEFAULT);
    expect(readPanelWidth('right', 280)).toBe(280);
  });
});

describe('float position', () => {
  it('钳进可视区边距', () => {
    const pos = clampFloatPosition({ x: -100, y: 0 }, 300, 400, 1000, 800);
    expect(pos.x).toBe(PANEL_FLOAT_EDGE_PAD);
    expect(pos.y).toBe(PANEL_FLOAT_DEFAULT_TOP);

    const far = clampFloatPosition({ x: 9000, y: 9000 }, 300, 400, 1000, 800);
    expect(far.x).toBe(1000 - 300 - PANEL_FLOAT_EDGE_PAD);
    expect(far.y).toBeLessThanOrEqual(800 - 400 - PANEL_FLOAT_EDGE_PAD);
  });

  it('默认左右落点', () => {
    expect(defaultLeftFloat()).toEqual({ x: PANEL_FLOAT_EDGE_PAD, y: PANEL_FLOAT_DEFAULT_TOP });
    const right = defaultRightFloat(1200, 300);
    expect(right.x).toBe(1200 - 300 - PANEL_FLOAT_EDGE_PAD);
    expect(right.y).toBe(PANEL_FLOAT_DEFAULT_TOP);
  });

  it('readFloatPoint 非法回退', () => {
    expect(readFloatPoint(Number.NaN, 'y', { x: 1, y: 2 })).toEqual({ x: 1, y: 2 });
    expect(readFloatPoint(10.2, 20.8, { x: 0, y: 0 })).toEqual({ x: 10, y: 21 });
  });
});
