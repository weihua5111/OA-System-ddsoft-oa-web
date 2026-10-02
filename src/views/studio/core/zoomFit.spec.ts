/**
 * 缩放适配取数单测。
 * 20261002-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { Rect } from '../types/geometry';
import { canvasSizeOf, selectionBounds } from './zoomFit';

const node = (id: string, rect: Rect) => ({ id, ...rect });

describe('core/zoomFit', () => {
  it('canvasSizeOf 优先组件画布，再退到文档整体尺寸', () => {
    expect(canvasSizeOf({ currentCanvas: { width: 1440, height: 900 }, doc: { width: 800, height: 600 } })).toEqual({
      width: 1440,
      height: 900
    });
    expect(canvasSizeOf({ currentCanvas: null, doc: { width: 800, height: 600 } })).toEqual({
      width: 800,
      height: 600
    });
  });

  it('canvasSizeOf 两者都缺时返回 0（调用方据此跳过，避免 NaN 变换）', () => {
    expect(canvasSizeOf({})).toEqual({ width: 0, height: 0 });
    expect(canvasSizeOf({ currentCanvas: null, doc: null })).toEqual({ width: 0, height: 0 });
  });

  it('selectionBounds 取选中节点的并集', () => {
    const nodes = [
      node('a', { left: 100, top: 100, width: 50, height: 50 }),
      node('b', { left: 200, top: 300, width: 100, height: 20 }),
      node('c', { left: 0, top: 0, width: 10, height: 10 })
    ];
    expect(selectionBounds(nodes, ['a', 'b'])).toEqual({ left: 100, top: 100, width: 200, height: 220 });
  });

  it('selectionBounds 忽略未选中节点，空选区返回 null', () => {
    const nodes = [node('a', { left: 10, top: 10, width: 10, height: 10 })];
    expect(selectionBounds(nodes, [])).toBeNull();
    expect(selectionBounds(nodes, ['missing'])).toBeNull();
    expect(selectionBounds([], ['a'])).toBeNull();
  });
});
